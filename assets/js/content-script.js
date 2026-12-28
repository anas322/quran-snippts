/* =========================================================
 * Quran Snippets — content script
 * Injects a verse toast on external page navigation.
 * DOM matches the .qs-* class system in style.css exactly.
 * ========================================================= */

(function () {
  "use strict";

  const API_BASE = "https://api.quran.com/api/v4";
  const AUDIO_BASE = "https://audio.qurancdn.com";
  const TRANSLATION_ID = 20; // Sahih International (EN)
  const RECITER_ID = 4; // Abu Bakr al-Shatri — default reciter
  const DEFAULT_TAFSIR_ID = 16; // Al-Muyassar
  const SHOW_MS = 10000; // auto-dismiss delay
  const AZAN_BANNER_ID = "qs-azan-silencer-root";

  // Mirrors the TAFSIRS list in popup.js so we can label the panel.
  const TAFSIR_LABELS = {
    16: "الميسر",
    91: "السعدي",
    14: "ابن كثير",
    93: "الوسيط (طنطاوي)",
    94: "البغوي",
    15: "الطبري",
    90: "القرطبي",
  };

  function getPrefsSync(defaults) {
    return new Promise((resolve) => {
      try {
        if (chrome && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get(["qs_prefs", "qs_bg_theme"], (data) => {
            resolve({
              ...defaults,
              ...(data.qs_prefs || {}),
              _bgTheme: data.qs_bg_theme || "glass",
            });
          });
          return;
        }
      } catch {}
      resolve({ ...defaults });
    });
  }

  const SURAHS = [
    "الفاتحة",
    "البقرة",
    "آل عمران",
    "النساء",
    "المائدة",
    "الأنعام",
    "الأعراف",
    "الأنفال",
    "التوبة",
    "يونس",
    "هود",
    "يوسف",
    "الرعد",
    "إبراهيم",
    "الحجر",
    "النحل",
    "الإسراء",
    "الكهف",
    "مريم",
    "طه",
    "الأنبياء",
    "الحج",
    "المؤمنون",
    "النور",
    "الفرقان",
    "الشعراء",
    "النمل",
    "القصص",
    "العنكبوت",
    "الروم",
    "لقمان",
    "السجدة",
    "الأحزاب",
    "سبأ",
    "فاطر",
    "يس",
    "الصافات",
    "ص",
    "الزمر",
    "غافر",
    "فصلت",
    "الشورى",
    "الزخرف",
    "الدخان",
    "الجاثية",
    "الأحقاف",
    "محمد",
    "الفتح",
    "الحجرات",
    "ق",
    "الذاريات",
    "الطور",
    "النجم",
    "القمر",
    "الرحمن",
    "الواقعة",
    "الحديد",
    "المجادلة",
    "الحشر",
    "الممتحنة",
    "الصف",
    "الجمعة",
    "المنافقون",
    "التغابن",
    "الطلاق",
    "التحريم",
    "الملك",
    "القلم",
    "الحاقة",
    "المعارج",
    "نوح",
    "الجن",
    "المزمل",
    "المدثر",
    "القيامة",
    "الإنسان",
    "المرسلات",
    "النبأ",
    "النازعات",
    "عبس",
    "التكوير",
    "الانفطار",
    "المطففين",
    "الانشقاق",
    "البروج",
    "الطارق",
    "الأعلى",
    "الغاشية",
    "الفجر",
    "البلد",
    "الشمس",
    "الليل",
    "الضحى",
    "الشرح",
    "التين",
    "العلق",
    "القدر",
    "البينة",
    "الزلزلة",
    "العاديات",
    "القارعة",
    "التكاثر",
    "العصر",
    "الهمزة",
    "الفيل",
    "قريش",
    "الماعون",
    "الكوثر",
    "الكافرون",
    "النصر",
    "المسد",
    "الإخلاص",
    "الفلق",
    "الناس",
  ];

  // Resolve a quran.com audio path to a full URL.
  // The API returns plain relative paths for most reciters but protocol-relative
  // paths ("//mirrors.quranicaudio.com/...") for others. Blindly prepending
  // AUDIO_BASE to a protocol-relative path creates a triple-slash URL that 404s.
  function resolveAudioUrl(path) {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path; // already absolute
    if (path.startsWith("//")) return "https:" + path; // protocol-relative
    return `${AUDIO_BASE}/${path}`; // plain relative
  }

  function toAr(n) {
    return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  function fmtTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return toAr(m) + ":" + toAr(String(s).padStart(2, "0"));
  }

  function injectToast(verse, prefs) {
    const tafsirId = (prefs && prefs.tafsirId) || DEFAULT_TAFSIR_ID;
    const verseKey = verse.verse_key;
    const chapId = verse.chapter_id || Number(verseKey.split(":")[0]);
    const ayahNum = verse.verse_number || Number(verseKey.split(":")[1]);
    const surahName = SURAHS[chapId - 1] || "";
    const transText =
      verse.translations && verse.translations[0]
        ? (verse.translations[0].text || "").replace(/<[^>]+>/g, "").trim()
        : "";
    const audioUrl =
      verse.audio && verse.audio.url ? resolveAudioUrl(verse.audio.url) : null;
    const segments =
      verse.audio && Array.isArray(verse.audio.segments)
        ? verse.audio.segments
        : [];

    // Word-by-word spans
    const words = Array.isArray(verse.words)
      ? [...verse.words].sort((a, b) => (a.position || 0) - (b.position || 0))
      : [];
    const wordMap = new Map();

    const verseEl = document.createElement("p");
    verseEl.className = "qs-toast__verse";
    if (words.length) {
      words.forEach((w, idx) => {
        const text = w.text_uthmani || w.text || "";
        if (!text) return;
        const isWord = w.char_type_name !== "end";
        const span = document.createElement("span");
        span.className = isWord ? "qs-word" : "qs-word qs-word--marker";
        span.textContent = text;
        if (isWord) {
          if (w.translation?.text) span.dataset.tipEn = w.translation.text;
          if (w.transliteration?.text)
            span.dataset.tipTr = w.transliteration.text;
          wordMap.set(w.position || idx + 1, span);
        }
        verseEl.appendChild(span);
        if (idx < words.length - 1)
          verseEl.appendChild(document.createTextNode(" "));
      });
    } else {
      verseEl.textContent = verse.text_uthmani || "";
    }

    const transEl = document.createElement("p");
    transEl.className = "qs-toast__translation";
    transEl.textContent = transText;
    transEl.hidden = true;
    transEl.dir = "ltr";

    // Background image paths per theme (keys match qs_bg_theme values).
    // chrome.runtime.getURL() turns them into full extension URLs that
    // work in inline styles on any host page.
    const THEME_IMAGES = {
      reading: "assets/images/background/aaron-burden-6jYoil2GhVk-unsplash.jpg",
      minarets:
        "assets/images/background/ali-arif-soydas-uwzPks8CE3k-unsplash.jpg",
      storm: "assets/images/background/breno-machado-in9-n0JwgZ0-unsplash.jpg",
      mosque: "assets/images/background/david-monje-8vyCtLPlEBo-unsplash.jpg",
      space: "assets/images/background/nasa-Q1p7bh3SHj8-unsplash.jpg",
      crescent: "assets/images/background/mosque-crescent.png",
      valley: "assets/images/background/golden-valley.png",
    };

    // Apply theme key to a .qs-root element: sets data-qs-theme (accent
    // colours) AND --qs-bg-image (photo background on the toast).
    function applyThemeToRoot(rootEl, themeKey) {
      if (!themeKey || themeKey === "glass") {
        rootEl.removeAttribute("data-qs-theme");
        rootEl.style.removeProperty("--qs-bg-image");
        return;
      }
      rootEl.setAttribute("data-qs-theme", themeKey);
      const imgPath = THEME_IMAGES[themeKey];
      if (imgPath) {
        try {
          const url = chrome.runtime.getURL(imgPath);
          rootEl.style.setProperty("--qs-bg-image", `url("${url}")`);
        } catch {}
      }
    }

    // Toast root
    const root = document.createElement("div");
    root.className = "qs-root";
    root.setAttribute("dir", "rtl");
    // Apply the user's chosen background theme to both accent colour and photo.
    if (prefs && prefs._bgTheme) {
      applyThemeToRoot(root, prefs._bgTheme);
    }

    const toast = document.createElement("div");
    toast.className = "qs-toast";

    const header = document.createElement("div");
    header.className = "qs-toast__header";
    header.innerHTML = `
      <div class="qs-toast__ref">
        <div class="qs-toast__brand">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
          </svg>
        </div>
        <div class="qs-toast__meta">
          <div class="qs-toast__surah">سورة ${surahName}</div>
          <div class="qs-toast__ayah">الآية <b>${toAr(ayahNum)}</b></div>
        </div>
      </div>
      <button class="qs-btn qs-btn--icon qs-close-btn" data-tip="إغلاق">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>`;

    const body = document.createElement("div");
    body.className = "qs-toast__body";
    body.appendChild(verseEl);
    if (transText) body.appendChild(transEl);

    // Tafsir panel (initially hidden; populated on first click).
    const tafsirEl = document.createElement("div");
    tafsirEl.className = "qs-toast__tafsir";
    tafsirEl.hidden = true;
    tafsirEl.innerHTML = `
      <div class="qs-toast__tafsir-source">التفسير — ${TAFSIR_LABELS[tafsirId] || "تفسير"}</div>
      <p class="qs-toast__tafsir-text">جاري تحميل التفسير…</p>`;
    body.appendChild(tafsirEl);

    const actions = document.createElement("div");
    actions.className = "qs-toast__actions";

    const playBtn = document.createElement("button");
    playBtn.className = "qs-btn qs-btn--primary";
    playBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/>
      </svg><span>استماع</span>`;
    actions.appendChild(playBtn);

    if (transText) {
      const transBtn = document.createElement("button");
      transBtn.className = "qs-btn qs-btn--icon";
      transBtn.dataset.tip = "ترجمة";
      transBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 8l6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/>
          <path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>
        </svg>`;
      transBtn.addEventListener("click", () => {
        transEl.hidden = !transEl.hidden;
        transBtn.classList.toggle("qs-active", !transEl.hidden);
      });
      actions.appendChild(transBtn);
    }

    // Tafsir button — opens the interpretation panel below the verse.
    const tafsirBtn = document.createElement("button");
    tafsirBtn.className = "qs-btn qs-btn--icon";
    tafsirBtn.dataset.tip = "التفسير";
    tafsirBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        <path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>
      </svg>`;
    let tafsirLoaded = false;
    let tafsirLoading = false;
    tafsirBtn.addEventListener("click", async () => {
      const willShow = tafsirEl.hidden;
      tafsirEl.hidden = !willShow;
      tafsirBtn.classList.toggle("qs-active", willShow);
      // Opening the tafsir panel does NOT pause the auto-dismiss
      // countdown. Only hovering the toast pauses it; once the mouse
      // leaves, the countdown resumes and the toast is dismissed
      // even if the tafsir panel is still open.
      if (willShow && !tafsirLoaded && !tafsirLoading) {
        tafsirLoading = true;
        const textEl = tafsirEl.querySelector(".qs-toast__tafsir-text");
        try {
          const res = await fetch(
            `${API_BASE}/tafsirs/${tafsirId}/by_ayah/${verseKey}`,
          );
          if (!res.ok) throw new Error(String(res.status));
          const data = await res.json();
          const raw = (data && data.tafsir && data.tafsir.text) || "";
          const clean = raw
            .replace(/<[^>]+>/g, "")
            .replace(/\s+/g, " ")
            .trim();
          textEl.textContent = clean || "لا يتوفر تفسير لهذه الآية.";
          tafsirLoaded = true;
        } catch (err) {
          console.warn("[Quran Snippets] tafsir fetch failed", err);
          textEl.textContent = "تعذّر تحميل التفسير — حاول لاحقًا.";
        } finally {
          tafsirLoading = false;
        }
      }
    });
    actions.appendChild(tafsirBtn);

    const progress = document.createElement("div");
    progress.className = "qs-toast__progress";
    const progressBar = document.createElement("div");
    progressBar.className = "qs-toast__progress-bar";
    progress.appendChild(progressBar);

    toast.append(header, body, actions, progress);
    root.appendChild(toast);

    // Audio widget
    const audioRoot = document.createElement("div");
    audioRoot.className = "qs-root";

    const audioWidget = document.createElement("div");
    audioWidget.className = "qs-audio";
    audioWidget.innerHTML = `
      <button class="qs-audio__play">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/>
        </svg>
      </button>
      <div class="qs-audio__track qs-loading">
        <div class="qs-audio__track-fill"></div>
        <div class="qs-audio__track-handle"></div>
      </div>
      <div class="qs-audio__time">${toAr(0)}:${toAr("00")} / ${toAr(0)}:${toAr("00")}</div>
      <button class="qs-audio__close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>`;

    const audioEl = document.createElement("audio");
    audioEl.preload = "auto";
    audioWidget.appendChild(audioEl);
    audioRoot.appendChild(audioWidget);

    document.body.appendChild(root);
    document.body.appendChild(audioRoot);

    // ---- Word tooltip (JS-driven) ----------------------------------------
    // The old CSS ::after tooltip on .qs-word was clipped by the toast's
    // scrolling body (`overflow-y: auto`) on the first-line words. We
    // render the tooltip here as a fixed-positioned DOM node attached
    // outside the body so no ancestor overflow can clip it.
    const wordTip = document.createElement("div");
    wordTip.className = "qs-word-tip";
    wordTip.hidden = true;
    root.appendChild(wordTip);

    let wordTipTarget = null;

    function showWordTip(span) {
      const en = span.dataset.tipEn || "";
      const tr = span.dataset.tipTr || "";
      if (!en && !tr) return;
      wordTipTarget = span;
      wordTip.textContent = tr && en ? `${tr}\n${en}` : tr || en;
      wordTip.hidden = false;
      positionWordTip(span);
      // Force reflow before adding the visible class so the CSS
      // transition on opacity fires from 0.
      void wordTip.offsetWidth;
      wordTip.classList.add("qs-word-tip--visible");
    }

    function positionWordTip(span) {
      const rect = span.getBoundingClientRect();
      wordTip.style.left = `${rect.left + rect.width / 2}px`;
      wordTip.style.top = `${rect.top - 6}px`;
    }

    function hideWordTip() {
      wordTipTarget = null;
      wordTip.classList.remove("qs-word-tip--visible");
      wordTip.hidden = true;
    }

    // Event delegation: one set of listeners on the verse element,
    // instead of N listeners per word.
    verseEl.addEventListener("mouseover", (e) => {
      const span = e.target.closest(".qs-word");
      if (!span || !verseEl.contains(span)) return;
      if (!span.dataset.tipEn && !span.dataset.tipTr) return;
      if (span === wordTipTarget) return;
      showWordTip(span);
    });
    verseEl.addEventListener("mouseout", (e) => {
      const from = e.target.closest(".qs-word");
      const to =
        e.relatedTarget && e.relatedTarget.closest
          ? e.relatedTarget.closest(".qs-word")
          : null;
      if (from && from === wordTipTarget && to !== from) {
        hideWordTip();
      }
    });
    // Hide the tooltip if the user scrolls the verse body — otherwise
    // the fixed-positioned tip would stay stuck while the word moves.
    body.addEventListener("scroll", hideWordTip, { passive: true });
    window.addEventListener("scroll", hideWordTip, { passive: true });
    window.addEventListener("resize", hideWordTip);

    // Auto-dismiss
    let dismissed = false;
    let timerID = null;
    let timerStartedAt = 0;
    let timerRemaining = SHOW_MS;
    // Total duration used to compute the progress-bar fraction on pause.
    const timerTotal = SHOW_MS;
    // Reasons the timer is paused (hover, tafsir open, audio playing…).
    // The timer resumes only when the set is empty.
    const pauseReasons = new Set();

    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timerID);
      timerID = null;
      // Detach the global tooltip-hide listeners so they don't leak
      // after the toast has been removed from the DOM.
      window.removeEventListener("scroll", hideWordTip);
      window.removeEventListener("resize", hideWordTip);
      toast.classList.remove("qs-visible");
      setTimeout(() => {
        root.remove();
        audioRoot.remove();
      }, 650);
    }

    function startTimer(ms) {
      clearTimeout(timerID);
      timerRemaining = Math.max(0, ms);
      timerStartedAt = Date.now();
      // Force a reflow so the browser has a committed "before" value
      // for the transform, otherwise it may collapse two style writes
      // into one and skip the animation.
      void progressBar.offsetWidth;
      progressBar.style.transition = `transform ${timerRemaining}ms linear`;
      progressBar.style.transform = "scaleX(0)";
      timerID = setTimeout(dismiss, timerRemaining);
    }

    function pauseTimer(reason) {
      if (reason) pauseReasons.add(reason);
      if (dismissed || !timerID) return;
      clearTimeout(timerID);
      timerID = null;
      toast.classList.add("qs-paused");
      // Record how much time is left based on elapsed wall-clock time.
      const elapsed = Date.now() - timerStartedAt;
      timerRemaining = Math.max(0, timerRemaining - elapsed);
      // Freeze the progress bar at the exact remaining fraction. We do
      // NOT read getComputedStyle here — during the first frame after
      // startTimer(), the browser can still report the final value
      // (scaleX(0)) because the transition hasn't been painted yet,
      // which would make the bar visually disappear on pause.
      const fraction = Math.max(0, Math.min(1, timerRemaining / timerTotal));
      progressBar.style.transition = "none";
      progressBar.style.transform = `scaleX(${fraction})`;
    }

    function resumeTimer(reason) {
      if (reason) pauseReasons.delete(reason);
      if (dismissed || timerID) return;
      // If any other reason is still holding the timer, stay paused.
      if (pauseReasons.size > 0) return;
      toast.classList.remove("qs-paused");
      if (timerRemaining <= 100) {
        dismiss();
        return;
      }
      startTimer(timerRemaining);
    }

    requestAnimationFrame(() => {
      toast.classList.add("qs-visible");
      const rect = toast.getBoundingClientRect();
      audioWidget.style.top = rect.bottom + 8 + "px";
      startTimer(SHOW_MS);
    });

    // Hover on either the toast or its detached audio widget pauses.
    toast.addEventListener("mouseenter", () => pauseTimer("hover"));
    toast.addEventListener("mouseleave", () => resumeTimer("hover"));
    audioWidget.addEventListener("mouseenter", () => pauseTimer("hover-audio"));
    audioWidget.addEventListener("mouseleave", () =>
      resumeTimer("hover-audio"),
    );
    // Also pause while the toast has keyboard focus (accessibility).
    toast.addEventListener("focusin", () => pauseTimer("focus"));
    toast.addEventListener("focusout", () => resumeTimer("focus"));
    header.querySelector(".qs-close-btn").addEventListener("click", dismiss);

    // Audio
    const audioPlayBtn = audioWidget.querySelector(".qs-audio__play");
    const trackEl = audioWidget.querySelector(".qs-audio__track");
    const trackFill = audioWidget.querySelector(".qs-audio__track-fill");
    const trackHandle = audioWidget.querySelector(".qs-audio__track-handle");
    const timeEl = audioWidget.querySelector(".qs-audio__time");
    const closeAudioBtn = audioWidget.querySelector(".qs-audio__close");
    let activeWord = null;

    const PLAY_ICON = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/></svg>`;
    const PAUSE_ICON = `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;

    playBtn.addEventListener("click", () => {
      if (!audioUrl) return;
      // While audio is playing we keep the toast on-screen; the reason
      // is cleared when audio ends or the widget is closed below.
      pauseTimer("audio");
      audioWidget.style.top = toast.getBoundingClientRect().bottom + 8 + "px";
      audioWidget.classList.add("qs-visible");
      if (!audioEl.src) {
        audioEl.src = audioUrl;
        audioEl.load();
      }
      audioEl.play().catch(() => {});
    });

    audioEl.addEventListener("canplay", () =>
      trackEl.classList.remove("qs-loading"),
    );
    audioEl.addEventListener("play", () => {
      audioPlayBtn.innerHTML = PAUSE_ICON;
    });
    audioEl.addEventListener("pause", () => {
      audioPlayBtn.innerHTML = PLAY_ICON;
    });
    audioEl.addEventListener("ended", () => {
      audioPlayBtn.innerHTML = PLAY_ICON;
      audioWidget.classList.remove("qs-visible");
      if (activeWord !== null) {
        const prev = wordMap.get(activeWord);
        if (prev) prev.classList.remove("qs-word--active");
        activeWord = null;
      }
      // Audio finished — allow the toast to auto-dismiss again.
      resumeTimer("audio");
    });

    audioEl.addEventListener("timeupdate", () => {
      if (!audioEl.duration) return;
      const pct = audioEl.currentTime / audioEl.duration;
      trackFill.style.width = pct * 100 + "%";
      trackHandle.style.left = pct * 100 + "%";
      timeEl.textContent =
        fmtTime(audioEl.currentTime) + " / " + fmtTime(audioEl.duration);

      if (!segments.length || !wordMap.size) return;
      const ms = audioEl.currentTime * 1000;
      let found = null;
      for (const s of segments) {
        if (s[2] <= ms && ms < s[3]) {
          found = s[1];
          break;
        }
      }
      if (found === null || found === activeWord) return;
      if (activeWord !== null) {
        const prev = wordMap.get(activeWord);
        if (prev) prev.classList.remove("qs-word--active");
      }
      const next = wordMap.get(found);
      if (next) next.classList.add("qs-word--active");
      activeWord = found;
    });

    audioPlayBtn.addEventListener("click", () => {
      if (audioEl.paused) audioEl.play().catch(() => {});
      else audioEl.pause();
    });

    trackEl.addEventListener("click", (e) => {
      if (!audioEl.duration) return;
      const rect = trackEl.getBoundingClientRect();
      audioEl.currentTime =
        Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) *
        audioEl.duration;
    });

    closeAudioBtn.addEventListener("click", () => {
      audioEl.pause();
      audioWidget.classList.remove("qs-visible");
      resumeTimer("audio");
    });
  }

  // ---- Frequency throttle ------------------------------------------------
  // Checks whether the verse toast should show given the user's
  // "عرض الآية" preference (always / hourly / daily / off).
  // Returns true if the toast should appear.
  async function shouldShowVerse(prefs) {
    const freq = prefs.frequency || "hourly";
    if (freq === "off") return false;
    if (freq === "always") return true;

    const lastShown = await new Promise((resolve) => {
      if (chrome?.storage?.local) {
        chrome.storage.local.get(["qs_last_shown"], (data) => {
          resolve(Number(data.qs_last_shown) || 0);
        });
      } else {
        try {
          resolve(Number(localStorage.getItem("qs_last_shown")) || 0);
        } catch {
          resolve(0);
        }
      }
    });

    const threshold = freq === "hourly" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000; // 1 h | 24 h
    return Date.now() - lastShown >= threshold;
  }

  function recordShown() {
    const now = Date.now();
    try {
      if (chrome?.storage?.local)
        chrome.storage.local.set({ qs_last_shown: now });
    } catch {}
    try {
      localStorage.setItem("qs_last_shown", String(now));
    } catch {}
  }

  // force = true bypasses the frequency throttle (used when the user
  // explicitly changes settings or sends "show now" from the popup).
  async function loadAyah(force = false) {
    const prefs = await getPrefsSync({ tafsirId: DEFAULT_TAFSIR_ID });

    if (!force && !(await shouldShowVerse(prefs))) return;

    // Dismiss any verse toast that is currently showing so the fresh
    // one doesn't stack on top of it.
    dismissAllVerseToasts();
    let verse = null;
    try {
      const reciterId = prefs.reciterId || RECITER_ID;
      const url =
        `${API_BASE}/verses/random` +
        `?language=en&words=true` +
        `&word_fields=text_uthmani,transliteration,translation` +
        `&translations=${TRANSLATION_ID}` +
        `&fields=text_uthmani,chapter_id` +
        `&audio=${reciterId}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      verse = data && data.verse;
    } catch (err) {
      console.warn("[Quran Snippets] online fetch failed, trying cache", err);
      verse = await requestOfflineVerse();
    }
    if (verse) {
      recordShown();
      injectToast(verse, prefs);
      recordLastVerse(verse);
    }
  }

  // Remove all verse toast roots (but NOT the azan silencer banner).
  function dismissAllVerseToasts() {
    document.querySelectorAll(".qs-root").forEach((el) => {
      if (el.id === AZAN_BANNER_ID) return;
      try {
        el.remove();
      } catch {}
    });
  }

  function requestOfflineVerse() {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: "qs-get-offline-verse" }, (resp) => {
          void chrome.runtime.lastError;
          resolve((resp && resp.verse) || null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  // Record the last verse the user saw so the side panel can offer
  // a "continue reading" card. We store the raw Arabic text so it
  // renders identically to what the toast showed.
  function recordLastVerse(verse) {
    try {
      const chapId =
        verse.chapter_id ||
        (verse.verse_key && Number(verse.verse_key.split(":")[0]));
      const ayahNum =
        verse.verse_number ||
        (verse.verse_key && Number(verse.verse_key.split(":")[1]));
      const entry = {
        text: verse.text_uthmani || "",
        surah: SURAHS[chapId - 1] || "",
        ayah: ayahNum || 0,
        verseKey: verse.verse_key || "",
        at: Date.now(),
      };
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ qs_last_verse: entry });
      }
    } catch {}
  }

  // Fire only on fresh external navigation (not reload / back-forward / within-site)
  const navType = performance?.navigation?.type ?? 0;
  const isReload = navType === 1;
  const isBackForward = navType === 2;
  const isInternal =
    Boolean(document.referrer) &&
    document.referrer.split("/")[2] === location.hostname;

  if (!isReload && !isBackForward && !isInternal) {
    loadAyah().catch((err) => console.warn("[Quran Snippets]", err));
  }

  // ---- Background messages ------------------------------------------------
  if (chrome && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "qs-show-now") {
        loadAyah(true) // bypass throttle — popup already cleared qs_last_shown
          .then(() => sendResponse && sendResponse({ ok: true }))
          .catch(() => sendResponse && sendResponse({ ok: false }));
        return true;
      }
      if (msg.type === "qs-azan-started") {
        showAzanSilencer(
          msg.prayerName || "الصلاة",
          (msg.duration || 60) * 1000,
        );
        sendResponse && sendResponse({ ok: true });
        return;
      }
      if (msg.type === "qs-azan-stopped") {
        hideAzanSilencer();
        sendResponse && sendResponse({ ok: true });
        return;
      }
      if (msg.type === "qs-prayer-reminder") {
        showPrayerReminder(msg.prayerKey || "", msg.prayerName || "الصلاة");
        sendResponse && sendResponse({ ok: true });
        return;
      }
    });
  }

  // ---- Live updates: background theme + prefs ---------------------------
  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;

      // Background theme changed → update accent + photo on existing toasts.
      if (changes["qs_bg_theme"]) {
        const newTheme = changes["qs_bg_theme"].newValue || "minarets";
        document.querySelectorAll(".qs-root").forEach((r) => {
          applyThemeToRoot(r, newTheme);
        });
      }

      // Main prefs changed → reload toast when display/audio settings changed.
      if (changes["qs_prefs"]) {
        const n = changes["qs_prefs"].newValue || {};
        const o = changes["qs_prefs"].oldValue || {};
        const shouldReload =
          n.reciterId !== o.reciterId ||
          n.showTranslation !== o.showTranslation ||
          n.wordByWord !== o.wordByWord ||
          n.readAlong !== o.readAlong ||
          n.tafsirId !== o.tafsirId;
        if (shouldReload) {
          // User changed a setting — reload with force so throttle is bypassed.
          loadAyah(true).catch(() => {});
        }
      }

      // Azan state changed — show or hide the mute banner reactively.
      // This covers tabs already open when the azan starts/stops.
      if (changes["qs_azan_active"]) {
        const val = changes["qs_azan_active"].newValue;
        if (val && val.prayerName) {
          const elapsed = Date.now() - (val.startedAt || 0);
          const remainingMs = Math.max(
            0,
            (val.duration || 60) * 1000 - elapsed,
          );
          if (remainingMs > 0) showAzanSilencer(val.prayerName, remainingMs);
        } else {
          hideAzanSilencer();
        }
      }

      // Reminder state changed — show banner on already-open tabs.
      if (changes["qs_reminder_active"]) {
        const val = changes["qs_reminder_active"].newValue;
        if (val && val.prayerName) {
          showPrayerReminder(val.prayerKey || "", val.prayerName);
        } else {
          hidePrayerReminder();
        }
      }
    });
  }

  // ---- Adhan silencer banner (top-right of the page) ---------------------
  let azanAutoHideTimer = null;

  // On page load, check if the azan is already playing (e.g. the tab was
  // opened after the prayer time fired, or the page was refreshed mid-azan).
  if (chrome && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(
      ["qs_azan_active", "qs_reminder_active"],
      (data) => {
        const active = data.qs_azan_active;
        if (active && active.prayerName) {
          const elapsed = Date.now() - (active.startedAt || 0);
          const remainingMs = Math.max(
            0,
            (active.duration || 60) * 1000 - elapsed,
          );
          // Only show banner if the azan hasn't already finished.
          if (remainingMs > 0) showAzanSilencer(active.prayerName, remainingMs);
        }
        // Show reminder if it fired within the last 4 s and the tab just loaded.
        const rem = data.qs_reminder_active;
        if (rem && rem.prayerName && Date.now() - (rem.firedAt || 0) < 4000) {
          showPrayerReminder(rem.prayerKey || "", rem.prayerName);
        }
      },
    );
  }

  function showAzanSilencer(prayerName, remainingMs) {
    hideAzanSilencer();
    const root = document.createElement("div");
    root.id = AZAN_BANNER_ID;
    root.className = "qs-root qs-azan-silencer";

    root.innerHTML = `
      <div class="qs-azan-silencer__card" role="alertdialog" aria-live="assertive">
        <div class="qs-azan-silencer__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2v3"/><path d="M12 19v3"/>
            <path d="m4.9 4.9 2.1 2.1"/><path d="m17 17 2.1 2.1"/>
            <path d="M2 12h3"/><path d="M19 12h3"/>
            <circle cx="12" cy="12" r="4"/>
          </svg>
        </div>
        <div class="qs-azan-silencer__body">
          <div class="qs-azan-silencer__title">حان الآن موعد صلاة ${escapeHtml(prayerName)}</div>
          <div class="qs-azan-silencer__sub">اضغط لإسكات الأذان إذا كنت في اجتماع</div>
        </div>
        <div class="qs-azan-silencer__actions">
          <button type="button" class="qs-azan-silencer__mute" aria-label="إسكات الأذان">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
              <line x1="23" y1="9" x2="17" y2="15"/>
              <line x1="17" y1="9" x2="23" y2="15"/>
            </svg>
            <span>إسكات</span>
          </button>
          <button type="button" class="qs-azan-silencer__close" aria-label="إغلاق">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="16" height="16" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </div>
    `;

    document.documentElement.appendChild(root);
    requestAnimationFrame(() => root.classList.add("qs-visible"));

    const mute = root.querySelector(".qs-azan-silencer__mute");
    const close = root.querySelector(".qs-azan-silencer__close");
    if (mute) {
      mute.addEventListener("click", () => {
        try {
          chrome.runtime.sendMessage({ type: "qs-stop-azan" }, () => {
            void chrome.runtime.lastError;
          });
        } catch {}
        hideAzanSilencer();
      });
    }
    if (close) {
      close.addEventListener("click", () => hideAzanSilencer());
    }

    // Auto-hide once the azan audio is expected to have finished.
    clearTimeout(azanAutoHideTimer);
    azanAutoHideTimer = setTimeout(hideAzanSilencer, remainingMs || 60 * 1000);
  }

  function hideAzanSilencer() {
    clearTimeout(azanAutoHideTimer);
    azanAutoHideTimer = null;
    const root = document.getElementById(AZAN_BANNER_ID);
    if (!root) return;
    root.classList.remove("qs-visible");
    setTimeout(() => {
      if (root.parentNode) root.parentNode.removeChild(root);
    }, 400);
  }

  function escapeHtml(s) {
    return String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }

  // ---- Prayer confirmation reminder banner --------------------------------
  const REMINDER_BANNER_ID = "qs-prayer-reminder-root";
  let reminderAutoHideTimer = null;

  function showPrayerReminder(prayerKey, prayerName) {
    hidePrayerReminder();
    const root = document.createElement("div");
    root.id = REMINDER_BANNER_ID;
    root.className = "qs-root qs-prayer-reminder";

    root.innerHTML = `
      <div class="qs-prayer-reminder__card" role="alertdialog" aria-live="polite">
        <div class="qs-prayer-reminder__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>
        <div class="qs-prayer-reminder__body">
          <div class="qs-prayer-reminder__title">هل صليت ${escapeHtml(prayerName)}؟</div>
        </div>
        <div class="qs-prayer-reminder__actions">
          <button type="button" class="qs-prayer-reminder__confirm" aria-label="نعم، صليت">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="14" height="14">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <span>صليت</span>
          </button>
        </div>
        <div class="qs-prayer-reminder__progress" aria-hidden="true"></div>
      </div>
    `;

    document.documentElement.appendChild(root);
    requestAnimationFrame(() => root.classList.add("qs-visible"));

    const confirmBtn = root.querySelector(".qs-prayer-reminder__confirm");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", () => {
        logPrayerConfirmation(prayerKey, prayerName);
        hidePrayerReminder();
      });
    }

    // Auto-dismiss after 12 seconds.
    clearTimeout(reminderAutoHideTimer);
    reminderAutoHideTimer = setTimeout(hidePrayerReminder, 12000);
  }

  function hidePrayerReminder() {
    clearTimeout(reminderAutoHideTimer);
    reminderAutoHideTimer = null;
    const root = document.getElementById(REMINDER_BANNER_ID);
    if (!root) return;
    root.classList.remove("qs-visible");
    setTimeout(() => {
      if (root.parentNode) root.parentNode.removeChild(root);
    }, 400);
  }

  function logPrayerConfirmation(prayerKey, prayerName) {
    try {
      if (!chrome || !chrome.storage || !chrome.storage.local) return;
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
    } catch {}
  }
})();
