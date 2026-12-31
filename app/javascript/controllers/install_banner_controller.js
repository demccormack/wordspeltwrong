import { Controller } from "@hotwired/stimulus";
import { VisitorStore } from "lib/visitor_store";
import {
  installAvailable,
  installPromptDue,
  isStandalone,
  needsManualInstall,
  onInstallChange,
  promptInstall,
} from "lib/install_prompt";
import { pushPromptDue } from "lib/push_notifications";

// Shows a strip above the header inviting the visitor to install the app, once any reminder suggestion is settled.
export default class extends Controller {
  static targets = ["message", "installButton"];

  connect() {
    this.stopListening = onInstallChange(() => this.render());
    this.render();
  }

  disconnect() {
    this.stopListening?.();
  }

  render() {
    const state = VisitorStore.load();
    const show =
      state &&
      installPromptDue(state) &&
      !pushPromptDue(state) &&
      !isStandalone() &&
      (installAvailable() || needsManualInstall());
    this.element.hidden = !show;
    if (!show) return;
    this.installButtonTarget.hidden = !installAvailable();
    this.messageTarget.textContent = installAvailable()
      ? "Flatness at your fingertips. Install the app to your home screen now."
      : "Flatness at your fingertips. Install the app to your home screen now: tap Share, then Add to Home Screen.";
  }

  async install() {
    if (await promptInstall()) this.dismiss();
    else this.render();
  }

  dismiss() {
    const state = VisitorStore.load();
    if (state) {
      state.preferences.installPromptDismissed = true;
      VisitorStore.save(state);
    }
    this.element.hidden = true;
    window.dispatchEvent(new CustomEvent("install-banner:dismissed"));
  }
}
