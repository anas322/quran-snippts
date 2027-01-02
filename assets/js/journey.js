/* =========================================================
 * Quran Snippets — the journey: points, ranks, badges, streak, goals
 * Pages only report what was done: { type: "qs-did", action, … }.
 * background.js is the only writer, one report at a time, so open tabs never
 * overwrite each other. What is worth celebrating waits in `queue` until a
 * new tab is being looked at (journey-ui.js).
 * Used by background.js and newtab.html.
 * ========================================================= */

self.QS_journey = (function () {
  "use strict";

  const KEY = "qs_journey";
  const ON_KEY = "qs_journey_on"; // false = switched off

  // Points for `every` so many of an action, up to `cap` a day. The counts
  // behind the badges have no cap.
  const ACTIONS = {
    verse: { every: 1, points: 1, cap: 20 },
    listen: { every: 1, points: 2, cap: 60 },
    page: { every: 1, points: 5, cap: 150 },
    tafsir: { every: 1, points: 4, cap: 24 },
    prayer: { every: 1, points: 15, cap: 75 },
    athkar: { every: 1, points: 20, cap: 60 }, // morning, evening, sleep
    after: { every: 1, points: 8, cap: 40 }, // after a prayer
    taps: { every: 10, points: 1, cap: 40 },
    radio: { every: 5, points: 1, cap: 30 }, // minutes
    dua: { every: 1, points: 1, cap: 10 },
    share: { every: 1, points: 5, cap: 15 },
  };

  // From a glimmer to a galaxy
  const RANKS = [
    { id: "glimmer", name: "بصيص", from: 0 },
    { id: "candle", name: "شمعة", from: 60 },
    { id: "lantern", name: "قنديل", from: 200 },
    { id: "lamp", name: "سراج", from: 500 },
    { id: "niche", name: "مشكاة", from: 1000 },
    { id: "star", name: "نجم", from: 2000 },
    { id: "planet", name: "كوكب", from: 3500 },
    { id: "crescent", name: "هلال", from: 6000 },
    { id: "moon", name: "بدر", from: 10000 },
    { id: "dawn", name: "فجر", from: 16000 },
    { id: "sun", name: "شمس", from: 25000 },
    { id: "galaxy", name: "مجرّة", from: 40000 },
  ];

  // `at`: the count that earns bronze, silver, gold and emerald
  const TIERS = ["برونزي", "فضي", "ذهبي", "زمردي"];
  const TIER_POINTS = [10, 25, 60, 150];
  const BADGES = [
    { id: "streak", name: "المداوم", how: "أطول سلسلة أيام متتالية", at: [3, 7, 30, 100] },
    { id: "perfect", name: "يوم مكتمل", how: "أيام أتممت أهدافها الثلاثة", at: [1, 7, 30, 100] },
    { id: "prayer", name: "المحافظ على الصلاة", how: "صلوات سجّلتها", at: [5, 50, 250, 1000] },
    { id: "fullday", name: "الخمس كاملة", how: "أيام سجّلت صلواتها الخمس", at: [1, 7, 30, 100] },
    { id: "fajr", name: "أهل الفجر", how: "صلوات فجر سجّلتها", at: [3, 15, 60, 200] },
    { id: "page", name: "رفيق المصحف", how: "صفحات قرأتها من المصحف", at: [5, 50, 250, 1000] },
    { id: "khatma", name: "الختمة", how: "مرات أتممت فيها المصحف", at: [1, 3, 7, 12] },
    { id: "listen", name: "المنصت", how: "آيات سمعتها حتى آخرها", at: [10, 100, 500, 2000] },
    { id: "reciters", name: "ذوّاق التلاوة", how: "قرّاء سمعتهم في المصحف", at: [3, 10, 30, 100] },
    { id: "tafsir", name: "المتدبّر", how: "آيات قرأت تفسيرها", at: [5, 25, 100, 300] },
    { id: "verse", name: "قارئ الآيات", how: "آيات قرأتها في التبويبات", at: [10, 100, 500, 2000] },
    { id: "daily", name: "ذاكر الصباح والمساء", how: "مرات أتممت فيها أذكارهما", at: [3, 20, 80, 300] },
    { id: "sleep", name: "نوم هادئ", how: "ليالٍ أتممت فيها أذكار النوم", at: [1, 7, 30, 100] },
    { id: "after", name: "بعد كل صلاة", how: "مرات أتممت أذكار ما بعد الصلاة", at: [3, 25, 100, 400] },
    { id: "taps", name: "المسبّح", how: "تسبيحات على السبحة", at: [100, 1000, 5000, 20000] },
    { id: "dua", name: "كثير الدعاء", how: "أدعية قرأتها", at: [10, 50, 200, 500] },
    { id: "radio", name: "رفيق الإذاعة", how: "دقائق مع إذاعة القرآن", at: [30, 300, 1500, 6000] },
    { id: "share", name: "ناشر الخير", how: "آيات شاركتها أو نسختها", at: [1, 10, 40, 100] },
    { id: "first", name: "الخطوة الأولى", how: "بدأت رحلتك", once: true },
    { id: "kahf", name: "نور الجمعة", how: "اقرأ سورة الكهف كاملة يوم الجمعة", once: true },
    { id: "night", name: "سكون الليل", how: "اقرأ من المصحف بعد منتصف الليل", once: true },
    { id: "back", name: "عودة حميدة", how: "ارجع بعد انقطاع سلسلتك", once: true },
  ];
  const ONCE_POINTS = 30;

  // Three a day: one from each row
  const GOALS = {
    pages2: { text: "اقرأ صفحتين من المصحف", of: "page", need: 2, go: "mushaf" },
    listen5: { text: "استمع إلى خمس آيات", of: "listen", need: 5, go: "mushaf" },
    tafsir2: { text: "اقرأ تفسير آيتين", of: "tafsir", need: 2, go: "mushaf" },
    pages4: { text: "اقرأ أربع صفحات من المصحف", of: "page", need: 4, go: "mushaf" },
    daily1: { text: "أتمّ أذكار الصباح أو المساء", of: "daily", need: 1, go: "athkar" },
    taps100: { text: "سبّح مئة تسبيحة", of: "taps", need: 100, go: "tasbih" },
    after1: { text: "أتمّ الأذكار بعد صلاة", of: "after", need: 1, go: "athkar" },
    taps33: { text: "سبّح ثلاثًا وثلاثين", of: "taps", need: 33, go: "tasbih" },
    prayer3: { text: "سجّل ثلاث صلوات", of: "prayer", need: 3, go: "prayers" },
    dua5: { text: "اقرأ خمسة أدعية", of: "dua", need: 5, go: "dua" },
    prayer5: { text: "سجّل الصلوات الخمس", of: "prayer", need: 5, go: "prayers" },
    share1: { text: "شارك آية مع من تحب", of: "share", need: 1, go: "share" },
  };
  const GOAL_ROWS = [
    ["pages2", "listen5", "tafsir2", "pages4"],
    ["daily1", "taps100", "after1", "taps33"],
    ["prayer3", "dua5", "prayer5", "share1"],
  ];
  const GOAL_POINTS = 10;
  const ALL_GOALS_POINTS = 20;

  const DAY_LIT = 20; // points that light a day of the streak
  const MAX_SHIELDS = 2; // one is earned every seven days

  // ---- Days --------------------------------------------------------------
  const dayKey = (date = new Date()) => date.toLocaleDateString("en-CA");
  const number = (key) => Math.round(Date.parse(`${key}T00:00Z`) / 864e5);
  const fromNumber = (n) => new Date(n * 864e5).toISOString().slice(0, 10);

  function goalsFor(key, { athkar = true } = {}) {
    const n = number(key);
    return GOAL_ROWS.map((row, i) => {
      const id = row[(n + i * Math.floor(n / 4)) % 4];
      return !athkar && GOALS[id].go === "athkar" ? "taps100" : id;
    });
  }

  const fresh = () => ({
    points: 0,
    rank: 0,
    totals: {},
    day: null, // { date, points, did: {}, keys: {}, goals: [], done: [] }
    days: {}, // lit days
    streak: { count: 0, best: 0, last: "", shields: 0 },
    badges: {}, // id: tier
    pages: [], // of this khatma
    reciters: [],
    queue: [],
  });

  // ---- Rules (plain functions on a state) ----------------------------------
  const rankAt = (points) => RANKS.findLastIndex((r) => points >= r.from);

  function announce(s, event) {
    const same = (e) => e.type === event.type && e.id === event.id;
    s.queue = [...s.queue.filter((e) => !same(e)), event];
  }

  function newDay(s, today, options) {
    if (s.day?.date === today) return false;
    s.day = { date: today, points: 0, did: {}, keys: {}, goals: goalsFor(today, options), done: [] };
    return true;
  }

  function award(s, points) {
    s.points += points;
    s.day.points += points;
  }

  const valueOf = (s, id) =>
    id === "streak" ? s.streak.best : id === "reciters" ? s.reciters.length : s.totals[id] || 0;

  function earn(s, id) {
    if (s.badges[id]) return;
    s.badges[id] = 1;
    s.points += ONCE_POINTS; // not the day's: only deeds light a day
    announce(s, { type: "badge", id, tier: 0 });
  }

  function checkBadges(s) {
    for (const { id, at, once } of BADGES) {
      if (once) continue;
      const tier = at.filter((n) => valueOf(s, id) >= n).length;
      const had = s.badges[id] || 0;
      if (tier <= had) continue;
      s.badges[id] = tier;
      for (let t = had; t < tier; t++) s.points += TIER_POINTS[t];
      announce(s, { type: "badge", id, tier });
    }
  }

  function checkGoals(s) {
    const { goals, done, did } = s.day;
    for (const id of goals) {
      if (done.includes(id) || (did[GOALS[id].of] || 0) < GOALS[id].need) continue;
      done.push(id);
      award(s, GOAL_POINTS);
      if (done.length < goals.length) announce(s, { type: "goal", id });
      else {
        award(s, ALL_GOALS_POINTS);
        s.totals.perfect = (s.totals.perfect || 0) + 1;
        s.queue = s.queue.filter((e) => e.type !== "goal");
        announce(s, { type: "goals" });
      }
    }
  }

  function checkStreak(s) {
    const { streak, day } = s;
    if (day.points < DAY_LIT || streak.last === day.date) return;
    const missed = streak.last ? number(day.date) - number(streak.last) - 1 : 0;
    if (missed < 0) return; // the clock was set back
    if (streak.count && missed > 0 && missed <= streak.shields) {
      // Shields stand in for the missed days
      streak.shields -= missed;
      for (let i = 1; i <= missed; i++) s.days[fromNumber(number(day.date) - i)] = "shield";
      streak.count++;
      announce(s, { type: "shield" });
    } else if (streak.count && missed !== 0) {
      if (streak.count >= 3) earn(s, "back");
      streak.count = 1;
    } else streak.count++;
    streak.last = day.date;
    streak.best = Math.max(streak.best, streak.count);
    if (streak.count % 7 === 0) streak.shields = Math.min(MAX_SHIELDS, streak.shields + 1);
    s.days[day.date] = "lit";
    for (const old of Object.keys(s.days).sort().slice(0, -60)) delete s.days[old];
    announce(s, { type: "streak", count: streak.count });
  }

  function checkRank(s) {
    const rank = rankAt(s.points);
    if (rank <= s.rank) return;
    s.rank = rank;
    announce(s, { type: "rank", rank });
  }

  function settle(s) {
    checkGoals(s);
    checkStreak(s);
    checkBadges(s);
    checkRank(s);
  }

  const more = (bag, id, n = 1) => (bag[id] = (bag[id] || 0) + n);

  // key: the same one counts once a day (this verse, this prayer, …)
  function apply(s, action, { n = 1, key, reciter, set } = {}, now = new Date()) {
    const rule = Object.hasOwn(ACTIONS, action) && ACTIONS[action];
    if (!rule || !(n > 0)) return false;
    const { day, totals } = s;
    if (key !== undefined) {
      const seen = (day.keys[action] ??= []);
      if (seen.includes(key)) return false;
      seen.push(key);
    }
    const worth = (count) => Math.min(rule.cap, Math.floor(count / rule.every) * rule.points);
    const before = day.did[action] || 0;
    more(day.did, action, n);
    more(totals, action, n);
    award(s, worth(before + n) - worth(before));

    if (action === "athkar") {
      const kind = set === "sleep" ? "sleep" : "daily";
      more(day.did, kind);
      more(totals, kind);
    }
    if (action === "prayer") {
      if (key === "Fajr") more(totals, "fajr");
      if (day.did.prayer === 5) more(totals, "fullday");
    }
    if (action === "listen" && reciter !== undefined && !s.reciters.includes(reciter))
      s.reciters.push(reciter);
    if (action === "page") {
      if (!s.pages.includes(key)) s.pages.push(key);
      if (s.pages.length === 604) {
        more(totals, "khatma");
        s.pages = [];
      }
      if (now.getHours() < 4) earn(s, "night");
      const read = day.keys.page;
      // Al-Kahf is on pages 293 to 304
      if (now.getDay() === 5 && [...Array(12).keys()].every((i) => read.includes(293 + i)))
        earn(s, "kahf");
    }
    earn(s, "first");
    settle(s);
    return true;
  }

  // What was done before there was a journey counts too
  function fromOldData(data, today, options) {
    const s = fresh();
    newDay(s, today, options);
    const prayers = {};
    for (const { date, prayerKey } of Array.isArray(data.qs_prayer_log) ? data.qs_prayer_log : [])
      if (date && prayerKey) (prayers[date] ??= new Set()).add(prayerKey);
    for (const [date, keys] of Object.entries(prayers)) {
      more(s.totals, "prayer", keys.size);
      if (keys.has("Fajr")) more(s.totals, "fajr");
      if (keys.size === 5) more(s.totals, "fullday");
      if (date === today) {
        s.day.keys.prayer = [...keys];
        s.day.did.prayer = keys.size;
      }
    }
    let sets = 0;
    for (const done of Object.values(data.qs_athkar_days || {}))
      for (const set of done) {
        if (set === "prayer") more(s.totals, "after");
        else {
          more(s.totals, set === "sleep" ? "sleep" : "daily");
          sets++;
        }
      }
    for (const verses of Object.values(data.qs_history || {})) more(s.totals, "verse", verses.length);
    const t = s.totals;
    s.points =
      (t.prayer || 0) * ACTIONS.prayer.points +
      sets * ACTIONS.athkar.points +
      (t.after || 0) * ACTIONS.after.points +
      (t.verse || 0);
    const old = data.qs_streak;
    if (old?.count && old.lastDate) {
      s.streak = { count: old.count, best: old.count, last: old.lastDate, shields: old.count >= 7 ? 1 : 0 };
      for (let i = 0; i < Math.min(old.count, 7); i++)
        s.days[fromNumber(number(old.lastDate) - i)] = "lit";
    }
    if (s.points) settle(s);
    return s;
  }

  // ---- Storage -----------------------------------------------------------
  const read = (keys) => new Promise((done) => chrome.storage.local.get(keys, done));
  const write = (data) => new Promise((done) => chrome.storage.local.set(data, done));

  // background.js only: one change at a time
  let queue = Promise.resolve();
  const change = (job) =>
    (queue = queue
      .then(async () => {
        const data = await read([KEY, ON_KEY, "qs_athkar"]);
        if (data[ON_KEY] === false) return null;
        const today = dayKey();
        const options = { athkar: data.qs_athkar?.enabled !== false };
        let s = data[KEY];
        let changed = false;
        if (!s) {
          const OLD = ["qs_streak", "qs_history"];
          s = fromOldData(await read([...OLD, "qs_prayer_log", "qs_athkar_days"]), today, options);
          await write({ [KEY]: s });
          await new Promise((done) => chrome.storage.local.remove(OLD, done));
        } else changed = newDay(s, today, options);
        const result = job(s);
        if (result || changed) await write({ [KEY]: s });
        return result;
      })
      .catch((err) => console.warn("[QS journey]", err)));

  const record = (action, details) => change((s) => apply(s, action, details));
  const open = () => change(() => null); // starts the day
  // Hands over what is waiting, once
  const claim = () =>
    change((s) => {
      if (!s.queue.length) return null;
      const events = s.queue;
      s.queue = [];
      return events;
    });

  // Any page: now and after every change. s is null when switched off.
  function watch(callback) {
    const tell = async () => {
      const data = await read([KEY, ON_KEY]);
      callback(data[ON_KEY] === false ? null : data[KEY] || fresh(), data[ON_KEY] !== false);
    };
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && (changes[KEY] || changes[ON_KEY])) tell();
    });
    return tell();
  }
  const setOn = (on) => write({ [ON_KEY]: on });

  // The streak as it stands today: gone once the missed days outnumber the shields
  function streakNow({ streak }, today = dayKey()) {
    if (!streak.last) return 0;
    return number(today) - number(streak.last) - 1 <= streak.shields ? streak.count : 0;
  }
  const lastDays = (n, today = dayKey()) =>
    [...Array(n).keys()].map((i) => fromNumber(number(today) - n + 1 + i));

  return {
    KEY, RANKS, BADGES, TIERS, GOALS, DAY_LIT,
    record, open, claim, watch, setOn,
    valueOf, rankAt, streakNow, lastDays, dayKey,
    rules: { fresh, newDay, apply, fromOldData, goalsFor },
  };
})();
