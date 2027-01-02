/* =========================================================
 * Quran Snippets — content script
 * Injects a verse toast on external page navigation.
 * The popup itself (and the azan and prayer ones) comes from arch-popup.js.
 * ========================================================= */

(function () {
  "use strict";

  const { icon, showAzan, hideAzan, hideReminder } = QS_arch;

  // Athkar reminders; "صليت" also offers the athkar said after the prayer
  const onPrayed = QS_athkar.offer(QS_athkar.openFromSite);
  const showReminder = (key, name) =>
    QS_arch.showReminder(key, name, { onPrayed });

  const API_BASE = "https://api.quran.com/api/v4";
  const AUDIO_BASE = "https://audio.qurancdn.com";
  const TRANSLATION_ID = 20; // Sahih International (EN)
  const RECITER_ID = 4; // Abu Bakr al-Shatri — default reciter
  const DEFAULT_TAFSIR_ID = 16; // Al-Muyassar
  const SHOW_MS = 10000; // how long the popup stays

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

  // For the journey (see journey.js): only background.js keeps the score
  const did = (action, details) => {
    try {
      chrome.runtime.sendMessage({ type: "qs-did", action, ...details }).catch(() => {});
    } catch {}
  };

  function getPrefsSync(defaults) {
    return new Promise((resolve) => {
      try {
        if (chrome && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get(["qs_prefs", "qs_bg_theme"], (data) => {
            resolve({
              ...defaults,
              ...(data.qs_prefs || {}),
              _bgTheme: data.qs_bg_theme || "minarets",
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

  // ---- The verse popup ---------------------------------------------------
  let versePopup = null;

  const iconButton = (cls, name, label, expands) =>
    `<button type="button" class="${cls}" data-tip="${label}" aria-label="${label}"${expands ? ' aria-expanded="false"' : ""}>${icon(name)}</button>`;

  async function injectToast(verse, prefs) {
    const sheet = await QS_arch.ready();
    versePopup?.close({ now: true });

    const tafsirId = prefs.tafsirId || DEFAULT_TAFSIR_ID;
    const verseKey = verse.verse_key;
    const chapId = verse.chapter_id || Number(verseKey.split(":")[0]);
    const ayahNum = verse.verse_number || Number(verseKey.split(":")[1]);
    const transText = (verse.translations?.[0]?.text || "")
      .replace(/<[^>]+>/g, "")
      .trim();
    const audioUrl = resolveAudioUrl(verse.audio?.url);
    const segments = Array.isArray(verse.audio?.segments)
      ? verse.audio.segments
      : [];

    const popup = (versePopup = QS_arch.open(sheet, {
      name: "verse",
      theme: prefs._bgTheme,
      label: "آية قرآنية",
      order: 2,
      duration: SHOW_MS,
      html: `
        <div class="ref">سورة ${SURAHS[chapId - 1] || ""}، الآية ${toAr(ayahNum)}</div>
        <div class="body">
          <p class="verse"></p>
          <div class="fold" id="translation"><div><p dir="ltr" lang="en"></p></div></div>
          <div class="fold" id="tafsir"><div>
            <h3>التفسير: ${TAFSIR_LABELS[tafsirId] || ""}</h3>
            <p class="tafsir">جاري تحميل التفسير…</p>
          </div></div>
        </div>
        <div class="audio" dir="ltr" hidden>
          <div class="seek"><div></div></div>
          <div class="time"></div>
        </div>
        <div class="actions">
          ${iconButton("b-tafsir", "tafsir", "التفسير", true)}
          ${iconButton("b-translation", "translation", "الترجمة", true)}
          <button type="button" class="play" aria-label="استماع">${icon("play")}</button>
          ${iconButton("b-another", "another", "آية أخرى")}
          ${iconButton("b-close", "close", "إغلاق")}
        </div>`,
    }));
    const { q, calm, hold, release } = popup;
    const verseEl = q(".verse");
    const body = q(".body");

    // ---- Verse words
    const words = Array.isArray(verse.words)
      ? [...verse.words].sort((a, b) => (a.position || 0) - (b.position || 0))
      : [];
    const wordMap = new Map();
    const showMeanings = prefs.wordByWord !== false;
    const wordLang = prefs.wordLang || "ar"; // "ar" | "en" | "both"
    words.forEach((w, idx) => {
      const text = w.text_uthmani || w.text || "";
      if (!text) return;
      const isWord = w.char_type_name !== "end";
      const span = document.createElement("span");
      span.className = isWord ? "qs-word" : "qs-word qs-word--marker";
      // U+06DD makes the Quran font draw the ayah rosette round the number.
      span.textContent =
        isWord || text.includes("\u06DD") ? text : "\u06DD" + text;
      span.style.setProperty("--i", Math.min(idx, 24));
      if (isWord) {
        if (showMeanings && wordLang !== "ar" && w.translation?.text)
          span.dataset.tip = [w.transliteration?.text, w.translation.text]
            .filter(Boolean)
            .join("\n");
        wordMap.set(w.position || idx + 1, span);
      }
      verseEl.append(span, " ");
    });
    if (!words.length) verseEl.textContent = verse.text_uthmani || "";
    else if (showMeanings && wordLang !== "en")
      addArabicMeanings(verseKey, verseEl);
    const letters = verseEl.textContent.length;
    if (letters > 260) verseEl.classList.add("is-long");
    else if (letters > 110) verseEl.classList.add("is-mid");

    const audioEl = document.createElement("audio");
    QS_radio.quietDuring(audioEl);
    // Left on screen long enough to be read
    const readTimer = setInterval(() => {
      if (document.visibilityState !== "visible" || ++readFor < 8) return;
      clearInterval(readTimer);
      did("verse", { key: verseKey });
    }, 1000);
    let readFor = 0;
    popup.onclose = () => {
      clearInterval(readTimer);
      audioEl.pause();
    };
    q(".b-close").addEventListener("click", () => popup.close());

    // ---- Translation and tafsir
    const translationBtn = q(".b-translation");
    const tafsirBtn = q(".b-tafsir");
    function toggleFold(btn, fold) {
      const open = fold.classList.toggle("is-open");
      btn.classList.toggle("is-on", open);
      btn.setAttribute("aria-expanded", String(open));
      if (open)
        setTimeout(
          () =>
            fold.scrollIntoView({
              block: "nearest",
              behavior: calm ? "auto" : "smooth",
            }),
          calm ? 0 : 460,
        );
      return open;
    }
    q("#translation p").textContent = transText;
    if (transText)
      translationBtn.addEventListener("click", () =>
        toggleFold(translationBtn, q("#translation")),
      );
    else translationBtn.style.visibility = "hidden";

    let tafsirState = "idle"; // "idle" | "loading" | "loaded"
    tafsirBtn.addEventListener("click", async () => {
      if (!toggleFold(tafsirBtn, q("#tafsir")) || tafsirState !== "idle")
        return;
      tafsirState = "loading";
      const textEl = q(".tafsir");
      try {
        const res = await fetch(
          `${API_BASE}/tafsirs/${tafsirId}/by_ayah/${verseKey}`,
        );
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const clean = (data?.tafsir?.text || "")
          .replace(/<[^>]+>/g, "")
          .replace(/\s+/g, " ")
          .trim();
        textEl.textContent = clean || "لا يتوفر تفسير لهذه الآية.";
        tafsirState = "loaded";
        if (clean) did("tafsir", { key: verseKey });
      } catch (err) {
        console.warn("[Quran Snippets] tafsir fetch failed", err);
        textEl.textContent = "تعذّر تحميل التفسير — حاول لاحقًا.";
        tafsirState = "idle";
      }
    });

    // ---- Another verse (this one stays until the next is ready)
    const anotherBtn = q(".b-another");
    anotherBtn.addEventListener("click", async () => {
      if (anotherBtn.classList.contains("is-busy")) return;
      anotherBtn.classList.add("is-busy");
      hold("another");
      await loadAyah(true);
      anotherBtn.classList.remove("is-busy");
      release("another");
    });

    // ---- Recitation
    const playBtn = q(".play");
    const seek = q(".seek");
    const timeEl = q(".time");
    let activeWord = null;
    const setActiveWord = (pos) => {
      if (pos === activeWord) return;
      wordMap.get(activeWord)?.classList.remove("qs-word--active");
      const span = wordMap.get(pos);
      span?.classList.add("qs-word--active");
      if (span && verseEl.offsetHeight > body.clientHeight)
        span.scrollIntoView({ block: "nearest" });
      activeWord = pos;
    };
    const showTime = () => {
      const total = isFinite(audioEl.duration) ? audioEl.duration : 0;
      timeEl.textContent = `${fmtTime(audioEl.currentTime)} / ${fmtTime(total)}`;
    };
    const setPlaying = (playing) => {
      playBtn.classList.toggle("is-playing", playing);
      playBtn.innerHTML = icon(playing ? "pause" : "play");
      playBtn.setAttribute("aria-label", playing ? "إيقاف مؤقت" : "استماع");
      if (playing) hold("audio");
      else release("audio");
    };
    playBtn.disabled = !audioUrl;
    playBtn.addEventListener("click", () => {
      if (!audioEl.paused) return audioEl.pause();
      if (!audioEl.src) audioEl.src = audioUrl;
      q(".audio").hidden = false;
      showTime();
      audioEl.play().catch(() => {});
    });
    audioEl.addEventListener("play", () => setPlaying(true));
    audioEl.addEventListener("pause", () => setPlaying(false));
    audioEl.addEventListener("loadedmetadata", showTime);
    audioEl.addEventListener("ended", () => {
      setActiveWord(null);
      setPlaying(false);
      did("listen");
    });
    audioEl.addEventListener("timeupdate", () => {
      if (!audioEl.duration) return;
      seek.firstElementChild.style.width =
        (audioEl.currentTime / audioEl.duration) * 100 + "%";
      showTime();
      if (prefs.readAlong === false || audioEl.ended) return;
      const ms = audioEl.currentTime * 1000;
      const now = segments.find((s) => s[2] <= ms && ms < s[3]);
      if (now) setActiveWord(now[1]);
    });
    seek.addEventListener("click", (e) => {
      if (!audioEl.duration) return;
      const rect = seek.getBoundingClientRect();
      audioEl.currentTime =
        Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) *
        audioEl.duration;
    });

    popup.show();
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
      await injectToast(verse, prefs);
      recordLastVerse(verse);
    }
  }

  // Adds Arabic meanings to the words that have one, once the verse is shown.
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
        span.classList.add("qs-word--meaning");
      }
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
        showAzan(
          msg.prayerName || "الصلاة",
          (msg.duration || 60) * 1000,
        );
        sendResponse && sendResponse({ ok: true });
        return;
      }
      if (msg.type === "qs-azan-stopped") {
        hideAzan();
        sendResponse && sendResponse({ ok: true });
        return;
      }
      if (msg.type === "qs-prayer-reminder") {
        showReminder(msg.prayerKey || "", msg.prayerName || "الصلاة");
        sendResponse && sendResponse({ ok: true });
        return;
      }
    });
  }

  // ---- Live updates ---------------------------
  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;

      // Main prefs changed → reload toast when display/audio settings changed.
      if (changes["qs_prefs"]) {
        const n = changes["qs_prefs"].newValue || {};
        const o = changes["qs_prefs"].oldValue || {};
        const shouldReload =
          n.reciterId !== o.reciterId ||
          n.showTranslation !== o.showTranslation ||
          n.wordByWord !== o.wordByWord ||
          n.wordLang !== o.wordLang ||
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
          if (remainingMs > 0) showAzan(val.prayerName, remainingMs);
        } else {
          hideAzan();
        }
      }

      // Reminder state changed — show banner on already-open tabs.
      if (changes["qs_reminder_active"]) {
        const val = changes["qs_reminder_active"].newValue;
        if (val && val.prayerName) {
          showReminder(val.prayerKey || "", val.prayerName);
        } else {
          hideReminder();
        }
      }
    });
  }

  // ---- Prayer popups on a freshly opened page ----------------------------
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
          if (remainingMs > 0) showAzan(active.prayerName, remainingMs);
        }
        // Show reminder if it fired within the last 4 s and the tab just loaded.
        const rem = data.qs_reminder_active;
        if (rem && rem.prayerName && Date.now() - (rem.firedAt || 0) < 4000) {
          showReminder(rem.prayerKey || "", rem.prayerName);
        }
      },
    );
  }


})();
