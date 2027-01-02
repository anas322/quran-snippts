/* =========================================================
 * Quran Snippets — the journey on the new tab
 * The card under the arch, the flame beside the tools, the window with
 * goals, prayers and badges, and the celebrations. It only shows what
 * journey.js keeps in storage.
 * ========================================================= */

(function () {
  "use strict";

  const J = QS_journey;
  const $ = (id) => document.getElementById(id);
  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const count = (n, [one, two, few, many]) =>
    n === 1 ? one : n === 2 ? two : n <= 10 ? `${toAr(n)} ${few}` : `${toAr(n)} ${many}`;
  const DAYS = ["يوم واحد", "يومان", "أيام", "يومًا"];
  const POINTS = ["نقطة واحدة", "نقطتان", "نقاط", "نقطة"];
  const PRAYERS = { Fajr: "الفجر", Dhuhr: "الظهر", Asr: "العصر", Maghrib: "المغرب", Isha: "العشاء" };

  // ---- Drawings ----------------------------------------------------------
  const MOON = "M19.500 14.500A8 8 0 0 1 9.500 4.500 8 8 0 1 0 19.500 14.500z";
  const BOOK = "M12 7c-2-1.800-5-2.500-9-2.500V18c4 0 7 .7 9 2.500 2-1.800 5-2.500 9-2.500V4.500c-4 0-7 .7-9 2.500zM12 7v13.500";
  const RAYS = "M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400";
  const disc = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0`;
  const ICONS = {
    // Badges
    streak: "M12 2.500c.5 4.500 5.500 6.500 5.500 12a5.500 5.500 0 0 1-11 0c0-2.300 1.200-3.600 2.300-4.700 0 1.900.7 2.900 1.700 3.200C11.500 9.500 9.500 6.500 12 2.500z",
    perfect: `${disc(12, 12, 9)}M8 12.300l2.800 2.700L16.200 9.500`,
    prayer: "M4.500 20.500v-7c0-4 5-5 7.500-9 2.500 4 7.500 5 7.500 9v7zM10 20.500V17a2 2 0 0 1 4 0v3.500M12 4.500v-2",
    fullday: "M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L12 17.100l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z",
    fajr: "M3 18.500h18M6.500 18.500a5.500 5.500 0 0 1 11 0M12 6v3.500M4.500 11l2.200 2M19.500 11l-2.200 2M9.500 21.500h5",
    page: BOOK,
    khatma: `${BOOK}M9.500 2.500l2.500 1.800 2.500-1.800`,
    listen: "M4 15v-2.500a8 8 0 0 1 16 0V15M4 14h3.500v6H6a2 2 0 0 1-2-2zM20 14h-3.500v6H18a2 2 0 0 0 2-2z",
    reciters: "M9 5.500a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500M8.500 21.500h7",
    tafsir: "M9 17.500c0-2.500-3-3.500-3-8a6 6 0 0 1 12 0c0 4.500-3 5.500-3 8zM9.500 20.500h5",
    verse: "M4.500 6.500h15M4.500 12h15M8 17.500h8",
    daily: `${disc(12, 12, 4)}${RAYS}`,
    sleep: MOON,
    after: "M6.500 3h11v18h-11zM6.500 6.500h11M6.500 17.500h11M10 17.500v-4.500a2 2 0 0 1 4 0v4.500",
    taps: `${disc(12, 4, 2)}${disc(18, 7.5, 2)}${disc(18, 14, 2)}${disc(6, 7.5, 2)}${disc(6, 14, 2)}M8 15.500l4 2.500 4-2.500M12 18v4`,
    dua: "M11 20.500V9L7.500 4v8.500l-3 1.500c0 3.500 2 5.500 4 6.500zM13 20.500V9l3.500-5v8.500l3 1.500c0 3.500-2 5.500-4 6.500z",
    radio: `${disc(12, 10, 2)}M12 12v9M7.800 14.200a6 6 0 0 1 0-8.400M16.200 5.800a6 6 0 0 1 0 8.400M5 17a10 10 0 0 1 0-14M19 3a10 10 0 0 1 0 14`,
    share: "M12 15V3.500M8 7l4-3.500L16 7M5 12v8.500h14V12",
    first: "M12 21v-9M12 12.500c0-4-3-6.500-7.500-6.500 0 4 3 6.500 7.500 6.500zM12 15c0-3 2.500-5.500 7-5.500 0 3.500-2.500 5.500-7 5.500z",
    kahf: `M2.500 20l7-11 3 4.500 2-2.500 7 9zM8.500 20v-2a2 2 0 0 1 4 0v2${disc(17, 6, 2)}`,
    night: `${MOON}M17 3v4M15 5h4`,
    back: "M4 10h10a5.500 5.500 0 0 1 0 11H9M8 5.500L3.500 10 8 14.500",
    shield: "M12 2.500l7.500 3v6c0 5-3.500 8-7.500 10-4-2-7.500-5-7.500-10v-6z",
    // Ranks
    glimmer: `${disc(12, 12, 1.5)}M12 5v3M12 16v3M5 12h3M16 12h3`,
    candle: "M9 11.500h6v9H9zM6.500 20.500h11M12 11.500V9.500M12 2.500c2 2.500 2.500 3.500 2.500 4.500a2.500 2.500 0 0 1-5 0c0-1 .5-2 2.500-4.500z",
    lantern: "M12 2v2.500M8 7.500c0-2 2-3 4-3s4 1 4 3zM7 7.500h10l1 4-2 7H8l-2-7zM9.500 21.500h5M12 18.500v3M12 10.500c1.300 1.500 1.500 2 1.500 2.800a1.500 1.500 0 0 1-3 0c0-.8.2-1.300 1.500-2.800z",
    lamp: "M3 12.500h14c0 4-3 6-7 6s-7-2-7-6zM17 13c2-.2 3.500-1 4.500-2.500M7 21h6M10 18.500V21M20.500 3.500c1.300 1.700 1.500 2.400 1.500 3a1.600 1.600 0 0 1-3.200 0c0-.6.4-1.300 1.700-3z",
    niche: "M4.500 21V11c0-4.500 5-5 7.500-8.500C14.500 6 19.500 6.500 19.500 11v10zM12 9c1.500 2 2 2.800 2 3.800a2 2 0 0 1-4 0c0-1 .5-1.800 2-3.800zM9 17.500h6",
    star: "M12 2.500l2.800 2.800h3.900v3.900L21.500 12l-2.800 2.800v3.900h-3.900L12 21.500l-2.800-2.800H5.300v-3.900L2.500 12l2.800-2.800V5.300h3.900z",
    planet: `${disc(12, 12, 5)}M7.500 9.500C3.500 11.500 1.500 14 2.200 15.200c.9 1.600 5.800.4 11-2.600s8.600-6.700 7.700-8.300c-.6-1-3.100-.7-6.300.6`,
    crescent: "M17 19.500A9 9 0 1 1 17 4.500a7.500 7.500 0 1 0 0 15z",
    moon: `${disc(12, 12, 9)}${disc(9, 9.5, 1.5)}${disc(15, 13, 2)}${disc(9.5, 16, 1)}`,
    dawn: "M2.500 17.500h19M5.500 17.500a6.500 6.500 0 0 1 13 0M12 4v4M3.500 10l2.700 2M20.500 10l-2.700 2M6 21h12",
    sun: `${disc(12, 12, 4.5)}${RAYS}`,
    galaxy: "M12 12c1-1 2.500-.5 2.500 1 0 2-2.500 3-4.500 2.200-2.700-1-3.200-4.400-1.500-6.700C10.700 5.500 15 5.300 18 8M12 12c-1 1-2.500.5-2.500-1 0-2 2.500-3 4.500-2.200 2.700 1 3.200 4.400 1.500 6.700C13.300 18.500 9 18.700 6 16M19.500 3.500v2M18.500 4.500h2M4 19v2M3 20h2",
  };
  const svg = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;
  const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  // Tier 1 to 4; 5 = the badges earned once; 0 = not yet
  const medal = (id, tier, part = 1) =>
    `<i class="jr-medal" data-tier="${tier}" style="--part:${part}">${svg(id)}</i>`;
  const emblem = (rank, part = 1) =>
    `<i class="jr-emblem" style="--part:${part}">${svg(J.RANKS[rank].id)}</i>`;

  // Where the points stand between two ranks
  function standing(s) {
    const { from } = J.RANKS[s.rank];
    const next = J.RANKS[s.rank + 1];
    return next
      ? { next, part: (s.points - from) / (next.from - from), left: next.from - s.points }
      : { next: null, part: 1, left: 0 };
  }

  // ---- State -------------------------------------------------------------
  let s = null;
  let times = {};
  const today = () => (s.day?.date === J.dayKey() ? s.day : { did: {}, keys: {}, goals: [], done: [] });

  const week = () => {
    const now = J.dayKey();
    return J.lastDays(7)
      .map((key) => {
        const how = s.days[key];
        const name = new Date(`${key}T12:00`).toLocaleDateString("ar-EG", { weekday: "short" });
        const label = `${name}: ${how === "shield" ? "حماه الدرع" : how ? "مضيء" : "غير مضيء"}`;
        return `<li class="${how ? `is-${how}` : ""}${key === now ? " is-today" : ""}" aria-label="${label}"><i>${how === "shield" ? svg("shield") : ""}</i><span>${key === now ? "اليوم" : name}</span></li>`;
      })
      .join("");
  };

  // ---- On the page -------------------------------------------------------
  let pointsShown = null;
  function renderCard() {
    const card = $("jr-card");
    const flame = $("jr-streak");
    card.hidden = !s;
    flame.hidden = !s || !J.streakNow(s);
    if (!s) return;
    const { next, part, left } = standing(s);
    const days = J.streakNow(s);
    flame.innerHTML = `${svg("streak")}<b>${toAr(days)}</b>`;
    flame.title = `سلسلتك: ${count(days, DAYS)}`;
    flame.setAttribute("aria-label", flame.title);
    flame.classList.toggle("is-lit", s.streak.last === J.dayKey());
    const { goals, done } = today();
    card.innerHTML = `
      <span class="jr-card__title">رحلتي</span>
      <span class="jr-card__rank">${emblem(s.rank, part)}
        <span><b>${J.RANKS[s.rank].name}</b><small>${next ? `بقي ${count(left, POINTS)} إلى «${next.name}»` : count(s.points, POINTS)}</small></span>
      </span>
      <ul class="jr-week" aria-hidden="true">${week()}</ul>
      <span class="jr-card__more">أهداف اليوم ${toAr(done.length)} من ${toAr(goals.length || 3)} · الأوسمة</span>`;
    const gain = pointsShown === null ? 0 : s.points - pointsShown;
    pointsShown = s.points;
    if (gain > 0 && document.visibilityState === "visible") {
      const plus = document.createElement("span");
      plus.className = "jr-plus";
      plus.textContent = `+${toAr(gain)}`;
      card.append(plus);
      setTimeout(() => plus.remove(), 1800);
    }
  }

  // ---- The window --------------------------------------------------------
  const dialog = document.createElement("dialog");
  dialog.className = "jr";
  dialog.setAttribute("aria-labelledby", "jr-title");
  dialog.innerHTML = `<button type="button" class="jr-close" aria-label="إغلاق">${CLOSE}</button><div class="jr-body"></div>`;
  document.body.append(dialog);
  const body = dialog.querySelector(".jr-body");

  const minutes = (time) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(time || "");
    return m ? m[1] * 60 + Number(m[2]) : null;
  };

  function prayersRow() {
    const said = today().keys.prayer || [];
    const now = new Date().getHours() * 60 + new Date().getMinutes();
    return Object.entries(PRAYERS)
      .map(([key, name]) => {
        const done = said.includes(key);
        const early = !done && (minutes(times[key]) ?? 0) > now;
        const label = done ? `صليت ${name}` : early ? `${name}: لم يحن وقتها` : `سجّل صلاة ${name}`;
        return `<button type="button" data-prayer="${key}" aria-pressed="${done}"${done || early ? " disabled" : ""} aria-label="${label}" title="${label}"><i>${done ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-9"/></svg>' : ""}</i>${name}</button>`;
      })
      .join("");
  }

  function goalRow(id) {
    const goal = J.GOALS[id];
    const have = Math.min(goal.need, today().did[goal.of] || 0);
    const done = today().done.includes(id);
    return `<li class="${done ? "is-done" : ""}"><button type="button" data-go="${goal.go}" data-goal="${id}">
      <i style="--part:${have / goal.need}">${done ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-9"/></svg>' : ""}</i>
      <span>${goal.text}</span><em>${done ? "تم" : `${toAr(have)} من ${toAr(goal.need)}`}</em></button></li>`;
  }

  function badgeCard({ id, name, how, at, once }) {
    const tier = s.badges[id] || 0;
    if (once)
      return `<li class="${tier ? "" : "is-locked"}">${medal(id, tier ? 5 : 0, tier ? 1 : 0)}<div><b>${name}</b><small>${how}</small></div></li>`;
    const have = J.valueOf(s, id);
    const need = at[tier];
    const from = tier ? at[tier - 1] : 0;
    const part = need ? (have - from) / (need - from) : 1;
    return `<li class="${tier ? "" : "is-locked"}">${medal(id, tier, part)}<div>
      <b>${name}${tier ? `<em data-tier="${tier}">${J.TIERS[tier - 1]}</em>` : ""}</b>
      <small>${how}</small>
      <small class="jr-count">${need ? `${toAr(have)} من ${toAr(need)}` : toAr(have)}</small></div></li>`;
  }

  function renderWindow() {
    if (!s) return dialog.close();
    const { next, part, left } = standing(s);
    const days = J.streakNow(s);
    const lit = s.streak.last === J.dayKey();
    const owned = J.BADGES.filter(({ id }) => s.badges[id]).length;
    const { shields, best } = s.streak;
    const focus = document.activeElement?.dataset?.prayer;
    body.innerHTML = `
      <header class="jr-head">
        ${emblem(s.rank, part)}
        <div>
          <h2 id="jr-title"><small>مرتبتك</small>${J.RANKS[s.rank].name}</h2>
          <p><b>${toAr(s.points)}</b> نقطة${next ? ` · بقي ${toAr(left)} إلى «${next.name}»` : " · بلغت آخر المراتب"}</p>
        </div>
      </header>
      <ol class="jr-path" aria-label="المراتب">${J.RANKS.map(
        (r, i) =>
          `<li class="${i < s.rank ? "is-past" : i === s.rank ? "is-now" : ""}" title="${toAr(r.from)} نقطة"><i>${svg(r.id)}</i>${r.name}</li>`,
      ).join("")}</ol>

      <div class="jr-two">
        <section>
          <h3>السلسلة</h3>
          <p class="jr-flame${lit ? " is-lit" : ""}">${svg("streak")}<b>${days ? count(days, DAYS) : "ابدأ اليوم"}</b></p>
          <ul class="jr-week">${week()}</ul>
          <p class="jr-note">${
            lit
              ? "أضأت نجمة اليوم."
              : `بقي ${count(Math.max(1, J.DAY_LIT - (today().points || 0)), POINTS)} لتضيء نجمة اليوم.`
          } ${best > days ? `أطول سلسلة ${count(best, DAYS)}.` : ""}</p>
          <p class="jr-shields">${[0, 1].map((i) => `<i class="${i < shields ? "is-on" : ""}">${svg("shield")}</i>`).join("")}<span>درع يحمي السلسلة إن فاتك يوم. تكسب درعًا كل ٧ أيام.</span></p>
        </section>
        <section>
          <h3>أهداف اليوم</h3>
          <ul class="jr-goals">${today().goals.map(goalRow).join("")}</ul>
          <h3>صلوات اليوم</h3>
          <div class="jr-prayers">${prayersRow()}</div>
        </section>
      </div>

      <section>
        <h3>الأوسمة <small>${toAr(owned)} من ${toAr(J.BADGES.length)}</small></h3>
        <ul class="jr-badges">${J.BADGES.map(badgeCard).join("")}</ul>
      </section>
      <p class="jr-note">النقاط والأوسمة للتشجيع فقط، والأجر عند الله. تُحفظ على جهازك وحدك.</p>`;
    if (focus) (body.querySelector(`[data-prayer="${focus}"]:enabled`) || dialog.querySelector(".jr-close")).focus();
  }

  async function open() {
    if (dialog.open || !s) return;
    times = (await chrome.storage.local.get("qs_prayer_times")).qs_prayer_times || {};
    renderWindow();
    dialog.showModal();
    body.scrollTop = 0;
    const path = body.querySelector(".jr-path");
    const now = path.querySelector(".is-now");
    path.scrollLeft += now.getBoundingClientRect().left - path.getBoundingClientRect().left - path.clientWidth / 2 + 32;
  }
  $("jr-card").addEventListener("click", open);
  $("jr-streak").addEventListener("click", open);
  dialog.querySelector(".jr-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) return dialog.close();
    const prayer = e.target.closest("[data-prayer]")?.dataset.prayer;
    if (prayer) return QS_arch.logPrayer(prayer, PRAYERS[prayer]);
    const goal = e.target.closest("[data-go]")?.dataset;
    if (goal) go(goal);
  });

  // Each goal leads to the place where it is done
  async function go({ go: place, goal }) {
    if (place === "mushaf") return (location.href = "/mushaf.html");
    if (place === "prayers") {
      const row = body.querySelector(".jr-prayers");
      row.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      return (row.querySelector(":enabled") || row).focus?.();
    }
    dialog.close();
    if (place === "tasbih") $("nt-nav-tasbih").click();
    else if (place === "athkar") {
      const { current } = await QS_athkar.get();
      const daily = current === "morning" ? "morning" : "evening";
      QS_athkarReader.open(goal === "after1" ? "prayer" : daily);
    } else $(place === "dua" ? "nt-dua-next" : "nt-share")?.focus({ focusVisible: true });
  }

  // ---- Celebrations ------------------------------------------------------
  const layer = document.createElement("div");
  layer.className = "jr-party";
  layer.popover = "manual"; // above everything, open windows too
  layer.innerHTML = '<canvas aria-hidden="true"></canvas><div class="jr-stage" role="status"></div>';
  document.body.append(layer);
  const canvas = layer.querySelector("canvas");
  const stage = layer.querySelector(".jr-stage");

  const TIER_COLORS = {
    1: ["#f0b27a", "#c9783e"],
    2: ["#f4f7fa", "#a9b6c4"],
    3: ["#ffe28f", "#e0a22e"],
    4: ["#9af5cd", "#2fb183"],
    5: ["#fff6e0", "#e3b0f5"],
  };

  // What a ribbon says, for how long, and how big the sky gets
  function scene(event) {
    const badge = J.BADGES.find((b) => b.id === event.id);
    switch (event.type) {
      case "goal":
        return { ms: 2800, strips: 30, icon: medal("perfect", 5), top: "هدف اليوم", name: J.GOALS[event.id].text, line: "أحسنت" };
      case "goals":
        return { ms: 4600, strips: 110, shells: 4, icon: medal("perfect", 3), top: "يوم مكتمل", name: "أتممت أهداف اليوم", line: "ثلاثة من ثلاثة، بارك الله فيك" };
      case "shield":
        return { ms: 3600, strips: 30, icon: medal("shield", 2), top: "حماك الدرع", name: "سلسلتك مستمرة", line: "فاتك يوم ولم تنقطع" };
      case "streak":
        return { ms: 3200, strips: 50, icon: medal("streak", 5), top: "أضأت نجمة اليوم", name: count(event.count, ["بداية سلسلة جديدة", "يومان متتاليان", "أيام متتالية", "يومًا متتاليًا"]), line: "عُد غدًا لتكمل السلسلة" };
      case "badge":
        return {
          ms: 5200, strips: 120, shells: 6, colors: TIER_COLORS[event.tier || 5],
          icon: medal(event.id, event.tier || 5),
          top: event.tier ? `وسام ${J.TIERS[event.tier - 1]}` : "وسام خاص",
          name: badge.name,
          line: badge.once ? badge.how : `${badge.how}: ${toAr(badge.at[event.tier - 1])}`,
        };
      case "badges":
        return {
          ms: 6000, strips: 160, shells: 9,
          icon: event.list.slice(0, 7).map((e) => medal(e.id, e.tier || 5)).join(""),
          top: "ما شاء الله", name: `${count(event.list.length, ["وسام", "وسامان", "أوسمة", "وسامًا"])} ${event.list.length > 2 && event.list.length < 11 ? "جديدة" : "جديدًا"}`,
          line: event.list.map((e) => J.BADGES.find((b) => b.id === e.id).name).slice(0, 4).join("، ") + (event.list.length > 4 ? "…" : ""),
        };
      case "rank":
        return { ms: 7500, strips: 220, shells: 14, grand: true, icon: emblem(event.rank), top: "مرتبة جديدة", name: J.RANKS[event.rank].name, line: event.rank + 1 < J.RANKS.length ? `والتالية «${J.RANKS[event.rank + 1].name}»` : "بلغت آخر المراتب" };
    }
  }

  // Small ones first, the new rank last; many badges share one ribbon
  function inOrder(events) {
    const of = (type) => events.filter((e) => e.type === type);
    const badges = of("badge");
    return [
      ...of("goal"), ...of("shield"), ...of("streak"), ...of("goals"),
      ...(badges.length > 2 ? [{ type: "badges", list: badges }] : badges),
      ...of("rank"),
    ];
  }

  const waiting = [];
  let celebrating = false;
  async function celebrate(events) {
    waiting.push(...inOrder(events));
    if (celebrating) return;
    celebrating = true;
    layer.showPopover();
    while (waiting.length) await play(scene(waiting.shift()));
    layer.hidePopover();
    celebrating = false;
  }

  function play({ ms, icon, top, name, line, grand, shells = 0, strips = 0, colors }) {
    return new Promise((done) => {
      // Re-opened so it stays above a window opened meanwhile
      layer.hidePopover();
      layer.showPopover();
      stage.innerHTML = `
        <button type="button" class="jr-ribbon${grand ? " is-grand" : ""}" aria-label="إغلاق التهنئة">
          <span class="jr-ribbon__icon">${icon}</span>
          <span class="jr-ribbon__band"><small></small><b></b><span></span></span>
        </button>`;
      const ribbon = stage.firstElementChild;
      ribbon.querySelector("small").textContent = top;
      ribbon.querySelector("b").textContent = name;
      ribbon.querySelector(".jr-ribbon__band > span").textContent = line;
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
      const stop = calm ? () => {} : sky({ ms, shells, strips, colors: [accent, "#fff6e0", ...(colors || ["#ffd98a"])] });
      const end = () => {
        clearTimeout(timer);
        ribbon.disabled = true;
        ribbon.classList.add("is-leaving");
        setTimeout(() => {
          stop();
          stage.replaceChildren();
          done();
        }, calm ? 0 : 420);
      };
      const timer = setTimeout(end, ms);
      ribbon.addEventListener("click", end);
    });
  }

  // Fireworks that open as eight-pointed stars, and falling paper strips
  function sky({ ms, shells, strips, colors }) {
    const ctx = canvas.getContext("2d");
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const W = innerWidth;
    const H = innerHeight;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.scale(ratio, ratio);
    const any = (a, b) => a + Math.random() * (b - a);
    const color = () => colors[Math.floor(Math.random() * colors.length)];
    const square = (t) => Math.SQRT1_2 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
    const size = Math.min(1.25, Math.max(0.7, W / 1300));

    const rockets = [...Array(shells).keys()].map((i) => ({
      at: 150 + (i * (ms - 2200)) / Math.max(1, shells) + any(0, 160),
      x: W * (i % 2 ? any(0.58, 0.92) : any(0.08, 0.42)),
      top: H * any(0.12, 0.42),
      color: color(),
      star: i % 3 !== 2,
    }));
    const sparks = [];
    const papers = [...Array(Math.round(strips * size)).keys()].map((i) => {
      // Half from two cannons below, half from above
      const cannon = i % 2;
      const left = i % 4 < 2;
      return {
        at: cannon ? any(0, 250) : any(200, ms * 0.45),
        x: cannon ? (left ? -10 : W + 10) : any(0, W),
        y: cannon ? H * 0.9 : -30,
        vx: cannon ? any(4, 15) * (left ? 1 : -1) * size : any(-1, 1),
        vy: cannon ? any(-19, -9) * Math.sqrt(H / 800) : any(1, 3),
        w: any(5, 9),
        h: any(14, 34),
        turn: any(0, 6.3),
        spin: any(-0.09, 0.09),
        flip: any(0, 6.3),
        flipBy: any(0.08, 0.2),
        color: color(),
      };
    });

    function burst({ x, top, color: main, star }) {
      const spokes = star ? 64 : 46;
      for (const ring of star ? [1, 0.55] : [1]) {
        for (let i = 0; i < spokes; i++) {
          const t = (i / spokes) * Math.PI * 2;
          const shape = star ? Math.max(square(t), square(t + Math.PI / 4)) : any(0.25, 1);
          const v = 6.6 * shape * ring * size;
          const life = any(52, 84);
          sparks.push({ x, y: top, vx: Math.cos(t) * v, vy: Math.sin(t) * v, life, full: life, color: ring < 1 ? "#fff6e0" : main });
        }
      }
    }

    const began = performance.now();
    let last = began;
    let frame = requestAnimationFrame(function draw(now) {
      const time = now - began;
      const k = Math.min(3, (now - last) / 16.7); // frames since the last one
      last = now;
      ctx.clearRect(0, 0, W, H);

      for (const p of papers) {
        if (time < p.at || p.y > H + 50) continue;
        p.vx *= 0.975 ** k;
        p.vy = Math.min(3.4, p.vy + 0.3 * k);
        p.x += (p.vx + Math.sin(p.flip) * 0.8) * k;
        p.y += p.vy * k;
        p.turn += p.spin * k;
        p.flip += p.flipBy * k;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.turn);
        ctx.scale(Math.cos(p.flip), 1);
        ctx.globalAlpha = Math.min(1, (ms + 300 - time) / 700);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const RISE = 620;
      for (const r of rockets) {
        const t = (time - r.at) / RISE;
        if (t < 0 || r.done) continue;
        if (t >= 1) {
          r.done = true;
          burst(r);
          continue;
        }
        const y = (u) => H + (r.top - H) * (1 - (1 - Math.max(0, u)) ** 2);
        ctx.globalAlpha = 0.9 - t * 0.5;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(r.x, y(t - 0.09));
        ctx.lineTo(r.x, y(t));
        ctx.stroke();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= k;
        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        p.vx *= 0.955 ** k;
        p.vy = p.vy * 0.955 ** k + 0.045 * k;
        p.x += p.vx * k;
        p.y += p.vy * k;
        const left = p.life / p.full;
        ctx.globalAlpha = left < 0.35 ? (left / 0.35) * any(0.5, 1) : 1;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1 + 1.8 * left;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, W, H);
    };
  }

  // ---- Start -------------------------------------------------------------
  // Only the tab being looked at takes what is waiting, so it is seen once
  let asking = false;
  async function takeWaiting() {
    if (asking || !settled || !s?.queue.length || document.visibilityState !== "visible") return;
    asking = true;
    try {
      const { events } = await chrome.runtime.sendMessage({ type: "qs-journey-claim" });
      if (events?.length) celebrate(events);
    } catch {}
    asking = false;
  }

  let settled = false; // after the page's own opening
  J.watch((state, on) => {
    s = state;
    const input = document.querySelector(`[name="nt-journey-enabled"][value="${on ? "on" : "off"}"]`);
    if (input) input.checked = true;
    renderCard();
    if (dialog.open) renderWindow();
    takeWaiting();
  });
  const startDay = () => chrome.runtime.sendMessage({ type: "qs-journey-open" }).catch(() => {});
  startDay();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (s && s.day?.date !== J.dayKey()) startDay();
    takeWaiting();
  });
  setTimeout(() => {
    settled = true;
    takeWaiting();
  }, 1600);
})();
