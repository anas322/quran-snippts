/* =========================================================
 * Quran Snippets — side panel logic
 * The next-prayer arch, the athkar, the misbaha and the last verse seen.
 * ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "qs_prefs";
  const TASBIH_KEY = "qs_tasbih";
  const LAST_VERSE_KEY = "qs_last_verse";
  const BG_THEME_KEY = "qs_bg_theme";

  const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const PRAYER_NAMES_AR = {
    Fajr: "الفجر",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء",
  };

  const TASBIH_PHRASES = [
    { text: "سُبْحَانَ اللَّه", target: 33 },
    { text: "الْحَمْدُ لِلَّه", target: 33 },
    { text: "اللَّهُ أَكْبَر", target: 34 },
    { text: "لَا إِلَهَ إِلَّا اللَّه", target: 100 },
    { text: "أَسْتَغْفِرُ اللَّه", target: 100 },
  ];

  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const todayKey = () => new Date().toLocaleDateString("en-CA");

  function getPrefs() {
    return new Promise((resolve) =>
      chrome.storage.local.get([STORAGE_KEY], (data) =>
        resolve(data[STORAGE_KEY] || {}),
      ),
    );
  }

  // ---- Photo and its colours ---------------------------------------------
  const applyTheme = (key) =>
    document.documentElement.setAttribute("data-bg-theme", key || "minarets");
  chrome.storage.local.get([BG_THEME_KEY], (data) =>
    applyTheme(data[BG_THEME_KEY]),
  );

  // ---- Hijri header ------------------------------------------------------
  function renderHijri() {
    const el = document.getElementById("sp-hijri");
    try {
      const fmt = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      el.textContent = fmt.format(new Date());
    } catch {
      el.textContent = "";
    }
  }

  // ---- Prayer countdown --------------------------------------------------
  let prayerTimings = null;

  function toMin(hhmm) {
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
  function showHint(text) {
    prayerTimings = null;
    document.getElementById("sp-prayer-next").hidden = true;
    document.getElementById("sp-prayer-list").innerHTML = "";
    const hint = document.getElementById("sp-prayer-hint");
    hint.hidden = false;
    hint.textContent = text;
    QS_prayerArch.clear();
  }

  async function loadPrayerTimes() {
    const prefs = await getPrefs();
    // A country without a city: the person is still choosing
    if (prefs.city === "") return showHint("اختر مدينتك من الإعدادات");
    const city = prefs.city || "Cairo";
    const country = prefs.country || "EG";
    try {
      const p = new URLSearchParams({
        city,
        country,
        method: String(prefs.calcMethod || 5),
      });
      const res = await fetch(`https://api.aladhan.com/v1/timingsByCity?${p}`);
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      prayerTimings = (json && json.data && json.data.timings) || null;
    } catch (err) {
      console.warn("[QS sp] prayer fetch failed", err);
      return showHint("تعذّر تحميل المواقيت. تحقق من الاتصال بالإنترنت.");
    }
    renderPrayerCountdown();
  }

  function renderPrayerCountdown() {
    const nameEl = document.getElementById("sp-prayer-name");
    const timeEl = document.getElementById("sp-prayer-time");
    const countEl = document.getElementById("sp-prayer-count");
    const listEl = document.getElementById("sp-prayer-list");
    if (!prayerTimings) return;
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let nextKey = null;
    let nextMin = Infinity;
    for (const k of PRAYER_KEYS) {
      const m = toMin(prayerTimings[k]);
      if (m == null) continue;
      if (m > nowMin && m < nextMin) {
        nextMin = m;
        nextKey = k;
      }
    }
    if (!nextKey) {
      const f = toMin(prayerTimings.Fajr);
      if (f != null) {
        nextKey = "Fajr";
        nextMin = f + 24 * 60;
      }
    }
    if (nextKey) {
      nameEl.textContent = PRAYER_NAMES_AR[nextKey];
      timeEl.textContent = fmtHHMM(prayerTimings[nextKey]);
      countEl.textContent = "· " + QS_prayerArch.countdown(nextMin - nowMin);
      document.getElementById("sp-prayer-next").hidden = false;
      document.getElementById("sp-prayer-hint").hidden = true;
      QS_prayerArch.draw(prayerTimings);
    }
    listEl.innerHTML = PRAYER_KEYS.map((k) => {
      const cls =
        "pop-prayer__row" +
        (k === nextKey ? " pop-prayer__row--next" : "");
      return `<div class="${cls}">
        <div class="pop-prayer__name">${PRAYER_NAMES_AR[k]}</div>
        <div class="pop-prayer__time">${fmtHHMM(prayerTimings[k])}</div>
      </div>`;
    }).join("");
  }

  // Refresh every 30s so the countdown stays live.
  setInterval(renderPrayerCountdown, 30 * 1000);

  // ---- Tasbih ------------------------------------------------------------
  const beadsEl = document.getElementById("sp-tasbih-beads");
  const tapBtn = document.getElementById("sp-tasbih-tap");
  let turns = 0;

  // One bead per count, from the head bead round to the left
  function strungBeads(n) {
    if (beadsEl.childElementCount !== n) {
      const size = Math.min(8.5, (Math.PI * 112 * 0.8) / (n + 1));
      beadsEl.innerHTML = Array.from({ length: n }, (_, i) => {
        const a = ((i + 1) / (n + 1)) * 2 * Math.PI;
        const x = 130 - 112 * Math.sin(a);
        const y = 130 - 112 * Math.cos(a);
        return `<circle class="bead" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${size.toFixed(2)}"/>`;
      }).join("");
    }
    return [...beadsEl.children];
  }

  const tasbih = {
    phraseIdx: 0,
    count: 0,
    todayTotal: 0,
    todayDate: todayKey(),
  };

  function saveTasbih() {
    chrome.storage.local.set({ [TASBIH_KEY]: tasbih });
  }
  function loadTasbih() {
    return new Promise((resolve) =>
      chrome.storage.local.get([TASBIH_KEY], (data) => {
        const stored = data[TASBIH_KEY];
        if (stored && typeof stored === "object") {
          Object.assign(tasbih, stored);
        }
        // Reset todayTotal at day boundary.
        if (tasbih.todayDate !== todayKey()) {
          tasbih.todayDate = todayKey();
          tasbih.todayTotal = 0;
        }
        resolve();
      }),
    );
  }

  function renderTasbih() {
    const phrase = TASBIH_PHRASES[tasbih.phraseIdx];
    document.getElementById("sp-tasbih-phrase").textContent = phrase.text;
    document.getElementById("sp-tasbih-count").textContent = toAr(tasbih.count);
    document.getElementById("sp-tasbih-target").textContent =
      `من ${toAr(phrase.target)}`;
    tapBtn.setAttribute(
      "aria-label",
      `${phrase.text}، ${toAr(tasbih.count)} من ${toAr(phrase.target)}`,
    );
    strungBeads(phrase.target).forEach((bead, i) => {
      bead.classList.toggle("is-on", i < tasbih.count);
      bead.classList.toggle("is-last", i === tasbih.count - 1);
    });
    document
      .getElementById("sp-tasbih-star")
      .style.setProperty("--turn", `${turns * 45}deg`);
    document.getElementById("sp-tasbih-today").textContent =
      `مجموع اليوم ${toAr(tasbih.todayTotal)}`;
  }

  function tapTasbih() {
    const phrase = TASBIH_PHRASES[tasbih.phraseIdx];
    tasbih.count++;
    // The panel can stay open past midnight
    if (tasbih.todayDate !== todayKey()) {
      tasbih.todayDate = todayKey();
      tasbih.todayTotal = 0;
    }
    tasbih.todayTotal++;
    turns++;
    // Gentle haptic on supported devices.
    try {
      if (navigator.vibrate) navigator.vibrate(10);
    } catch {}
    if (tasbih.count >= phrase.target) {
      // Auto-advance to the next phrase, wrapping to zero.
      tasbih.count = 0;
      tasbih.phraseIdx = (tasbih.phraseIdx + 1) % TASBIH_PHRASES.length;
      try {
        if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
      } catch {}
    }
    saveTasbih();
    renderTasbih();
  }

  function resetTasbih() {
    tasbih.count = 0;
    saveTasbih();
    renderTasbih();
  }
  function nextTasbihPhrase() {
    tasbih.phraseIdx = (tasbih.phraseIdx + 1) % TASBIH_PHRASES.length;
    tasbih.count = 0;
    saveTasbih();
    renderTasbih();
  }

  // ---- Continue reading --------------------------------------------------
  function renderContinueReading() {
    const el = document.getElementById("sp-continue");
    chrome.storage.local.get([LAST_VERSE_KEY], (data) => {
      const entry = data[LAST_VERSE_KEY];
      if (!entry || !entry.text || !entry.surah) {
        el.innerHTML = "<p>ستظهر هنا بعد أن ترى أول آية.</p>";
        return;
      }
      const long = entry.text.length > 200 ? " is-long" : "";
      el.innerHTML = `
        <p class="last__text${long}">${escapeHtml(entry.text)}</p>
        <p class="last__ref">سورة ${escapeHtml(entry.surah)}، الآية ${toAr(entry.ayah || 0)}${entry.at ? " · " + ago(entry.at) : ""}</p>`;
    });
  }

  function ago(time) {
    const mins = Math.round((Date.now() - time) / 60000);
    const [n, unit] =
      mins < 60
        ? [mins, "minute"]
        : mins < 24 * 60
          ? [Math.round(mins / 60), "hour"]
          : [Math.round(mins / 60 / 24), "day"];
    if (n < 1) return "الآن";
    return toAr(
      new Intl.RelativeTimeFormat("ar", { numeric: "auto" }).format(-n, unit),
    );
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

  // ---- Boot --------------------------------------------------------------
  tapBtn.addEventListener("click", tapTasbih);
  document
    .getElementById("sp-tasbih-reset")
    .addEventListener("click", resetTasbih);
  document
    .getElementById("sp-tasbih-next")
    .addEventListener("click", nextTasbihPhrase);
  // Space or Enter anywhere counts, unless a button has the focus.
  document.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    if (e.target.closest("button")) return;
    e.preventDefault();
    tapTasbih();
  });

  // ---- Athkar ------------------------------------------------------------
  QS_athkarReader.cards(document.getElementById("sp-athkar"));
  // A reminder on a website asks for a set; the panel may already be open.
  function openAsked(asked) {
    if (!asked || Date.now() - asked.at > 15000) return;
    chrome.storage.local.remove([QS_athkar.OPEN_KEY]);
    QS_athkarReader.open(asked.set);
  }
  chrome.storage.local.get([QS_athkar.OPEN_KEY], (data) =>
    openAsked(data[QS_athkar.OPEN_KEY]),
  );
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local") openAsked(changes[QS_athkar.OPEN_KEY]?.newValue);
  });

  renderHijri();
  loadPrayerTimes();
  loadTasbih().then(renderTasbih);
  renderContinueReading();

  // Refresh continue-reading card if storage changes elsewhere.
  chrome.storage.onChanged.addListener((changes) => {
    if (changes[LAST_VERSE_KEY]) renderContinueReading();
    if (changes[STORAGE_KEY]) loadPrayerTimes();
    if (changes[BG_THEME_KEY]) applyTheme(changes[BG_THEME_KEY].newValue);
  });
})();
