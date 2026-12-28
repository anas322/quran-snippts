/* =========================================================
 * Quran Snippets — Arabic word meanings
 * Source: السراج في بيان غريب القرآن, published by QuranEnc.com
 * (translation key: arabic_seraj). It explains the uncommon words
 * of a verse, one "phrase: meaning" entry per line. The text is
 * shown exactly as published.
 *
 * Exposes:
 *   self.QS_matchMeanings(words, text) → [{ start, end, phrase, meaning }]
 *   self.QS_arabicMeanings(verseKey, words) → Promise of the same
 * ========================================================= */

(function () {
  "use strict";

  const API = "https://quranenc.com/api/v1/translation/aya/arabic_seraj";

  // The verse uses Uthmani spelling and the book mostly standard spelling
  // (ٱلصَّـٰبِرِينَ / الصابرين), so both are reduced to the letters they share:
  // no vowels, no alef, no hamza, one form of ya and of ta.
  function skeleton(s) {
    return s
      .normalize("NFC")
      // Dagger alef, with its silent seat when inside a word (مَثْوَىٰهُ / مثواه)
      .replace(/[ىو]\u0670(?=[\u064B-\u065F\u06D6-\u06ED]*[\u0621-\u064A])/g, "")
      .replace(/\u0670/g, "")
      .replace(/\u06E5/g, "و")
      .replace(/[\u06E6\u06E7]/g, "ي")
      .replace(/[ىئ]/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ة/g, "ت")
      .replace(/[^\u0628-\u063A\u0641-\u064A]/g, "") // keep consonants only
      .replace(/ـ/g, "")
      .replace("لليل", "ليل"); // ٱلَّيْل has a single lam in the mushaf
  }
  // Every letter including alef: tells lookalikes apart (حُسْنًا / إِحْسَانًا).
  const letters = (s) =>
    s
      .replace(/\u0670/g, "ا")
      .replace(/[ٱأإآ]/g, "ا")
      .replace(/[^\u0621-\u063A\u0641-\u064A]/g, "");

  // True when the only difference is one و or ي (a long vowel or the seat of
  // a hamza) that just one of the two spellings writes out.
  function nearlySame(a, b) {
    const [long, short] = a.length > b.length ? [a, b] : [b, a];
    if (long.length !== short.length + 1 || short.length < 2) return false;
    for (let i = 0; i < long.length; i++)
      if (/[وي]/.test(long[i]) && long.slice(0, i) + long.slice(i + 1) === short)
        return true;
    return false;
  }

  // How surely a verse word is the book's word (0 = not the same).
  function score(verseWord, bookWord) {
    if (!verseWord || !bookWord) return 0;
    if (verseWord === bookWord) return 3;
    // The book may drop a leading و / ف / ب / ل / ال …
    if (bookWord.length >= 2)
      for (const p of ["و", "ف", "ب", "ل", "ك", "وب", "ول", "فل", "فب"])
        if (verseWord === p + bookWord) return 2;
    return nearlySame(verseWord, bookWord) ? 1 : 0;
  }

  function matchMeanings(words, text) {
    const verse = words.map(skeleton);
    const found = [];
    let from = 0; // entries follow the order of the verse
    for (const line of String(text || "").split(/\r?\n/)) {
      const cut = line.indexOf(":");
      if (cut < 1) continue;
      const phrase = line.slice(0, cut).trim();
      const meaning = line.slice(cut + 1).trim();
      // "يَا مَالِكُ" is written as one word in the mushaf.
      const parts = phrase.replace(/(^|\s)(يَا|أَوَ)\s+/g, "$1$2").split(/\s+/).map(skeleton).filter(Boolean);
      if (!parts.length || !meaning) continue;
      let best = null;
      for (let i = 0; i + parts.length <= verse.length; i++) {
        let total = 0;
        for (let j = 0; j < parts.length; j++) {
          const s = score(verse[i + j], parts[j]);
          if (!s) {
            total = 0;
            break;
          }
          total += s;
        }
        if (!total) continue;
        // Prefer the surest match, then identical letters, then verse order.
        const same =
          letters(words.slice(i, i + parts.length).join("")) ===
          letters(phrase);
        const rank = total * 4 + (same ? 2 : 0) + (i >= from ? 1 : 0);
        if (!best || rank > best.rank) best = { i, rank };
      }
      if (!best) continue; // not certain: show nothing rather than guess
      found.push({
        start: best.i,
        end: best.i + parts.length - 1,
        phrase,
        meaning,
      });
      from = best.i;
    }
    return found;
  }

  async function arabicMeanings(verseKey, words) {
    try {
      const res = await fetch(`${API}/${verseKey.replace(":", "/")}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      return matchMeanings(words, data?.result?.translation);
    } catch (err) {
      console.warn("[QS] Arabic word meanings unavailable", err);
      return [];
    }
  }

  self.QS_matchMeanings = matchMeanings;
  self.QS_arabicMeanings = arabicMeanings;
})();
