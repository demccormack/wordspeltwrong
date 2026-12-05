require "rails_helper"

RSpec.describe "Landing page", type: :system do
  before { driven_by(:selenium, using: :headless_chrome) }

  it "shows the brand and slogan" do
    visit root_path

    expect(page).to have_title("WordSpeltWrong | 1% flatter every day")
    expect(page).to have_css("header a[href='/'][aria-label='WordSpeltWrong']", exact_text: "wordspeltwrong")
    within("header") do
      expect(page).to have_css(".text-brand-700", exact_text: "wordspelt")
      expect(page).to have_css(".text-flat-500", exact_text: "wrong")
      expect(page).to have_no_content(".io")
    end
    expect(page).to have_content("1% flatter every day.")
    expect(page).to have_button("Celebrate again", count: 0)
    expect(page).to have_button("✨ Get started ✨")
    expect(page).to have_content("No account. No email.")
  end

  it "asks one question at a time and keeps the personalised profile in this browser" do
    visit root_path

    click_button "✨ Get started ✨"
    fill_in "Your preferred name", with: "Taylor"
    click_button "Continue to alignment"
    expect(page).to have_content("Taylor, we're so glad you're here.")
    expect(page).to have_field("How many years of experience do you have being yourself?", visible: true)
    expect(page).to have_field("Your relationship with innovation?", visible: false)
    select "6–10 years", from: "How many years of experience do you have being yourself?"
    click_button "Continue →"
    expect(page).to have_css("h1.text-3xl", text: "Thank you for trusting us, it means a lot.")
    expect(page).to have_field("Your relationship with innovation?", visible: true)
    expect(page).to have_field("Preferred level of organisational flatness?", visible: false)
    select "Innovation is a mindset (and a slide deck)", from: "Your relationship with innovation?"
    click_button "Continue →"
    expect(page).to have_css("h1.text-3xl", text: "We'll take it from here, together.")
    expect(page).to have_field("Preferred level of organisational flatness?", visible: true)
    select "Strategically pancake-adjacent", from: "Preferred level of organisational flatness?"
    click_button "Continue →"
    expect(page).to have_css("h1.text-3xl", text: "We love your commitment to a flatter future.")
    expect(page).to have_field("What is your favourite weather?", visible: true)
    select "Sunny with scattered stakeholders", from: "What is your favourite weather?"
    click_button "✨ Align me with the organisation ✨"
    expect(page).to have_content("Welcome, Taylor")
    expect(page).to have_content("Founding Stakeholder")
    expect(page).to have_content("Your progress is saved only in this browser")

    expect(page).to have_content("One decisive action. A slightly more horizontal tomorrow.")
    click_button "Flatten by 1%"
    click_button "Confirm"
    expect(page).to have_content("732.70 mPc")
    expect(page).to have_content("Systemic change takes time. Return tomorrow for your next opportunity.")
    expect(page).to have_content("+2.70 mPc")
    expect(page).to have_button("Flatten by 1%", disabled: true)
    expect(page).to have_content("Deliberate flattening")
    expect(page).to have_content("1% Flatter")
    click_button "My profile"
    expect(page).to have_content("Taylor")
    expect(page).to have_content("6–10 years")
    expect(page).to have_content("Director of Strategic Flatness")
    expect(page).to have_content("Your profile and achievements are stored on this device only.")
    expect(page).to have_button("Reset local progress")

    page.refresh
    expect(page).to have_content("Welcome, Taylor")
    expect(page).to have_content("732.70 mPc")
    expect(page).to have_button("Flatten by 1%", disabled: true)
    click_link "Learn about the science behind organisational flatness"
    expect(page).to have_content("The Science of Flatness")
    expect(page).to have_content("The Principle of Unbounded Dysfunction")
    click_link "Back to your organisation"
    click_button "My profile"
    click_button "Reset local progress"
    expect(page).to have_button("✨ Get started ✨")
    page.refresh
    expect(page).to have_button("✨ Get started ✨")
  end

  it "requires deliberate flattenings to be deliberately confirmed" do
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"
    page.execute_script("window.flattenedEvents = 0; document.addEventListener('experience:flattened', () => window.flattenedEvents += 1)")

    click_button "Flatten by 1%"
    expect(page).to have_button("Confirm")
    expect(page).to have_no_button("Flatten by 1%")
    expect(page).to have_content("730.00 mPc")
    expect(page).to have_no_content("1% Flatter")
    expect(page.evaluate_script("window.flattenedEvents")).to eq(0)
    expect(page.evaluate_script("JSON.parse(localStorage.getItem('wordspeltwrong.visitor')).progress.flattenings.length")).to eq(0)

    click_button "My profile"
    click_button "Back to dashboard"
    expect(page).to have_button("Flatten by 1%")
    click_button "Flatten by 1%"
    page.refresh
    expect(page).to have_button("Flatten by 1%")
    expect(page).to have_content("730.00 mPc")

    page.execute_script("window.flattenedEvents = 0; document.addEventListener('experience:flattened', () => window.flattenedEvents += 1)")
    click_button "Flatten by 1%"
    click_button "Confirm"
    expect(page).to have_content("732.70 mPc")
    expect(page).to have_button("Flatten by 1%", disabled: true)
    expect(page.evaluate_script("window.flattenedEvents")).to eq(1)
  end

  it "accounts for entropy on return and celebrates recovery from the bread domain" do
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"

    page.execute_script(<<~JS)
      const state = JSON.parse(localStorage.getItem('wordspeltwrong.visitor'));
      state.progress.establishedAt = new Date(Date.now() - 131 * 7 * 86400000).toISOString();
      localStorage.setItem('wordspeltwrong.visitor', JSON.stringify(state));
    JS
    page.refresh
    expect(page).to have_content("Ciabatta")
    expect(page).to have_content("131 events")
    expect(page).to have_content("Hierarchical Entropy")
    expect(page).to have_content("-7.29 mPc")
    click_button "Flatten by 1%"
    click_button "Confirm"
    expect(page).to have_content("American pancake")
    expect(page).to have_content("returned from the bread domain")
    page.refresh
    expect(page).to have_content("American pancake")
    expect(page).to have_button("Flatten by 1%", disabled: true)
    expect(page).to have_content("131 events", count: 1)
  end

  it "offers installation from the second deliberate flattening until dismissed" do
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"
    click_button "Flatten by 1%"
    click_button "Confirm"

    page.execute_script("window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))")
    expect(page).to have_no_button("Install")

    page.execute_script(<<~JS)
      const state = JSON.parse(localStorage.getItem('wordspeltwrong.visitor'));
      state.progress.flattenings.unshift({ at: '2020-01-01T12:00:00.000Z', day: '2020-01-01' });
      localStorage.setItem('wordspeltwrong.visitor', JSON.stringify(state));
    JS
    page.refresh
    page.execute_script("window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))")
    expect(page).to have_button("Install")

    click_button "Not now"
    expect(page).to have_no_button("Install")
    page.refresh
    page.execute_script("window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))")
    expect(page).to have_no_button("Install")
  end

  it "keeps progress and resets in sync across open tabs" do
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"

    other_tab = window_opened_by { page.execute_script("window.open('/')") }
    within_window other_tab do
      expect(page).to have_content("730.00 mPc")
      click_button "Flatten by 1%"
    click_button "Confirm"
      expect(page).to have_content("732.70 mPc")
    end
    expect(page).to have_content("732.70 mPc")
    expect(page).to have_button("Flatten by 1%", disabled: true)
    within_window other_tab do
      click_button "My profile"
      click_button "Reset local progress"
    end
    expect(page).to have_button("✨ Get started ✨")
  end

  it "continues when saved browser state is corrupt or from an older version" do
    visit root_path
    page.execute_script("localStorage.setItem('wordspeltwrong.visitor', '{broken')")
    page.refresh
    expect(page).to have_button("✨ Get started ✨")

    page.execute_script("localStorage.setItem('wordspeltwrong.visitor', JSON.stringify({ version: 0 }))")
    page.refresh
    expect(page).to have_button("✨ Get started ✨")
  end

  it "lets a visitor stay anonymous and skips optional personalisation" do
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    expect(page).to have_content("We're so glad you're here.")
    click_button "Continue →"
    expect(page).to have_css("h1.text-3xl", text: "Thank you for trusting us, it means a lot.")
    click_button "Continue →"
    click_button "Continue →"
    click_button "✨ Align me with the organisation ✨"

    expect(page).to have_content("Welcome, Stakeholder")
    within("article", text: "Organisational Flatness Index") do
      expect(page).to have_button("Flatten by 1%")
    end
    expect(page).to have_css("h2", text: "Recent strategic updates")
    expect(page).to have_no_css("h2", text: "Flatten the hierarchy")
    click_link "Crêpe Limit"
    expect(page).to have_content("The Science of Flatness")
    click_link "Back to your organisation"
    click_button "My profile"
    expect(page).to have_content("Anonymous Stakeholder")
    expect(page).to have_content("Not quantified")
    expect(page).to have_content("We’ll discover this together")
  end

  it "routes returning visitors straight to the dashboard without showing the landing page" do
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"

    page.refresh
    expect(page).to have_css("[data-experience-state='returning']")
    expect(page).to have_content("Welcome, Stakeholder")
    expect(page).to have_no_css("[data-preloader]", visible: :visible)
    expect(page).to have_no_button("✨ Get started ✨")
  end

  it "presents the landing page once initialised for new visitors" do
    visit root_path

    expect(page).to have_css("[data-experience-state='new']")
    expect(page).to have_button("✨ Get started ✨")
    expect(page).to have_no_css("[data-preloader]", visible: :visible)
  end

  it "still initialises when browser storage is inaccessible" do
    script = page.driver.browser.execute_cdp(
      "Page.addScriptToEvaluateOnNewDocument",
      source: "Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });"
    )
    visit root_path

    expect(page).to have_css("[data-experience-state='new']")
    expect(page).to have_button("✨ Get started ✨")
  ensure
    page.driver.browser.execute_cdp("Page.removeScriptToEvaluateOnNewDocument", identifier: script["identifier"]) if script
  end

  describe "dark mode" do
    it "follows the system setting until the visitor chooses" do
      page.driver.browser.execute_cdp("Emulation.setEmulatedMedia", features: [ { name: "prefers-color-scheme", value: "dark" } ])
      visit root_path
      expect(page).to have_css("html[data-theme='dark']")
      expect(page).to have_button("Switch to light mode")

      click_button "Switch to light mode"
      expect(page).to have_css("html[data-theme='light']")
      page.refresh
      expect(page).to have_css("html[data-theme='light']")
      expect(page).to have_button("Switch to dark mode")

      click_button "Switch to dark mode"
      expect(page).to have_css("html[data-theme='dark']")
    end

    it "uses light mode by default and keeps the choice" do
      page.driver.browser.execute_cdp("Emulation.setEmulatedMedia", features: [ { name: "prefers-color-scheme", value: "light" } ])
      visit root_path
      expect(page).to have_css("html[data-theme='light']")

      click_button "Switch to dark mode"
      page.refresh
      expect(page).to have_css("html[data-theme='dark']")
    end
  end
end
