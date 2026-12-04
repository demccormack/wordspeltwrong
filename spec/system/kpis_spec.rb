require "rails_helper"

RSpec.describe "Key performance indications", type: :system do
  before { driven_by(:selenium, using: :headless_chrome) }

  def onboard
    visit root_path
    click_button "✨ Get started ✨"
    click_button "Continue anonymously"
    3.times { click_button "Continue →" }
    click_button "✨ Align me with the organisation ✨"
    expect(page).to have_content("Key Performances Indicated")
  end

  def stored_kpis
    page.evaluate_script("JSON.parse(localStorage.getItem('wordspeltwrong.visitor')).kpis")
  end

  def indicate(performance_keys: [], confidence: "Strategically confident")
    find("[role=slider]").send_keys(*performance_keys) if performance_keys.any?
    click_button "Confirm key performance"
    find("label", text: confidence).click
    click_button "Submit key performance indication"
  end

  it "walks through the full workflow and reflects the result everywhere" do
    onboard
    expect(page).to have_content("No keys have been identified yet.")
    expect(page).to have_content("3 of 3 key performance indications remaining today")
    expect(page).to have_no_content("Stakeholder alignment")
    expect(page).to have_no_content("Meetings avoided")

    click_link "Indicate your first key performance"
    expect(page).to have_css("h1", text: "What is key to your organisation?")
    expect(page).to have_content("Step 1 of 3")
    click_button "Identify key"
    expect(page).to have_content("Please identify a key to continue.")
    click_button "Synergy"
    expect(page).to have_field("Identify a new key", with: "Synergy")
    click_button "Identify key"

    expect(page).to have_css("h1", text: "To what extent is your key performing?")
    expect(page).to have_content("Step 2 of 3")
    expect(page).to have_css("[role=slider][aria-valuenow='100']")
    expect(page).to have_content("Approaching expectations")
    find("[role=slider]").send_keys(:page_up)
    expect(page).to have_css("[role=slider][aria-valuenow='110']")
    expect(page).to have_content("Meeting expectations")
    find("[role=slider]").send_keys(:end)
    expect(page).to have_content("Performing beyond recognition")
    find("[role=slider]").send_keys(:home)
    expect(page).to have_content("Performance not detected")

    click_button "Confirm key performance"
    expect(page).to have_css("h1", text: "How confident are you in your key performance indication?")
    click_button "Submit key performance indication"
    expect(page).to have_content("Please select a confidence level to continue.")
    click_button "Back"
    expect(page).to have_css("[role=slider][aria-valuenow='0']")
    click_button "Back"
    expect(page).to have_field("Identify a new key", with: "Synergy")
    expect(stored_kpis["indications"]).to eq([])
    click_button "Identify key"
    click_button "Confirm key performance"
    find("label", text: "As confident as sliced bread").click
    click_button "Submit key performance indication"

    expect(page).to have_css("h1", text: "Another key performance indicated!")
    expect(page).to have_content("+1 KPI")
    expect(page).to have_content("33% (1 of 3)")
    expect(page).to have_css("a.btn-primary", text: "Return to dashboard")
    expect(page).to have_css("a.btn-secondary", text: "Return to KPIs")
    kpis = stored_kpis
    expect(kpis["keys"].map { it["name"] }).to eq([ "Synergy" ])
    expect(kpis["indications"].first).to include("performance" => 0, "confidence" => 5, "classification" => "Performance not detected")

    click_link "Return to dashboard"
    expect(page).to have_content("Synergy")
    expect(page).to have_content("Latest: 0% · Performance not detected")
    expect(page).to have_content("2 of 3 key performance indications remaining today")
    expect(page).to have_css("[data-experience-target=kpiTotal]", text: "1")
    expect(page).to have_content("Welcome")

    click_link "View all KPIs"
    expect(page).to have_css("h1", text: "Key Performance Indications")
    expect(page).to have_content("Gain actionable insights into your key performance indication activity.")
    expect(page).to have_content("1 of 5")
    expect(page).to have_content("33%")
    expect(page).to have_content("As confident as sliced bread")
    expect(page).to have_content("Performance not detected")
  end

  it "bypasses key identification for an existing key and enforces the daily allowance" do
    onboard
    click_link "Indicate your first key performance"
    click_button "Forward momentum"
    click_button "Identify key"
    indicate
    click_link "Return to dashboard"

    click_link "Indicate key performance for Forward momentum"
    expect(page).to have_content("Step 1 of 2")
    expect(page).to have_css("h1", text: "To what extent is your key performing?")
    expect(page).to have_css("p", text: "Forward momentum")
    click_link "Cancel"
    expect(page).to have_css("[data-experience-target=kpiTotal]", text: "1")
    expect(stored_kpis["indications"].length).to eq(1)

    click_link "Indicate key performance for Forward momentum"
    indicate(performance_keys: [ :page_up ])
    expect(page).to have_content("+1 KPI")
    click_button "Indicate another key performance"
    expect(page).to have_css("h1", text: "What is key to your organisation?")
    expect(page).to have_css("[role=slider][aria-valuenow='100']", visible: :all)
    find("label", text: "Forward momentum").click
    click_button "Identify key"
    indicate
    expect(page).to have_content("+1 KPI")
    expect(page).to have_content("3 of 3")
    expect(page).to have_no_button("Indicate another key performance")

    click_link "Return to dashboard"
    expect(page).to have_css("[data-experience-target=kpiTotal]", text: "3")
    expect(page).to have_content("Peak KPI capacity achieved")
    expect(page).to have_button("Indicate key performance for Forward momentum", disabled: true)

    click_link "View all KPIs"
    expect(page).to have_content("100%")
    expect(page).to have_content("Peak KPI capacity achieved")
    expect(page).to have_css("a[aria-disabled=true]", text: "Indicate key performance")
    expect(page).to have_css("ol li", count: 3)

    visit new_kpi_path(from: "kpis")
    expect(page).to have_css("h1", text: "Peak KPI capacity achieved")
    expect(page).to have_css("a.btn-primary", text: "Return to KPIs")
    expect(stored_kpis["indications"].length).to eq(3)
  end

  it "limits identified keys to five while keeping existing keys usable" do
    onboard
    page.execute_script(<<~JS)
      const state = JSON.parse(localStorage.getItem('wordspeltwrong.visitor'));
      const names = ["One", "Two", "Three", "Four", "Five"];
      state.kpis.keys = names.map((name, index) => ({ id: `key-${index}`, name, createdAt: new Date().toISOString() }));
      state.kpis.indications = names.map((_, index) => ({
        id: `kpi-${index}`, keyId: `key-${index}`, performance: 100, classification: "Approaching expectations",
        confidence: 1, at: new Date(2026, 0, index + 1, 9).toISOString(), day: `2026-01-0${index + 1}`,
      }));
      localStorage.setItem('wordspeltwrong.visitor', JSON.stringify(state));
    JS
    visit kpis_path
    expect(page).to have_content("5 of 5")
    click_link "Indicate key performance", exact: true
    expect(page).to have_content("You have reached your maximum key identification capacity.")
    expect(page).to have_no_field("Identify a new key")
    click_button "Identify key"
    expect(page).to have_content("Please select one of your identified keys to continue.")
    find("label", text: "Three").click
    click_button "Identify key"
    indicate
    expect(page).to have_content("+1 KPI")
    expect(stored_kpis["keys"].length).to eq(5)
    expect(stored_kpis["indications"].length).to eq(6)
  end

  it "sends visitors who have not been welcomed back to the landing page" do
    visit kpis_path
    expect(page).to have_button("✨ Get started ✨")
    visit new_kpi_path
    expect(page).to have_button("✨ Get started ✨")
  end
end
