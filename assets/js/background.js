/* =========================================================
 * Quran Snippets — background service worker
 * Schedules chrome.alarms for the 5 daily prayers, then on
 * each alarm shows a browser notification and plays the
 * adhan (azan) via an offscreen document (MV3 requirement).
 * ========================================================= */

// MV3 service workers: importScripts() must be called synchronously at the
// top level — it cannot be called from inside an async function. Load the
// offline verse key list here so seedOfflineVerses() can read it later.
// Path is relative to THIS file (assets/js/background.js), so data/ is
// one directory level down — NOT assets/js/data/ which would double the prefix.
try {
  importScripts("data/offline-verses.js");
} catch (e) {
  console.warn("[QS bg] importScripts failed", e);
}

importScripts("radio.js", "recite.js", "athkar.js", "journey.js");

const STORAGE_KEY = "qs_prefs";
const AZAN_ACTIVE_KEY = "qs_azan_active";
const REMINDER_ACTIVE_KEY = "qs_reminder_active";
const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const PRAYER_NAMES_AR = {
  Fajr: "الفجر",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

const DEFAULT_PREFS = {
  city: "Cairo",
  country: "EG",
  calcMethod: 5,
  azanEnabled: true,
  notificationsEnabled: true,
  azanReciter: "azan1",
};

const OFFSCREEN_PATH = "offscreen.html";

// Available adhan recitations. Each entry has a normal URL and an
// optional Fajr-specific URL (with "الصلاة خير من النوم").
// stopAfter: the second at which the audio has faded out, so only the
// opening takbeer is heard: "الله أكبر، الله أكبر" twice. Measured for each
// recording: after the second one and its echo, just before "أشهد" begins.
// A new recording needs its own value.
// Files live in assets/azan/ and are resolved via chrome.runtime.getURL().
const AZAN_RECITERS = {
  azan1: { name: "أذان 1", url: "assets/azan/038-1.mp3", stopAfter: 20 },
  azan2: { name: "أذان 2", url: "assets/azan/253116.mp3", stopAfter: 22.6 },
  azan3: { name: "أذان 3", url: "assets/azan/457131.mp3", stopAfter: 34.2 },
  azan4: { name: "أذان 4", url: "assets/azan/457296.mp3", stopAfter: 21 },
  azan5: { name: "أذان 5", url: "assets/azan/458122.mp3", stopAfter: 29.7 },
};

// ---- Preferences --------------------------------------------------------
function getPrefs() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (data) =>
      resolve({ ...DEFAULT_PREFS, ...(data[STORAGE_KEY] || {}) }),
    );
  });
}

// ---- Prayer time helpers ------------------------------------------------
async function fetchPrayerTimes(city, country, method) {
  const params = new URLSearchParams({
    city,
    country,
    method: String(method || 5),
  });
  const res = await fetch(
    `https://api.aladhan.com/v1/timingsByCity?${params.toString()}`,
  );
  if (!res.ok) throw new Error("aladhan " + res.status);
  const json = await res.json();
  return json && json.data && json.data.timings;
}

function timeToDateToday(hhmm) {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
  if (!m) return null;
  const d = new Date();
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d;
}

// ---- Alarm scheduling ---------------------------------------------------
async function schedulePrayers() {
  try {
    // Clear only the prayer alarms; the radio, the athkar and a waiting
    // "did you pray?" look after themselves.
    const existing = await chrome.alarms.getAll();
    await Promise.all(
      existing
        .filter((a) => /^qs-(prayer|reschedule)-/.test(a.name))
        .map((a) => chrome.alarms.clear(a.name)),
    );

    const prefs = await getPrefs();
    if (!prefs.city || !prefs.country) {
      // Still reschedule tomorrow so we retry if the user configures later.
      scheduleDailyReschedule();
      return;
    }

    let timings;
    try {
      timings = await fetchPrayerTimes(
        prefs.city,
        prefs.country,
        prefs.calcMethod || 5,
      );
    } catch (err) {
      console.warn("[QS bg] prayer fetch failed, will retry", err);
      chrome.alarms.create("qs-reschedule-retry", { delayInMinutes: 30 });
      scheduleDailyReschedule();
      return;
    }
    if (!timings) {
      scheduleDailyReschedule();
      return;
    }

    // The athkar follow these times (see athkar.js)
    chrome.storage.local.set({ [QS_athkar.TIMES_KEY]: timings });

    const now = Date.now();
    for (const key of PRAYER_KEYS) {
      const when = timeToDateToday(timings[key]);
      if (!when) continue;
      // Skip prayers that already passed today; tomorrow's reschedule
      // will pick them up.
      if (when.getTime() <= now + 5 * 1000) continue;
      chrome.alarms.create(`qs-prayer-${key}`, { when: when.getTime() });
    }
    scheduleDailyReschedule();
  } catch (err) {
    console.warn("[QS bg] schedulePrayers failed", err);
  }
}

