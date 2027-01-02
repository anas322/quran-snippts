/* =========================================================
 * Quran Snippets — offscreen audio player
 * Plays the adhan, the Quran radio and the mushaf's recitation when the
 * background service worker tells us to. Service workers cannot use <audio>, so we do it here.
 * ========================================================= */

(function () {
  "use strict";

  const FADE_SECONDS = 0.5;
  const IDLE_MS = 30000;

  // This page closes itself once nothing has played for a while; the
  // background worker opens a new one for the next azan.
  let idleTimer = null;
  function closeWhenIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!current && !radio.url && reciter.state.status === "off") window.close();
    }, IDLE_MS);
  }
  const reciter = QS_mushafPlayer;
  let current = null;
  let currentBlobUrl = null;
  let turn = 0; // a stop also cancels an azan that is still loading

  function stop() {
    turn++;
    closeWhenIdle();
    if (currentBlobUrl) {
      try {
        URL.revokeObjectURL(currentBlobUrl);
      } catch {}
      currentBlobUrl = null;
    }
    if (!current) return;
    try {
      current.pause();
      current.removeAttribute("src");
      current.load();
    } catch {}
    current = null;
    radio.fade();
  }

  // ---- Quran radio --------------------------------------------------------
  // Plays until told to stop: a dropped stream is opened again, and it goes
  // quiet (without stopping) for the azan or a recitation in a tab.
  const radio = {
    url: null, // set while the radio is on
    volume: 0.8,
    audio: null,
    quiet: new Set(), // what is reciting: tabs, or the mushaf
    tries: 0,
    retryTimer: null,
    movedAt: 0, // when the sound last advanced
    position: 0,
    state: "off",

    report(state) {
      if (state === this.state) return;
      this.state = state;
      try {
        chrome.runtime.sendMessage({ type: "qs-radio-state", state });
      } catch {}
    },

    play(url, volume) {
      this.volume = volume;
      if (url === this.url) {
        this.fade();
        // The page asking may have missed the last report
        chrome.runtime.sendMessage({ type: "qs-radio-state", state: this.state });
        return;
      }
      this.url = url;
      reciter.pause(); // the radio was asked for just now
      this.tries = 0;
      this.state = "off";
      this.report("connecting");
      this.connect();
    },

    connect() {
      clearTimeout(this.retryTimer);
      this.drop();
      if (!this.url) return;
      const a = new Audio(this.url);
      this.audio = a;
      this.position = 0;
      this.movedAt = Date.now();
      a.volume = this.target();
      a.addEventListener("playing", () => {
        if (this.audio === a) this.report("playing");
      });
      a.addEventListener("error", () => this.retry(a));
      a.addEventListener("ended", () => this.retry(a));
      a.play().catch((err) => {
        if (err.name !== "AbortError") this.retry(a);
      });
    },

    // Again after 1, 2, 4… up to 30 seconds
    retry(a) {
      if (a !== this.audio || !this.url) return;
      this.drop();
      this.report(navigator.onLine ? "retrying" : "offline");
      const wait = Math.min(30, 2 ** this.tries++) * 1000;
      clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(() => this.connect(), wait);
    },

    // Streams can also freeze without an error, for example after sleep
    check() {
      const a = this.audio;
      if (!a) return;
      if (a.currentTime !== this.position) {
        this.position = a.currentTime;
        this.movedAt = Date.now();
        if (a.currentTime > 10) this.tries = 0;
      } else if (Date.now() - this.movedAt > 15000) this.retry(a);
    },

    drop() {
      const a = this.audio;
      this.audio = null;
      if (!a) return;
      a.pause();
      a.removeAttribute("src");
      a.load();
    },

    stop() {
      this.url = null;
      this.state = "off";
      clearTimeout(this.retryTimer);
      this.drop();
      closeWhenIdle();
    },

    target() {
      return current || this.quiet.size ? 0 : this.volume;
    },

    fadeTimer: null,
    fade() {
      clearInterval(this.fadeTimer);
      this.fadeTimer = setInterval(() => {
        const a = this.audio;
        const gap = a ? this.target() - a.volume : 0;
        if (Math.abs(gap) < 0.05) {
          if (a) a.volume = this.target();
          clearInterval(this.fadeTimer);
        } else a.volume += Math.sign(gap) * 0.05;
      }, 30);
    },
  };
  setInterval(() => radio.check(), 5000);
  addEventListener("online", () => {
    if (radio.url && !radio.audio) radio.connect();
  });
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== "qs-radio-quiet") return;
    radio.quiet.add(port);
    radio.fade();
    // The mushaf waits too, and then goes on by itself
    if (["playing", "loading"].includes(reciter.state.status)) {
      reciter.pause();
      waiting = true;
    }
    tabs.add(port);
    port.onDisconnect.addListener(() => {
      radio.quiet.delete(port);
      radio.fade();
      tabs.delete(port);
      if (!waiting || tabs.size) return;
      waiting = false;
      reciter.resume();
    });
  });

  // ---- The mushaf's recitation --------------------------------------------
  // Asked for through background.js, which also keeps the state that every
  // page shows (see recite.js).
  const tabs = new Set(); // playing a verse of their own
  let waiting = false; // for one of them to finish
  const voiceName = ([, name, style]) => (style ? `${name} (${style})` : name);

  reciter.onChange(({ status, v, only }) => {
    const state = { status, v, only };
    if (status === "off") {
      state.v = null;
      closeWhenIdle();
    } else {
      state.surah = QS_quran.surah(QS_quran.surahOf(v)).name;
      state.ayah = QS_quran.ayahOf(v);
      state.reciter = voiceName(reciter.options.reciter);
    }
    if (status === "playing") radio.quiet.add(reciter);
    else if (status !== "loading") radio.quiet.delete(reciter);
    radio.fade();
    setMedia(state);
    chrome.runtime.sendMessage({ type: "qs-recite-state", state }).catch(() => {});
  });
  reciter.onHeard((_, id) =>
    chrome.runtime
      .sendMessage({ type: "qs-did", action: "listen", reciter: id })
      .catch(() => {}),
  );

  // The keyboard's media keys and the browser's own media button
  function setMedia({ status, surah, ayah, reciter: artist }) {
    const media = navigator.mediaSession;
    if (!media) return;
    const off = status === "off";
    media.metadata = off
      ? null
      : new MediaMetadata({ title: `سورة ${surah}، الآية ${ayah}`, artist });
    media.playbackState = off ? "none" : status === "playing" || status === "loading" ? "playing" : "paused";
    for (const [name, act] of [
      ["play", reciter.resume],
      ["pause", reciter.pause],
      ["previoustrack", () => reciter.step(-1)],
      ["nexttrack", () => reciter.step(1)],
      ["stop", reciter.stop],
    ])
      media.setActionHandler(name, off ? null : act);
  }

  let text = null; // the surahs' names and places, loaded when first needed
  let asked = Promise.resolve(); // one request after the other
  function recite({ act, v, only, last, options }) {
    asked = asked
      .then(async () => {
        await (text ??= QS_quran.load());
        waiting = false;
        reciter.set({
          reciter: QS_RECITERS.find(([id]) => id === options.reciter) || QS_RECITERS[0],
          repeat: options.repeat === 0 ? Infinity : options.repeat || 1, // 0 = until stopped
          until: options.until || "end",
          speed: options.speed || 1,
        });
        if (act !== "play" && act !== "stop" && reciter.state.status === "off" && last?.v != null)
          reciter.adopt(last);
        if (act === "play") reciter.play(v, { only });
        else if (act === "pause") reciter.pause();
        else if (act === "resume") reciter.resume();
        else if (act === "stop") reciter.stop();
        else if (act === "next") reciter.step(1);
        else if (act === "prev") reciter.step(-1);
      })
      .catch((err) => {
        text = null;
        console.warn("[QS offscreen] recitation failed", err);
      });
  }
  closeWhenIdle();

  // Fetch the audio and strip any leading NUL padding. Some CDN files
  // (notably islamcan.com/audio/adhan/azan2.mp3 and azan9.mp3) begin
  // with a couple of hundred null bytes before the first MP3 sync
  // frame — Firefox tolerates it, but Chrome's demuxer rejects them
  // with MEDIA_ERR_SRC_NOT_SUPPORTED. Repackaging into a Blob whose
  // first byte is an ID3 tag or MP3 sync frame fixes playback.
  async function fetchCleanAudio(url) {
    const res = await fetch(url, { credentials: "omit", cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    let buf = new Uint8Array(await res.arrayBuffer());
    let start = 0;
    while (start < buf.length && buf[start] === 0) start++;
    if (start > 0) {
      console.info(
        "[QS offscreen] stripped",
        start,
        "leading NUL bytes from",
        url,
      );
      buf = buf.subarray(start);
    }
    return new Blob([buf], {
      type: res.headers.get("content-type") || "audio/mpeg",
    });
  }

  // The clock jumps by this much only when the computer has been asleep
  const SLEPT_MS = 5000;

  async function play(url, stopAfter, playBefore = Infinity) {
    if (!url) return;
    stop();
    waiting = false;
    reciter.pause(); // the azan comes first
    const mine = turn;
    clearTimeout(idleTimer);
    console.info("[QS offscreen] playing", url);
    let src;
    try {
      const blob = await fetchCleanAudio(url);
      if (mine !== turn) return;
      src = URL.createObjectURL(blob);
      currentBlobUrl = src;
    } catch (err) {
      console.warn(
        "[QS offscreen] fetch failed, falling back to direct URL",
        err,
      );
      src = url;
    }

    if (mine !== turn) return;
    // Asleep since the azan was called for: its time has passed
    if (Date.now() > playBefore) {
      stop();
      return;
    }

    const a = new Audio(src);
    a.preload = "auto";
    a.volume = 1;
    // NOTE: do NOT set crossOrigin — the islamcan CDN does not send
    // CORS headers, and enabling crossOrigin makes the browser refuse
    // to play the file with a MediaError.
    a.addEventListener("error", () =>
      console.warn("[QS offscreen] audio error", a.error, "url:", url),
    );

    // End of the opening phrase: fade out, reaching silence at `stopAfter`.
    // Follows the audio's own clock, checked often ("timeupdate" alone can be
    // a quarter of a second late).
    if (stopAfter > 0) {
      let lastTick = Date.now();
      const timer = setInterval(() => {
        if (current !== a) return clearInterval(timer);
        // Put to sleep in the middle: do not carry on after waking up
        const slept = Date.now() - lastTick > SLEPT_MS;
        lastTick = Date.now();
        const left = slept ? 0 : stopAfter - a.currentTime;
        a.volume = Math.max(0, Math.min(1, left / FADE_SECONDS));
        if (left > 0) return;
        clearInterval(timer);
        stop();
        try {
          chrome.runtime.sendMessage({ type: "qs-azan-auto-ended" });
        } catch {}
      }, 30);
    }
    a.addEventListener("ended", () => {
      if (current !== a) return;
      stop();
      try {
        chrome.runtime.sendMessage({ type: "qs-azan-auto-ended" });
      } catch {}
    });
    current = a;
    radio.fade();
    const p = a.play();
    if (p && typeof p.catch === "function") {
      p.catch((err) => {
        console.warn("[QS offscreen] play() rejected", err);
        if (current === a) stop();
      });
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.target !== "offscreen") return;
    if (msg.type === "qs-play-azan" && msg.url) {
      play(msg.url, msg.stopAfter, msg.playBefore);
      sendResponse && sendResponse({ ok: true });
    } else if (msg.type === "qs-stop-azan") {
      stop();
      sendResponse && sendResponse({ ok: true });
    } else if (msg.type === "qs-radio-play" && msg.url) {
      radio.play(msg.url, msg.volume);
    } else if (msg.type === "qs-radio-stop") {
      radio.stop();
    } else if (msg.type === "qs-recite") {
      recite(msg);
    } else if (msg.type === "qs-offscreen-ping") {
      sendResponse && sendResponse({ ok: true, ready: true });
    }
  });

  // Announce that the listener is live. The background worker waits
  // for this before sending the first "play" message so we never race
  // the offscreen document's boot.
  try {
    chrome.runtime.sendMessage({ type: "qs-offscreen-ready" });
  } catch {}
})();
