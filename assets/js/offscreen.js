/* =========================================================
 * Quran Snippets — offscreen audio player
 * Plays the adhan when the background service worker tells
 * us to. Service workers cannot use <audio>, so we do it here.
 * ========================================================= */

(function () {
  "use strict";

  let current = null;
  let currentBlobUrl = null;

  function stop() {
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

    // Stop after `stopAfter` seconds so only "الله اكبر الله اكبر" plays.
    if (stopAfter && stopAfter > 0) {
      a.addEventListener("timeupdate", () => {
        if (a.currentTime >= stopAfter) {
          a.pause();
          if (current === a) {
            if (currentBlobUrl) {
              try {
                URL.revokeObjectURL(currentBlobUrl);
              } catch {}
              currentBlobUrl = null;
            }
            current = null;
          }
          try {
            chrome.runtime.sendMessage({ type: "qs-azan-auto-ended" });
          } catch {}
        }
      });
    }
    a.addEventListener("ended", () => {
      if (current === a) {
        if (currentBlobUrl) {
          URL.revokeObjectURL(currentBlobUrl);
          currentBlobUrl = null;
        }
        current = null;
        try {
          chrome.runtime.sendMessage({ type: "qs-azan-auto-ended" });
        } catch {}
      }
    });
    current = a;
    const p = a.play();
    if (p && typeof p.catch === "function") {
      p.catch((err) => console.warn("[QS offscreen] play() rejected", err));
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