function scheduleDailyReschedule() {
  // 00:05 tomorrow, local time.
  const t = new Date();
  t.setDate(t.getDate() + 1);
  t.setHours(0, 5, 0, 0);
  chrome.alarms.create("qs-reschedule-daily", { when: t.getTime() });
}

// ---- Firing a prayer ----------------------------------------------------
let azanCleanupTimer = null;

// The azan belongs to its minute. Chrome replays missed alarms when the
// computer wakes up, and by then the time has passed.
const AZAN_LATE_MS = 60 * 1000;

// `at` is the moment of the prayer
async function firePrayer(prayerKey, at = Date.now()) {
  const prefs = await getPrefs();
  const arName = PRAYER_NAMES_AR[prayerKey] || prayerKey;

  if (prefs.notificationsEnabled !== false) {
    try {
      const notifId = `qs-prayer-${prayerKey}-${Date.now()}`;
      chrome.notifications.create(notifId, {
        type: "basic",
        iconUrl: chrome.runtime.getURL("assets/images/icons/icon128.png"),
        title: `حان الآن موعد صلاة ${arName}`,
        message:
          prayerKey === "Fajr"
            ? "الصلاة خير من النوم — Quran Snippets"
            : "حيّ على الصلاة، حيّ على الفلاح — Quran Snippets",
        priority: 2,
        requireInteraction: true,
        silent: true, // Chrome's notification chime is silenced; we play the adhan ourselves.
      });
    } catch (err) {
      console.warn("[QS bg] notification failed", err);
    }
  }

  if (prefs.azanEnabled !== false) {
    try {
      await playAzan(prayerKey, prefs, at);
    } catch (err) {
      console.warn("[QS bg] azan playback failed", err);
    }
    // The computer slept while the player was opening
    if (Date.now() - at > AZAN_LATE_MS) return stopAzan();
    const reciter = AZAN_RECITERS[prefs.azanReciter] || AZAN_RECITERS.azan1;
    const duration = reciter.stopAfter || 60;
    // Persist azan state so any tab that loads while the azan is playing
    // can pick it up and show the mute banner immediately.
    chrome.storage.local.set({
      [AZAN_ACTIVE_KEY]: {
        prayerKey,
        prayerName: arName,
        startedAt: Date.now(),
        duration,
      },
    });
    // The player ends the azan at the right moment and reports back
    // ("qs-azan-auto-ended"). This only cleans up if that never comes, so it
    // must run late: this clock starts before the audio has loaded.
    clearTimeout(azanCleanupTimer);
    azanCleanupTimer = setTimeout(stopAzan, (duration + 10) * 1000);
    // Show in-page silence banner on ALL open https tabs.
    notifyAllTabs({
      type: "qs-azan-started",
      prayerKey,
      prayerName: arName,
      duration,
    });
  }

  // Schedule a prayer-confirmation nudge 10 minutes after the azan, if enabled.
  if (prefs.prayerReminderEnabled !== false) {
    chrome.alarms.create(`qs-reminder-${prayerKey}`, { delayInMinutes: 10 });
  }
}

// ---- Prayer-confirmation reminder (fires 10 min after azan) ------------
async function fireReminder(prayerKey) {
  const prefs = await getPrefs();
  if (prefs.prayerReminderEnabled === false) return;
  const arName = PRAYER_NAMES_AR[prayerKey] || prayerKey;
  const payload = { prayerKey, prayerName: arName, firedAt: Date.now() };
  // Persist so the newtab page and any late-loading content-script pick it up.
  chrome.storage.local.set({ [REMINDER_ACTIVE_KEY]: payload });
  // Auto-clear after 13 s (the banner shows for 12 s).
  setTimeout(() => chrome.storage.local.remove([REMINDER_ACTIVE_KEY]), 13000);
  // Also send a direct message to any already-open https tabs.
  notifyAllTabs({ type: "qs-prayer-reminder", prayerKey, prayerName: arName });
}

