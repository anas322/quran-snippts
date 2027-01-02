/* =========================================================
 * Quran Snippets — Quran radio, shared part
 * The person's choices live in storage under "qs_radio". Every page only
 * reads and writes them; background.js follows them and the offscreen page
 * plays, so the radio carries on whatever happens to the tabs.
 * Used by background.js, newtab.js, popup.js and corner-player.js.
 * ========================================================= */

self.QS_radio = (function () {
  "use strict";

  const KEY = "qs_radio";
  const STATE_KEY = "qs_radio_state";

  const QURANGO = "https://backup.qurango.net/radio/";
  const STATIONS = [
    { id: "cairo", name: "إذاعة القرآن الكريم من القاهرة", url: "https://stream.radiojar.com/8s5u5tpdtwzuv" },
    { id: "saudi", name: "إذاعة القرآن الكريم السعودية", url: "https://stream.radiojar.com/0tpy1h0kxtzuv" },
    { id: "mix", name: "تلاوات لمختلف القراء", url: QURANGO + "mix" },
    { id: "salma", name: "تلاوات خاشعة", url: QURANGO + "salma" },
    { id: "shatri", name: "أبو بكر الشاطري", url: QURANGO + "shaik_abu_bakr_al_shatri" },
    { id: "afasi", name: "مشاري العفاسي", url: QURANGO + "mishary_alafasi" },
    { id: "minshawi", name: "محمد صديق المنشاوي", url: QURANGO + "mohammed_siddiq_alminshawi" },
    { id: "husary", name: "محمود خليل الحصري", url: QURANGO + "mahmoud_khalil_alhussary" },
    { id: "abdulbasit", name: "عبد الباسط عبد الصمد", url: QURANGO + "abdulbasit_abdulsamad" },
    { id: "maher", name: "ماهر المعيقلي", url: QURANGO + "maher" },
    { id: "sudais", name: "عبد الرحمن السديس", url: QURANGO + "abdulrahman_alsudaes" },
  ];

  const DEFAULTS = {
    enabled: true, // the whole feature
    on: false, // true = keep playing until told to stop
    station: "cairo",
    volume: 0.8,
    showOnSites: false, // the small button on websites
    tucked: false, // the small player is folded into the screen edge
  };

  const station = (r) => STATIONS.find((s) => s.id === r.station) || STATIONS[0];

  // -> { radio, state }
  const get = () =>
    new Promise((resolve) =>
      chrome.storage.local.get([KEY, STATE_KEY], (data) =>
        resolve({
          radio: { ...DEFAULTS, ...(data[KEY] || {}) },
          state: data[STATE_KEY] || "off",
        }),
      ),
    );

  // One change at a time, so quick changes don't overwrite each other
  let queue = Promise.resolve();
  function set(patch) {
    queue = queue.then(async () => {
      const { radio } = await get();
      const next = { ...radio, ...patch };
      if (!next.enabled) next.on = false; // turning it off also stops it
      await new Promise((done) => chrome.storage.local.set({ [KEY]: next }, done));
    });
    return queue;
  }

  const toggle = () => get().then(({ radio }) => set({ on: !radio.on }));

  // Calls back now and after every change, from any page
  function watch(callback) {
    const tell = () => get().then(({ radio, state }) => callback(radio, state));
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && (changes[KEY] || changes[STATE_KEY])) tell();
    });
    return tell();
  }

  function statusText(radio, state) {
    if (!radio.on) return "متوقفة";
    if (state === "playing") return "تعمل الآن";
    if (state === "offline") return "لا يوجد اتصال، ستعود تلقائيًا";
    if (state === "retrying") return "انقطع البث، نعيد المحاولة…";
    return "جاري الاتصال…";
  }

  // A page's own recitation quiets the radio while it plays. The open
  // connection is the signal, so closing the tab brings the radio back.
  function quietDuring(audio) {
    let port = null;
    const release = () => {
      port?.disconnect();
      port = null;
    };
    audio.addEventListener("play", () => {
      if (port) return;
      try {
        port = chrome.runtime.connect({ name: "qs-radio-quiet" });
        port.onDisconnect.addListener(() => {
          void chrome.runtime.lastError; // the radio isn't running
          port = null;
        });
      } catch {}
    });
    audio.addEventListener("pause", release);
    audio.addEventListener("ended", release);
    audio.addEventListener("emptied", release);
  }

  return { KEY, STATE_KEY, STATIONS, station, get, set, toggle, watch, statusText, quietDuring };
})();
