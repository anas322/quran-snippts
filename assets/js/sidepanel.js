/* =========================================================
 * Quran Snippets — side panel logic
 * Renders: next-prayer countdown, digital tasbih counter,
 * and a "continue reading" card showing the last-seen ayah.
 * ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "qs_prefs";
  const TASBIH_KEY = "qs_tasbih";
  const LAST_VERSE_KEY = "qs_last_verse";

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
  function fmtCountdown(mins) {
    if (mins <= 0) return "الآن";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) return `بعد ${toAr(h)} س ${m ? "و" + toAr(m) + " د" : ""}`;
    return `بعد ${toAr(m)} د`;
  }

  async function loadPrayerTimes() {
    const prefs = await getPrefs();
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
      prayerTimings = null;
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
      countEl.textContent = fmtCountdown(nextMin - nowMin);
    }
    listEl.innerHTML = PRAYER_KEYS.map((k) => {
      const cls =
        "sp-prayer__list-item" +
        (k === nextKey ? " sp-prayer__list-item--next" : "");
      return `<div class="${cls}">
        <div class="sp-prayer__list-name">${PRAYER_NAMES_AR[k]}</div>
        <div class="sp-prayer__list-time">${fmtHHMM(prayerTimings[k])}</div>
      </div>`;
    }).join("");
  }

  // Refresh every 30s so the countdown stays live.
  setInterval(renderPrayerCountdown, 30 * 1000);

  // ---- Tasbih ------------------------------------------------------------
  const RING_LEN = 289.03; // 2πr with r=46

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
    document.getElementById("sp-tasbih-sub").textContent =
      `${toAr(tasbih.count)} / ${toAr(phrase.target)}`;
    document.getElementById("sp-tasbih-count").textContent = toAr(tasbih.count);
    const frac = Math.min(1, tasbih.count / phrase.target);
    document.getElementById("sp-tasbih-ring").style.strokeDashoffset =
      RING_LEN * (1 - frac);
    document.getElementById("sp-tasbih-today").textContent =
      `مجموع اليوم: ${toAr(tasbih.todayTotal)}`;
  }

  function tapTasbih() {
    const phrase = TASBIH_PHRASES[tasbih.phraseIdx];
    tasbih.count++;
    tasbih.todayTotal++;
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
        el.innerHTML =
          '<div class="sp-continue__empty">ستظهر هنا آخر آية شاهدتها</div>';
        return;
      }
      const when = entry.at
        ? new Intl.RelativeTimeFormat("ar", { numeric: "auto" }).format(
            Math.round((entry.at - Date.now()) / (60 * 1000)),
            "minute",
          )
        : "";
      el.innerHTML = `
        <div class="sp-continue__ref">سورة ${entry.surah} — الآية ${toAr(entry.ayah || 0)}</div>
        <div class="sp-continue__text">${escapeHtml(entry.text)}</div>
        <div class="sp-continue__meta">${when}</div>
      `;
    });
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
  document.getElementById("sp-tasbih-tap").addEventListener("click", tapTasbih);
  document
    .getElementById("sp-tasbih-reset")
    .addEventListener("click", resetTasbih);
  document
    .getElementById("sp-tasbih-next")
    .addEventListener("click", nextTasbihPhrase);
  // Space bar → tap tasbih for keyboard users.
  document.addEventListener("keydown", (e) => {
    if (
      (e.key === " " || e.key === "Enter") &&
      document.activeElement !== document.getElementById("sp-tasbih-tap")
    ) {
      e.preventDefault();
      tapTasbih();
    }
  });

  renderHijri();
  loadPrayerTimes();
  loadTasbih().then(renderTasbih);
  renderContinueReading();

  // Refresh continue-reading card if storage changes elsewhere.
  chrome.storage.onChanged.addListener((changes) => {
    if (changes[LAST_VERSE_KEY]) renderContinueReading();
    if (changes[STORAGE_KEY]) loadPrayerTimes();
  });
})();