// ---- Notify the current active tab (for the in-page silencer) ----------
async function notifyActiveTab(payload) {
  try {
    const tabs = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) return;
    // Only https pages have our content-script.
    if (!tab.url || !/^https:/i.test(tab.url)) return;
    chrome.tabs.sendMessage(tab.id, payload, () => {
      // Swallow "no receiver" errors – content script may not have loaded yet.
      void chrome.runtime.lastError;
    });
  } catch (err) {
    console.warn("[QS bg] notifyActiveTab failed", err);
  }
}

async function notifyAllTabs(payload) {
  try {
    const tabs = await chrome.tabs.query({ url: "https://*/*" });
    for (const tab of tabs) {
      if (!tab.id) continue;
      chrome.tabs.sendMessage(tab.id, payload, () => {
        void chrome.runtime.lastError;
      });
    }
  } catch (err) {
    console.warn("[QS bg] notifyAllTabs failed", err);
  }
}

// ---- Offscreen document (for audio) -------------------------------------
async function hasOffscreenDocument() {
  try {
    if (chrome.runtime.getContexts) {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ["OFFSCREEN_DOCUMENT"],
      });
      return Array.isArray(contexts) && contexts.length > 0;
    }
  } catch {}
  // Fallback for older Chrome: use clients API.
  try {
    const url = chrome.runtime.getURL(OFFSCREEN_PATH);
    const matched = await self.clients.matchAll();
    return matched.some((c) => c.url === url);
  } catch {
    return false;
  }
}

async function ensureOffscreen() {
  if (await hasOffscreenDocument()) return;
  // Prepare a promise that resolves as soon as offscreen.js sends its
  // "qs-offscreen-ready" ping, so we don't race the first play call.
  const ready = new Promise((resolve) => {
    const done = (msg) => {
      if (msg && msg.type === "qs-offscreen-ready") {
        chrome.runtime.onMessage.removeListener(done);
        resolve();
      }
    };
    chrome.runtime.onMessage.addListener(done);
    // Safety timeout so we don't hang forever if the ping is missed.
    setTimeout(() => {
      chrome.runtime.onMessage.removeListener(done);
      resolve();
    }, 1500);
  });
  try {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_PATH,
      // The audio is played from a blob. AUDIO_PLAYBACK alone lets Chrome
      // close the page after 30 s, which could cut a longer azan.
      reasons: ["AUDIO_PLAYBACK", "BLOBS"],
      justification:
        "Play the adhan at prayer times, and the Quran radio or recitation the user starts.",
    });
  } catch (err) {
    // Race: another handler may have just created it.
    if (!/Only a single offscreen/i.test(String(err))) {
      throw err;
    }
  }
  await ready;
}

async function playAzan(prayerKey, prefs, at) {
  await ensureOffscreen();
  const p = prefs || (await getPrefs());
  const reciter = AZAN_RECITERS[p.azanReciter] || AZAN_RECITERS.azan1;
  // Resolve local extension paths; external http URLs pass through as-is.
  const rawUrl = reciter.url;
  const url = rawUrl.startsWith("http")
    ? rawUrl
    : chrome.runtime.getURL(rawUrl);
  console.info(
    "[QS bg] azan →",
    prayerKey,
    "reciter=",
    p.azanReciter,
    "url=",
    url,
  );
  chrome.runtime.sendMessage(
    {
      target: "offscreen",
      type: "qs-play-azan",
      url,
      prayerKey,
      stopAfter: reciter.stopAfter,
      playBefore: at + AZAN_LATE_MS,
    },
    () => {
      // Swallow "receiving end does not exist" — offscreen may still be booting.
      void chrome.runtime.lastError;
    },
  );
}

async function stopAzan() {
  clearTimeout(azanCleanupTimer);
  // Clear persisted azan state so newly opened tabs don't show a stale banner.
  chrome.storage.local.remove([AZAN_ACTIVE_KEY]);
  // Always tell any active tab to hide its silence banner.
  notifyAllTabs({ type: "qs-azan-stopped" });
  if (!(await hasOffscreenDocument())) return;
  chrome.runtime.sendMessage({ target: "offscreen", type: "qs-stop-azan" });
}

