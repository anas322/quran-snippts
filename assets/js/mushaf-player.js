/* =========================================================
 * Quran Snippets — the mushaf's reciter
 * Plays the recording of a whole surah and follows it verse by verse with
 * the published timings, so one verse, or everything from a verse on, can
 * be heard without gaps. Audio and timings: mp3quran.net.
 * Runs in the offscreen page, so it carries on whatever happens to the tabs.
 * ========================================================= */

self.QS_mushafPlayer = (function () {
  "use strict";

  const AUDIO = "https://cdn.mp3quran.net/audio/";
  const TIMINGS = "https://www.mp3quran.net/api/v3/ayat_timing";
  const LEAD = 0.12; // begin a little early, so no first letter is lost

  const audio = new Audio();
  audio.preload = "auto";

  // What is asked for
  const options = { reciter: null, repeat: 1, until: "end", speed: 1 };
  // What is happening. status: "off" | "loading" | "playing" | "paused" | "error"
  const state = { status: "off", v: null, only: false };

  let tell = () => {};
  let heard = () => {};
  let job = 0; // a newer request cancels the older ones
  let times = null; // [{ from, to }] of the surah that is loaded, by ayah
  let loaded = ""; // reciter + surah of `times` and the audio
  let round = 1; // of the repeats of this verse
  let lastV = null; // stop after this one

  function update(change) {
    Object.assign(state, change);
    tell(state);
  }

  // ---- Timings are kept, so a surah heard once needs no second request
  async function fetchTimes(reciter, surah) {
    const url = `${TIMINGS}?surah=${surah}&read=${reciter[0]}`;
    const cache = await caches.open("qs-mushaf").catch(() => null);
    let res = await cache?.match(url);
    if (!res) {
      res = await fetch(url);
      if (!res.ok) throw new Error(`timings ${res.status}`);
      await cache?.put(url, res.clone()).catch(() => {});
    }
    const list = [];
    for (const { ayah, start_time, end_time } of await res.json())
      if (ayah > 0) list[ayah - 1] = { from: start_time / 1000, to: end_time / 1000 };
    if (list.length !== QS_quran.surah(surah).count) throw new Error("timings incomplete");
    return list;
  }

  function endOf(v) {
    const { until } = options;
    if (until === "page") return QS_quran.pageEnd(QS_quran.pageOf(v));
    if (until === "surah") {
      const { first, count } = QS_quran.surah(QS_quran.surahOf(v));
      return first + count - 1;
    }
    return QS_quran.total - 1;
  }

  const once = (type) =>
    new Promise((resolve, reject) => {
      const done = (fn) => () => {
        audio.removeEventListener(type, good);
        audio.removeEventListener("error", bad);
        fn();
      };
      const good = done(resolve);
      const bad = done(() => reject(new Error("audio")));
      audio.addEventListener(type, good);
      audio.addEventListener("error", bad);
    });

  // only: this verse alone. Otherwise it carries on, as far as `until`.
  async function play(v, { only = false, opening = false } = {}) {
    const mine = ++job;
    const surah = QS_quran.surahOf(v);
    const ayah = QS_quran.ayahOf(v);
    audio.pause();
    round = 1;
    lastV = only ? v : endOf(v);
    update({ status: "loading", v, only });
    try {
      const key = `${options.reciter[0]}/${surah}`;
      if (loaded !== key) {
        loaded = "";
        const list = await fetchTimes(options.reciter, surah);
        if (mine !== job) return;
        audio.src = `${AUDIO}${options.reciter[3]}/${String(surah).padStart(3, "0")}.mp3`;
        await once("loadedmetadata");
        if (mine !== job) return;
        times = list;
        loaded = key;
      }
      audio.playbackRate = options.speed;
      // A surah that is entered by continuing begins with its basmala
      audio.currentTime =
        ayah === 1 && (opening || !only) ? 0 : Math.max(0, times[ayah - 1].from - LEAD);
      await audio.play();
      if (mine === job) update({ status: "playing" });
    } catch (err) {
      if (mine !== job) return;
      loaded = "";
      console.warn("[QS mushaf] recitation failed", err);
      update({ status: "error" });
    }
  }

  // ---- Following the recording
  function follow() {
    if (state.status !== "playing" || audio.seeking) return;
    const { first, count } = QS_quran.surah(QS_quran.surahOf(state.v));
    const i = state.v - first;
    const now = audio.currentTime;
    const next = times[i + 1];
    // A verse lasts until the next begins; alone, until its own end
    const last = state.v === lastV || round < options.repeat;
    const over =
      audio.ended || (last || !next ? now >= times[i].to + (next ? 0 : 0.4) : now >= next.from - LEAD);
    if (!over) return;
    heard(state.v, options.reciter[0]);
    if (round < options.repeat) {
      round++;
      audio.currentTime = Math.max(0, times[i].from - LEAD);
      if (audio.paused) audio.play().catch(() => {});
      return;
    }
    if (state.v >= lastV) {
      audio.pause();
      job++;
      return update({ status: "off" });
    }
    round = 1;
    if (i + 1 < count) update({ v: state.v + 1 });
    else {
      const stopAt = lastV;
      play(state.v + 1, { opening: true });
      lastV = stopAt;
    }
  }
  setInterval(follow, 40);
  audio.addEventListener("ended", follow);
  audio.addEventListener("waiting", () => {
    if (state.status === "playing") update({ status: "loading" });
  });
  audio.addEventListener("playing", () => {
    if (state.status === "loading" && loaded) update({ status: "playing" });
  });
  audio.addEventListener("error", () => {
    if (!loaded || state.status === "off") return;
    loaded = "";
    job++;
    update({ status: "error" });
  });

  function pause() {
    if (state.status !== "playing" && state.status !== "loading") return;
    job++; // also when it is still fetching
    audio.pause();
    update({ status: "paused" });
  }
  function resume() {
    if (state.status === "error") return play(state.v, { only: state.only });
    if (state.status !== "paused") return;
    if (!loaded) return play(state.v, { only: state.only });
    const mine = ++job;
    audio.play().then(
      () => mine === job && update({ status: "playing" }),
      () => mine === job && update({ status: "error" }),
    );
  }
  function stop() {
    job++;
    audio.pause();
    update({ status: "off" });
  }
  // To a neighbouring verse, keeping the way it is being read
  function step(by) {
    const v = state.v + by;
    if (v >= 0 && v < QS_quran.total) play(v, { only: state.only });
  }

  function set(change) {
    const other = change.reciter && change.reciter !== options.reciter;
    const further = change.until && change.until !== options.until;
    Object.assign(options, change);
    audio.playbackRate = options.speed;
    if (further && state.status !== "off" && !state.only) lastV = endOf(state.v);
    if (!other) return;
    // A new voice goes on from the same verse
    if (state.status === "playing" || state.status === "loading")
      play(state.v, { only: state.only });
    else loaded = "";
  }

  // Knows a paused recitation again after this page was closed
  function adopt({ v, only }) {
    lastV = only ? v : endOf(v);
    update({ status: "paused", v, only });
  }

  return {
    audio, options, state, play, pause, resume, stop, step, set, adopt,
    // Called for every verse that was heard to its end
    onHeard(callback) {
      heard = callback;
    },
    onChange(callback) {
      tell = callback;
    },
  };
})();
