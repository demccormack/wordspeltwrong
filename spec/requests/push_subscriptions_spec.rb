require "rails_helper"

RSpec.describe "Push subscriptions", type: :request do
  it "registers an anonymous subscription with its time zone" do
    attributes = push_subscription_attributes

    expect {
      post push_subscriptions_path, params: { push_subscription: attributes }, as: :json
    }.to change(PushSubscription, :count).by(1)

    expect(response).to have_http_status(:created)
    expect(PushSubscription.last).to have_attributes(attributes)
  end

  it "updates an existing subscription's keys and time zone" do
    subscription = PushSubscription.create!(push_subscription_attributes(time_zone: "Europe/London"))
    updated = push_subscription_attributes(endpoint: subscription.endpoint, time_zone: "Australia/Sydney")

    expect {
      post push_subscriptions_path, params: { push_subscription: updated }, as: :json
    }.not_to change(PushSubscription, :count)

    expect(response).to have_http_status(:ok)
    expect(subscription.reload).to have_attributes(updated)
  end

  it "rejects invalid subscriptions" do
    post push_subscriptions_path, params: { push_subscription: push_subscription_attributes(endpoint: "https://example.com/push") }, as: :json
    expect(response).to have_http_status(:unprocessable_content)

    post push_subscriptions_path, params: { push_subscription: push_subscription_attributes(time_zone: "Nowhere/Special") }, as: :json
    expect(response).to have_http_status(:unprocessable_content)

    post push_subscriptions_path, params: {}, as: :json
    expect(response).to have_http_status(:bad_request)

    expect(PushSubscription.count).to eq(0)
  end

  it "limits how often subscriptions can be registered" do
    store = ActiveSupport::Cache::MemoryStore.new
    allow(Rails.cache).to receive(:increment) { |*args, **options| store.increment(*args, **options) }

    11.times { post push_subscriptions_path, params: { push_subscription: push_subscription_attributes }, as: :json }

    expect(response).to have_http_status(:too_many_requests)
    expect(PushSubscription.count).to eq(10)
  end
end
