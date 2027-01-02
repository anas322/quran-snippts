/* =========================================================
 * Quran Snippets — the mushaf's recitation, shared part
 * The offscreen page plays (mushaf-player.js), so a recitation carries on
 * while the person browses. Pages ask background.js for changes with send()
 * and read what is happening from storage, under "qs_recite":
 *   { status: "off" | "loading" | "playing" | "paused" | "error",
 *     v, only, surah, ayah, reciter }
 * Used by background.js, mushaf.js, newtab.js and corner-player.js.
 * ========================================================= */

self.QS_recite = (function () {
  "use strict";

  const KEY = "qs_recite";
  const OFF = { status: "off", v: null, only: false };

  // act: "play" (with v, only) | "pause" | "resume" | "stop" | "next" | "prev"
  const send = (act, details) =>
    chrome.runtime.sendMessage({ type: "qs-recite", act, ...details });

  const isOn = ({ status }) => status === "playing" || status === "loading";
  const toggle = (state) => send(isOn(state) ? "pause" : "resume");

  const get = () =>
    new Promise((resolve) =>
      chrome.storage.local.get([KEY], (data) => resolve(data[KEY] || OFF)),
    );

  // Calls back now and after every change, from any page
  function watch(callback) {
    const tell = () => get().then(callback);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes[KEY]) tell();
    });
    return tell();
  }

  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const title = ({ surah, ayah }) => `سورة ${surah}، آية ${toAr(ayah)}`;
  const note = ({ status, reciter }) =>
    status === "error"
      ? "تعذّر التشغيل، أعد المحاولة"
      : status === "loading"
        ? "جاري التحميل…"
        : reciter;

  return { KEY, OFF, send, isOn, toggle, get, watch, title, note };
})();