// ---- Event wiring -------------------------------------------------------
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.remove([QS_recite.KEY]); // its player is gone
  schedulePrayers();
  followRadio();
  followAthkar();
  seedOfflineVerses().catch((err) =>
    console.warn("[QS bg] offline seed failed", err),
  );
  configureSidePanel();
});
chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.remove([QS_recite.KEY]);
  schedulePrayers();
  followRadio();
  followAthkar();
  seedOfflineVerses().catch(() => {});
  configureSidePanel();
});

// ---- Quran radio --------------------------------------------------------
// Makes the player match the person's choice (see radio.js). Safe to call at
// any time: the player ignores it when nothing changed. While the radio is
// on, a check every minute brings it back if Chrome closed the player.
const RADIO_ALARM = "qs-radio-check";

async function followRadio() {
  try {
    const { radio } = await QS_radio.get();
    if (radio.enabled && radio.on) {
      if (!(await chrome.alarms.get(RADIO_ALARM)))
        chrome.alarms.create(RADIO_ALARM, { periodInMinutes: 1 });
      await ensureOffscreen();
      // The choice may have changed while the player was opening
      const now = (await QS_radio.get()).radio;
      if (!now.enabled || !now.on) return;
      sendToPlayer({
        type: "qs-radio-play",
        url: QS_radio.station(now).url,
        volume: now.volume,
      });
    } else {
      chrome.alarms.clear(RADIO_ALARM);
      chrome.storage.local.set({ [QS_radio.STATE_KEY]: "off" });
      if (await hasOffscreenDocument()) sendToPlayer({ type: "qs-radio-stop" });
    }
  } catch (err) {
    console.warn("[QS bg] radio failed", err);
  }
}

function sendToPlayer(msg) {
  chrome.runtime.sendMessage({ target: "offscreen", ...msg }, () => {
    void chrome.runtime.lastError;
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[QS_radio.KEY]) followRadio();
});

// ---- The mushaf's recitation ---------------------------------------------
// Passes requests from any page to the player, one after the other, with the
// choices made in the mushaf: reciter, repeats, where to stop and speed.
const MUSHAF_KEY = "qs_mushaf";
let reciteQueue = Promise.resolve();

function recite({ act, v, only }) {
  reciteQueue = reciteQueue
    .then(async () => {
      const data = await chrome.storage.local.get([QS_recite.KEY, MUSHAF_KEY]);
      const last = data[QS_recite.KEY] || QS_recite.OFF;
      if (act !== "play" && !(await hasOffscreenDocument())) {
        if (act === "stop")
          await chrome.storage.local.set({ [QS_recite.KEY]: QS_recite.OFF });
        if (act === "stop" || last.status === "off") return;
      }
      await ensureOffscreen();
      const { reciter, repeat, until, speed } = data[MUSHAF_KEY] || {};
      const options = { reciter, repeat, until, speed };
      sendToPlayer({ type: "qs-recite", act, v, only, last, options });
    })
    .catch((err) => console.warn("[QS bg] recitation failed", err));
}

// A choice changed while it is being recited
chrome.storage.onChanged.addListener((changes, area) => {
  const change = area === "local" && changes[MUSHAF_KEY];
  if (!change?.newValue) return;
  const was = change.oldValue || {};
  const changed = ["reciter", "repeat", "until", "speed"].some(
    (key) => was[key] !== change.newValue[key],
  );
  if (changed) recite({ act: "set" });
});

// From the small player: to the mushaf that is open, or a new one
async function openMushaf(sender) {
  const url = chrome.runtime.getURL("mushaf.html");
  const [open] = await chrome.runtime.getContexts({
    contextTypes: ["TAB"],
    documentUrls: [url],
  });
  if (!open)
    return chrome.tabs.create({ url, index: sender.tab ? sender.tab.index + 1 : undefined });
  await chrome.tabs.update(open.tabId, { active: true });
  await chrome.windows.update(open.windowId, { focused: true });
}

// ---- Athkar reminders ---------------------------------------------------
const ATHKAR_ALARM = "qs-athkar";

