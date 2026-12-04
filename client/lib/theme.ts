export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "theme";

export function getThemePreference(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") {
    return stored;
  }
  return "system";
}

function systemPrefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function isDarkModeActive(): boolean {
  return document.documentElement.classList.contains("dark");
}

export function applyTheme(preference: ThemePreference): void {
  const html = document.documentElement;
  localStorage.setItem(STORAGE_KEY, preference);

  if (preference === "dark") {
    html.classList.add("dark");
  } else if (preference === "light") {
    html.classList.remove("dark");
  } else if (systemPrefersDark()) {
    html.classList.add("dark");
  } else {
    html.classList.remove("dark");
  }
}

export function toggleTheme(): ThemePreference {
  const next: ThemePreference = isDarkModeActive() ? "light" : "dark";
  applyTheme(next);
  return next;
}

export function watchSystemTheme(onChange: () => void): () => void {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => {
    if (getThemePreference() === "system") {
      applyTheme("system");
      onChange();
    }
  };
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}
