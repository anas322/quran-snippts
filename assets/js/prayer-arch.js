/* =========================================================
 * Quran Snippets — the next-prayer arch (icon panel and side panel)
 * Its outline shows how much of the wait between the last prayer
 * and the next one has passed. Drawn by theme.css from --progress.
 * ========================================================= */

self.QS_prayerArch = (function () {
  "use strict";

  const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const DAY = 24 * 60;
  const arch = document.querySelector(".arch");
  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);

  // Arabic counting: ساعة، ساعتين، ٣ ساعات، ١١ ساعة
  function count(n, one, two, few) {
    if (n === 1) return one;
    if (n === 2) return two;
    return `${toAr(n)} ${n <= 10 ? few : one}`;
  }

  function countdown(mins) {
    if (mins <= 0) return "الآن";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const parts = [];
    if (h) parts.push(count(h, "ساعة", "ساعتين", "ساعات"));
    if (m) parts.push(count(m, "دقيقة", "دقيقتين", "دقائق"));
    return "بعد " + parts.join(" و");
  }

  function draw(timings) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const times = PRAYERS.map((k) => /^(\d{1,2}):(\d{2})/.exec(timings[k] || ""))
      .filter(Boolean)
      .map((m) => Number(m[1]) * 60 + Number(m[2]));
    if (!times.length) return clear();
    const passed = times.filter((m) => m <= nowMin);
    const ahead = times.filter((m) => m > nowMin);
    // Before Fajr the last one was yesterday's; after Isha the next is tomorrow's
    const last = passed.length ? Math.max(...passed) : Math.max(...times) - DAY;
    const next = ahead.length ? Math.min(...ahead) : Math.min(...times) + DAY;
    const part = (nowMin - last) / (next - last);
    // Two frames, so the outline is seen filling when the panel opens
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        arch.style.setProperty("--progress", part.toFixed(4)),
      ),
    );
  }

  const clear = () => arch.style.removeProperty("--progress");

  return { countdown, draw, clear };
})();
