/* Preferensi tampilan (tema + bahasa) milik browser, bukan server.
   Nilai disimpan di localStorage dan dibaca sebelum hidrasi lewat
   inline script di root layout supaya tidak ada flash. */

export const THEME_KEY = "karsa-theme";
export const LANG_KEY = "karsa-lang";

export type Theme = "light" | "dark";
export type Lang = "id" | "en";

/** Script kecil yang jalan sebelum hidrasi: set `data-theme` + `lang`
    di <html> berdasarkan pilihan tersimpan. Tanpa ini, dark mode
    berkedip terang dulu saat reload. */
export const PREFERENCES_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${THEME_KEY}")==="dark"?"dark":"light";var l=localStorage.getItem("${LANG_KEY}")==="en"?"en":"id";d.dataset.theme=t;d.dataset.lang=l;d.lang=l;}catch(e){}})();`;
