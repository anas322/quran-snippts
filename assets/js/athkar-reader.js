/* =========================================================
 * Quran Snippets — the athkar reader
 * A mihrab that fills the page. Every dhikr is a star on its outline and
 * lights up once it has been said; the star at the foot counts.
 * Also draws the four cards, the small button and the settings.
 * Used by newtab.js, popup.js and sidepanel.js. Styled by athkar.css.
 * ========================================================= */

self.QS_athkarReader = (function () {
  "use strict";

  const { SETS, PRAYERS } = QS_athkar;
  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ICONS = {
    morning: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>',
    evening: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.500 6.700L12 9.200l2.500-2.500M4.200 11.500l1.500 1.300M19.800 11.500l-1.500 1.300"/>',
    prayer: '<path d="M12 2.500v2.500M5.500 13c0-4 4-4.500 6.500-8 2.500 3.500 6.500 4 6.500 8zM6.500 13v7M17.500 13v7M3.500 20h17M10 20v-2.500a2 2 0 0 1 4 0V20"/>',
    sleep: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
    before: '<path d="M9 5l7 7-7 7"/>',
    after: '<path d="M15 5l-7 7 7 7"/>',
    again: '<path d="M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5"/>',
  };
  const icon = (name) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  // ---- What belongs to a set, and how much of it is done ------------------
  const itemsOf = (state, set) =>
    QS_ATHKAR[set].filter(
      (item) =>
        (state.settings.length === "full" || item.core) &&
        (!item.only || item.only.includes(state.log.prayer)),
    );
  const said = (state, set, item) =>
    Math.min(state.log.counts[set]?.[item.id] || 0, item.count);
  const isDone = (state, set, item) => said(state, set, item) >= item.count;

  function progress(state, set) {
    const items = itemsOf(state, set);
    const done = items.filter((item) => isDone(state, set, item)).length;
    return { done, total: items.length, part: done / items.length };
  }
  function statusText({ done, total }) {
    if (done === total) return "تمّت، تقبّل الله";
    return done ? `${toAr(done)} من ${toAr(total)}` : `${toAr(total)} ${total > 10 ? "ذكرًا" : "أذكار"}`;
  }
  const star = (state, set) => {
    const { part } = progress(state, set);
    return `<i class="ak-star${part === 1 ? " is-done" : ""}" style="--part:${part}">${icon(part === 1 ? "check" : set)}</i>`;
  };

  // ---- The four cards (icon panel and side panel) -------------------------
  function cards(box, onState) {
    box.classList.add("ak-cards");
    box.addEventListener("click", (e) => {
      const card = e.target.closest("button");
      if (card) open(card.dataset.set);
    });
    QS_athkar.watch((state) => {
      box.hidden = !state.settings.enabled;
      const focused = box.contains(document.activeElement)
        ? document.activeElement.dataset.set
        : null;
      box.innerHTML = Object.entries(SETS)
        .map(
          ([set, { tab }]) => `
          <button type="button" class="ak-card${set === state.current ? " is-now" : ""}" data-set="${set}">
            ${star(state, set)}
            <span><b>${tab}</b><small>${statusText(progress(state, set))}</small></span>
          </button>`,
        )
        .join("");
      if (focused) box.querySelector(`[data-set="${focused}"]`).focus();
      onState?.(state);
    });
  }

  // ---- One small button for the set of this moment (new tab) --------------
  function pill(button) {
    let set = "morning";
    button.addEventListener("click", () => open(set));
    const draw = (state) => {
      set = state.current;
      button.hidden = !state.settings.enabled;
      button.innerHTML = `${star(state, set)}<span><b>${SETS[set].name}</b><small>${statusText(progress(state, set))}</small></span>`;
    };
    QS_athkar.watch(draw);
    // The day moves on while the page stays open
    setInterval(() => QS_athkar.get().then(draw), 60 * 1000);
  }

  // ---- Settings -----------------------------------------------------------
  const AFTER = [[15, "ربع ساعة"], [30, "نصف ساعة"], [60, "ساعة"], [120, "ساعتين"]];
  const ROWS = [
    { key: "length", label: "المجموعة", options: [["full", "كاملة"], ["short", "مختصرة"]] },
    { key: "size", label: "حجم الخط", options: [[1, "صغير"], [2, "متوسط"], [3, "كبير"]] },
    { key: "autoNext", label: "الانتقال تلقائيًا بعد إتمام الذكر" },
    { key: "virtues", label: "إظهار الفضل والمصدر" },
    { key: "sound", label: "صوت خفيف مع العدّ" },
    { title: "التذكير" },
    { key: "remindMorning", label: "أذكار الصباح" },
    { key: "morningAfter", label: "بعد الفجر بـ", options: AFTER, under: "remindMorning" },
    { key: "remindEvening", label: "أذكار المساء" },
    { key: "eveningAfter", label: "بعد العصر بـ", options: AFTER, under: "remindEvening" },
    { key: "remindSleep", label: "أذكار النوم" },
    { key: "sleepAt", label: "الساعة", time: true, under: "remindSleep" },
    { key: "afterPrayer", label: "أذكار الصلاة عند الضغط على «صليت»" },
  ];

  let forms = 0;
  function settingsForm(box) {
    const id = `ak-form${++forms}`;
    box.classList.add("ak-form");
    box.innerHTML = ROWS.map(({ key, label, title, options, time, under }) => {
      if (title) return `<h3>${title}</h3>`;
      const sub = under ? ` data-under="${under}"` : "";
      if (options)
        return `<div class="ak-row" role="radiogroup" aria-label="${label}"${sub}><span>${label}</span><span class="ak-seg">${options
          .map(
            ([value, text]) =>
              `<label><input type="radio" name="${id}-${key}" data-key="${key}" value="${value}" /><span>${text}</span></label>`,
          )
          .join("")}</span></div>`;
      const input = time
        ? `<input type="time" data-key="${key}" required />`
        : `<input type="checkbox" role="switch" class="ak-switch" data-key="${key}" />`;
      return `<label class="ak-row"${sub}><span>${label}</span>${input}</label>`;
    }).join("");
    box.addEventListener("change", ({ target }) => {
      const { key } = target.dataset;
      if (target.type === "time" && !target.value) return; // half typed
      QS_athkar.set({
        [key]:
          target.type === "checkbox"
            ? target.checked
            : typeof QS_athkar.DEFAULTS[key] === "number"
              ? Number(target.value)
              : target.value,
      });
    });
    QS_athkar.watch(({ settings }) => {
      for (const input of box.querySelectorAll("[data-key]")) {
        const value = settings[input.dataset.key];
        if (input.type === "checkbox") input.checked = value;
        else if (input.type === "radio") input.checked = input.value === String(value);
        else if (input !== document.activeElement) input.value = value;
      }
      for (const row of box.querySelectorAll("[data-under]"))
        row.hidden = !settings[row.dataset.under];
    });
  }

  // ---- The reader ---------------------------------------------------------
  let dialog = null;
  let q = null;
  let state = null;
  let set = "morning";
  let at = 0; // which dhikr; items.length = the closing page
  let pending = 0; // own changes still being saved
  let moving = null; // timer of the automatic move

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "ak";
    dialog.lang = "ar";
    dialog.dir = "rtl";
    dialog.setAttribute("aria-label", "الأذكار");
    dialog.innerHTML = `
      <header class="ak-top">
        <button type="button" class="ak-icon" data-do="settings" title="إعدادات الأذكار" aria-label="إعدادات الأذكار" aria-expanded="false">${icon("settings")}</button>
        <div class="ak-tabs" role="group" aria-label="أقسام الأذكار">
          ${Object.entries(SETS)
            .map(([key, { tab }]) => `<button type="button" data-set="${key}">${tab}</button>`)
            .join("")}
        </div>
        <button type="button" class="ak-icon" data-do="close" title="إغلاق" aria-label="إغلاق">${icon("close")}</button>
      </header>
      <div class="ak-stage">
        <svg class="ak-arch" aria-hidden="true">
          <defs>
            <pattern id="ak-khatam" width="60" height="60" viewBox="0 0 48 48" patternUnits="userSpaceOnUse">
              <path d="M24 0L48 24L24 48L0 24ZM7 7H41V41H7ZM24 14L34 24L24 34L14 24ZM17 17H31V31H17Z"/>
            </pattern>
            <linearGradient id="ak-fade" x1="0" y1="0" x2="0" y2="1">
              <stop stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/>
            </linearGradient>
            <mask id="ak-mask"><rect width="100%" height="100%" fill="url(#ak-fade)"/></mask>
          </defs>
          <path class="ak-pane"/>
          <g mask="url(#ak-mask)"><path class="ak-lattice"/></g>
          <path class="ak-line"/>
          <path class="ak-line ak-line--done" pathLength="1"/>
          <g class="ak-beads"></g>
        </svg>
        <div class="ak-inside">
          <p class="ak-where"></p>
          <div class="ak-text" tabindex="-1"><div class="ak-page" aria-live="polite"></div></div>
          <div class="ak-count">
            <button type="button" class="ak-icon" data-do="before" title="السابق" aria-label="الذكر السابق">${icon("before")}</button>
            <button type="button" class="ak-tap">
              <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"/><circle class="ak-ring" cx="50" cy="50" r="47" pathLength="1"/></svg>
              <i></i><span></span>
            </button>
            <button type="button" class="ak-icon" data-do="after" title="التالي" aria-label="الذكر التالي">${icon("after")}</button>
          </div>
          <button type="button" class="ak-again" data-do="again">${icon("again")} أعد عدّ هذا الذكر</button>
        </div>
      </div>
      <div class="ak-settings" hidden><div></div></div>`;
    document.body.append(dialog);
    q = (sel) => dialog.querySelector(sel);
    settingsForm(q(".ak-settings > div"));

    dialog.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (button?.dataset.set) return show(button.dataset.set);
      if (button?.dataset.do) return actions[button.dataset.do]();
      if (button?.classList.contains("ak-tap")) return tap();
      const bead = e.target.closest("[data-at]");
      if (bead) return go(Number(bead.dataset.at));
      // Anywhere in the arch counts too, unless text is being selected
      if (e.target.closest(".ak-inside") && !String(getSelection())) tap();
    });
    dialog.addEventListener("keydown", (e) => {
      e.stopPropagation(); // the page behind has its own keys
      if (!q(".ak-settings").hidden) {
        if (e.key === "Escape") {
          e.preventDefault();
          actions.settings();
        }
        return;
      }
      // Right to left: the next one is on the left
      if (e.key === "ArrowLeft") return actions.after();
      if (e.key === "ArrowRight") return actions.before();
      if (e.key !== " " && e.key !== "Enter") return;
      const button = e.target.closest("button");
      if (button && !button.classList.contains("ak-tap")) return;
      e.preventDefault();
      if (!e.repeat) tap();
    });
    dialog.addEventListener("close", () => clearTimeout(moving));
    new ResizeObserver(() => dialog.open && drawArch()).observe(q(".ak-stage"));

    QS_athkar.watch((next) => {
      if (!state || pending) return; // mine is newer
      const before = itemsOf(state, set)[at]?.id;
      state = next;
      if (!dialog.open) return;
      // The list may have changed (short set, another prayer): keep the place
      const items = itemsOf(state, set);
      const same = items.findIndex((item) => item.id === before);
      at = same >= 0 ? same : Math.min(at, items.length);
      render();
    });
  }

  const actions = {
    close: () => dialog.close(),
    settings() {
      const panel = q(".ak-settings");
      panel.hidden = !panel.hidden;
      q(".ak-stage").inert = !panel.hidden;
      q('[data-do="settings"]').setAttribute("aria-expanded", String(!panel.hidden));
      if (panel.hidden) q(".ak-tap").focus();
    },
    before: () => go(at - 1),
    after: () => go(at + 1),
    again() {
      const item = itemsOf(state, set)[at];
      if (item) count(item, 0);
    },
    async restart() {
      await QS_athkar.restart(set);
      state = await QS_athkar.get();
      go(0);
    },
  };

  async function open(name) {
    if (!dialog) build();
    state = await QS_athkar.get();
    if (!q(".ak-settings").hidden) actions.settings();
    if (!dialog.open) dialog.showModal();
    show(SETS[name] ? name : state.current);
    q(".ak-tap").focus({ preventScroll: true });
    QS_athkar.clearReminder(set);
  }

  function show(name) {
    if (!q(".ak-settings").hidden) actions.settings();
    set = name;
    const first = itemsOf(state, set).findIndex((item) => !isDone(state, set, item));
    at = first < 0 ? itemsOf(state, set).length : first;
    render(true);
  }

  function go(to) {
    clearTimeout(moving);
    const last = itemsOf(state, set).length;
    // The closing page opens only when everything has been said
    const end = progress(state, set).part === 1 ? last : last - 1;
    const next = Math.max(0, Math.min(to, end));
    if (next === at) return;
    at = next;
    render(true);
  }

  // ---- Counting
  function count(item, n) {
    clearTimeout(moving);
    const counts = state.log.counts;
    counts[set] = { ...counts[set], [item.id]: n };
    pending++;
    const saving = [QS_athkar.saveCount(set, item.id, n)];
    if (n && progress(state, set).part === 1) saving.push(QS_athkar.finish(set));
    Promise.all(saving).finally(async () => {
      if (--pending) return;
      const saved = await QS_athkar.get();
      if (!pending) state = saved;
    });
    render();
  }

  function tap() {
    const items = itemsOf(state, set);
    const item = items[at];
    if (!item) return;
    if (isDone(state, set, item)) return advance();
    const n = said(state, set, item) + 1;
    count(item, n);
    if (state.settings.sound) tick(n === item.count);
    if (!calm)
      q(".ak-tap i").animate(
        { scale: [0.9, 1], rotate: ["-22.5deg", "0deg"] },
        { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    if (n === item.count && (state.settings.autoNext || progress(state, set).part === 1))
      moving = setTimeout(advance, 650);
  }

  // To the next one still to be said; then the ones skipped earlier
  function advance() {
    const items = itemsOf(state, set);
    const left = (item) => !isDone(state, set, item);
    let next = items.findIndex((item, i) => i > at && left(item));
    if (next < 0) next = items.findIndex(left);
    go(next < 0 ? items.length : next);
  }

  let audio = null;
  function tick(last) {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = "sine";
    tone.frequency.value = last ? 880 : 520;
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (last ? 0.5 : 0.09));
    tone.connect(gain).connect(audio.destination);
    tone.start(t);
    tone.stop(t + 0.5);
  }

  // ---- Drawing
  const SVG = "http://www.w3.org/2000/svg";
  function drawArch() {
    const stage = q(".ak-stage");
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!W || !H) return;
    const half = Math.min(W / 2 - 16, 430);
    const [cx, top, base] = [W / 2, 16, H - 16];
    const rise = Math.min(half * 0.5, (base - top) * 0.42);
    const [r, l, s] = [cx + half, cx - half, top + rise];
    const d =
      `M${r} ${base}V${s}` +
      `C${r} ${s - rise * 0.56} ${cx + half * 0.52} ${top + rise * 0.2} ${cx} ${top}` +
      `C${cx - half * 0.52} ${top + rise * 0.2} ${l} ${s - rise * 0.56} ${l} ${s}V${base}`;
    q(".ak-arch").setAttribute("viewBox", `0 0 ${W} ${H}`);
    q("#ak-khatam").setAttribute("patternTransform", `translate(${cx - 30} ${top})`);
    for (const sel of [".ak-pane", ".ak-lattice"]) q(sel).setAttribute("d", d + "Z");
    for (const line of dialog.querySelectorAll(".ak-line")) line.setAttribute("d", d);
    stage.style.setProperty("--half", `${half}px`);
    stage.style.setProperty("--rise", `${rise}px`);
    drawBeads();
    fitText();
  }

  // One star for each dhikr, from the right foot over the top to the left
  function drawBeads() {
    const items = itemsOf(state, set);
    const line = q(".ak-line");
    const length = line.getTotalLength();
    const beads = q(".ak-beads");
    beads.textContent = "";
    items.forEach((item, i) => {
      const { x, y } = line.getPointAtLength(((i + 0.5) / items.length) * length);
      const bead = document.createElementNS(SVG, "g");
      bead.dataset.at = i;
      bead.setAttribute("transform", `translate(${x} ${y})`);
      bead.setAttribute(
        "class",
        `ak-bead${isDone(state, set, item) ? " is-done" : ""}${i === at ? " is-here" : ""}`,
      );
      bead.innerHTML =
        '<circle r="15"/><path d="M0-7L7 0L0 7L-7 0ZM-5-5H5V5H-5Z"/>';
      beads.append(bead);
    });
    // The outline fills up to the last star that is lit without a gap
    const gap = items.findIndex((item) => !isDone(state, set, item));
    const part = gap < 0 ? 1 : gap ? (gap - 0.5) / items.length : 0;
    q(".ak-line--done").style.strokeDasharray = `${part} 2`;
  }

  // The largest size that fits; very long ones scroll
  function fitText() {
    const text = q(".ak-page .ak-dhikr");
    if (!text) return;
    const box = q(".ak-text");
    const small = box.clientWidth < 420;
    const scale = [0.84, 1, 1.22][state.settings.size - 1] || 1;
    const [most, least] = small ? [27, 18] : [42, 23];
    let size = most * scale;
    do text.style.fontSize = `${size}px`;
    while (box.scrollHeight > box.clientHeight + 1 && (size -= 1) >= least * scale);
    box.classList.toggle("is-long", box.scrollHeight > box.clientHeight + 1);
  }

  const escape = (text) => text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);

  function dhikrPage(item) {
    const { virtues } = state.settings;
    return `
      ${item.note ? `<p class="ak-note">${item.note}</p>` : ""}
      <p class="ak-dhikr">${escape(item.text).replace(/\n/g, "<br>").replace(/\u06dd[٠-٩]+/g, "<span>$&</span>")}</p>
      ${virtues && item.virtue ? `<p class="ak-virtue">${item.virtue}</p>` : ""}
      ${virtues && item.source ? `<p class="ak-source">${item.source}</p>` : ""}`;
  }

  // Seven days, one star each: a third for every set finished
  function endPage() {
    const today = new Date(`${state.now.day}T12:00`);
    const week = [...Array(7).keys()].map((i) => {
      const date = new Date(today);
      date.setDate(date.getDate() - 6 + i);
      const done = (state.days[date.toLocaleDateString("en-CA")] || []).filter((s) => s !== "prayer");
      const day = date.toLocaleDateString("ar-EG", { weekday: "short" });
      return `<li${i === 6 ? ' class="is-today"' : ""} aria-label="${day}: ${toAr(done.length)} من ٣"><i style="--part:${done.length / 3}"></i>${i === 6 ? "اليوم" : day}</li>`;
    });
    return `
      <div class="ak-end">
        <h2>تقبّل الله منك</h2>
        <p>أتممت ${title()}</p>
        <ul class="ak-week" aria-label="الصباح والمساء والنوم في آخر سبعة أيام">${week.join("")}</ul>
        <p class="ak-source">كل نجمة يوم، وتكتمل بأذكار الصباح والمساء والنوم</p>
        <div class="ak-choices">
          <button type="button" class="ak-main" data-do="close">إغلاق</button>
          <button type="button" data-do="restart">قراءتها مرة أخرى</button>
        </div>
      </div>`;
  }

  const title = () =>
    set === "prayer" ? `أذكار بعد صلاة ${PRAYERS[state.log.prayer]}` : SETS[set].name;

  let drawn = "";
  function render(moved) {
    const items = itemsOf(state, set);
    const item = items[at];
    dialog.classList.toggle("is-end", !item);
    for (const tab of dialog.querySelectorAll(".ak-tabs button")) {
      tab.setAttribute("aria-pressed", String(tab.dataset.set === set));
      tab.classList.toggle("is-done", progress(state, tab.dataset.set).part === 1);
    }
    q(".ak-where").textContent = item
      ? `${title()} · ${toAr(at + 1)} من ${toAr(items.length)}`
      : "";

    const html = item ? dhikrPage(item) : endPage();
    if (html !== drawn || moved) {
      const page = q(".ak-page");
      page.innerHTML = drawn = html;
      q(".ak-text").scrollTop = 0;
      if (moved && !calm)
        page.animate(
          { opacity: [0, 1], translate: ["0 14px", "0 0"] },
          { duration: 480, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
    }

    if (item) {
      const n = said(state, set, item);
      const done = n >= item.count;
      const button = q(".ak-tap");
      button.classList.toggle("is-done", done);
      button.querySelector("span").innerHTML = done ? icon("check") : toAr(item.count - n);
      button.setAttribute(
        "aria-label",
        done ? "تم. التالي" : `عُدّ. بقي ${toAr(item.count - n)} من ${toAr(item.count)}`,
      );
      q(".ak-ring").style.strokeDasharray = `${n / item.count} 2`;
      q('[data-do="before"]').disabled = at === 0;
      q('[data-do="after"]').disabled = at === items.length - 1 && progress(state, set).part < 1;
      q(".ak-again").style.visibility = n ? "" : "hidden";
    }
    drawArch();
  }

  return { open, cards, pill, settingsForm };
})();
