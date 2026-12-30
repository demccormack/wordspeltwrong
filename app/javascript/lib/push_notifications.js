export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    Boolean(vapidPublicKey())
  );
}

export function pushPermission() {
  return pushSupported() ? Notification.permission : "unsupported";
}

// Suggested after the first flattening, until the visitor decides either way.
export function pushPromptDue(state, permission = pushPermission()) {
  return (
    Boolean(state?.onboardingComplete) &&
    !state.preferences.pushPromptDismissed &&
    state.progress.flattenings.length >= 1 &&
    permission === "default"
  );
}

export function registrationKey(timeZone, endpoint) {
  return `${timeZone} ${endpoint}`.slice(0, 1200);
}

export function applicationServerKey(base64url) {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

function vapidPublicKey() {
  return document.querySelector('meta[name="vapid-public-key"]')?.content;
}

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

async function subscribe() {
  const registration = await navigator.serviceWorker.ready;
  return (
    (await registration.pushManager.getSubscription()) ||
    registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(vapidPublicKey()),
    })
  );
}

// Sends the subscription and time zone to the server, returning a key that identifies what was registered.
async function register(subscription) {
  const { endpoint, keys } = subscription.toJSON();
  const zone = timeZone();
  const response = await fetch("/push_subscriptions", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token":
        document.querySelector('meta[name="csrf-token"]')?.content || "",
    },
    body: JSON.stringify({
      push_subscription: {
        endpoint,
        p256dh_key: keys.p256dh,
        auth_key: keys.auth,
        time_zone: zone,
      },
    }),
  });
  if (!response.ok) throw new Error(`Registration failed: ${response.status}`);
  return registrationKey(zone, endpoint);
}

// Must be called from a user interaction, as browsers only ask for permission in response to one.
export async function enablePush() {
  if (!pushSupported()) return { permission: "unsupported" };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { permission };
  return { permission, registration: await register(await subscribe()) };
}

// Re-registers when the time zone or subscription has changed since the last registration.
export async function refreshPush(previousRegistration) {
  if (pushPermission() !== "granted") return null;
  const subscription = (await currentSubscription()) || (await subscribe());
  const zone = timeZone();
  if (registrationKey(zone, subscription.endpoint) === previousRegistration)
    return null;
  return register(subscription);
}
