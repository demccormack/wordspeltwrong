import { VisitorStore } from "lib/visitor_store";
import { classifyPerformance, formatPerformance } from "lib/kpi";

// Pages other than the landing page only make sense once the visitor has been welcomed.
export function loadOnboardedVisitor() {
  const state = VisitorStore.load();
  if (state?.onboardingComplete) return state;
  window.location.replace("/");
  return null;
}

// Keep in step with the kpis routes.
export function indicatePath({ keyId, from } = {}) {
  const params = new URLSearchParams();
  if (keyId) params.set("key", keyId);
  if (from) params.set("from", from);
  const query = params.toString();
  return query ? `/kpis/new?${query}` : "/kpis/new";
}

export function latestDescription(latest) {
  if (!latest) return "";
  return `Latest: ${formatPerformance(latest.indication)} · ${classifyPerformance(latest.indication).name}`;
}

export function keyRow({ key, latest }, { from, canIndicate }) {
  const item = document.createElement("li");
  item.className =
    "flex items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 p-3";

  const copy = document.createElement("div");
  copy.className = "min-w-0";
  const name = document.createElement("p");
  name.className = "break-words font-semibold";
  name.textContent = key.name;
  const detail = document.createElement("p");
  detail.className = "text-sm text-slate-600";
  detail.textContent = latestDescription(latest);
  copy.append(name, detail);

  const action = document.createElement(canIndicate ? "a" : "button");
  action.className =
    "btn-secondary shrink-0 px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50";
  if (canIndicate) {
    action.href = indicatePath({ keyId: key.id, from });
  } else {
    action.type = "button";
    action.disabled = true;
  }
  action.append("Locate");
  const hidden = document.createElement("span");
  hidden.className = "sr-only";
  hidden.textContent = ` ${key.name}`;
  action.append(hidden);

  item.append(copy, action);
  return item;
}

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
