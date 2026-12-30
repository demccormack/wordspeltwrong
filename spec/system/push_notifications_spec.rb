require "rails_helper"

RSpec.describe "Daily flattening reminders", type: :system do
  let(:suggestion) { "Flatness requires consistency. Lock in your commitment by enabling push notifications." }

  before do
    driven_by(:selenium, using: :headless_chrome)
    Rails.configuration.x.vapid.public_key = WebPush.generate_key.public_key
  end

  after { Rails.configuration.x.vapid.public_key = nil }

  def onboard_and_flatten
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"
    expect(page).to have_content("One decisive action. A slightly more horizontal tomorrow.")
    expect(page).to have_no_content(suggestion)
    click_button "Flatten by 1%"
    click_button "Confirm"
  end

  def stored_preferences
    page.evaluate_script("JSON.parse(localStorage.getItem('wordspeltwrong.visitor')).preferences")
  end

  it "suggests reminders after the first flattening and registers a subscription with the local time zone" do
    attributes = push_subscription_attributes
    onboard_and_flatten
    expect(page).to have_content(suggestion)
    page.execute_script(<<~JS, attributes[:endpoint], attributes[:p256dh_key], attributes[:auth_key])
      const [endpoint, p256dh, auth] = arguments;
      Notification.requestPermission = async () => "granted";
      PushManager.prototype.getSubscription = async () => null;
      PushManager.prototype.subscribe = async () => ({ toJSON: () => ({ endpoint, keys: { p256dh, auth } }) });
    JS

    click_button "Enable notifications"

    expect(page).to have_content("Commitment locked in. Your daily flatness reminder will arrive at 12:15 pm.")
    subscription = PushSubscription.find_by!(endpoint: attributes[:endpoint])
    expect(subscription.time_zone).to eq(page.evaluate_script("Intl.DateTimeFormat().resolvedOptions().timeZone"))
    expect(stored_preferences).to include("pushPromptDismissed" => true, "pushRegistration" => "#{subscription.time_zone} #{subscription.endpoint}")
    click_button "Close"
    expect(page).to have_no_content("Commitment locked in")
    expect(page).to have_button("Flatten by 1%", disabled: true)
  end

  it "stays out of the way when dismissed" do
    onboard_and_flatten
    click_button "Not now"

    expect(page).to have_no_content(suggestion)
    expect(stored_preferences).to include("pushPromptDismissed" => true)
    expect(page).to have_content("1% Flatter")
    visit root_path
    expect(page).to have_content("Systemic change takes time.")
    expect(page).to have_no_content(suggestion)
  end

  it "stays out of the way when permission is denied" do
    onboard_and_flatten
    page.execute_script("Notification.requestPermission = async () => 'denied'")

    click_button "Enable notifications"

    expect(page).to have_no_content(suggestion)
    expect(PushSubscription.count).to eq(0)
    expect(page).to have_button("Flatten by 1%", disabled: true)
  end
end
