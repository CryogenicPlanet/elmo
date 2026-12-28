import { useSyncExternalStore } from "react";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** Runs in the document head, so the page never paints in the wrong theme, and keeps following the system and other tabs. */
export const THEME_SCRIPT = `(() => {
	const system = matchMedia("(prefers-color-scheme: dark)");
	const apply = () => {
		let theme = null;
		try { theme = localStorage.getItem("theme"); } catch {}
		document.documentElement.classList.toggle("dark", theme === "dark" || (theme !== "light" && system.matches));
	};
	apply();
	system.addEventListener("change", apply);
	addEventListener("storage", apply);
})()`;

export function setTheme(theme: Theme) {
	if (theme === "system") localStorage.removeItem("theme");
	else localStorage.setItem("theme", theme);
	// Browsers only send this to other tabs.
	window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
}

function onThemeChange(notify: () => void) {
	window.addEventListener("storage", notify);
	return () => window.removeEventListener("storage", notify);
}

function readTheme(): Theme {
	const stored = localStorage.getItem("theme");
	return stored === "light" || stored === "dark" ? stored : "system";
}

export function useTheme(): Theme {
	return useSyncExternalStore(onThemeChange, readTheme, () => "system");
}

function onDarkChange(notify: () => void) {
	const observer = new MutationObserver(notify);
	observer.observe(document.documentElement, { attributeFilter: ["class"] });
	return () => observer.disconnect();
}

/** Null while server rendering, where the visitor's theme isn't known. */
export function useIsDark(): boolean | null {
	return useSyncExternalStore(
		onDarkChange,
		() => document.documentElement.classList.contains("dark"),
		() => null,
	);
}
