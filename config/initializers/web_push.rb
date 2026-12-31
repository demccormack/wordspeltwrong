# VAPID keys identify this server to browser push services. Generate them with
# `bin/rails runner 'key = WebPush.generate_key; puts key.public_key, key.private_key'`
# and store them under `vapid:` in Rails credentials, or in the environment.
Rails.application.configure do
  credentials = Rails.application.credentials.vapid || {}
  config.x.vapid.subject = ENV.fetch("VAPID_SUBJECT") { credentials[:subject] || "https://wordspeltwrong.io" }
  config.x.vapid.public_key = ENV.fetch("VAPID_PUBLIC_KEY") { credentials[:public_key] }
  config.x.vapid.private_key = ENV.fetch("VAPID_PRIVATE_KEY") { credentials[:private_key] }
end