async function followAthkar() {
  try {
    const next = await QS_athkar.checkReminders();
    if (next) chrome.alarms.create(ATHKAR_ALARM, { when: next });
    else chrome.alarms.clear(ATHKAR_ALARM);
  } catch (err) {
    console.warn("[QS bg] athkar failed", err);
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes[QS_athkar.KEY] || changes[QS_athkar.TIMES_KEY]))
    followAthkar();
});

// From a reminder on a website. The panel only opens while the click is
// fresh, so nothing may be awaited before it.
function openAthkar(set, sender) {
  const opening = chrome.sidePanel.open({ windowId: sender.tab.windowId });
  chrome.storage.local.set({ [QS_athkar.OPEN_KEY]: { set, at: Date.now() } });
  opening.catch(() => {
    chrome.storage.local.remove([QS_athkar.OPEN_KEY]);
    chrome.tabs.create({ url: `newtab.html?athkar=${set}` });
  });
}

// ---- Side panel --------------------------------------------------------
function configureSidePanel() {
  try {
    if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
      chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
    }
  } catch (err) {
    console.warn("[QS bg] sidePanel setup failed", err);
  }
}

async function openSidePanel(sender) {
  try {
    if (!chrome.sidePanel || !chrome.sidePanel.open) return false;
    // chrome.sidePanel.open requires a user gesture. Popup/newtab clicks
    // count. We prefer windowId when we have it.
    if (sender && sender.tab && sender.tab.windowId != null) {
      await chrome.sidePanel.open({ windowId: sender.tab.windowId });
      return true;
    }
    const [win] = await chrome.windows.getAll({ populate: false });
    if (win) {
      await chrome.sidePanel.open({ windowId: win.id });
      return true;
    }
  } catch (err) {
    console.warn("[QS bg] openSidePanel failed", err);
  }
  return false;
}

// ---- Offline verse cache -----------------------------------------------
const OFFLINE_CACHE_KEY = "qs_offline_verses";
const OFFLINE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // refresh once a month

async function seedOfflineVerses() {
  try {
    const existing = await new Promise((resolve) =>
      chrome.storage.local.get([OFFLINE_CACHE_KEY], (data) =>
        resolve(data[OFFLINE_CACHE_KEY]),
      ),
    );
    const fresh =
      existing &&
      existing.storedAt &&
      Date.now() - existing.storedAt < OFFLINE_TTL_MS &&
      Array.isArray(existing.verses) &&
      existing.verses.length > 0;
    if (fresh) return;

    const keys = self.QS_OFFLINE_VERSE_KEYS || [];
    if (!keys.length) return;

    const verses = [];
    // Fetch sequentially to be gentle on the API + avoid rate limits.
    for (const key of keys) {
      try {
        const url =
          `https://api.quran.com/api/v4/verses/by_key/${key}` +
          `?language=en&translations=20&fields=text_uthmani,chapter_id`;
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.verse) verses.push(data.verse);
      } catch {
        /* keep going */
      }
    }
    if (verses.length) {
      chrome.storage.local.set({
        [OFFLINE_CACHE_KEY]: { storedAt: Date.now(), verses },
      });
      console.info("[QS bg] cached", verses.length, "offline verses");
    }
  } catch (err) {
    console.warn("[QS bg] seedOfflineVerses error", err);
  }
}

