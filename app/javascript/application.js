// Configure your import map in config/importmap.rb. Read more: https://github.com/rails/importmap-rails
import "@hotwired/turbo-rails";
import "controllers";
import { registerServiceWorker } from "lib/install_prompt";
import { trackNavigation } from "lib/navigation";

registerServiceWorker();
trackNavigation();
