/* =========================================================
 * Quran Snippets — new-tab page
 * Shows verse-of-the-page, prayer-time strip, audio playback.
 * ========================================================= */

(function () {
  "use strict";

  const API_BASE = "https://api.quran.com/api/v4";
  const TRANSLATION_ID = 20;
  const AUDIO_BASE = "https://audio.qurancdn.com";

  const STORAGE_KEY = "qs_prefs";
  const STREAK_KEY = "qs_streak";
  const HISTORY_KEY = "qs_history";
  const BG_THEME_KEY = "qs_bg_theme";

  let _shareVerseData = null;

  const DEFAULT_PREFS = {
    reciterId: 7,
    showTranslation: true,
    theme: "all",
    wordByWord: true,
    readAlong: true,
    city: "Cairo",
    country: "EG",
    calcMethod: 5,
  };

  // ---- Theme verse pool (mirrors content-script.js) ----------------------
  const THEMES = {
    all: { keys: null },
    mercy: {
      keys: [
        "7:156",
        "21:107",
        "39:53",
        "12:64",
        "15:49",
        "2:218",
        "7:151",
        "17:24",
        "29:21",
        "6:54",
        "3:159",
        "57:9",
        "33:43",
        "11:90",
        "12:92",
        "27:30",
        "39:9",
        "42:23",
        "44:42",
        "6:12",
      ],
    },
    patience: {
      keys: [
        "2:153",
        "2:155",
        "2:156",
        "2:157",
        "3:200",
        "16:127",
        "39:10",
        "70:5",
        "13:24",
        "47:31",
        "8:46",
        "8:66",
        "11:115",
        "16:96",
        "3:142",
        "3:146",
        "31:17",
        "41:35",
        "76:12",
        "103:3",
      ],
    },
    gratitude: {
      keys: [
        "14:7",
        "2:152",
        "27:40",
        "31:12",
        "16:18",
        "16:78",
        "39:7",
        "76:9",
        "29:17",
        "14:34",
        "2:172",
        "5:6",
        "16:121",
        "31:14",
        "36:35",
        "39:66",
        "46:15",
        "67:23",
        "76:3",
        "14:5",
      ],
    },
    repentance: {
      keys: [
        "39:53",
        "4:110",
        "25:70",
        "66:8",
        "39:54",
        "2:222",
        "11:3",
        "4:17",
        "9:104",
        "20:82",
        "5:74",
        "7:153",
        "16:119",
        "20:73",
        "28:67",
        "42:25",
        "67:12",
        "85:10",
        "11:52",
        "17:25",
      ],
    },
    paradise: {
      keys: [
        "9:72",
        "47:15",
        "32:17",
        "22:23",
        "13:35",
        "76:5",
        "76:21",
        "55:46",
        "55:54",
        "55:62",
        "55:68",
        "55:76",
        "78:31",
        "78:32",
        "78:33",
        "78:34",
        "76:11",
        "76:13",
        "76:20",
        "37:43",
      ],
    },
    guidance: {
      keys: [
        "24:35",
        "5:15",
        "5:16",
        "2:257",
        "39:22",
        "57:9",
        "65:11",
        "33:43",
        "7:43",
        "14:1",
        "13:11",
        "5:48",
        "10:9",
        "10:25",
        "16:64",
        "20:50",
        "22:54",
        "29:69",
        "39:18",
        "46:30",
      ],
    },
    remembrance: {
      keys: [
        "13:28",
        "2:152",
        "33:41",
        "33:42",
        "8:2",
        "63:9",
        "29:45",
        "20:14",
        "33:35",
        "62:10",
        "3:191",
        "4:103",
        "7:205",
        "18:24",
        "20:124",
        "33:21",
        "39:23",
        "39:45",
        "57:16",
        "73:8",
      ],
    },
    hope: {
      keys: [
        "12:87",
        "94:5",
        "94:6",
        "65:2",
        "65:3",
        "65:7",
        "2:286",
        "3:160",
        "29:69",
        "47:7",
        "2:214",
        "65:4",
        "12:21",
        "70:5",
        "20:46",
        "39:36",
        "65:7",
        "9:51",
        "13:11",
        "18:88",
      ],
    },
  };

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

  const PRAYER_NAMES_AR = {
    Fajr: "الفجر",
    Sunrise: "الشروق",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء",
  };
  const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

  function toArabicDigits(n) {
    return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  function verseQueryParams() {
    return (
      "?language=en" +
      "&words=true" +
      "&word_fields=text_uthmani,transliteration,translation" +
      `&translations=${TRANSLATION_ID}` +
      "&fields=text_uthmani,chapter_id"
    );
  }

  function getPrefs() {
    return new Promise((resolve) => {
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (data) => {
          resolve({ ...DEFAULT_PREFS, ...(data[STORAGE_KEY] || {}) });
        });
      } else {
        resolve({ ...DEFAULT_PREFS });
      }
    });
  }

  function pickVerseUrl(theme) {
    const t = THEMES[theme] || THEMES.all;
    if (!t.keys || !t.keys.length) {
      return `${API_BASE}/verses/random${verseQueryParams()}`;
    }
    const key = t.keys[Math.floor(Math.random() * t.keys.length)];
    return `${API_BASE}/verses/by_key/${key}${verseQueryParams()}`;
  }

  async function fetchAudio(reciterId, verseKey) {
    try {
      const res = await fetch(
        `${API_BASE}/recitations/${reciterId}/by_ayah/${verseKey}?segments=true&fields=segments`,
      );
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const file = data.audio_files && data.audio_files[0];
      if (file && file.url) {
        return {
          url: `${AUDIO_BASE}/${file.url}`,
          segments: Array.isArray(file.segments) ? file.segments : [],
        };
      }
    } catch (err) {
      console.warn("[Quran Snippets newtab] audio fetch failed", err);
    }
    return { url: null, segments: [] };
  }

  // ---- DOM construction ---------------------------------------------------
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") node.className = v;
      else if (k === "html") node.innerHTML = v;
      else if (k === "text") node.textContent = v;
      else if (k === "dataset") Object.assign(node.dataset, v);
      else if (v !== undefined && v !== null && v !== false) {
        node.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (const c of [].concat(children)) {
      if (c) node.appendChild(c);
    }
    return node;
  }

  function renderDate() {
    const now = new Date();
    const gregFmt = new Intl.DateTimeFormat("ar", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const hijriFmt = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const gEl = document.getElementById("nt-date-gregorian");
    const hEl = document.getElementById("nt-date-hijri");
    if (gEl) gEl.textContent = gregFmt.format(now);
    if (hEl) {
      try {
        hEl.textContent = hijriFmt.format(now);
      } catch {
        hEl.textContent = "";
      }
    }
  }

  function renderVerse(targetCard, verse, prefs) {
    const verseKey = verse.verse_key;
    const chapterId = verse.chapter_id || Number(verseKey.split(":")[0]);
    const ayahNumber = verse.verse_number || Number(verseKey.split(":")[1]);
    const surahName = SURAHS[chapterId - 1] || "";
    const translationText =
      verse.translations && verse.translations[0]
        ? (verse.translations[0].text || "").replace(/<[^>]+>/g, "").trim()
        : "";
    const words = Array.isArray(verse.words)
      ? [...verse.words].sort((a, b) => (a.position || 0) - (b.position || 0))
      : [];

    const wordMap = new Map();

    const ref = el("div", { class: "nt__ref" }, [
      el("div", {
        class: "nt__ref-badge",
        html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
      }),
      el("div", { class: "nt__ref-text" }, [
        el("div", { class: "nt__surah", text: `سورة ${surahName}` }),
        el("div", {
          class: "nt__ayah",
          html: `الآية <b>${toArabicDigits(ayahNumber)}</b>`,
        }),
      ]),
    ]);

    let verseEl;
    if (prefs.wordByWord && words.length) {
      verseEl = el("p", { class: "nt__verse", dir: "rtl", lang: "ar" });
      words.forEach((w, idx) => {
        const text = w.text_uthmani || w.text || "";
        if (!text) return;
        const isWord = w.char_type_name !== "end";
        const span = el("span", {
          class: isWord ? "qs-word" : "qs-word qs-word--marker",
          text,
        });
        if (isWord) {
          if (w.translation && w.translation.text)
            span.dataset.tipEn = w.translation.text;
          if (w.transliteration && w.transliteration.text)
            span.dataset.tipTr = w.transliteration.text;
          wordMap.set(w.position || idx + 1, span);
        }
        verseEl.appendChild(span);
        if (idx < words.length - 1)
          verseEl.appendChild(document.createTextNode(" "));
      });
    } else {
      verseEl = el("p", {
        class: "nt__verse",
        dir: "rtl",
        lang: "ar",
        text: verse.text_uthmani,
      });
    }

    const translationEl =
      translationText && prefs.showTranslation
        ? el("p", {
            class: "nt__translation",
            text: translationText,
            dir: "ltr",
            lang: "en",
          })
        : null;

    const playBtn = el("button", {
      class: "nt__play",
      type: "button",
      html: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/></svg><span>استماع</span>`,
    });

    const audioBox = el("div", { class: "nt__audio" });
    const audioEl = document.createElement("audio");
    audioEl.controls = true;
    audioEl.preload = "auto";
    audioBox.appendChild(audioEl);

    const actions = el("div", { class: "nt__actions" }, [playBtn, audioBox]);

    targetCard.innerHTML = "";
    // Store data for share feature & track view
    _shareVerseData = {
      verseText: verse.text_uthmani,
      surahName,
      ayahNum: ayahNumber,
      translationText,
    };
    trackVerseView(verseKey, surahName, ayahNumber, prefs.theme || "all");
    targetCard.appendChild(ref);
    targetCard.appendChild(verseEl);
    if (translationEl) targetCard.appendChild(translationEl);
    targetCard.appendChild(actions);

    // ---- Listen handler ---------------------------------------------------
    let segments = [];
    let activeWord = null;

    playBtn.addEventListener("click", async () => {
      playBtn.disabled = true;
      playBtn.querySelector("span").textContent = "جاري التحميل…";
      const reciter = (await getPrefs()).reciterId || DEFAULT_PREFS.reciterId;
      const result = await fetchAudio(reciter, verseKey);
      playBtn.disabled = false;
      playBtn.querySelector("span").textContent = "استماع";
      if (!result.url) return;
      segments = result.segments;
      audioEl.src = result.url;
      audioBox.classList.add("nt__audio--visible");
      audioEl.play().catch(() => {});
    });

    audioEl.addEventListener("timeupdate", () => {
      if (!prefs.readAlong || !segments.length || !wordMap.size) return;
      const ms = audioEl.currentTime * 1000;
      let found = null;
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        if (s[2] <= ms && ms < s[3]) {
          found = s[1];
          break;
        }
      }
      if (found === null || activeWord === found) return;
      if (activeWord != null) {
        const prev = wordMap.get(activeWord);
        if (prev) prev.classList.remove("qs-word--active");
      }
      const next = wordMap.get(found);
      if (next) next.classList.add("qs-word--active");
      activeWord = found;
    });

    audioEl.addEventListener("ended", () => {
      if (activeWord != null) {
        const prev = wordMap.get(activeWord);
        if (prev) prev.classList.remove("qs-word--active");
        activeWord = null;
      }
    });
  }

  // ---- Feature 2/3/5/7/9 helpers ----------------------------------------

  // Feature 3 — streak tracker
  function initStreak() {
    const todayStr = new Date().toLocaleDateString("en-CA");
    const yesterdayStr = new Date(Date.now() - 86400000).toLocaleDateString(
      "en-CA",
    );
    function apply(raw) {
      let d = raw || { count: 0, lastDate: null };
      if (d.lastDate === todayStr) {
        // already counted today
      } else if (d.lastDate === yesterdayStr) {
        d = { count: (d.count || 0) + 1, lastDate: todayStr };
        if (chrome?.storage?.local)
          chrome.storage.local.set({ [STREAK_KEY]: d });
      } else {
        d = { count: 1, lastDate: todayStr };
        if (chrome?.storage?.local)
          chrome.storage.local.set({ [STREAK_KEY]: d });
      }
      const el = document.getElementById("nt-streak");
      const cnt = document.getElementById("nt-streak-count");
      if (el && cnt && d.count >= 1) {
        cnt.textContent = toArabicDigits(d.count);
        el.hidden = false;
      }
    }
    if (chrome?.storage?.local) {
      chrome.storage.local.get([STREAK_KEY], (data) => apply(data[STREAK_KEY]));
    } else {
      apply(null);
    }
  }

  // Feature 7 — background theme
  function applyBgTheme(key) {
    document.documentElement.setAttribute("data-bg-theme", key || "ocean");
    document
      .querySelectorAll(".nt__theme-swatch")
      .forEach((btn) =>
        btn.classList.toggle(
          "nt__theme-swatch--active",
          btn.dataset.theme === (key || "ocean"),
        ),
      );
  }

  function initBgTheme() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.get([BG_THEME_KEY], (data) =>
      applyBgTheme(data[BG_THEME_KEY] || "ocean"),
    );
  }

  // Feature 9 — track verse views
  function trackVerseView(verseKey, surahName, ayahNum, themeName) {
    if (!chrome?.storage?.local) return;
    const today = new Date().toLocaleDateString("en-CA");
    chrome.storage.local.get([HISTORY_KEY], (data) => {
      const history = data[HISTORY_KEY] || {};
      if (!history[today]) history[today] = [];
      if (!history[today].some((v) => v.key === verseKey)) {
        history[today].push({
          key: verseKey,
          surah: surahName,
          ayah: ayahNum,
          theme: themeName,
        });
      }
      Object.keys(history)
        .sort()
        .reverse()
        .slice(7)
        .forEach((k) => delete history[k]);
      chrome.storage.local.set({ [HISTORY_KEY]: history });
    });
  }

  // Feature 9 — weekly report modal
  function showWeeklyReport() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.get([HISTORY_KEY], (data) => {
      const history = data[HISTORY_KEY] || {};
      const overlay = document.getElementById("nt-report-overlay");
      const bodyEl = document.getElementById("nt-report-body");
      if (!overlay || !bodyEl) return;
      const DAY_NAMES = [
        "الأحد",
        "الاثنين",
        "الثلاثاء",
        "الأربعاء",
        "الخميس",
        "الجمعة",
        "السبت",
      ];
      const THEME_LABELS = {
        all: "عام",
        mercy: "رحمة",
        patience: "صبر",
        gratitude: "شكر",
        repentance: "توبة",
        paradise: "جنة",
        guidance: "هداية",
        remembrance: "ذكر",
        hope: "أمل",
      };
      let html = "";
      let total = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(Date.now() - i * 86400000);
        const key = d.toLocaleDateString("en-CA");
        const verses = history[key] || [];
        if (!verses.length) continue;
        total += verses.length;
        const label =
          i === 0 ? "اليوم" : i === 1 ? "أمس" : DAY_NAMES[d.getDay()];
        const dateFmt = new Intl.DateTimeFormat("ar", {
          day: "numeric",
          month: "long",
        });
        html += `<div class="nt__report-day">
          <h3 class="nt__report-day-title"><span class="nt__report-day-name">${label}</span>
          <span class="nt__report-day-date">${dateFmt.format(d)}</span></h3>
          <ul class="nt__report-verses">${verses
            .map(
              (v) =>
                `<li><span class="nt__report-surah">سورة ${v.surah}</span>
             <span class="nt__report-ayah">الآية ${toArabicDigits(v.ayah)}</span>
             ${
               v.theme && v.theme !== "all"
                 ? `<span class="nt__report-theme">${THEME_LABELS[v.theme] || v.theme}</span>`
                 : ""
             }</li>`,
            )
            .join("")}</ul></div>`;
      }
      bodyEl.innerHTML = !html
        ? `<p class="nt__report-empty">لا توجد آيات مسجّلة هذا الأسبوع بعد</p>`
        : `<p class="nt__report-total">قرأت <b>${toArabicDigits(total)}</b> ${total === 1 ? "آية" : "آيات"} هذا الأسبوع ✨</p>` +
          html;
      overlay.hidden = false;
    });
  }

  // Feature 5 — share verse as image
  function _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function _wrapText(ctx, text, maxWidth) {
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  async function shareVerse() {
    if (!_shareVerseData) return;
    const { verseText, surahName, ayahNum, translationText } = _shareVerseData;
    const themeKey =
      document.documentElement.getAttribute("data-bg-theme") || "ocean";
    const W = 1200,
      H = 675;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Background
    const bgColors = {
      ocean: ["#b8e4ff", "#cce8f8"],
      sunset: ["#ffd4a0", "#ffe8cc"],
      forest: ["#b8f0d0", "#ccf5e0"],
      dusk: ["#d8c0ff", "#eadcff"],
    };
    const [bg1, bg2] = bgColors[themeKey] || bgColors.ocean;
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, bg1);
    bgGrad.addColorStop(1, bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Decorative orbs
    const orbColors = {
      ocean: "rgba(100,200,255,0.32)",
      sunset: "rgba(255,160,80,0.28)",
      forest: "rgba(80,200,120,0.28)",
      dusk: "rgba(160,100,255,0.28)",
    };
    const oc = orbColors[themeKey] || orbColors.ocean;
    [
      [140, 110, 220],
      [1060, 565, 180],
      [600, 60, 110],
    ].forEach(([x, y, r]) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, oc);
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Glass card
    const px = 70,
      py = 50,
      pw = W - 140,
      ph = H - 100;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "#ffffff";
    _roundRect(ctx, px, py, pw, ph, 28);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255,255,255,0.88)";
    ctx.lineWidth = 2;
    _roundRect(ctx, px, py, pw, ph, 28);
    ctx.stroke();
    ctx.restore();

    await document.fonts.ready;

    // Verse text
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.font = "56px Amiri, serif";
    ctx.fillStyle = "#112233";
    const verseLines = _wrapText(ctx, verseText, pw - 100);
    const lineH = 82;
    ctx.direction = "ltr";
    ctx.font = "21px Arial, sans-serif";
    const transLines = translationText
      ? _wrapText(ctx, translationText, pw - 120).slice(0, 2)
      : [];
    if (
      transLines.length === 2 &&
      _wrapText(ctx, translationText, pw - 120).length > 2
    )
      transLines[1] += "…";

    const totalH =
      verseLines.length * lineH +
      (transLines.length ? transLines.length * 32 + 22 : 0);
    let yPos = py + (ph - totalH) / 2 + 10;

    ctx.direction = "rtl";
    ctx.font = "56px Amiri, serif";
    ctx.fillStyle = "#112233";
    for (const ln of verseLines) {
      ctx.fillText(ln, W / 2, yPos);
      yPos += lineH;
    }

    if (transLines.length) {
      yPos += 8;
      ctx.direction = "ltr";
      ctx.font = "21px Arial, sans-serif";
      ctx.fillStyle = "#456070";
      for (const ln of transLines) {
        ctx.fillText(ln, W / 2, yPos);
        yPos += 32;
      }
    }

    // Reference
    ctx.direction = "rtl";
    ctx.font = "bold 28px Amiri, serif";
    ctx.fillStyle = "#0a8fa0";
    ctx.fillText(
      `سورة ${surahName} · الآية ${toArabicDigits(ayahNum)}`,
      W / 2,
      py + ph - 56,
    );
    ctx.direction = "ltr";
    ctx.font = "16px Arial, sans-serif";
    ctx.fillStyle = "rgba(58,96,128,0.5)";
    ctx.fillText("Quran Snippets", W / 2, py + ph - 26);

    canvas.toBlob(async (blob) => {
      const btn = document.getElementById("nt-share");
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        if (btn) {
          btn.classList.add("nt__icon-btn--success");
          setTimeout(() => btn.classList.remove("nt__icon-btn--success"), 2000);
        }
      } catch {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `quran-${surahName}-${ayahNum}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    }, "image/png");
  }

  async function loadVerse() {
    const card = document.getElementById("nt-card");
    card.innerHTML = '<div class="nt__loading">جاري التحميل…</div>';
    const prefs = await getPrefs();
    try {
      const res = await fetch(pickVerseUrl(prefs.theme));
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const verse = data && data.verse;
      if (!verse) throw new Error("no verse");
      renderVerse(card, verse, prefs);
    } catch (err) {
      console.warn("[Quran Snippets newtab] verse fetch failed", err);
      card.innerHTML =
        '<div class="nt__loading">تعذّر تحميل الآية — حاول لاحقًا</div>';
    }
  }

  // ---- Prayer times strip -------------------------------------------------
  function toMinutes(hhmm) {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  function fmtHHMM(hhmm) {
    // Convert "04:10" (24h) → Arabic 12h with ص/م
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    if (!m) return "";
    let h = Number(m[1]);
    const mm = m[2];
    const period = h >= 12 ? "م" : "ص";
    h = h % 12 || 12;
    return (h + ":" + mm + " " + period).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  function fmtCountdown(mins) {
    if (mins <= 0) return "الآن";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) return `بعد ${h} س ${m ? `و${m} د` : ""}`.trim();
    return `بعد ${m} د`;
  }

  async function loadPrayer() {
    const prayerEl = document.getElementById("nt-prayer");
    const prefs = await getPrefs();
    const city = prefs.city || "Cairo";
    const country = prefs.country || "EG";
    try {
      const params = new URLSearchParams({
        city,
        country,
        method: String(prefs.calcMethod || 5),
      });
      const res = await fetch(
        `https://api.aladhan.com/v1/timingsByCity?${params}`,
      );
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      const timings = (json && json.data && json.data.timings) || {};
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();

      let nextKey = null,
        nextMin = Infinity;
      PRAYER_KEYS.forEach((k) => {
        const m = toMinutes(timings[k]);
        if (m != null && m > nowMin && m < nextMin) {
          nextMin = m;
          nextKey = k;
        }
      });
      if (!nextKey) {
        const fajr = toMinutes(timings.Fajr);
        if (fajr != null) {
          nextKey = "Fajr";
          nextMin = fajr + 24 * 60;
        }
      }
      if (!nextKey) {
        prayerEl.hidden = true;
        return;
      }

      const diff = nextMin - nowMin;
      prayerEl.innerHTML = `
        <span class="nt__prayer-label">القادمة:</span>
        <span class="nt__prayer-name">${PRAYER_NAMES_AR[nextKey] || nextKey}</span>
        <span class="nt__prayer-time">${fmtHHMM(timings[nextKey])}</span>
        <span class="nt__prayer-count">${fmtCountdown(diff)}</span>`;
      prayerEl.hidden = false;
    } catch (err) {
      console.warn("[Quran Snippets newtab] prayer fetch failed", err);
      prayerEl.hidden = true;
    }
  }

  // ---- Wire up ------------------------------------------------------------
  renderDate();
  initStreak();
  initBgTheme();
  loadVerse();
  loadPrayer();

  document.getElementById("nt-refresh").addEventListener("click", loadVerse);

  // Feature 5: share
  document.getElementById("nt-share").addEventListener("click", shareVerse);

  // Feature 7: theme toggle
  const themeToggle = document.getElementById("nt-theme-toggle");
  const themePanel = document.getElementById("nt-theme-panel");
  themeToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    themePanel.hidden = !themePanel.hidden;
  });
  themePanel.addEventListener("click", (e) => {
    const swatch = e.target.closest(".nt__theme-swatch");
    if (!swatch) return;
    const key = swatch.dataset.theme;
    applyBgTheme(key);
    if (chrome?.storage?.local)
      chrome.storage.local.set({ [BG_THEME_KEY]: key });
    themePanel.hidden = true;
  });
  document.addEventListener("click", () => {
    if (!themePanel.hidden) themePanel.hidden = true;
  });

  // Feature 9: weekly report
  document
    .getElementById("nt-report")
    .addEventListener("click", showWeeklyReport);
  document.getElementById("nt-report-close").addEventListener("click", () => {
    document.getElementById("nt-report-overlay").hidden = true;
  });
  document
    .getElementById("nt-report-overlay")
    .addEventListener("click", (e) => {
      if (e.target === e.currentTarget) e.currentTarget.hidden = true;
    });

  // Refresh prayer countdown every 60s
  setInterval(loadPrayer, 60 * 1000);
})();
