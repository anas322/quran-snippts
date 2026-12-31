/* =========================================================
 * Quran Snippets — offscreen audio player
 * Plays the adhan when the background service worker tells
 * us to. Service workers cannot use <audio>, so we do it here.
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
    idleTimer = setTimeout(() => window.close(), IDLE_MS);
  }
  closeWhenIdle();

  let current = null;
  let currentBlobUrl = null;

  function stop() {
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
  }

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

  async function play(url, stopAfter) {
    if (!url) return;
    stop();
    clearTimeout(idleTimer);
    console.info("[QS offscreen] playing", url);
    let src;
    try {
      const blob = await fetchCleanAudio(url);
      src = URL.createObjectURL(blob);
      currentBlobUrl = src;
    } catch (err) {
      console.warn(
        "[QS offscreen] fetch failed, falling back to direct URL",
        err,
      );
      src = url;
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
      const timer = setInterval(() => {
        if (current !== a) return clearInterval(timer);
        const left = stopAfter - a.currentTime;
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
    const p = a.play();
    if (p && typeof p.catch === "function") {
      p.catch((err) => {
        console.warn("[QS offscreen] play() rejected", err);
        if (current === a) closeWhenIdle();
      });
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.target !== "offscreen") return;
    if (msg.type === "qs-play-azan" && msg.url) {
      play(msg.url, msg.stopAfter);
      sendResponse && sendResponse({ ok: true });
    } else if (msg.type === "qs-stop-azan") {
      stop();
      sendResponse && sendResponse({ ok: true });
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
