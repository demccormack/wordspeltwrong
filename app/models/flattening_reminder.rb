# Sends each push subscriber one daily reminder to flatten their organisation.
class FlatteningReminder
  MESSAGES = [
    { title: "Your organisation is dangerously three-dimensional.", body: "Please take a moment to address its thickness." },
    { title: "This is a flatness announcement.", body: "Please remain across things." },
    { title: "Your afternoon has been strategically realigned.", body: "Please prioritise the removal of 1% of your organisation." },
    { title: "Your organisation has room for improvement.", body: "Specifically, in the vertical dimension." },
    { title: "Have you considered a flatter afternoon?", body: "One small tap for you. One negligible reduction in organisational thickness." },
    { title: "Has nobody showered you in confetti this morning?", body: "Let's fix that." }
  ].freeze

  DELIVERY_INTERVAL = 5.minutes

  def self.configured?
    vapid.values_at(:subject, :public_key, :private_key).all?(&:present?)
  end

  def self.vapid
    Rails.configuration.x.vapid.to_h.slice(:subject, :public_key, :private_key)
  end

  def self.deliver_due(now: Time.current)
    return Rails.logger.warn("Flattening reminders are not configured: VAPID keys are missing") unless configured?

    PushSubscription.find_each do |subscription|
      new(subscription, now:).deliver if subscription.reminder_due?(now)
    end
  end

  def initialize(subscription, now: Time.current)
    @subscription = subscription
    @now = now
    @window = subscription.reminder_window(now)
  end

  def deliver
    return false unless claim

    WebPush.payload_send(
      message: payload.to_json,
      endpoint: @subscription.endpoint,
      p256dh: @subscription.p256dh_key,
      auth: @subscription.auth_key,
      vapid: self.class.vapid,
      ttl: (@window.end - @now).to_i,
      urgency: "normal"
    )
    true
  rescue WebPush::ExpiredSubscription, WebPush::InvalidSubscription
    @subscription.destroy
    false
  rescue StandardError => error
    Rails.logger.warn("Flattening reminder #{@subscription.id} failed: #{error.class}")
    release
    false
  end

  def payload
    MESSAGES.sample.merge(expires_at: (@window.end.to_f * 1000).to_i)
  end

  private

  # Atomically records today's delivery first, so concurrent or repeated runs never send it twice.
  def claim
    today = @window.begin.to_date
    PushSubscription
      .where(id: @subscription.id)
      .where("last_delivered_on IS NULL OR last_delivered_on < ?", today)
      .update_all(last_delivered_on: today, updated_at: @now) == 1
  end

  # Hands a failed delivery back to later runs, which may retry it until the window closes.
  def release
    PushSubscription
      .where(id: @subscription.id, last_delivered_on: @window.begin.to_date)
      .update_all(last_delivered_on: @subscription.last_delivered_on)
  end
end
