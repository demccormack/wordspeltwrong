Rails.application.routes.draw do
  # Health check for load balancers and uptime monitors.
  get "up" => "rails/health#show", as: :rails_health_check

  # PWA: the manifest and service worker make the site installable.
  get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker, defaults: { format: :js }

  root "pages#home"
  get "kpis", to: "pages#kpis", as: :kpis
  get "kpis/new", to: "pages#new_kpi", as: :new_kpi
  get "science-of-flatness", to: "pages#science_of_flatness", as: :science_of_flatness
  resources :push_subscriptions, only: :create

  # Canonical, host-independent source code URL. Temporary, so the repository can move without breaking links.
  get "source", to: redirect("https://github.com/demccormack/wordspeltwrong", status: 302), as: :source
end
