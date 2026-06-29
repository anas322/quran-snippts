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
  const RECITER_ID = 7; // Mishary Alafasy
  const SHOW_MS = 10000; // auto-dismiss delay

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

  function toAr(n) {
    return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  function fmtTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return toAr(m) + ":" + toAr(String(s).padStart(2, "0"));
  }

  function injectToast(verse) {
    const verseKey = verse.verse_key;
    const chapId = verse.chapter_id || Number(verseKey.split(":")[0]);
    const ayahNum = verse.verse_number || Number(verseKey.split(":")[1]);
    const surahName = SURAHS[chapId - 1] || "";
    const transText =
      verse.translations && verse.translations[0]
        ? (verse.translations[0].text || "").replace(/<[^>]+>/g, "").trim()
        : "";
    const audioUrl =
      verse.audio && verse.audio.url
        ? `${AUDIO_BASE}/${verse.audio.url}`
        : null;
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

    // Toast root
    const root = document.createElement("div");
    root.className = "qs-root";
    root.setAttribute("dir", "rtl");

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

    // Auto-dismiss
    let dismissed = false;
    let timerID = null;

    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timerID);
      toast.classList.remove("qs-visible");
      setTimeout(() => {
        root.remove();
        audioRoot.remove();
      }, 650);
    }

    function startTimer(ms) {
      progressBar.style.transition = `transform ${ms}ms linear`;
      progressBar.style.transform = "scaleX(0)";
      timerID = setTimeout(dismiss, ms);
    }

    function pauseTimer() {
      if (dismissed) return;
      clearTimeout(timerID);
      timerID = null;
      toast.classList.add("qs-paused");
      const curr = getComputedStyle(progressBar).transform;
      progressBar.style.transition = "none";
      progressBar.style.transform = curr;
    }

    function resumeTimer() {
      if (dismissed) return;
      toast.classList.remove("qs-paused");
      const m =
        getComputedStyle(progressBar).transform.match(/matrix\(([^,]+)/);
      const remaining = m ? Math.round(parseFloat(m[1]) * SHOW_MS) : SHOW_MS;
      if (remaining > 100) startTimer(remaining);
      else dismiss();
    }

    requestAnimationFrame(() => {
      toast.classList.add("qs-visible");
      const rect = toast.getBoundingClientRect();
      audioWidget.style.top = rect.bottom + 8 + "px";
      startTimer(SHOW_MS);
    });

    toast.addEventListener("mouseenter", pauseTimer);
    toast.addEventListener("mouseleave", resumeTimer);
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
      pauseTimer();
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
    });
  }

  async function loadAyah() {
    const url =
      `${API_BASE}/verses/random` +
      `?language=en&words=true` +
      `&word_fields=text_uthmani,transliteration,translation` +
      `&translations=${TRANSLATION_ID}` +
      `&fields=text_uthmani,chapter_id` +
      `&audio=${RECITER_ID}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    if (data?.verse) injectToast(data.verse);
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
})();
