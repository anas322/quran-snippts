/* =========================================================
 * Quran Snippets — new-tab page (performance-first rewrite)
 * All features kept:
 *   ✓ random / themed verse from api.quran.com
 *   ✓ Arabic word-by-word (CSS ::after tooltip)
 *   ✓ English translation
 *   ✓ audio recitation with read-along highlight
 *   ✓ tafsir panel (fetched on demand)
 *   ✓ Hijri + Gregorian dates
 *   ✓ streak tracker
 *   ✓ prayer arch + countdown
 *   ✓ share as PNG
 *   ✓ weekly report modal
 *   ✓ Friday / Ramadan banner
 *   ✓ athkar reader and reminders (athkar-reader.js)
 *   ✓ dua-of-the-moment card
 *   ✓ background theme (CSS variable swap — free)
 *   ✓ offline fallback via background worker
 * Layout: one Persian arch over a full-bleed photo. The arch is
 * the day (Fajr → Dhuhr → Isha), its base is the night.
 * ========================================================= */

(function () {
  "use strict";

  const API_BASE = "https://api.quran.com/api/v4";
  const AUDIO_BASE = "https://audio.qurancdn.com";
  const TRANSLATION_ID = 20; // Sahih International (EN)

  const STORAGE_KEY = "qs_prefs";
  const STREAK_KEY = "qs_streak";
  const HISTORY_KEY = "qs_history";
  const BG_THEME_KEY = "qs_bg_theme";
  const UI_STYLE_KEY = "qs_ui_style";
  const LAST_VERSE_KEY = "qs_last_verse";

  const DEFAULT_PREFS = {
    reciterId: 4, // أبو بكر الشاطري
    showTranslation: true,
    theme: "all",
    wordByWord: true,
    wordLang: "ar", // "ar" | "en" | "both"
    readAlong: true,
    city: "Cairo",
    country: "EG",
    calcMethod: 5,
    tafsirId: 16,
  };

  const TAFSIR_LABELS = {
    16: "الميسر",
    91: "السعدي",
    14: "ابن كثير",
    93: "الوسيط (طنطاوي)",
    94: "البغوي",
    15: "الطبري",
    90: "القرطبي",
  };

  const PRAYER_NAMES_AR = {
    Fajr: "الفجر",
    Sunrise: "الشروق",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء",
  };
  const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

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

  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const $ = (id) => document.getElementById(id);
  const PLAY_SVG =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/></svg>';
  const PAUSE_SVG =
    '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';

  let shareData = null;
  let onReciterChange = null; // set by the verse currently on screen

  // ---- Storage helpers ---------------------------------------------------
  function getPrefs() {
    return new Promise((resolve) => {
      if (chrome?.storage?.local) {
        chrome.storage.local.get([STORAGE_KEY], (data) =>
          resolve({ ...DEFAULT_PREFS, ...(data[STORAGE_KEY] || {}) }),
        );
      } else resolve({ ...DEFAULT_PREFS });
    });
  }

  // ---- Verse fetch -------------------------------------------------------
  function verseQuery() {
    return (
      "?language=en&words=true" +
      "&word_fields=text_uthmani,transliteration,translation" +
      `&translations=${TRANSLATION_ID}` +
      "&fields=text_uthmani,chapter_id"
    );
  }
  function pickVerseUrl(theme) {
    const t = THEMES[theme] || THEMES.all;
    if (!t.keys || !t.keys.length) {
      return `${API_BASE}/verses/random${verseQuery()}`;
    }
    const key = t.keys[Math.floor(Math.random() * t.keys.length)];
    return `${API_BASE}/verses/by_key/${key}${verseQuery()}`;
  }

  const FALLBACK_RECITER_ID = 7; // Mishari Alafasy — full Quran coverage

  async function fetchAudio(reciterId, verseKey) {
    const attempt = async (id) => {
      const res = await fetch(
        `${API_BASE}/recitations/${id}/by_ayah/${verseKey}?segments=true&fields=segments`,
      );
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const file = data.audio_files?.[0];
      if (!file?.url) return null;
      const rawUrl = file.url;
      const resolvedUrl = /^https?:\/\//i.test(rawUrl)
        ? rawUrl
        : rawUrl.startsWith("//")
          ? "https:" + rawUrl
          : `${AUDIO_BASE}/${rawUrl}`;
      return {
        url: resolvedUrl,
        segments: Array.isArray(file.segments) ? file.segments : [],
      };
    };

    try {
      const result = await attempt(reciterId);
      if (result) return result;
    } catch (err) {
      // If the chosen reciter has no audio for this verse (404), fall back to
      // the default reciter which has complete coverage, so playback still works.
      if (reciterId !== FALLBACK_RECITER_ID) {
        try {
          console.info(
            `[QS newtab] reciter ${reciterId} missing audio for ${verseKey}, falling back to default`,
          );
          const fallback = await attempt(FALLBACK_RECITER_ID);
          if (fallback) return fallback;
        } catch {
          // Both failed — give up silently.
        }
      } else {
        console.warn("[QS newtab] audio fetch failed", err);
      }
    }
    return { url: null, segments: [] };
  }

  function requestOfflineVerse() {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: "qs-get-offline-verse" }, (resp) => {
          void chrome.runtime.lastError;
          resolve(resp?.verse || null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  // ---- Render helpers ----------------------------------------------------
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
    for (const c of [].concat(children)) if (c) node.appendChild(c);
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
    const g = $("nt-date-gregorian");
    const h = $("nt-date-hijri");
    if (g) g.textContent = gregFmt.format(now);
    if (h) {
      try {
        h.textContent = hijriFmt.format(now);
      } catch {
        h.textContent = "";
      }
    }
  }

  // Adds Arabic meanings to the words that have one. Runs after the verse
  // is on screen, so a slow connection never delays the verse itself.
  async function addArabicMeanings(verseKey, verseEl) {
    const spans = [
      ...verseEl.querySelectorAll(".qs-word:not(.qs-word--marker)"),
    ];
    const list = await self.QS_arabicMeanings(
      verseKey,
      spans.map((s) => s.textContent),
    );
    for (const { start, end, phrase, meaning } of list)
      for (const span of spans.slice(start, end + 1)) {
        const ar = `${phrase}: ${meaning}`;
        span.dataset.tip = span.dataset.tip ? `${ar}\n${span.dataset.tip}` : ar;
        span.classList.add("has-meaning");
      }
  }

  // ---- Verse card render -------------------------------------------------
  function renderVerse(target, verse, prefs) {
    const verseKey = verse.verse_key;
    const chapterId = verse.chapter_id || Number(verseKey.split(":")[0]);
    const ayahNumber = verse.verse_number || Number(verseKey.split(":")[1]);
    const surahName = SURAHS[chapterId - 1] || "";
    const translationText = verse.translations?.[0]
      ? (verse.translations[0].text || "").replace(/<[^>]+>/g, "").trim()
      : "";
    const words = Array.isArray(verse.words)
      ? [...verse.words].sort((a, b) => (a.position || 0) - (b.position || 0))
      : [];
    const wordMap = new Map();

    // Reference line under the verse: "سورة X · الآية N"
    const ref = el("a", {
      class: "nt__ref-line",
      href: `/mushaf.html?v=${verse.verse_key}`,
      title: "افتحها في المصحف",
      text: `سورة ${surahName}، الآية ${toAr(ayahNumber)}`,
    });

    // Verse text
    let verseEl;
    if (prefs.wordByWord && words.length) {
      verseEl = el("p", { class: "nt__verse", dir: "rtl", lang: "ar" });
      words.forEach((w, idx) => {
        const text = w.text_uthmani || w.text || "";
        if (!text) return;
        const isWord = w.char_type_name !== "end";
        const span = el("span", {
          class: isWord ? "qs-word" : "qs-word qs-word--marker",
          // U+06DD makes the Quran font draw the ayah rosette round the number.
          text: isWord || text.includes("\u06DD") ? text : "\u06DD" + text,
        });
        span.style.setProperty("--i", Math.min(idx, 24));
        if (isWord) {
          if (prefs.wordLang !== "ar" && w.translation?.text)
            span.dataset.tip = [w.transliteration?.text, w.translation.text]
              .filter(Boolean)
              .join("\n");
          wordMap.set(w.position || idx + 1, span);
        }
        verseEl.appendChild(span);
        if (idx < words.length - 1)
          verseEl.appendChild(document.createTextNode(" "));
      });
      if (prefs.wordLang !== "en") addArabicMeanings(verseKey, verseEl);
    } else {
      verseEl = el("p", {
        class: "nt__verse",
        dir: "rtl",
        lang: "ar",
        text: verse.text_uthmani,
      });
    }

    // Translation — hidden by default; a toggle button reveals it.
    const transEl = translationText
      ? el("p", {
          class: "nt__translation",
          text: translationText,
          dir: "ltr",
          lang: "en",
          hidden: true,
        })
      : null;

    // Play button — opens the custom mini-player.
    const playBtn = el("button", {
      class: "nt__act nt__act--primary",
      type: "button",
      html: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5.14v13.72c0 .79.87 1.27 1.54.84l10.54-6.86a1 1 0 0 0 0-1.68L8.54 4.3A1 1 0 0 0 7 5.14z"/></svg><span>استماع</span>',
    });

    // Translation toggle button (only if we actually have a translation).
    const transBtn = translationText
      ? el("button", {
          class: "nt__act",
          type: "button",
          html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg><span>الترجمة</span>',
        })
      : null;

    // Tafsir button
    const tafsirBtn = el("button", {
      class: "nt__act",
      type: "button",
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg><span>التفسير</span>',
    });

    // ---- Custom audio player -------------------------------------------
    // Hidden <audio> drives playback; the visual controls below are ours.
    const audioEl = document.createElement("audio");
    audioEl.preload = "auto";


    const playPauseBtn = el("button", {
      class: "nt__player-btn",
      type: "button",
      "aria-label": "تشغيل / إيقاف",
      html: PLAY_SVG,
    });
    const trackBar = el(
      "div",
      {
        class: "nt__player-track",
        role: "slider",
        "aria-label": "الشريط الزمني",
      },
      [el("div", { class: "nt__player-fill" })],
    );
    const timeLabel = el("div", {
      class: "nt__player-time",
      text: "٠:٠٠ / ٠:٠٠",
    });
    const closeBtn = el("button", {
      class: "nt__player-close",
      type: "button",
      "aria-label": "إغلاق المشغّل",
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    });
    const player = el("div", { class: "nt__player", hidden: true }, [
      playPauseBtn,
      trackBar,
      timeLabel,
      closeBtn,
    ]);
    // The hidden <audio> element goes at the end of the player container
    // (it renders nothing since controls=false).
    player.appendChild(audioEl);

    const newBtn = el("button", {
      class: "nt__act",
      type: "button",
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/></svg><span>آية جديدة</span>',
    });
    newBtn.addEventListener("click", () => {
      audioEl.pause();
      loadVerse();
    });
    const shareBtn = el("button", {
      class: "nt__act",
      type: "button",
      id: "nt-share",
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>مشاركة</span>',
    });
    shareBtn.addEventListener("click", shareVerse);

    // Actions row (buttons only — player is on its own line below).
    // The star-shaped play button sits in the middle of the row.
    const actionsChildren = [tafsirBtn];
    if (transBtn) actionsChildren.push(transBtn);
    actionsChildren.push(playBtn, newBtn, shareBtn);
    const actions = el("div", { class: "nt__actions" }, actionsChildren);

    // Tafsir panel (hidden until requested)
    const tafsirId = prefs.tafsirId || DEFAULT_PREFS.tafsirId;
    const tafsirClose = el("button", {
      class: "nt__mini",
      type: "button",
      "aria-label": "إغلاق التفسير",
      html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    });
    tafsirClose.addEventListener("click", () => tafsirBtn.click());
    const tafsirPanel = el("aside", { class: "nt__sheet nt__tafsir", hidden: true }, [
      tafsirClose,
      el("div", {
        class: "nt__tafsir-source",
        text: `التفسير — ${TAFSIR_LABELS[tafsirId] || "تفسير"}`,
      }),
      el("p", { class: "nt__tafsir-text", text: "جاري تحميل التفسير…" }),
    ]);

    // Assemble
    target.innerHTML = "";
    target.appendChild(verseEl);
    target.appendChild(ref);
    if (transEl) target.appendChild(transEl);
    target.appendChild(actions);
    target.appendChild(player);
    target.appendChild(tafsirPanel);
    fitVerse();

    // Store data for share + history + last-verse
    shareData = {
      verseText: verse.text_uthmani,
      surahName,
      ayahNum: ayahNumber,
      translationText,
    };
    trackVerseView(verseKey, surahName, ayahNumber, prefs.theme || "all");
    recordLastVerse(verse, surahName, ayahNumber);

    // ---- Translation toggle
    if (transBtn && transEl) {
      transBtn.addEventListener("click", () => {
        const show = transEl.hidden;
        transEl.hidden = !show;
        transBtn.classList.toggle("nt__act--active", show);
        fitVerse();
      });
    }

    // ---- Tafsir toggle
    let tafsirLoaded = false;
    let tafsirLoading = false;
    tafsirBtn.addEventListener("click", async () => {
      const show = tafsirPanel.hidden;
      tafsirPanel.hidden = !show;
      tafsirBtn.classList.toggle("nt__act--active", show);
      if (!show || tafsirLoaded || tafsirLoading) return;
      tafsirLoading = true;
      const textEl = tafsirPanel.querySelector(".nt__tafsir-text");
      try {
        const res = await fetch(
          `${API_BASE}/tafsirs/${tafsirId}/by_ayah/${verseKey}`,
        );
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const raw = data?.tafsir?.text || "";
        const clean = raw
          .replace(/<[^>]+>/g, "")
          .replace(/\s+/g, " ")
          .trim();
        textEl.textContent = clean || "لا يتوفر تفسير لهذه الآية.";
        tafsirLoaded = true;
      } catch (err) {
        console.warn("[QS newtab] tafsir fetch failed", err);
        textEl.textContent = "تعذّر تحميل التفسير — حاول لاحقًا.";
      } finally {
        tafsirLoading = false;
      }
    });

    // ---- Audio + read-along
    let segments = [];
    let activeWord = null;
    let audioLoaded = false;

    function fmtTime(secs) {
      if (!isFinite(secs) || secs < 0) secs = 0;
      const m = Math.floor(secs / 60);
      const s = Math.floor(secs % 60);
      return toAr(m) + ":" + toAr(String(s).padStart(2, "0"));
    }
    function updateTimeLabel() {
      const cur = fmtTime(audioEl.currentTime);
      const dur = isFinite(audioEl.duration)
        ? fmtTime(audioEl.duration)
        : toAr(0) + ":" + toAr("00");
      timeLabel.textContent = `${cur} / ${dur}`;
    }

    // Fetches this verse in the currently chosen reciter's voice. If the
    // reciter changes again mid-load, only the latest request takes effect.
    let loadId = 0;
    async function loadAudio(autoplay) {
      const id = ++loadId;
      const label = playBtn.querySelector("span");
      playBtn.disabled = true;
      if (label) label.textContent = "جاري التحميل…";
      const currentPrefs = await getPrefs();
      const reciter = currentPrefs.reciterId || DEFAULT_PREFS.reciterId;
      const result = await fetchAudio(reciter, verseKey);
      if (id !== loadId) return;
      playBtn.disabled = false;
      if (label) label.textContent = "استماع";
      if (!result.url || !playBtn.isConnected) return;
      segments = result.segments;
      audioEl.src = result.url;
      audioLoaded = true;
      player.hidden = false;
      fitVerse();
      if (autoplay) audioEl.play().catch(() => {});
    }

    // Called when the reciter is changed in the settings.
    onReciterChange = () => {
      const loading = playBtn.disabled;
      if (!audioLoaded && !loading) return; // next click loads the new voice
      const resume = loading || !audioEl.paused;
      audioEl.pause();
      audioLoaded = false;
      if (activeWord != null) {
        wordMap.get(activeWord)?.classList.remove("qs-word--active");
        activeWord = null;
      }
      if (resume || !player.hidden) loadAudio(resume);
    };

    playBtn.addEventListener("click", () => {
      // If we've already loaded the audio, just toggle the player.
      if (audioLoaded) {
        player.hidden = false;
        fitVerse();
        if (audioEl.paused) audioEl.play().catch(() => {});
        return;
      }
      loadAudio(true);
    });

    playPauseBtn.addEventListener("click", () => {
      if (audioEl.paused) audioEl.play().catch(() => {});
      else audioEl.pause();
    });

    QS_radio.quietDuring(audioEl);
    audioEl.addEventListener("play", () => {
      playPauseBtn.innerHTML = PAUSE_SVG;
      playBtn.classList.add("is-playing");
    });
    audioEl.addEventListener("pause", () => {
      playBtn.classList.remove("is-playing");
      playPauseBtn.innerHTML = PLAY_SVG;
    });
    audioEl.addEventListener("loadedmetadata", updateTimeLabel);

    audioEl.addEventListener("timeupdate", () => {
      const dur = audioEl.duration || 0;
      const pct = dur > 0 ? (audioEl.currentTime / dur) * 100 : 0;
      const fill = player.querySelector(".nt__player-fill");
      if (fill) fill.style.width = pct + "%";
      updateTimeLabel();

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

    // Click / drag the track to seek.
    trackBar.addEventListener("click", (e) => {
      const dur = audioEl.duration;
      if (!isFinite(dur) || dur <= 0) return;
      const rect = trackBar.getBoundingClientRect();
      // Newtab is RTL — visually clicking the LEFT edge should seek near
      // the START (0%). getBoundingClientRect uses viewport coords so
      // (x - left) / width still gives 0 at the left, 1 at the right,
      // which matches the fill CSS (`inset: 0 auto 0 0`, growing left→right).
      const frac = Math.max(
        0,
        Math.min(1, (e.clientX - rect.left) / rect.width),
      );
      audioEl.currentTime = frac * dur;
    });

    closeBtn.addEventListener("click", () => {
      audioEl.pause();
      audioEl.currentTime = 0;
      player.hidden = true;
      fitVerse();
      const fill = player.querySelector(".nt__player-fill");
      if (fill) fill.style.width = "0%";
      if (activeWord != null) {
        const prev = wordMap.get(activeWord);
        if (prev) prev.classList.remove("qs-word--active");
        activeWord = null;
      }
    });

    audioEl.addEventListener("ended", () => {
      playPauseBtn.innerHTML = PLAY_SVG;
      if (activeWord != null) {
        const prev = wordMap.get(activeWord);
        if (prev) prev.classList.remove("qs-word--active");
        activeWord = null;
      }
    });
  }

  // Largest type size at which the verse (plus whatever is open under it)
  // fits inside the arch; very long verses scroll at the minimum size.
  function fitVerse() {
    const card = $("nt-card");
    const verse = card?.querySelector(".nt__verse");
    if (!verse) return;
    const MIN = 24;
    let size = Math.min(60, Math.max(34, card.clientWidth / 13));
    const used = () => {
      let h = 0;
      for (const c of card.children) {
        if (c.classList.contains("nt__sheet") || c.hidden) continue;
        const cs = getComputedStyle(c);
        h += c.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
      }
      return h;
    };
    card.classList.remove("is-long");
    verse.style.fontSize = size + "px";
    while (size > MIN && used() > card.clientHeight) {
      size -= 2;
      verse.style.fontSize = size + "px";
    }
    card.classList.toggle("is-long", used() > card.clientHeight);
  }

  function recordLastVerse(verse, surahName, ayahNum) {
    try {
      if (!chrome?.storage?.local) return;
      chrome.storage.local.set({
        [LAST_VERSE_KEY]: {
          text: verse.text_uthmani || "",
          surah: surahName || "",
          ayah: ayahNum || 0,
          verseKey: verse.verse_key || "",
          at: Date.now(),
        },
      });
    } catch {}
  }

  // ---- Streak tracker ----------------------------------------------------
  function initStreak() {
    if (!chrome?.storage?.local) return;
    const today = new Date().toLocaleDateString("en-CA");
    const yest = new Date(Date.now() - 86400000).toLocaleDateString("en-CA");
    chrome.storage.local.get([STREAK_KEY], (data) => {
      let d = data[STREAK_KEY] || { count: 0, lastDate: null };
      if (d.lastDate === today) {
        // already counted
      } else if (d.lastDate === yest) {
        d = { count: (d.count || 0) + 1, lastDate: today };
      } else {
        d = { count: 1, lastDate: today };
      }
      chrome.storage.local.set({ [STREAK_KEY]: d });
      const wrap = $("nt-streak");
      const cnt = $("nt-streak-count");
      if (wrap && cnt && d.count >= 1) {
        cnt.textContent = toAr(d.count);
        const lbl = $("nt-streak-label");
        if (lbl) lbl.textContent = d.count >= 3 && d.count <= 10 ? "أيام" : "يوم";
        wrap.hidden = false;
      }
    });
  }

  // ---- Weekly report -----------------------------------------------------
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
      // Keep only last 7 days
      const keys = Object.keys(history).sort().reverse();
      keys.slice(7).forEach((k) => delete history[k]);
      chrome.storage.local.set({ [HISTORY_KEY]: history }, () => {
        // Refresh the small stats block after each new verse is recorded.
        if (typeof renderReportStats === "function") renderReportStats();
      });
    });
  }

  function showWeeklyReport() {
    if (!chrome?.storage?.local) return;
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
    chrome.storage.local.get([HISTORY_KEY], (data) => {
      const history = data[HISTORY_KEY] || {};
      const overlay = $("nt-report-overlay");
      const body = $("nt-report-body");
      if (!overlay || !body) return;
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
          <h3 class="nt__report-day-title">
            <span class="nt__report-day-name">${label}</span>
            <span class="nt__report-day-date">${dateFmt.format(d)}</span>
          </h3>
          <ul class="nt__report-verses">${verses
            .map(
              (v) =>
                `<li>
              <span class="nt__report-surah">سورة ${v.surah}</span>
              <span class="nt__report-ayah">الآية ${toAr(v.ayah)}</span>
              ${
                v.theme && v.theme !== "all"
                  ? `<span class="nt__report-theme">${THEME_LABELS[v.theme] || v.theme}</span>`
                  : ""
              }
            </li>`,
            )
            .join("")}</ul>
        </div>`;
      }
      body.innerHTML = !html
        ? '<p class="nt__report-empty">لا توجد آيات مسجّلة هذا الأسبوع بعد</p>'
        : `<p class="nt__report-total">قرأت <b>${toAr(total)}</b> ${total === 1 ? "آية" : "آيات"} هذا الأسبوع</p>${html}`;
      overlay.hidden = false;
    });
  }

  // ---- Share as image ----------------------------------------------------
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
  function _wrap(ctx, text, maxWidth) {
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
    if (!shareData) return;
    const { verseText, surahName, ayahNum, translationText } = shareData;
    const W = 1200,
      H = 675;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Background — same identity palette
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#12141A");
    bg.addColorStop(1, "#0C0E13");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Corner glow
    const glow = ctx.createRadialGradient(W - 100, 60, 0, W - 100, 60, 600);
    glow.addColorStop(0, "rgba(212,175,55,0.20)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Card
    const px = 70,
      py = 60,
      pw = W - 140,
      ph = H - 120;
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    _roundRect(ctx, px, py, pw, ph, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(212,175,55,0.42)";
    ctx.lineWidth = 1.5;
    _roundRect(ctx, px, py, pw, ph, 22);
    ctx.stroke();

    // Verse text (RTL, Amiri)
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.font = "56px Amiri, serif";
    ctx.fillStyle = "#F5F1EA";
    const verseLines = _wrap(ctx, verseText, pw - 100);
    const lineH = 82;

    // Translation prep
    ctx.direction = "ltr";
    ctx.font = "20px -apple-system, Inter, sans-serif";
    let transLines = translationText
      ? _wrap(ctx, translationText, pw - 120).slice(0, 2)
      : [];
    if (
      transLines.length === 2 &&
      _wrap(ctx, translationText, pw - 120).length > 2
    ) {
      transLines[1] = transLines[1] + "…";
    }

    const totalH =
      verseLines.length * lineH +
      (transLines.length ? transLines.length * 30 + 22 : 0);
    let yPos = py + (ph - totalH) / 2 + 10;

    ctx.direction = "rtl";
    ctx.font = "56px Amiri, serif";
    ctx.fillStyle = "#F5F1EA";
    for (const ln of verseLines) {
      ctx.fillText(ln, W / 2, yPos);
      yPos += lineH;
    }

    if (transLines.length) {
      yPos += 8;
      ctx.direction = "ltr";
      ctx.font = "20px -apple-system, Inter, sans-serif";
      ctx.fillStyle = "rgba(245,241,234,0.6)";
      for (const ln of transLines) {
        ctx.fillText(ln, W / 2, yPos);
        yPos += 30;
      }
    }

    // Reference
    ctx.direction = "rtl";
    ctx.font = "bold 28px Amiri, serif";
    ctx.fillStyle = "#D4AF37";
    ctx.fillText(
      `سورة ${surahName} · الآية ${toAr(ayahNum)}`,
      W / 2,
      py + ph - 60,
    );

    // Wordmark
    ctx.direction = "ltr";
    ctx.font = "14px -apple-system, Inter, sans-serif";
    ctx.fillStyle = "rgba(245,241,234,0.4)";
    ctx.fillText("Quran Snippets · لقطات قرآنية", W / 2, py + ph - 26);

    canvas.toBlob(async (blob) => {
      const btn = $("nt-share");
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        if (btn) {
          const label = btn.querySelector("span");
          const old = label?.textContent;
          if (label) label.textContent = "تم النسخ ✓";
          setTimeout(() => {
            if (label && old) label.textContent = old;
          }, 1800);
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

  // ---- Prayer strip ------------------------------------------------------
  function toMinutes(hhmm) {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }
  function fmtHHMM(hhmm) {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    if (!m) return "";
    let h = Number(m[1]);
    const mm = m[2];
    const period = h >= 12 ? "م" : "ص";
    h = h % 12 || 12;
    return (h + ":" + mm + " " + period).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  }
  // Cached timings for the running countdown so we don't re-fetch every tick.
  let cachedTimings = null;
  let prayerFailed = false;

  async function loadPrayer() {
    const prefs = await getPrefs();
    try {
      const params = new URLSearchParams({
        city: prefs.city || "Cairo",
        country: prefs.country || "EG",
        method: String(prefs.calcMethod || 5),
      });
      const res = await fetch(
        `https://api.aladhan.com/v1/timingsByCity?${params}`,
      );
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      cachedTimings = json?.data?.timings || cachedTimings;
      prayerFailed = !cachedTimings;
    } catch (err) {
      console.warn("[QS newtab] prayer fetch failed", err);
      prayerFailed = true;
      // Keep the last good timings; a dropped connection shouldn't blank them.
    }
    renderPrayers();
  }

  // Today's prayers as ascending minutes. Isha can fall after midnight in
  // northern summers, so anything earlier than the previous prayer rolls over.
  function getSchedule() {
    if (!cachedTimings) return null;
    const list = [];
    for (const key of PRAYER_KEYS) {
      let min = toMinutes(cachedTimings[key]);
      if (min == null) return null;
      if (list.length && min < list[list.length - 1].min) min += 1440;
      list.push({ key, min });
    }
    const d = new Date();
    let now = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    if (now < list[0].min) now += 1440;
    const next = list.find((p) => p.min > now) || {
      key: "Fajr",
      min: list[0].min + 1440,
    };
    return { list, now, next };
  }

  // ---- The arch ----------------------------------------------------------
  const calmMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let sunTravel = calmMotion ? 1 : 0; // 0 → 1 once, as the page opens
  let introStarted = calmMotion;

  function playIntro() {
    if (introStarted) return;
    introStarted = true;
    const list = $("nt-prayers-list");
    list.classList.add("is-intro");
    $("nt-nodes").classList.add("is-intro");
    setTimeout(() => {
      list.classList.remove("is-intro");
      $("nt-nodes").classList.remove("is-intro");
    }, 1800);
    let start = null;
    const step = (t) => {
      start ??= t;
      const p = Math.min(1, (t - start) / 1500);
      sunTravel = 1 - Math.pow(1 - p, 4);
      tickPrayer();
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let arch = null; // { line, base, length, baseLength }

  function drawArch() {
    const box = $("nt-arch");
    const svg = $("nt-arch-svg");
    if (!box || !svg) return;
    const W = box.clientWidth;
    const H = box.clientHeight;
    const side = W > 900 ? 130 : W > 560 ? 84 : 62; // room for the labels
    const half = Math.min(500, W / 2 - side);
    const cx = W / 2;
    const top = 62;
    const base = H - 26;
    const rise = Math.min((base - top) * 0.74, half * 1.05);
    const spring = top + rise;
    const r = cx + half;
    const l = cx - half;
    const d =
      `M${r} ${base}V${spring}` +
      `C${r} ${spring - rise * 0.56} ${cx + half * 0.52} ${top + rise * 0.2} ${cx} ${top}` +
      `C${cx - half * 0.52} ${top + rise * 0.2} ${l} ${spring - rise * 0.56} ${l} ${spring}V${base}`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    $("nt-khatam").setAttribute(
      "patternTransform",
      `translate(${cx - 36} ${top})`,
    );
    for (const id of ["nt-pane", "nt-lattice"]) $(id).setAttribute("d", d + "Z");
    for (const id of ["nt-line", "nt-line-done"]) $(id).setAttribute("d", d);
    for (const id of ["nt-base", "nt-base-done"])
      $(id).setAttribute("d", `M${l} ${base}H${r}`);
    box.style.setProperty("--half", half + "px");
    arch = {
      line: $("nt-line"),
      base: $("nt-base"),
      length: $("nt-line").getTotalLength(),
      baseLength: half * 2,
      cx,
    };
    renderPrayers();
    fitVerse();
  }

  // Minutes → distance along the arch, with Dhuhr pinned to the keystone.
  function archDistance(min, list) {
    const [fajr, dhuhr, isha] = [list[0].min, list[1].min, list[4].min];
    const f =
      min <= dhuhr
        ? (0.5 * (min - fajr)) / (dhuhr - fajr)
        : 0.5 + (0.5 * (min - dhuhr)) / (isha - dhuhr);
    return f * arch.length;
  }

  function renderPrayers() {
    const listEl = $("nt-prayers-list");
    const nodes = $("nt-nodes");
    if (!listEl || !nodes || !arch) return;
    const sched = getSchedule();
    listEl.innerHTML = "";
    nodes.innerHTML = "";
    if (sched) {
      playIntro();
      for (const { key, min } of sched.list) {
        const pt = arch.line.getPointAtLength(archDistance(min, sched.list));
        const li = document.createElement("li");
        const dx = pt.x - arch.cx;
        li.className =
          Math.abs(dx) < 40 ? "at-top" : dx > 0 ? "at-right" : "at-left";
        if (key === sched.next.key) li.classList.add("is-next");
        li.style.left = pt.x + "px";
        li.style.top = pt.y + "px";
        li.innerHTML = `<span>${PRAYER_NAMES_AR[key]}</span><b>${fmtHHMM(cachedTimings[key])}</b>`;
        listEl.appendChild(li);
        // Eight-pointed star on the line
        const star = document.createElementNS("http://www.w3.org/2000/svg", "path");
        star.setAttribute("d", "M0-8L8 0L0 8L-8 0ZM-5.7-5.7H5.700V5.700H-5.700Z");
        star.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
        star.setAttribute("class", "nt__node" + (key === sched.next.key ? " is-next" : ""));
        nodes.appendChild(star);
      }
    }
    tickPrayer();
  }

  // Moves the sun / moon and the countdown (called every second).
  let lastNextKey = null;
  function tickPrayer() {
    const nameEl = $("nt-countdown-name");
    const timeEl = $("nt-ring-time");
    const orb = $("nt-orb");
    if (!nameEl || !timeEl || !orb || !arch) return;
    const sched = getSchedule();
    orb.toggleAttribute("hidden", !sched);
    if (!sched) {
      nameEl.textContent = prayerFailed
        ? "تعذّر تحميل المواقيت"
        : "الصلاة القادمة";
      timeEl.textContent = "\u00a0";
      return;
    }
    const { list, now, next } = sched;
    if (lastNextKey !== next.key) {
      const changed = lastNextKey !== null;
      lastNextKey = next.key;
      if (changed) return renderPrayers();
    }

    const secs = Math.max(0, Math.round((next.min - now) * 60));
    const two = (n) => String(n).padStart(2, "0");
    nameEl.textContent = `${PRAYER_NAMES_AR[next.key]} بعد`;
    timeEl.textContent = toAr(
      `${Math.floor(secs / 3600)}:${two(Math.floor((secs % 3600) / 60))}:${two(secs % 60)}`,
    );

    const isha = list[4].min;
    const night = now > isha;
    const dist =
      sunTravel *
      (night
        ? ((now - isha) / (list[0].min + 1440 - isha)) * arch.baseLength
        : archDistance(now, list));
    const pt = (night ? arch.base : arch.line).getPointAtLength(dist);
    orb.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
    orb.setAttribute(
      "class",
      now >= list[3].min ? "nt__orb is-moon" : "nt__orb is-sun",
    );
    $("nt-line-done").style.strokeDasharray =
      `${night ? 0 : dist} ${arch.length + 1}`;
    $("nt-base-done").style.strokeDasharray =
      `${night ? dist : 0} ${arch.baseLength + 1}`;
  }

  // ---- Background theme (CSS variable swap) ------------------------------
  function checkRadio(name, value) {
    const input = document.querySelector(
      `input[name="${name}"][value="${CSS.escape(value)}"]`,
    );
    if (input) input.checked = true;
  }
  function applyBgTheme(key) {
    document.documentElement.setAttribute("data-bg-theme", key || "minarets");
    checkRadio("nt-theme", key || "minarets");
  }

  // Resolves once the current theme's photo is decoded (or after 1.5 s).
  function photoReady() {
    const css = getComputedStyle(document.documentElement);
    const url = /url\(["']?([^"')]+)/.exec(css.getPropertyValue("--photo"))?.[1];
    if (!url) return Promise.resolve();
    const img = new Image();
    img.src = url;
    return Promise.race([
      img.decode().catch(() => {}),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  }
  function revealPhoto() {
    photoReady().then(() =>
      document.documentElement.classList.add("is-ready"),
    );
  }
  // Cross-fades the whole page into another photo or layout.
  function switchLook(attr, apply, value) {
    if (document.documentElement.getAttribute(attr) === value) return;
    if (calmMotion || document.hidden || !document.startViewTransition) {
      apply(value);
      return;
    }
    const change = document.startViewTransition(async () => {
      apply(value);
      await photoReady();
    });
    // A newer switch may skip this one; that is not an error.
    change.ready.catch(() => {});
  }

  function applyUiStyle(key) {
    const k = key === "zen" ? "zen" : "classic";
    document.documentElement.setAttribute("data-ui-style", k);
    checkRadio("nt-ui", k);
    drawArch();
  }
  function initUiStyle() {
    if (!chrome?.storage?.local) {
      applyUiStyle("classic");
      return;
    }
    chrome.storage.local.get([UI_STYLE_KEY], (d) =>
      applyUiStyle(d[UI_STYLE_KEY] || "classic"),
    );
  }
  function initBgTheme() {
    if (!chrome?.storage?.local) {
      applyBgTheme("minarets");
      revealPhoto();
      return;
    }
    chrome.storage.local.get([BG_THEME_KEY], (data) => {
      applyBgTheme(data[BG_THEME_KEY] || "minarets");
      revealPhoto();
    });
  }

  // ---- Greeting: Ramadan, Friday, or the time of day ---------------------
  function renderGreeting() {
    const out = $("nt-greet");
    if (!out) return;
    const now = new Date();
    const h = now.getHours();
    let hijriMonth = "";
    try {
      hijriMonth = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
        month: "long",
      }).format(now);
    } catch {}
    if (/رمضان/.test(hijriMonth)) out.textContent = "رمضان مبارك";
    else if (now.getDay() === 5) out.textContent = "جمعة مباركة";
    else if (h >= 5 && h < 12) out.textContent = "صباح الخير";
    else if (h >= 12 && h < 17) out.textContent = "نهار مبارك";
    else if (h >= 17 && h < 20) out.textContent = "أسعد الله مساءك";
    else out.textContent = "طاب مساؤك";
  }

  // ---- Dua card ----------------------------------------------------------
  function initDuaCard() {
    if (typeof self.QS_DUAS === "undefined") return;
    const textEl = $("nt-dua-text");
    const catEl = $("nt-dua-category");
    const srcEl = $("nt-dua-source");
    const nextBtn = $("nt-dua-next");
    if (!textEl) return;
    let seedOffset = Math.floor(Math.random() * 100000);
    function render() {
      const hour = new Date().getHours();
      const contexts = self.QS_getDuaContexts(hour);
      const dua = self.QS_pickDua(contexts, seedOffset);
      if (catEl) catEl.textContent = dua.category;
      textEl.textContent = dua.text;
      textEl.classList.toggle("is-long", dua.text.length > 110);
      if (srcEl) srcEl.textContent = dua.source;
    }
    render();
    if (nextBtn)
      nextBtn.addEventListener("click", () => {
        seedOffset++;
        render();
        if (!calmMotion)
          for (const node of [textEl, catEl, srcEl])
            node?.animate(
              { opacity: [0, 1], translate: ["0 8px", "0 0"] },
              { duration: 450, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
            );
      });
  }

  // ---- Verse loader with offline fallback --------------------------------
  async function loadVerse() {
    const card = $("nt-card");
    if (!card) return;
    // Fade the current verse out while the next one is on its way.
    let faded = null;
    if (card.querySelector(".nt__verse")) {
      card.classList.add("is-leaving");
      faded = new Promise((r) => setTimeout(r, calmMotion ? 0 : 240));
    } else {
      card.innerHTML = '<div class="nt__loading">جاري التحميل…</div>';
    }
    const prefs = await getPrefs();
    let verse = null;
    try {
      const res = await fetch(pickVerseUrl(prefs.theme));
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      verse = data?.verse;
      if (!verse) throw new Error("no verse");
    } catch (err) {
      console.warn("[QS newtab] online fetch failed, trying offline", err);
      verse = await requestOfflineVerse();
    }
    await faded;
    card.classList.remove("is-leaving");
    if (verse) {
      renderVerse(card, verse, prefs);
    } else {
      card.innerHTML =
        '<div class="nt__loading">تعذّر تحميل الآية</div>' +
        '<button class="nt__link" type="button">إعادة المحاولة</button>';
      card.querySelector("button").addEventListener("click", loadVerse);
    }
  }

  // ---- Boot --------------------------------------------------------------
  renderDate();
  initBgTheme();
  initUiStyle();
  new ResizeObserver(drawArch).observe($("nt-arch"));
  document.fonts?.ready.then(fitVerse);
  initStreak();
  renderGreeting();
  initDuaCard();
  loadVerse();
  loadPrayer();
  renderReportStats();

  // ---- Weekly-report summary stats (right-column card) ------------------
  function renderReportStats() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.get([HISTORY_KEY, STREAK_KEY], (data) => {
      const history = data[HISTORY_KEY] || {};
      let verses = 0;
      const themes = new Set();
      for (let i = 0; i < 7; i++) {
        const d = new Date(Date.now() - i * 86400000).toLocaleDateString(
          "en-CA",
        );
        for (const v of history[d] || []) {
          verses++;
          if (v.theme) themes.add(v.theme);
        }
      }
      const streak = (data[STREAK_KEY] && data[STREAK_KEY].count) || 0;
      const v = $("nt-report-verses");
      const s = $("nt-report-streak");
      const t = $("nt-report-themes");
      if (v) v.textContent = toAr(verses);
      if (s) s.textContent = toAr(streak);
      if (t) t.textContent = toAr(themes.size);
    });
  }

  // ---- Wire up static controls ------------------------------------------
  $("nt-report")?.addEventListener("click", showWeeklyReport);

  $("nt-report-close")?.addEventListener("click", () => {
    const o = $("nt-report-overlay");
    if (o) o.hidden = true;
  });
  $("nt-report-overlay")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.hidden = true;
  });

  $("nt-nav-tasbih")?.addEventListener("click", async () => {
    // Open the extension's side panel (which hosts the tasbih counter).
    try {
      if (chrome.sidePanel && chrome.sidePanel.open) {
        const win = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: win.id });
      } else if (chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ type: "qs-open-side-panel" });
      }
    } catch (err) {
      console.warn("[QS newtab] open side panel failed", err);
    }
  });
  $("nt-nav-settings")?.addEventListener("click", () => {
    // The popup is our settings UI — open it in a small window.
    try {
      chrome.runtime.openOptionsPage?.();
    } catch {}
  });

  // Appearance panel
  function toggleLook(show) {
    const panel = $("nt-look");
    if (!panel || panel.hidden === !show) return;
    panel.hidden = !show;
    $("nt-look-btn")?.setAttribute("aria-expanded", String(show));
    (show ? $("nt-look-close") : $("nt-look-btn"))?.focus();
  }
  $("nt-look-btn")?.addEventListener("click", () =>
    toggleLook($("nt-look").hidden),
  );
  $("nt-look-close")?.addEventListener("click", () => toggleLook(false));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    toggleLook(false);
    toggleRadioSheet(false);
    const report = $("nt-report-overlay");
    if (report) report.hidden = true;
  });
  $("nt-look")?.addEventListener("change", (e) => {
    const { name, value } = e.target;
    if (name === "nt-radio-enabled")
      return QS_radio.set({ enabled: value === "on" });
    if (name === "nt-athkar-enabled")
      return QS_athkar.set({ enabled: value === "on" });
    const isTheme = name === "nt-theme";
    if (isTheme) switchLook("data-bg-theme", applyBgTheme, value);
    else switchLook("data-ui-style", applyUiStyle, value);
    if (chrome?.storage?.local)
      chrome.storage.local.set({
        [isTheme ? BG_THEME_KEY : UI_STYLE_KEY]: value,
      });
  });

  // ═══════ QURAN RADIO ═══════════════════════════════════════
  // Playing happens in the background (see radio.js); this only shows and
  // changes the person's choices.
  function toggleRadioSheet(show) {
    const sheet = $("nt-radio-sheet");
    if (sheet.hidden === !show) return;
    if (show) toggleLook(false);
    sheet.hidden = !show;
    $("nt-radio-btn").setAttribute("aria-expanded", String(show));
    (show ? $("nt-radio-close") : $("nt-radio-btn")).focus();
  }
  $("nt-radio-btn").addEventListener("click", () =>
    toggleRadioSheet($("nt-radio-sheet").hidden),
  );
  $("nt-radio-close").addEventListener("click", () => toggleRadioSheet(false));
  $("nt-radio-play").addEventListener("click", () => QS_radio.toggle());
  $("nt-radio-stations").innerHTML = QS_radio.STATIONS.map(
    ({ id, name }) =>
      `<label><input type="radio" name="nt-station" value="${id}" /><span>${name}</span></label>`,
  ).join("");
  $("nt-radio-stations").addEventListener("change", (e) =>
    QS_radio.set({ station: e.target.value }),
  );
  $("nt-radio-volume").addEventListener("input", (e) =>
    QS_radio.set({ volume: Number(e.target.value) }),
  );
  $("nt-radio-site").addEventListener("change", (e) =>
    QS_radio.set({ showOnSites: e.target.checked }),
  );
  const pick = (name, value) => {
    const input = document.querySelector(`[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
  };
  QS_radio.watch((radio, state) => {
    $("nt-radio").hidden = !radio.enabled;
    if (!radio.enabled) toggleRadioSheet(false);
    const play = $("nt-radio-play");
    play.innerHTML = radio.on ? PAUSE_SVG : PLAY_SVG;
    play.classList.toggle("is-playing", !!radio.on && state === "playing");
    play.setAttribute("aria-label", radio.on ? "إيقاف الإذاعة" : "تشغيل الإذاعة");
    $("nt-radio-status").textContent =
      radio.on && state === "playing"
        ? QS_radio.station(radio).name.replace("إذاعة القرآن الكريم ", "")
        : radio.on
          ? QS_radio.statusText(radio, state)
          : "اضغط النجمة للاستماع";
    pick("nt-station", QS_radio.station(radio).id);
    pick("nt-radio-enabled", radio.enabled ? "on" : "off");
    $("nt-radio-site").checked = radio.showOnSites;
    if (document.activeElement !== $("nt-radio-volume"))
      $("nt-radio-volume").value = radio.volume;
  });

  // ═══════ MUSHAF ════════════════════════════════════════════
  // The button says where the reading stopped
  chrome.storage.local.get(["qs_mushaf"], ({ qs_mushaf: last }) => {
    if (last?.page > 1)
      $("nt-mushaf-at").textContent = `تابع من صفحة ${toAr(last.page)}`;
  });

  // ═══════ ATHKAR ════════════════════════════════════════════
  QS_athkarReader.pill($("nt-athkar"));
  QS_athkar.watch(({ settings }) =>
    pick("nt-athkar-enabled", settings.enabled ? "on" : "off"),
  );
  const onPrayed = QS_athkar.offer(QS_athkarReader.open, { atBottom: true });
  // Opened here when the side panel couldn't be (see background.js)
  const asked = new URLSearchParams(location.search).get("athkar");
  if (asked) QS_athkarReader.open(asked);

  // Refresh prayer timings once a minute; move the sun and countdown once a second.
  setInterval(loadPrayer, 60 * 1000);
  setInterval(tickPrayer, 1000);

  // ═══════ SHORTCUTS STRIP ═══════════════════════════════════
  // Storage keys
  const CUSTOM_LINKS_KEY = "qs_custom_links"; // [{url, name}] max 50

  // Always-visible pinned essentials (not editable by the user).
  const ESSENTIAL_LINKS = [
    { url: "https://www.youtube.com/", name: "YouTube" },
    { url: "https://mail.google.com/", name: "Gmail" },
    { url: "https://slack.com/", name: "Slack" },
    { url: "https://www.linkedin.com/", name: "LinkedIn" },
  ];

  // ── Favicon helpers ────────────────────────────────────────
  function faviconUrl(url) {
    try {
      const origin = new URL(url).origin;
      // Use Google's public favicon service as the primary source.
      return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(origin)}&sz=64`;
    } catch {
      return null;
    }
  }

  function shortLabel(url, name) {
    if (name && name.trim()) return name.trim();
    try {
      const h = new URL(url).hostname;
      return h.replace(/^www\./, "");
    } catch {
      return url.slice(0, 20);
    }
  }

  // ── Build a single shortcut pill DOM element ───────────────
  // ── Build one dock icon element ────────────────────────────
  function makePill({ url, label, isCustom, onRemove }) {
    const a = document.createElement("a");
    a.className = "nt__sc";
    a.href = url;
    a.title = label;

    // Icon circle
    const iconWrap = document.createElement("span");
    iconWrap.className = "nt__sc__icon";
    const fav = faviconUrl(url);
    if (fav) {
      const img = document.createElement("img");
      img.src = fav;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.replaceWith(document.createTextNode(label.charAt(0).toUpperCase()));
      });
      iconWrap.appendChild(img);
    } else {
      iconWrap.textContent = label.charAt(0).toUpperCase();
    }

    // Label below icon
    const labelSpan = document.createElement("span");
    labelSpan.className = "nt__sc__label";
    labelSpan.textContent = label;

    a.appendChild(iconWrap);
    a.appendChild(labelSpan);

    // Delete button for custom links
    if (isCustom && onRemove) {
      const del = document.createElement("button");
      del.className = "nt__sc__del";
      del.type = "button";
      del.setAttribute("aria-label", "حذف");
      del.textContent = "×";
      del.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        onRemove();
      });
      a.appendChild(del);
    }

    return a;
  }

  // ── Load and render the dock ───────────────────────────────
  async function loadShortcuts() {
    const container = document.getElementById("nt-shortcuts-inner");
    if (!container) return;
    container.innerHTML = "";

    // 1. Top-5 most-visited sites
    const topSites = await getTopSites();
    topSites.slice(0, 5).forEach(({ url, title }) => {
      container.appendChild(
        makePill({ url, label: shortLabel(url, title), isCustom: false }),
      );
    });

    // 2. Divider between auto and custom groups
    const customLinks = await getCustomLinks();
    if (topSites.length > 0 && customLinks.length > 0) {
      const div = document.createElement("span");
      div.className = "nt__sc-divider";
      container.appendChild(div);
    }

    // 3. Custom links
    customLinks.forEach(({ url, name }, idx) => {
      container.appendChild(
        makePill({
          url,
          label: shortLabel(url, name),
          isCustom: true,
          onRemove: () => removeCustomLink(idx),
        }),
      );
    });

    // 4. Essential / pinned links
    const essDiv = document.createElement("span");
    essDiv.className = "nt__sc-divider";
    container.appendChild(essDiv);
    ESSENTIAL_LINKS.forEach(({ url, name }) => {
      container.appendChild(makePill({ url, label: name, isCustom: false }));
    });

    // 5. "Add link" dock icon
    if (customLinks.length < 50) {
      const addBtn = document.createElement("button");
      addBtn.className = "nt__sc-add";
      addBtn.type = "button";
      addBtn.setAttribute("aria-label", "إضافة رابط");
      addBtn.innerHTML = `
        <span class="nt__sc-add__icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </span>
        <span class="nt__sc-add__label">إضافة</span>`;
      addBtn.addEventListener("click", openAddModal);
      container.appendChild(addBtn);
    }

    // 5. Apply dock magnification to newly rendered items
    initDockMagnify(container);
  }

  // ── macOS-style dock magnification ─────────────────────────
  // On mousemove, each icon scales proportionally to how close the cursor
  // is. Items directly under the cursor scale the most (SCALE_MAX),
  // neighbours scale less, and distant items return to 1.
  function initDockMagnify(container) {
    const SCALE_MAX = 1.3; // hovered item
    const LIFT_MAX = -3; // translateY (px)
    const INFLUENCE = 80; // pixel radius of influence

    function applyMagnify(mouseX) {
      const items = [...container.querySelectorAll(".nt__sc, .nt__sc-add")];
      items.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        const dist = Math.abs(mouseX - center);
        let scale = 1;
        let lift = 0;
        if (dist < INFLUENCE) {
          const t = 1 - dist / INFLUENCE; // 0..1, 1 = directly under cursor
          scale = 1 + (SCALE_MAX - 1) * t;
          lift = LIFT_MAX * t;
        }
        el.style.transform = `scale(${scale.toFixed(3)}) translateY(${lift.toFixed(1)}px)`;
      });
    }

    function resetMagnify() {
      container.querySelectorAll(".nt__sc, .nt__sc-add").forEach((el) => {
        el.style.transform = "";
      });
    }

    // Remove any previous listener before re-attaching (on re-renders).
    if (container._dockMouseMove) {
      container.removeEventListener("mousemove", container._dockMouseMove);
      container.removeEventListener("mouseleave", container._dockMouseLeave);
    }
    container._dockMouseMove = (e) => applyMagnify(e.clientX);
    container._dockMouseLeave = resetMagnify;
    container.addEventListener("mousemove", container._dockMouseMove);
    container.addEventListener("mouseleave", container._dockMouseLeave);
  }

  // ── Top-5 most-visited sites from real browser history ────
  // chrome.topSites only returns Chrome's curated NTP list (can be 1 item).
  // chrome.history gives us the ACTUAL visit counts — we aggregate by
  // hostname over the last 30 days and pick the top 5.
  const SKIP_URL =
    /^(chrome|chrome-extension|about|edge|brave|vivaldi|moz-extension|newtab):\/\//i;

  async function getTopSites() {
    return new Promise((resolve) => {
      // Primary: chrome.history (requires "history" permission).
      if (chrome.history && chrome.history.search) {
        const since = Date.now() - 30 * 24 * 60 * 60 * 1000; // last 30 days
        chrome.history.search(
          { text: "", maxResults: 1000, startTime: since },
          (items) => {
            if (chrome.runtime.lastError) {
              console.warn(
                "[QS] history API error:",
                chrome.runtime.lastError.message,
              );
              fallbackToTopSites(resolve);
              return;
            }
            // Aggregate visit counts by hostname.
            const map = new Map(); // hostname → {url, title, count}
            for (const item of items || []) {
              if (!item.url || SKIP_URL.test(item.url)) continue;
              let hostname;
              try {
                hostname = new URL(item.url).hostname;
              } catch {
                continue;
              }
              if (!hostname || hostname === location.hostname) continue;
              if (!map.has(hostname)) {
                // Store the root URL (origin) for the favicon and link.
                let rootUrl;
                try {
                  rootUrl = new URL(item.url).origin + "/";
                } catch {
                  rootUrl = item.url;
                }
                map.set(hostname, {
                  url: rootUrl,
                  title: item.title || hostname,
                  count: 0,
                });
              }
              map.get(hostname).count += item.visitCount || 1;
            }
            const top5 = [...map.values()]
              .sort((a, b) => b.count - a.count)
              .slice(0, 5)
              .map(({ url, title }) => ({ url, title }));
            resolve(top5);
          },
        );
      } else {
        // Fallback: chrome.topSites (the original API).
        fallbackToTopSites(resolve);
      }
    });
  }

  function fallbackToTopSites(resolve) {
    if (!chrome.topSites || !chrome.topSites.get) {
      resolve([]);
      return;
    }
    chrome.topSites.get((sites) => {
      if (chrome.runtime.lastError) {
        console.warn("[QS] topSites error:", chrome.runtime.lastError.message);
        resolve([]);
        return;
      }
      const filtered = (sites || [])
        .filter((s) => s && s.url && !SKIP_URL.test(s.url))
        .slice(0, 5);
      resolve(filtered);
    });
  }

  // ── Custom links CRUD ──────────────────────────────────────
  async function getCustomLinks() {
    return new Promise((res) =>
      chrome.storage.local.get([CUSTOM_LINKS_KEY], (d) =>
        res(d[CUSTOM_LINKS_KEY] || []),
      ),
    );
  }

  async function saveCustomLinks(links) {
    return new Promise((res) =>
      chrome.storage.local.set({ [CUSTOM_LINKS_KEY]: links }, res),
    );
  }

  async function addCustomLink(url, name) {
    const links = await getCustomLinks();
    if (links.length >= 50) return false;
    // Normalise URL
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    // Avoid duplicates by origin
    try {
      const origin = new URL(url).origin;
      if (links.some((l) => new URL(l.url).origin === origin)) return "dup";
    } catch {
      return false;
    }
    links.push({ url, name: (name || "").trim() });
    await saveCustomLinks(links);
    return true;
  }

  async function removeCustomLink(idx) {
    const links = await getCustomLinks();
    links.splice(idx, 1);
    await saveCustomLinks(links);
    loadShortcuts();
  }

  // ── Add-link modal ─────────────────────────────────────────
  function openAddModal() {
    const overlay = document.getElementById("nt-link-overlay");
    const urlInput = document.getElementById("nt-link-url");
    const nameInput = document.getElementById("nt-link-name");
    const hint = document.getElementById("nt-link-hint");
    if (!overlay) return;
    urlInput.value = "";
    nameInput.value = "";
    hint.textContent = "";
    overlay.hidden = false;
    urlInput.focus();
  }

  function closeAddModal() {
    const overlay = document.getElementById("nt-link-overlay");
    if (overlay) overlay.hidden = true;
  }

  document
    .getElementById("nt-link-close")
    ?.addEventListener("click", closeAddModal);
  document
    .getElementById("nt-link-cancel")
    ?.addEventListener("click", closeAddModal);
  document.getElementById("nt-link-overlay")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeAddModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAddModal();
  });

  document
    .getElementById("nt-link-save")
    ?.addEventListener("click", async () => {
      const urlInput = document.getElementById("nt-link-url");
      const nameInput = document.getElementById("nt-link-name");
      const hint = document.getElementById("nt-link-hint");
      let url = (urlInput.value || "").trim();
      const name = (nameInput.value || "").trim();
      if (!url) {
        hint.textContent = "⚠ أدخل رابطًا صالحًا.";
        urlInput.focus();
        return;
      }
      const result = await addCustomLink(url, name);
      if (result === "dup") {
        hint.textContent = "⚠ هذا الموقع موجود بالفعل.";
        return;
      }
      if (!result) {
        hint.textContent = "⚠ الرابط غير صالح أو الحد الأقصى (٥٠) مكتمل.";
        return;
      }
      closeAddModal();
      loadShortcuts();
    });

  // Allow submitting with Enter inside the modal
  document.getElementById("nt-link-url")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("nt-link-save")?.click();
  });
  document.getElementById("nt-link-name")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("nt-link-save")?.click();
  });

  // Boot
  // Clear any stale top-sites cache from previous versions (it could be
  // storing an empty array that would have been served for 24 h).
  try {
    chrome.storage.local.remove(["qs_top_sites_cache"]);
  } catch {}
  loadShortcuts();

  // Refresh button — always fetches fresh from Chrome's visit DB (instant, no cache).
  document
    .getElementById("nt-sc-refresh")
    ?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.classList.add("spinning");
      await loadShortcuts();
      setTimeout(() => btn.classList.remove("spinning"), 620);
    });

  // ── Live-reload when popup settings change ─────────────────
  // Any change saved from the popup is immediately reflected in
  // this open new-tab page without requiring a page reload.
  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;

      // Background theme changed from the popup picker.
      if (changes[BG_THEME_KEY]) {
        switchLook(
          "data-bg-theme",
          applyBgTheme,
          changes[BG_THEME_KEY].newValue || "minarets",
        );
      }
      if (changes[UI_STYLE_KEY]) {
        switchLook(
          "data-ui-style",
          applyUiStyle,
          changes[UI_STYLE_KEY].newValue === "zen" ? "zen" : "classic",
        );
      }

      // Main prefs changed (reciter, tafsir, translation, city…).
      if (changes[STORAGE_KEY]) {
        const newPrefs = changes[STORAGE_KEY].newValue || {};
        const oldPrefs = changes[STORAGE_KEY].oldValue || {};

        // City / country / calcMethod → refetch prayer times.
        if (
          newPrefs.city !== oldPrefs.city ||
          newPrefs.country !== oldPrefs.country ||
          newPrefs.calcMethod !== oldPrefs.calcMethod
        ) {
          loadPrayer();
        }

        // Reciter → same verse, new voice (keeps playing if it was playing).
        if (newPrefs.reciterId !== oldPrefs.reciterId) onReciterChange?.();

        // Verse-level prefs (theme, translation, wordByWord)
        // → reload the verse card so the new setting is visible immediately.
        if (
          newPrefs.theme !== oldPrefs.theme ||
          newPrefs.showTranslation !== oldPrefs.showTranslation ||
          newPrefs.wordByWord !== oldPrefs.wordByWord ||
          newPrefs.wordLang !== oldPrefs.wordLang ||
          newPrefs.readAlong !== oldPrefs.readAlong ||
          newPrefs.tafsirId !== oldPrefs.tafsirId
        ) {
          loadVerse();
        }
      }

      // Prayer reminder — show or hide the banner on the newtab page.
      if (changes["qs_reminder_active"]) {
        const val = changes["qs_reminder_active"].newValue;
        if (val && val.prayerName) {
          QS_arch.showReminder(val.prayerKey || "", val.prayerName, {
            atBottom: true,
            onPrayed,
          });
        } else {
          QS_arch.hideReminder();
        }
      }
    });
  }
})();
