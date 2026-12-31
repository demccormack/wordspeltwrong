module PushSubscriptionHelpers
  def push_subscription_attributes(**overrides)
    {
      endpoint: "https://fcm.googleapis.com/fcm/send/#{SecureRandom.hex(8)}",
      p256dh_key: Base64.urlsafe_encode64(OpenSSL::PKey::EC.generate("prime256v1").public_key.to_bn.to_s(2), padding: false),
      auth_key: Base64.urlsafe_encode64(SecureRandom.random_bytes(16), padding: false),
      time_zone: "Pacific/Auckland"
    }.merge(overrides)
  end
end

RSpec.configure do |config|
  config.include PushSubscriptionHelpers
  config.include ActiveSupport::Testing::TimeHelpers
end
