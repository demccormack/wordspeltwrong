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
  end

  it "links to an installable web app manifest" do
    get root_path
    expect(response.body).to include('rel="manifest"')

    get pwa_manifest_path(format: :json)
    manifest = response.parsed_body
    expect(response).to have_http_status(:ok)
    expect(manifest).to include("name" => "wordspeltwrong.io", "display" => "standalone", "start_url" => "/")
  end

  it "serves a service worker with a fetch handler" do
    get pwa_service_worker_path

    expect(response).to have_http_status(:ok)
    expect(response.body).to include('addEventListener("fetch"')
  end
end
