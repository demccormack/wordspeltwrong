# == Schema Information
#
# Table name: push_subscriptions
#
#  id                :bigint           not null, primary key
#  auth_key          :string           not null
#  endpoint          :text             not null
#  last_delivered_on :date
#  p256dh_key        :string           not null
#  time_zone         :string           not null
#  created_at        :datetime         not null
#  updated_at        :datetime         not null
#
# Indexes
#
#  index_push_subscriptions_on_endpoint  (endpoint) UNIQUE
require "rails_helper"

RSpec.describe PushSubscription, type: :model do
  it "accepts a browser push subscription with an IANA time zone" do
    expect(described_class.new(push_subscription_attributes)).to be_valid
  end

  it "accepts endpoints from each supported push service" do
    %w[
      https://fcm.googleapis.com/fcm/send/abc
      https://updates.push.services.mozilla.com/wpush/v2/abc
      https://web.push.apple.com/abc
      https://wns2-par02p.notify.windows.com/w/?token=abc
    ].each do |endpoint|
      expect(described_class.new(push_subscription_attributes(endpoint:))).to be_valid, endpoint
    end
  end

  it "rejects endpoints that are not browser push services" do
    [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://example.com/push",
      "https://fcm.googleapis.com.example.com/push",
      "https://evilfcm.googleapis.com.evil/push",
      "https://user@fcm.googleapis.com/push",
      "https://fcm.googleapis.com:8443/push",
      "not a url",
      "https://fcm.googleapis.com/#{"a" * 1000}"
    ].each do |endpoint|
      expect(described_class.new(push_subscription_attributes(endpoint:))).not_to be_valid, endpoint
    end
  end

  it "rejects malformed keys" do
    expect(described_class.new(push_subscription_attributes(p256dh_key: "not-a-key"))).not_to be_valid
    expect(described_class.new(push_subscription_attributes(p256dh_key: "%%%"))).not_to be_valid
    expect(described_class.new(push_subscription_attributes(auth_key: Base64.urlsafe_encode64("x" * 32)))).not_to be_valid
    expect(described_class.new(push_subscription_attributes(auth_key: nil))).not_to be_valid
  end

  it "rejects unknown time zones" do
    expect(described_class.new(push_subscription_attributes(time_zone: "Mars/Olympus_Mons"))).not_to be_valid
    expect(described_class.new(push_subscription_attributes(time_zone: "../../etc/passwd"))).not_to be_valid
    expect(described_class.new(push_subscription_attributes(time_zone: ""))).not_to be_valid
  end

  describe "#reminder_due?" do
    it "is due from 12:15 pm until 8 pm in the subscriber's local time" do
      subscription = described_class.new(push_subscription_attributes(time_zone: "Europe/London"))

      expect(subscription.reminder_due?(Time.utc(2027, 1, 15, 12, 14))).to be(false)
      expect(subscription.reminder_due?(Time.utc(2027, 1, 15, 12, 15))).to be(true)
      expect(subscription.reminder_due?(Time.utc(2027, 1, 15, 19, 59))).to be(true)
      expect(subscription.reminder_due?(Time.utc(2027, 1, 15, 20, 0))).to be(false)
    end

    it "follows daylight saving time" do
      subscription = described_class.new(push_subscription_attributes(time_zone: "Europe/London"))

      expect(subscription.reminder_due?(Time.utc(2027, 7, 15, 11, 15))).to be(true)
      expect(subscription.reminder_due?(Time.utc(2027, 7, 15, 11, 14))).to be(false)
      expect(subscription.reminder_due?(Time.utc(2027, 7, 15, 19, 0))).to be(false)
    end

    it "uses the subscriber's local calendar day" do
      subscription = described_class.new(push_subscription_attributes(time_zone: "Pacific/Auckland", last_delivered_on: Date.new(2027, 1, 15)))

      expect(subscription.reminder_due?(Time.utc(2027, 1, 15, 0, 0))).to be(false)
      expect(subscription.reminder_due?(Time.utc(2027, 1, 16, 0, 0))).to be(true)
    end
  end

  it "starts tomorrow when subscribing after today's reminder time" do
    travel_to Time.utc(2027, 1, 15, 15, 0) do
      after = described_class.create!(push_subscription_attributes(time_zone: "Europe/London"))
      before = described_class.create!(push_subscription_attributes(time_zone: "America/Los_Angeles"))

      expect(after.last_delivered_on).to eq(Date.new(2027, 1, 15))
      expect(before.last_delivered_on).to be_nil
    end
  end
end
