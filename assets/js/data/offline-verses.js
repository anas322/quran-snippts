/* =========================================================
 * Quran Snippets — offline fallback verses
 * A short curated list of well-known, comforting ayahs. On
 * install, the background service worker fetches each and
 * stores it in chrome.storage.local under `qs_offline_verses`.
 * When the network is unreachable, the content-script and
 * new-tab page pick from this cache so the extension still
 * shows a verse.
 *
 * Exposes: self.QS_OFFLINE_VERSE_KEYS
 * ========================================================= */

self.QS_OFFLINE_VERSE_KEYS = [
  // Comfort & mercy
  "2:286",
  "94:5",
  "94:6",
  "65:2",
  "65:3",
  "2:216",
  "39:53",
  "13:28",
  "3:139",
  "9:40",
  "40:60",
  "50:16",
  "42:19",
  "6:59",
  "7:156",
  "21:83",
  // Guidance & light
  "1:1",
  "1:2",
  "1:3",
  "1:4",
  "1:5",
  "1:6",
  "1:7",
  "2:255",
  "24:35",
  "17:9",
  "20:114",
  "18:10",
  // Gratitude & remembrance
  "14:7",
  "2:152",
  "16:18",
  "3:190",
  "3:191",
  "33:41",
  // Patience & trust
  "2:153",
  "2:155",
  "3:200",
  "8:46",
  "16:127",
  "39:10",
  // Hope & forgiveness
  "39:53",
  "40:3",
  "42:25",
  "11:114",
  "20:82",
  "25:70",
  // Short surahs — powerful and memorised widely
  "112:1",
  "112:2",
  "112:3",
  "112:4",
  "113:1",
  "113:2",
  "113:3",
  "113:4",
  "113:5",
  "114:1",
  "114:2",
  "114:3",
  "114:4",
  "114:5",
  "114:6",
  "103:1",
  "103:2",
  "103:3",
  "108:1",
  "108:2",
  "108:3",
  // Prayer & du'aa
  "2:201",
  "2:250",
  "3:8",
  "3:26",
  "3:27",
  "18:10",
  "20:25",
  "40:44",
  "66:8",
  "5:83",
];
