/* =========================================================
 * Quran Snippets — the mihrab popup
 * One small arch used by every popup: the verse, the azan and the
 * "did you pray?" and athkar reminders. Used by content-script.js and newtab.js.
 * Styled by toast.css inside a shadow root, so websites can't affect it.
 * ========================================================= */

self.QS_arch = (function () {
  "use strict";

  const asset = (path) => chrome.runtime.getURL(`assets/${path}`);

  // ---- Background photo --------------------------------------------------
  // Keys match qs_bg_theme values.
  const THEME_IMAGES = {
    reading: "aaron-burden-6jYoil2GhVk-unsplash.webp",
    minarets: "ali-arif-soydas-uwzPks8CE3k-unsplash.webp",
    storm: "breno-machado-in9-n0JwgZ0-unsplash.webp",
    mosque: "david-monje-8vyCtLPlEBo-unsplash.webp",
    space: "nasa-Q1p7bh3SHj8-unsplash.webp",
    crescent: "mosque-crescent.webp",
    valley: "golden-valley.webp",
    cover: "amirhadi-manavi-moghadam-ZqUarOSIkwg-unsplash.webp",
    pair: "amirhadi-manavi-moghadam-islFeSyDrRI-unsplash.webp",
    sunset: "anees-ur-rehman-0Sv1gUGlHkk-unsplash.webp",
    night: "engin-akyurt-cX9HBsPHIT0-unsplash.webp",
    mihrab: "firat-sahin-z-FotQ0wOqc-unsplash.webp",
    dome: "husien-bisky-7BJLevWXr5c-unsplash.webp",
    prayer: "imad-alassiry-o9okmKW4MMI-unsplash.webp",
    cairo: "omar-elsharawy-pwMbtwA9LRc-unsplash.webp",
  };

  function applyTheme(root, key) {
    const file = THEME_IMAGES[key];
    if (!file) {
      root.removeAttribute("data-qs-theme");
      root.style.removeProperty("--photo");
      return;
    }
    root.setAttribute("data-qs-theme", key);
    root.style.setProperty(
      "--photo",
      `url("${asset(`images/background/${file}`)}")`,
    );
  }

  const savedTheme = () =>
    new Promise((resolve) =>
      chrome.storage.local.get(["qs_bg_theme"], (data) =>
        resolve(data.qs_bg_theme || "minarets"),
      ),
    );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.qs_bg_theme) return;
    for (const { root } of stack)
      applyTheme(root, changes.qs_bg_theme.newValue || "minarets");
  });

  // ---- Fonts and styles --------------------------------------------------
  // Fonts are added from bytes, so they work on sites that block outside
  // fonts, and no request leaves the browser.
  let fontsLoading = null;
  function loadFonts() {
    const ARABIC =
      "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFC";
    fontsLoading ??= Promise.all(
      [
        ["QS UI", "Alexandria-arabic", { weight: "400 600", unicodeRange: ARABIC }],
        ["QS UI", "Alexandria-latin", { weight: "400 600", unicodeRange: "U+0000-024F, U+2000-206F" }],
        ["QS Quran", "AmiriQuran-arabic", { unicodeRange: ARABIC }],
      ].map(async ([family, file, options]) => {
        const res = await fetch(asset(`fonts/${file}.woff2`));
        const face = new FontFace(family, await res.arrayBuffer(), options);
        document.fonts.add(await face.load());
      }),
    ).catch((err) => console.warn("[Quran Snippets] fonts failed", err));
    return fontsLoading;
  }

  let sheetLoading = null;
  function loadSheet() {
    sheetLoading ??= fetch(asset("css/toast.css"))
      .then((res) => res.text())
      .then((css) => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        return sheet;
      });
    return sheetLoading;
  }

  const ready = () =>
    Promise.all([loadSheet(), loadFonts()]).then(([sheet]) => sheet);

  // ---- Icons -------------------------------------------------------------
  const ICONS = {
    play: '<path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    tafsir:
      '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2zM8 7h8M8 11h8"/>',
    translation:
      '<path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
    another:
      '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
    prev: '<path d="M7 5l9 7-9 7zM19 5v14"/>',
    next: '<path d="M17 5l-9 7 9 7zM5 5v14"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    mute: '<path d="M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    beads:
      '<circle cx="12" cy="4" r="2"/><circle cx="18" cy="7.5" r="2"/><circle cx="18" cy="14" r="2"/><circle cx="6" cy="7.5" r="2"/><circle cx="6" cy="14" r="2"/><path d="M8 15.5l4 2.5 4-2.5M12 18v4"/>',
  };
  const icon = (name) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  // ---- Stacking: popups open together sit under each other ----------------
  const stack = []; // open popups, top one first
  let baseTop = 0; // kept free for the small player
  function setTop(px) {
    baseTop = px;
    arrange();
  }
  function arrange() {
    let top = 12 + baseTop;
    for (const { card } of stack) {
      card.style.setProperty("--top", `${top}px`);
      top += card.offsetHeight + 8;
    }
  }

  // ---- The arch ----------------------------------------------------------
  // order:    place in the stack, lowest on top
  // duration: ms until it closes; the outline burns down over that time
  // fixed:    true = the time never pauses (it follows a real event)
  function open(sheet, options) {
    const { name, theme, label, role, html, order, duration, fixed, atBottom } =
      options;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.createElement("div");
    root.className = `qs-root qs-${name}-root`;
    if (atBottom) root.setAttribute("data-at", "bottom");
    applyTheme(root, theme);
    const shadow = root.attachShadow({ mode: "open" });
    shadow.adoptedStyleSheets = [sheet];
    shadow.innerHTML = `
      <section class="card is-${name}" lang="ar" role="${role || "region"}">
        <div class="photo"></div>
        <svg class="lines" aria-hidden="true">
          <defs>
            <pattern id="qs-khatam" width="36" height="36" patternUnits="userSpaceOnUse" viewBox="0 0 48 48">
              <path d="M24 0L48 24L24 48L0 24ZM7 7H41V41H7ZM24 14L34 24L24 34L14 24ZM17 17H31V31H17Z"/>
            </pattern>
            <linearGradient id="qs-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="90">
              <stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
            </linearGradient>
            <mask id="qs-mask"><rect width="100%" height="100%" fill="url(#qs-fade)"/></mask>
          </defs>
          <g mask="url(#qs-mask)"><path class="lattice"/></g>
          <path class="track"/>
          <path class="timer" pathLength="1"/>
          <path class="node" d="M0-6.500L6.500 0L0 6.500L-6.500 0ZM-4.600-4.600H4.600V4.600H-4.600Z"/>
        </svg>
        ${html}
      </section>`;
    const q = (sel) => shadow.querySelector(sel);
    const card = q(".card");
    card.setAttribute("aria-label", label);

    function draw() {
      const w = card.clientWidth;
      const h = card.clientHeight;
      if (!w || !h) return;
      const [cx, l, r, t, b, c] = [w / 2, 2, w - 2, 8, h - 2, 18];
      const half = cx - 2;
      const rise = w * 0.15;
      const s = t + rise;
      const d =
        `M${cx} ${b}H${r - c}Q${r} ${b} ${r} ${b - c}V${s}` +
        `C${r} ${s - rise * 0.56} ${cx + half * 0.52} ${t + rise * 0.2} ${cx} ${t}` +
        `C${cx - half * 0.52} ${t + rise * 0.2} ${l} ${s - rise * 0.56} ${l} ${s}` +
        `V${b - c}Q${l} ${b} ${l + c} ${b}H${cx}`;
      q(".lines").setAttribute("viewBox", `0 0 ${w} ${h}`);
      q("#qs-khatam").setAttribute(
        "patternTransform",
        `translate(${cx - 18} ${t})`,
      );
      for (const sel of [".lattice", ".track", ".timer"])
        q(sel).setAttribute("d", d);
      q(".node").setAttribute("transform", `translate(${cx} ${t})`);
      q(".photo").style.clipPath = `path("${d}Z")`;
    }
    const resize = new ResizeObserver(() => {
      draw();
      arrange();
    });

    // ---- Time left. The animation is the clock, so pausing it is exact.
    const FULL = "0.5 0 0.5 1";
    const EMPTY = "0 1 0 1";
    const pauseReasons = new Set();
    let started = false;
    const timer = q(".timer").animate(
      { strokeDasharray: [FULL, EMPTY] },
      { duration, fill: "both" },
    );
    timer.pause();
    timer.onfinish = () => close();
    // In a background tab animations wait; a popup tied to a real event
    // must be gone by the time the person comes back.
    const deadline = fixed ? setTimeout(() => close(), duration) : null;
    const syncTimer = () => {
      if (!started || self_.closing) return;
      if (pauseReasons.size) timer.pause();
      else if (timer.playState === "paused") timer.play();
    };
    const hold = (reason) => {
      pauseReasons.add(reason);
      syncTimer();
    };
    const release = (reason) => {
      pauseReasons.delete(reason);
      syncTimer();
    };
    if (!fixed) {
      card.addEventListener("mouseenter", () => hold("hover"));
      card.addEventListener("mouseleave", () => release("hover"));
      // Keyboard focus also holds it; focus left behind by a click doesn't.
      card.addEventListener("focusin", (e) => {
        if (e.target.matches(":focus-visible")) hold("focus");
      });
      card.addEventListener("focusout", () => release("focus"));
    }
    card.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    });

    // ---- Tips: word meanings and button names (anything with data-tip)
    const events = new AbortController();
    let tip = null;
    let tipFor = null;
    function hideTip() {
      tip?.remove();
      tip = tipFor = null;
    }
    function showTip(e) {
      const target = e.target.closest("[data-tip]");
      if (target === tipFor) return;
      hideTip();
      if (!target) return;
      tipFor = target;
      tip = document.createElement("div");
      tip.className = "tip";
      tip.textContent = target.dataset.tip;
      shadow.append(tip);
      // Above it, or below when there is no room; always on screen.
      const box = target.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = tip;
      const left = box.left + box.width / 2 - w / 2;
      tip.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + "px";
      tip.style.top =
        (box.top - h - 3 > 6 ? box.top - h - 3 : box.bottom + 4) + "px";
    }
    card.addEventListener("mouseover", showTip);
    card.addEventListener("mouseleave", hideTip);
    card.addEventListener("focusin", (e) => {
      if (e.target.matches(":focus-visible")) showTip(e);
    });
    card.addEventListener("focusout", hideTip);
    card.addEventListener("scroll", hideTip, { capture: true, passive: true });
    window.addEventListener("scroll", hideTip, {
      passive: true,
      signal: events.signal,
    });

    // ---- Closing
    function close({ now = false } = {}) {
      if (!self_.closing) {
        self_.closing = true;
        timer.onfinish = null;
        timer.pause();
        clearTimeout(deadline);
        events.abort();
        hideTip();
        stack.splice(stack.indexOf(self_), 1);
        arrange();
        self_.onclose?.();
        card.classList.remove("is-open");
        setTimeout(() => {
          resize.disconnect();
          root.remove();
        }, 400);
      }
      if (now) root.remove();
    }

    const self_ = { root, shadow, card, q, calm, order, hold, release, close };

    // ---- Opening: the outline builds from its feet, then time starts
    self_.show = () => {
      const at = stack.findIndex((other) => other.order > order);
      stack.splice(at < 0 ? stack.length : at, 0, self_);
      document.documentElement.appendChild(root);
      draw();
      arrange();
      resize.observe(card);
      void card.offsetWidth;
      card.classList.add("is-open");
      const begin = () => {
        started = true;
        syncTimer();
      };
      if (calm) begin();
      else
        q(".timer").animate(
          { strokeDasharray: [EMPTY, FULL] },
          { duration: 900, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        ).onfinish = begin;
    };
    return self_;
  }

  // ---- Prayer popups: one line and one main button -----------------------
  const notices = {}; // name -> { key, popup }, while wanted on screen

  async function notice(
    name,
    { key, title, action, onAction, onClose, ...options },
  ) {
    if (notices[name]?.key === key) return; // already showing this one
    hideNotice(name);
    const entry = (notices[name] = { key, popup: null });
    const until = Date.now() + options.duration;
    const [sheet, theme] = await Promise.all([ready(), savedTheme()]);
    const duration = until - Date.now();
    if (notices[name] !== entry) return; // stopped or replaced meanwhile
    if (duration <= 0) return hideNotice(name);

    const popup = open(sheet, {
      ...options,
      name,
      theme,
      label: title,
      role: "alertdialog",
      duration,
      fixed: true,
      html: `
        <div class="title"></div>
        <div class="choices">
          <button type="button" class="main">${icon(action.icon)}<span></span></button>
          <button type="button" class="b-close" data-tip="إغلاق" aria-label="إغلاق">${icon("close")}</button>
        </div>`,
    });
    popup.q(".title").textContent = title;
    popup.q(".main span").textContent = action.text;
    popup.q(".main").addEventListener("click", () => {
      onAction();
      popup.close();
    });
    popup.q(".b-close").addEventListener("click", () => popup.close());
    popup.onclose = () => {
      if (notices[name] === entry) delete notices[name];
      onClose?.();
    };
    entry.popup = popup;
    popup.show();
  }

  function hideNotice(name) {
    const entry = notices[name];
    delete notices[name];
    entry?.popup?.close();
  }

  const showAzan = (prayerName, remainingMs) =>
    notice("azan", {
      key: prayerName,
      title: `حان الآن موعد صلاة ${prayerName}`,
      action: { icon: "mute", text: "إسكات الأذان" },
      onAction() {
        try {
          chrome.runtime.sendMessage({ type: "qs-stop-azan" }, () => {
            void chrome.runtime.lastError;
          });
        } catch {}
      },
      order: 0,
      duration: remainingMs || 60000,
    });

  const showReminder = (prayerKey, prayerName, { onPrayed, ...options } = {}) =>
    notice("reminder", {
      key: prayerKey || prayerName,
      title: `هل صليت ${prayerName}؟`,
      action: { icon: "check", text: "صليت" },
      onAction() {
        logPrayer(prayerKey, prayerName);
        onPrayed?.();
      },
      order: 1,
      duration: 12000,
      ...options,
    });

  const showAthkar = (title, { onStart, ...options }) =>
    notice("athkar", {
      key: title,
      title,
      action: { icon: "beads", text: "ابدأ" },
      onAction: onStart,
      order: 1,
      ...options,
    });

  function logPrayer(prayerKey, prayerName) {
    try {
      chrome.storage.local.get(["qs_prayer_log"], (data) => {
        const log = Array.isArray(data.qs_prayer_log) ? data.qs_prayer_log : [];
        log.push({
          prayerKey,
          prayerName,
          date: new Date().toLocaleDateString("en-CA"),
          confirmedAt: Date.now(),
        });
        chrome.storage.local.set({ qs_prayer_log: log });
      });
      if (prayerKey)
        chrome.runtime
          .sendMessage({ type: "qs-did", action: "prayer", key: prayerKey })
          .catch(() => {});
    } catch {}
  }

  return {
    ready,
    loadSheet,
    applyTheme,
    savedTheme,
    setTop,
    open,
    icon,
    showAzan,
    hideAzan: () => hideNotice("azan"),
    logPrayer,
    showReminder,
    hideReminder: () => hideNotice("reminder"),
    showAthkar,
    hideAthkar: () => hideNotice("athkar"),
  };
})();