async function pickOfflineVerse() {
  return new Promise((resolve) => {
    chrome.storage.local.get([OFFLINE_CACHE_KEY], (data) => {
      const entry = data[OFFLINE_CACHE_KEY];
      if (!entry || !Array.isArray(entry.verses) || !entry.verses.length) {
        resolve(null);
        return;
      }
      const v = entry.verses[Math.floor(Math.random() * entry.verses.length)];
      resolve(v);
    });
  });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (!alarm || !alarm.name) return;
  if (
    alarm.name === "qs-reschedule-daily" ||
    alarm.name === "qs-reschedule-retry"
  ) {
    schedulePrayers();
    return;
  }
  if (alarm.name === ATHKAR_ALARM) {
    followAthkar();
    return;
  }
  if (alarm.name === RADIO_ALARM) {
    followRadio();
    QS_radio.get().then(({ radio, state }) => {
      if (radio.on && state === "playing") QS_journey.record("radio");
    });
    return;
  }
  const match = /^qs-prayer-(Fajr|Dhuhr|Asr|Maghrib|Isha)$/.exec(alarm.name);
  if (match) {
    const lateMs = Date.now() - alarm.scheduledTime;
    if (lateMs > AZAN_LATE_MS) {
      console.info(
        "[QS bg] skipping stale alarm",
        alarm.name,
        "— fired",
        Math.round(lateMs / 60000),
        "min late (browser was likely sleeping)",
      );
      // "Did you pray?" still comes at its own time, if that is ahead
      const remindAt = alarm.scheduledTime + 10 * 60 * 1000;
      if (remindAt > Date.now())
        chrome.alarms.create(`qs-reminder-${match[1]}`, { when: remindAt });
      return;
    }
    firePrayer(match[1], alarm.scheduledTime);
    return;
  }

  const reminderMatch = /^qs-reminder-(Fajr|Dhuhr|Asr|Maghrib|Isha)$/.exec(
    alarm.name,
  );
  if (reminderMatch) {
    // Same staleness guard as prayer alarms.
    const lateMs = Date.now() - alarm.scheduledTime;
    if (lateMs > 10 * 60 * 1000) {
      console.info("[QS bg] skipping stale reminder", alarm.name);
      return;
    }
    fireReminder(reminderMatch[1]);
  }
});

// Re-schedule when the user changes city / country / method.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes[STORAGE_KEY]) return;
  const oldV = changes[STORAGE_KEY].oldValue || {};
  const newV = changes[STORAGE_KEY].newValue || {};
  if (
    oldV.city !== newV.city ||
    oldV.country !== newV.country ||
    oldV.calcMethod !== newV.calcMethod
  ) {
    schedulePrayers();
  }
});

// The misbaha: counts how many beads were added
chrome.storage.onChanged.addListener((changes, area) => {
  const beads = area === "local" && changes.qs_tasbih;
  if (!beads?.newValue) return;
  const { oldValue: was, newValue: now } = beads;
  const before = was?.todayDate === now.todayDate ? was.todayTotal || 0 : 0;
  const n = (now.todayTotal || 0) - before;
  if (n > 0) QS_journey.record("taps", { n });
});

// Popup-triggered actions.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "qs-did") {
    const { action, n, key, reciter, set } = msg;
    QS_journey.record(action, { n, key, reciter, set });
    return;
  }
  if (msg.type === "qs-journey-open") {
    QS_journey.open().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "qs-journey-claim") {
    QS_journey.claim().then((events) => sendResponse({ events: events || [] }));
    return true;
  }
  if (msg.type === "qs-reschedule-prayers") {
    schedulePrayers().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "qs-test-prayer") {
    firePrayer(msg.prayerKey || "Dhuhr").then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "qs-stop-azan") {
    stopAzan().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "qs-athkar-open") {
    openAthkar(msg.set, _sender);
    return;
  }
  if (msg.type === "qs-radio-state") {
    chrome.storage.local.set({ [QS_radio.STATE_KEY]: msg.state });
    return;
  }
  if (msg.type === "qs-recite") {
    recite(msg);
    return;
  }
  if (msg.type === "qs-recite-state") {
    chrome.storage.local.set({ [QS_recite.KEY]: msg.state });
    return;
  }
  if (msg.type === "qs-recite-open") {
    openMushaf(_sender).catch((err) => console.warn("[QS bg] mushaf failed", err));
    return;
  }
  if (msg.type === "qs-azan-auto-ended") {
    stopAzan();
    return;
  }
  if (msg.type === "qs-open-side-panel") {
    openSidePanel(_sender).then((ok) => sendResponse({ ok }));
    return true;
  }
  if (msg.type === "qs-get-offline-verse") {
    pickOfflineVerse().then((verse) => sendResponse({ ok: !!verse, verse }));
    return true;
  }
});

// Clicking / dismissing the notification stops the azan.
chrome.notifications.onClicked.addListener((notifId) => {
  if (notifId.startsWith("qs-prayer-")) {
    stopAzan();
    chrome.notifications.clear(notifId);
  }
});
chrome.notifications.onClosed.addListener((notifId) => {
  if (notifId.startsWith("qs-prayer-")) stopAzan();
});
