export const THEME_KEY = "wordspeltwrong.theme";
export const THEMES = ["light", "dark"];
export const THEME_COLORS = { light: "#6d28d9", dark: "#1a1530" };

// An explicit choice wins; otherwise follow the operating system.
export const resolveTheme = (stored, prefersDark) =>
  THEMES.includes(stored) ? stored : prefersDark ? "dark" : "light";

const availableStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const systemPrefersDark = () =>
  Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);

export const Theme = {
  stored() {
    try {
      return availableStorage()?.getItem(THEME_KEY) ?? null;
    } catch {
      return null;
    }
  },

  current() {
    return resolveTheme(this.stored(), systemPrefersDark());
  },

  apply(theme = this.current()) {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", THEME_COLORS[theme]);
    return theme;
  },

  choose(theme) {
    if (!THEMES.includes(theme)) return false;
    try {
      availableStorage()?.setItem(THEME_KEY, theme);
    } catch {
      // The choice still applies for this page view.
    }
    this.apply(theme);
    return true;
  },

  toggle() {
    return this.choose(this.current() === "dark" ? "light" : "dark");
  },

  // Re-applies when the OS setting or another tab changes, unless the visitor has chosen.
  watch(onChange) {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const refresh = () => {
      onChange(this.apply());
    };
    const onStorage = (event) => {
      if (event.key === null || event.key === THEME_KEY) refresh();
    };
    media?.addEventListener?.("change", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      media?.removeEventListener?.("change", refresh);
      window.removeEventListener("storage", onStorage);
    };
  },
};
