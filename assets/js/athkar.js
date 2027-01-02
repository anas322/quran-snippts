/* =========================================================
 * Quran Snippets — athkar, shared part
 * Which set belongs to this moment, today's progress, and the reminders.
 * Everything lives in storage, so the new tab, the icon panel, the side
 * panel and websites always agree.
 * Used by background.js and every page. The texts are in data/athkar.js
 * and the reader is athkar-reader.js; websites load neither.
 * ========================================================= */

self.QS_athkar = (function () {
  "use strict";

  const KEY = "qs_athkar"; // settings
  const LOG_KEY = "qs_athkar_log"; // today: { day, prayer, counts: { set: { id: n } } }
  const DAYS_KEY = "qs_athkar_days"; // finished: { "2027-01-02": ["morning", …] }
  const TIMES_KEY = "qs_prayer_times"; // latest timings, saved by background.js
  const ACTIVE_KEY = "qs_athkar_active"; // a reminder waiting to be seen
  const REMINDED_KEY = "qs_athkar_reminded"; // { set: day }
  const OPEN_KEY = "qs_athkar_open"; // asks the side panel to open a set

  const SETS = {
    morning: { name: "أذكار الصباح", tab: "الصباح" },
    evening: { name: "أذكار المساء", tab: "المساء" },
    prayer: { name: "أذكار بعد الصلاة", tab: "بعد الصلاة" },
    sleep: { name: "أذكار النوم", tab: "النوم" },
  };
  const PRAYERS = {
    Fajr: "الفجر",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء",
  };

  const DEFAULTS = {
    enabled: true, // the whole feature
    length: "full", // "full" | "short"
    size: 2, // text size, 1 to 3
    autoNext: true,
    virtues: true,
    sound: false,
    remindMorning: true,
    morningAfter: 30, // minutes after Fajr
    remindEvening: true,
    eveningAfter: 30, // minutes after Asr
    remindSleep: true,
    sleepAt: "22:30",
    afterPrayer: true, // offered when "صليت" is pressed
  };

  // ---- Storage -----------------------------------------------------------
  const read = (keys) =>
    new Promise((resolve) => chrome.storage.local.get(keys, resolve));
  const write = (data) =>
    new Promise((resolve) => chrome.storage.local.set(data, resolve));

  // For the journey (see journey.js): only background.js keeps the score
  const did = (action, details) => {
    try {
      chrome.runtime.sendMessage({ type: "qs-did", action, ...details }).catch(() => {});
    } catch {}
  };

  // ---- Time --------------------------------------------------------------
  // Used until the real times have loaded once
  const USUAL = { Fajr: "05:00", Dhuhr: "12:00", Asr: "15:30", Maghrib: "18:00", Isha: "19:30" };
  const DAY = 24 * 60;
  const minutes = (hhmm) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };

  // The day runs from Fajr to Fajr, so athkar said after midnight still
  // belong to the evening before. -> { day, min, at: { Fajr: 290, … } }
  function clock(timings, date = new Date()) {
    const at = {};
    let last = -1;
    for (const key of Object.keys(PRAYERS)) {
      let min = minutes(timings?.[key]) ?? minutes(USUAL[key]);
      if (min < last) min += DAY; // Isha after midnight in northern summers
      at[key] = last = min;
    }
    let min = date.getHours() * 60 + date.getMinutes();
    const start = new Date(date);
    if (min < at.Fajr) {
      min += DAY;
      start.setDate(start.getDate() - 1);
    }
    return { day: start.toLocaleDateString("en-CA"), min, at };
  }

  const lastPrayer = ({ min, at }) =>
    Object.keys(PRAYERS).findLast((key) => at[key] <= min) || "Isha";

  // The set that belongs to this moment
  function setFor({ min, at }) {
    if (min < at.Dhuhr) return "morning";
    if (min < at.Asr) return "prayer";
    return min < at.Isha ? "evening" : "sleep";
  }

  // When each reminder may appear: from … until
  function windows(settings, { at }) {
    let sleep = minutes(settings.sleepAt) ?? minutes(DEFAULTS.sleepAt);
    if (sleep < at.Fajr) sleep += DAY;
    const list = [];
    if (settings.remindMorning)
      list.push({ set: "morning", from: at.Fajr + settings.morningAfter, until: at.Dhuhr });
    if (settings.remindEvening)
      list.push({ set: "evening", from: at.Asr + settings.eveningAfter, until: at.Isha });
    if (settings.remindSleep)
      list.push({ set: "sleep", from: sleep, until: Math.min(sleep + 240, at.Fajr + DAY) });
    return list;
  }

  // ---- State -------------------------------------------------------------
  async function get() {
    const data = await read([KEY, LOG_KEY, DAYS_KEY, TIMES_KEY]);
    const now = clock(data[TIMES_KEY]);
    const prayer = lastPrayer(now);
    const saved = data[LOG_KEY] || {};
    const sameDay = saved.day === now.day;
    const counts = sameDay ? { ...saved.counts } : {};
    // The after-prayer set starts again after every prayer
    if (saved.prayer !== prayer) delete counts.prayer;
    return {
      settings: { ...DEFAULTS, ...(data[KEY] || {}) },
      log: { day: now.day, prayer, counts },
      days: data[DAYS_KEY] || {},
      current: setFor(now),
      now,
    };
  }

  // One change at a time, so quick changes don't overwrite each other
  let queue = Promise.resolve();
  const inTurn = (job) => (queue = queue.then(job, job));

  const set = (patch) =>
    inTurn(async () => {
      const { settings } = await get();
      await write({ [KEY]: { ...settings, ...patch } });
    });

  const saveCount = (name, id, count) =>
    inTurn(async () => {
      const { log } = await get();
      const counts = { ...log.counts, [name]: { ...log.counts[name], [id]: count } };
      await write({ [LOG_KEY]: { ...log, counts } });
    });

  const restart = (name) =>
    inTurn(async () => {
      const { log } = await get();
      const counts = { ...log.counts };
      delete counts[name];
      await write({ [LOG_KEY]: { ...log, counts } });
    });

  const finish = (name) =>
    inTurn(async () => {
      const { log, days } = await get();
      const done = new Set(days[log.day]).add(name);
      const all = { ...days, [log.day]: [...done] };
      for (const old of Object.keys(all).sort().slice(0, -60)) delete all[old];
      await write({ [DAYS_KEY]: all });
      await clearReminder(name);
      did(...(name === "prayer" ? ["after", { key: log.prayer }] : ["athkar", { key: name, set: name }]));
    });

  // Calls back now and after every change, from any page
  function watch(callback) {
    const tell = () => get().then(callback);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if ([KEY, LOG_KEY, DAYS_KEY, TIMES_KEY].some((key) => changes[key]))
        tell();
    });
    return tell();
  }

  // ---- Reminders ---------------------------------------------------------
  // background.js: puts up a reminder that is due, and says when to look
  // again (ms since epoch). Works out the window instead of trusting one
  // exact alarm, so a closed browser or a sleeping computer only delays it.
  async function checkReminders() {
    const { settings, log, days, now } = await get();
    const data = await read([REMINDED_KEY, ACTIVE_KEY]);
    const reminded = { ...data[REMINDED_KEY] };
    const list = settings.enabled ? windows(settings, now) : [];
    const at = (min) => Date.now() + (min - now.min) * 60000;
    const open = list.filter((w) => w.from <= now.min && now.min < w.until);

    // Turned off or finished meanwhile
    const waiting = data[ACTIVE_KEY];
    if (waiting && waiting.set !== "prayer" && !open.some((w) => w.set === waiting.set))
      await clearReminder(waiting.set);

    for (const w of open) {
      if (reminded[w.set] === log.day || days[log.day]?.includes(w.set)) continue;
      reminded[w.set] = log.day;
      await write({
        [REMINDED_KEY]: reminded,
        [ACTIVE_KEY]: { set: w.set, until: at(w.until) },
      });
    }
    const next = list.flatMap((w) => [w.from, w.from + DAY]).filter((m) => m > now.min);
    return next.length ? at(Math.min(...next)) : null;
  }

  async function clearReminder(name) {
    const waiting = (await read([ACTIVE_KEY]))[ACTIVE_KEY];
    if (waiting && (!name || waiting.set === name))
      await new Promise((done) => chrome.storage.local.remove([ACTIVE_KEY], done));
  }

  // Pages: shows the waiting reminder on the page the person is looking at.
  // show(set, ms) puts it on screen; hide() takes it away.
  const ON_SCREEN = 20000;
  function watchReminder(show, hide) {
    async function look() {
      if (document.visibilityState !== "visible") return;
      const waiting = (await read([ACTIVE_KEY]))[ACTIVE_KEY];
      if (!waiting || waiting.until < Date.now()) return;
      if (!waiting.shownAt) {
        waiting.shownAt = Date.now();
        await write({ [ACTIVE_KEY]: waiting });
      }
      // Opening another page carries on with the time that is left
      const left = waiting.shownAt + ON_SCREEN - Date.now();
      if (left > 1000) show(waiting.set, left);
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes[ACTIVE_KEY]) return;
      if (changes[ACTIVE_KEY].newValue) look();
      else hide();
    });
    document.addEventListener("visibilitychange", look);
    look();
  }

  // Pages with popups: shows the reminders, and returns what to call when the
  // person says they have prayed. onStart(set) opens the reader.
  function offer(onStart, options) {
    const show = async (name, ms) => {
      const { log } = await get();
      QS_arch.showAthkar(
        name === "prayer" ? `أذكار بعد صلاة ${PRAYERS[log.prayer]}` : `حان وقت ${SETS[name].name}`,
        {
          ...options,
          duration: ms,
          onStart: () => onStart(name),
          onClose: () => clearReminder(name),
        },
      );
    };
    watchReminder(show, () => QS_arch.hideAthkar());
    return async () => {
      const { settings } = await get();
      if (settings.enabled && settings.afterPrayer) show("prayer", 15000);
    };
  }

  // Websites: the click lets background.js open the side panel
  function openFromSite(name) {
    try {
      chrome.runtime.sendMessage({ type: "qs-athkar-open", set: name }, () => {
        void chrome.runtime.lastError;
      });
    } catch {}
  }

  return {
    KEY, TIMES_KEY, ACTIVE_KEY, OPEN_KEY, DEFAULTS, SETS, PRAYERS,
    clock, setFor, windows, get, set, saveCount, restart, finish, watch,
    checkReminders, clearReminder, offer, openFromSite,
  };
})();
