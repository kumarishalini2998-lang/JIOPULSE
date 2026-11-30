import { createContext, useContext, useEffect, useState } from "react";

const KEY = "base44.prefs.v1";

const DEFAULTS = {
  theme: "dark",
  includeDemo: false,
  locationEnabled: false,
  notifyIssues: false,
  notifyWeekly: false,
  coarseOnly: true,
};

const PrefsContext = createContext(null);

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULTS);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && typeof saved === "object" && !Array.isArray(saved)) {
          setPrefs({ ...DEFAULTS, ...saved });
        }
      }
    } catch {
      /* Storage may be disabled or contain invalid JSON. */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    try {
      if (ready) window.localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
    const root = document.documentElement;
    root.classList.toggle("light", prefs.theme === "light");
  }, [prefs, ready]);

  const update = (patch) => setPrefs((prev) => ({ ...prev, ...patch }));

  return <PrefsContext.Provider value={{ prefs, update }}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}