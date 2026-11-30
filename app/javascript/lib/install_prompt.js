export const FLATTENINGS_BEFORE_PROMPT = 2;

// Flattenings are limited to one per day, so two means the visitor has returned.
export function installPromptDue(state) {
  return (
    state.onboardingComplete &&
    !state.preferences.installPromptDismissed &&
    state.progress.flattenings.length >= FLATTENINGS_BEFORE_PROMPT
  );
}

export function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

// iOS Safari has no install prompt API, so visitors must be told how to install manually.
export function needsManualInstall() {
  const { userAgent, platform, maxTouchPoints } = window.navigator;
  return (
    /iPhone|iPad|iPod/.test(userAgent) ||
    (platform === "MacIntel" && maxTouchPoints > 1)
  );
}

let deferredPrompt = null;

export function installAvailable() {
  return deferredPrompt !== null;
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  return outcome === "accepted";
}

const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

// Captured at import time because the browser may fire this before any controller connects.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

export function onInstallChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker").catch(() => {});
  });
}
