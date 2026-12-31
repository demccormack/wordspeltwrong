class PushSubscriptionsController < ApplicationController
  rate_limit to: 10, within: 1.minute, only: :create, with: -> { head :too_many_requests }

  # Creates or refreshes an anonymous subscription, identified only by its push service endpoint.
  def create
    attributes = subscription_params
    subscription = PushSubscription.find_or_initialize_by(endpoint: attributes[:endpoint])
    subscription.assign_attributes(attributes.except(:endpoint))

    if subscription.save
      head subscription.previously_new_record? ? :created : :ok
    else
      head :unprocessable_content
    end
  end

  private

  def subscription_params
    params.expect(push_subscription: [ :endpoint, :p256dh_key, :auth_key, :time_zone ])
  end
end
