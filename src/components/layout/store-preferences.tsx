"use client";

import { Moon, Sun } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { LANG_KEY, THEME_KEY, type Lang, type Theme } from "@/lib/preferences";
import { translate } from "@/lib/store-copy";
import { cn } from "@/lib/utils";

type Prefs = { theme: Theme; lang: Lang };

/*
  Nilai dibaca dari atribut <html> yang sudah di-set inline script
  sebelum hidrasi. Pakai useSyncExternalStore (pola yang sama dengan
  CartProvider) supaya render server = default (id/light) dan render
  klien langsung mengambil pilihan tersimpan — tanpa mismatch SSR.
*/

const SERVER_PREFS: Prefs = { theme: "light", lang: "id" };

let clientPrefs: Prefs = SERVER_PREFS;
let loaded = false;
const listeners = new Set<() => void>();

function readPrefs(): Prefs {
  const root = document.documentElement;
  return {
    theme: root.dataset.theme === "dark" ? "dark" : "light",
    lang: root.dataset.lang === "en" ? "en" : "id",
  };
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  clientPrefs = readPrefs();
}

function subscribe(listener: () => void) {
  ensureLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  ensureLoaded();
  return clientPrefs;
}

function getServerSnapshot() {
  return SERVER_PREFS;
}

function commit(next: Prefs) {
  clientPrefs = next;
  const root = document.documentElement;
  root.dataset.theme = next.theme;
  root.dataset.lang = next.lang;
  root.lang = next.lang;
  try {
    localStorage.setItem(THEME_KEY, next.theme);
    localStorage.setItem(LANG_KEY, next.lang);
  } catch {
    // localStorage penuh/diblokir: pilihan tetap berlaku selama sesi.
  }
  for (const listener of listeners) listener();
}

type PrefsContextValue = Prefs & {
  setTheme: (theme: Theme) => void;
  setLang: (lang: Lang) => void;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function StorePreferencesProvider({ children }: { children: ReactNode }) {
  const prefs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setTheme = useCallback((theme: Theme) => {
    commit({ ...getSnapshot(), theme });
  }, []);

  const setLang = useCallback((lang: Lang) => {
    commit({ ...getSnapshot(), lang });
  }, []);

  const value = useMemo(
    () => ({ ...prefs, setTheme, setLang }),
    [prefs, setTheme, setLang],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function useStorePrefs() {
  const context = useContext(PrefsContext);
  if (!context) {
    throw new Error("useStorePrefs harus dipakai di dalam <StorePreferencesProvider>.");
  }
  return context;
}

export function useStoreCopy() {
  const { lang } = useStorePrefs();
  return (id: string, vars?: Record<string, string | number>) => translate(lang, id, vars);
}

export function StoreText({ id, vars }: { id: string; vars?: Record<string, string | number> }) {
  return useStoreCopy()(id, vars);
}

/** Saklar gelap/terang. Ikon berubah, label bahasa tetap jelas. */
export function ThemeToggle({ className, langOverride }: { className?: string; langOverride?: Lang }) {
  const { theme, setTheme, lang } = useStorePrefs();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={translate(langOverride ?? lang, "theme.toggle")}
      aria-pressed={isDark}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-md text-ink transition-colors hover:bg-muted",
        className,
      )}
    >
      {isDark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}

/** Saklar ID / EN. Segmented, ringkas, tanpa berpindah halaman. */
export function LangToggle({ className }: { className?: string }) {
  const { lang, setLang } = useStorePrefs();

  return (
    <div
      role="group"
      aria-label={translate(lang, "lang.label")}
      className={cn(
        "inline-flex items-center rounded-full border border-border p-0.5 text-xs font-semibold",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setLang("id")}
        aria-pressed={lang === "id"}
        className={cn(
          "min-h-9 rounded-full px-2 py-1 transition-colors",
          lang === "id" ? "bg-primary text-on-primary" : "text-muted-foreground hover:text-ink",
        )}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={cn(
          "min-h-9 rounded-full px-2 py-1 transition-colors",
          lang === "en" ? "bg-primary text-on-primary" : "text-muted-foreground hover:text-ink",
        )}
      >
        EN
      </button>
    </div>
  );
}
