require "rails_helper"

RSpec.describe FlatteningReminder do
  let(:vapid_key) { WebPush.generate_key }
  let(:london_lunch) { Time.utc(2027, 1, 15, 12, 20) }

  before do
    allow(Rails.configuration.x).to receive(:vapid).and_return(
      ActiveSupport::OrderedOptions.new.merge!(subject: "https://wordspeltwrong.io", public_key: vapid_key.public_key, private_key: vapid_key.private_key)
    )
    allow(WebPush).to receive(:payload_send)
  end

  def subscribe(time_zone: "Europe/London", **attributes)
    travel_to(Time.utc(2027, 1, 14)) { PushSubscription.create!(push_subscription_attributes(time_zone:, **attributes)) }
  end

  it "defines six reminders" do
    expect(described_class::MESSAGES.size).to eq(6)
    expect(described_class::MESSAGES).to all(include(:title, :body))
  end

  it "sends a randomly chosen reminder that expires at 8 pm local time" do
    subscription = subscribe

    described_class.deliver_due(now: london_lunch)

    expect(WebPush).to have_received(:payload_send).once do |args|
      payload = JSON.parse(args[:message], symbolize_names: true)
      expect(described_class::MESSAGES).to include(payload.slice(:title, :body))
      expect(payload[:expires_at]).to eq(Time.utc(2027, 1, 15, 20, 0).to_i * 1000)
      expect(args[:ttl]).to eq(7.hours + 40.minutes)
      expect(args[:endpoint]).to eq(subscription.endpoint)
      expect(args[:vapid]).to include(public_key: vapid_key.public_key, private_key: vapid_key.private_key)
    end
    expect(subscription.reload.last_delivered_on).to eq(Date.new(2027, 1, 15))
  end

  it "delivers at 12:15 pm in each subscriber's own time zone" do
    london = subscribe(time_zone: "Europe/London")
    tokyo = subscribe(time_zone: "Asia/Tokyo")
    new_york = subscribe(time_zone: "America/New_York")

    { Time.utc(2027, 1, 15, 3, 10) => nil, Time.utc(2027, 1, 15, 3, 15) => tokyo,
      Time.utc(2027, 1, 15, 12, 15) => london, Time.utc(2027, 1, 15, 17, 15) => new_york }.each do |now, expected|
      allow(WebPush).to receive(:payload_send)
      described_class.deliver_due(now:)
      if expected
        expect(WebPush).to have_received(:payload_send).once.with(hash_including(endpoint: expected.endpoint))
      else
        expect(WebPush).not_to have_received(:payload_send)
      end
    end
  end

  it "sends no more than one reminder per local calendar day" do
    subscription = subscribe

    described_class.deliver_due(now: london_lunch)
    described_class.deliver_due(now: london_lunch + 5.minutes)
    described_class.new(subscription.reload, now: london_lunch + 10.minutes).deliver
    described_class.new(subscription, now: london_lunch + 10.minutes).deliver
    expect(WebPush).to have_received(:payload_send).once

    described_class.deliver_due(now: london_lunch + 1.day)
    expect(WebPush).to have_received(:payload_send).twice
  end

  it "sends reminders delayed until before 8 pm, but not after" do
    subscribe
    late = subscribe

    described_class.deliver_due(now: Time.utc(2027, 1, 15, 19, 59))
    expect(WebPush).to have_received(:payload_send).twice.with(hash_including(ttl: 60))

    late.update_column(:last_delivered_on, nil)
    described_class.deliver_due(now: Time.utc(2027, 1, 15, 20, 0))
    expect(WebPush).to have_received(:payload_send).twice
    expect(late.reload.last_delivered_on).to be_nil
  end

  it "removes expired and invalid subscriptions" do
    response = instance_double(Net::HTTPGone, body: "")
    expired = subscribe
    invalid = subscribe
    working = subscribe
    allow(WebPush).to receive(:payload_send).with(hash_including(endpoint: expired.endpoint)).and_raise(WebPush::ExpiredSubscription.new(response, "fcm.googleapis.com"))
    allow(WebPush).to receive(:payload_send).with(hash_including(endpoint: invalid.endpoint)).and_raise(WebPush::InvalidSubscription.new(response, "fcm.googleapis.com"))

    described_class.deliver_due(now: london_lunch)

    expect(PushSubscription.all).to contain_exactly(working)
  end

  it "keeps going when a push service fails" do
    response = instance_double(Net::HTTPInternalServerError, body: "")
    failing = subscribe
    working = subscribe
    allow(WebPush).to receive(:payload_send).with(hash_including(endpoint: failing.endpoint)).and_raise(WebPush::PushServiceError.new(response, "fcm.googleapis.com"))

    expect { described_class.deliver_due(now: london_lunch) }.not_to raise_error

    expect(WebPush).to have_received(:payload_send).with(hash_including(endpoint: working.endpoint))
    expect(PushSubscription.count).to eq(2)
  end

  it "retries a failed delivery later the same day" do
    response = instance_double(Net::HTTPInternalServerError, body: "")
    subscription = subscribe
    allow(WebPush).to receive(:payload_send).and_raise(WebPush::PushServiceError.new(response, "fcm.googleapis.com"))
    described_class.deliver_due(now: london_lunch)
    allow(WebPush).to receive(:payload_send)

    described_class.deliver_due(now: london_lunch + 5.minutes)

    expect(WebPush).to have_received(:payload_send).twice
    expect(subscription.reload.last_delivered_on).to eq(london_lunch.to_date)
  end

  it "sends nothing without VAPID keys" do
    allow(Rails.configuration.x).to receive(:vapid).and_return(ActiveSupport::OrderedOptions.new)
    subscribe

    described_class.deliver_due(now: london_lunch)

    expect(WebPush).not_to have_received(:payload_send)
  end
end
