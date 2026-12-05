require "rails_helper"

RSpec.describe "Pages", type: :request do
  it "serves the landing page" do
    get root_path

    expect(response).to have_http_status(:ok)
    expect(response.body).to include("1% flatter")
    expect(response.body).to include("Continue anonymously")
    expect(response.body).to include("Your progress is saved only in this browser")
    expect(response.body).to include("Reset local progress")
  end

  it "uses the product name in browser, application and social sharing metadata" do
    get root_path

    expect(response.body).to include(
      "<title>WordSpeltWrong | 1% flatter every day</title>",
      '<meta name="application-name" content="WordSpeltWrong">',
      '<meta name="apple-mobile-web-app-title" content="SpeltWrong">',
      '<meta property="og:site_name" content="WordSpeltWrong">',
      '<meta property="og:title" content="WordSpeltWrong | 1% flatter every day">',
      '<meta property="og:image" content="http://www.example.com/icon-512.png">'
    )
    expect(response.body).not_to include("wordspeltwrong.io")
  end

  it "serves the preloader and starts in the initialising state" do
    get root_path

    expect(response.body).to include('data-experience-state="initialising"', "data-preloader")
    expect(response.body).to match(/Approaching readiness…|Converging on operationality…|Establishing sufficient alignment…|Reducing residual unreadiness…|Asymptotically approaching availability…/)
    expect(response.body).to include("/icon.svg")
  end

  it "serves the science of flatness" do
    get science_of_flatness_path

    expect(response).to have_http_status(:ok)
    expect(response.body).to include("The Science of Flatness", "Hierarchical Entropy", "Subpancake territory", "McCormack's Law of Asymptotic Flattening", "Performative Relational Morphology", "Organisational Flattening Theory")
    expect(response.body).to include(%(href="#{source_path}"))
  end

  it "serves the KPIs page" do
    get kpis_path

    expect(response).to have_http_status(:ok)
    expect(response.body).to include("Key Performance Indications", "Indicate key performance", "Key performance indication history")
  end

  it "serves the key performance indication workflow with the origin's return action prominent" do
    get new_kpi_path(from: "dashboard")

    expect(response).to have_http_status(:ok)
    expect(response.body).to include("What is key to your organisation?", "To what extent is your key performing?", "How confident are you in your key performance indication?", "Another key performance indicated!")
    expect(response.body).to match(/class="btn-primary"[^>]*>Return to dashboard/)
    expect(response.body).to match(/class="btn-secondary"[^>]*>Return to KPIs/)

    get new_kpi_path(from: "elsewhere")
    expect(response.body).to match(/class="btn-primary"[^>]*>Return to KPIs/)
  end

  it "temporarily redirects the canonical source code URL to the repository" do
    get "/source"

    expect(response).to have_http_status(:found)
    expect(response).to redirect_to("https://github.com/demccormack/wordspeltwrong")
  end

  it "links to an installable web app manifest" do
    get root_path
    expect(response.body).to include('rel="manifest"')

    get pwa_manifest_path(format: :json)
    manifest = response.parsed_body
    expect(response).to have_http_status(:ok)
    expect(manifest).to include("name" => "WordSpeltWrong", "short_name" => "SpeltWrong", "display" => "standalone", "start_url" => "/")
  end

  it "serves a service worker with a fetch handler" do
    get pwa_service_worker_path

    expect(response).to have_http_status(:ok)
    expect(response.body).to include('addEventListener("fetch"')
  end
end
