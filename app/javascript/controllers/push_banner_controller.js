import { Controller } from "@hotwired/stimulus";
import { VisitorStore } from "lib/visitor_store";
import { enablePush, pushPromptDue, refreshPush } from "lib/push_notifications";

let refreshed = false;

// Shows a strip above the header inviting the visitor to enable daily flattening reminders.
export default class extends Controller {
  static targets = ["message", "enableButton", "dismissButton"];

  connect() {
    this.render();
    if (!refreshed) {
      refreshed = true;
      this.refresh();
    }
  }

  render() {
    if (this.busy || this.finished) return;
    this.element.hidden = !pushPromptDue(VisitorStore.load());
  }

  async enable() {
    this.busy = true;
    this.enableButtonTarget.disabled = true;
    try {
      const { permission, registration } = await enablePush();
      if (permission !== "granted") {
        this.dismiss();
        return;
      }
      this.savePreferences({
        pushPromptDismissed: true,
        pushRegistration: registration,
      });
      this.finish(
        "Commitment locked in. Your daily flatness reminder will arrive at 12:15 pm.",
      );
    } catch (error) {
      console.error("Enabling push notifications failed", error);
      this.finish(
        "Your commitment could not be locked in just now. We’ll try again on your next visit.",
      );
    } finally {
      this.busy = false;
    }
  }

  dismiss() {
    this.savePreferences({ pushPromptDismissed: true });
    this.element.hidden = true;
  }

  finish(message) {
    this.finished = true;
    this.messageTarget.textContent = message;
    this.enableButtonTarget.hidden = true;
    this.dismissButtonTarget.textContent = "Close";
  }

  async refresh() {
    const state = VisitorStore.load();
    if (!state?.onboardingComplete) return;
    try {
      const registration = await refreshPush(
        state.preferences.pushRegistration,
      );
      if (registration)
        this.savePreferences({ pushRegistration: registration });
    } catch {
      // Reminders are a bonus; the next visit will try again.
    }
  }

  savePreferences(preferences) {
    const state = VisitorStore.load();
    if (state) {
      Object.assign(state.preferences, preferences);
      VisitorStore.save(state);
    }
    window.dispatchEvent(new CustomEvent("push-banner:updated"));
  }
}
