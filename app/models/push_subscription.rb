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
#
class PushSubscription < ApplicationRecord
  # Requests are only ever sent to browser push services, never to arbitrary hosts.
  PUSH_SERVICE_HOSTS = %w[
    android.googleapis.com
    fcm.googleapis.com
    notify.windows.com
    push.apple.com
    updates.push.services.mozilla.com
  ].freeze

  REMINDER_TIME = { hour: 12, min: 15 }.freeze
  EXPIRY_TIME = { hour: 20, min: 0 }.freeze

  validates :endpoint, presence: true, length: { maximum: 1000 }
  validates :time_zone, presence: true, length: { maximum: 100 }
  validate :endpoint_belongs_to_push_service, :keys_are_well_formed, :time_zone_exists

  # Subscribing after today's reminder time starts the routine tomorrow, rather than with an immediate reminder.
  before_create { self.last_delivered_on = reminder_window.begin.to_date if Time.current >= reminder_window.begin }

  # Reminders are sent from 12:15 pm and discarded from 8 pm, in the subscriber's local time.
  def reminder_window(now = Time.current)
    local = now.in_time_zone(time_zone)
    local.change(**REMINDER_TIME)...local.change(**EXPIRY_TIME)
  end

  def reminder_due?(now = Time.current)
    window = reminder_window(now)
    window.cover?(now) && (last_delivered_on.nil? || last_delivered_on < window.begin.to_date)
  end

  private

  def endpoint_belongs_to_push_service
    uri = URI.parse(endpoint.to_s)
    host = uri.host.to_s.downcase
    return if uri.is_a?(URI::HTTPS) && uri.userinfo.nil? && uri.port == 443 &&
      PUSH_SERVICE_HOSTS.any? { |allowed| host == allowed || host.end_with?(".#{allowed}") }

    errors.add(:endpoint, "is not a supported push service")
  rescue URI::InvalidURIError
    errors.add(:endpoint, "is not a supported push service")
  end

  # The browser's public key is an uncompressed P-256 point; the authentication secret is 16 bytes.
  def keys_are_well_formed
    errors.add(:p256dh_key, "is invalid") unless decoded(p256dh_key)&.then { |key| key.bytesize == 65 && key.start_with?("\x04".b) }
    errors.add(:auth_key, "is invalid") unless decoded(auth_key)&.bytesize == 16
  end

  def decoded(value)
    Base64.urlsafe_decode64(value.to_s) if value.to_s.length <= 100
  rescue ArgumentError
    nil
  end

  def time_zone_exists
    TZInfo::Timezone.get(time_zone.to_s)
  rescue TZInfo::InvalidTimezoneIdentifier
    errors.add(:time_zone, "is not a recognised IANA time zone")
  end
end
