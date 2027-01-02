/* =========================================================
 * Quran Snippets — the mushaf's text, page layout and search
 * Everything comes from assets/data/quran.json, so the index and the
 * search work without a connection. A verse is known by its place in the
 * whole Quran: 0 = الفاتحة ١ … 6235 = الناس ٦.
 * ========================================================= */

self.QS_quran = (function () {
  "use strict";

  const PAGES = 604;
  const LINES = 15;
  let data = null;
  let firsts = []; // first verse of every surah
  let index = null; // for the search, built on first use

  async function load() {
    const res = await fetch("/assets/data/quran.json");
    data = await res.json();
    let v = 0;
    firsts = data.surahs.map(([, count]) => (v += count) - count);
  }

  // Last position whose value is <= n, in a rising list
  function lastAtMost(list, n) {
    let low = 0;
    let high = list.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (list[mid] <= n) low = mid;
      else high = mid - 1;
    }
    return low;
  }

  // ---- Places. Surahs, ayat, pages and juz count from 1.
  const surahOf = (v) => lastAtMost(firsts, v) + 1;
  const ayahOf = (v) => v - firsts[surahOf(v) - 1] + 1;
  const verse = (surah, ayah = 1) => firsts[surah - 1] + ayah - 1;
  const surah = (n) => {
    const [name, count, makki] = data.surahs[n - 1];
    return { n, name, count, makki: !!makki, first: firsts[n - 1] };
  };
  const pageOf = (v) => lastAtMost(data.pages, v) + 1;
  const pageStart = (page) => data.pages[page - 1];
  const pageEnd = (page) => (data.pages[page] ?? data.text.length) - 1;
  const juzOf = (v) => lastAtMost(data.juz, v) + 1;
  const juzStart = (juz) => data.juz[juz - 1];
  // A quarter of a hizb that begins on this page: 1 to 240
  const rubAt = (page) => {
    const rub = lastAtMost(data.rub, pageEnd(page));
    return data.rub[rub] >= pageStart(page) ? rub + 1 : null;
  };
  const text = (v) => data.text[v].replaceAll("\u00a0", " ");
  const words = (v) => data.text[v].split(" ");

  // ---- One page, line by line, as in the printed Madinah mushaf.
  // -> [{ line, type: "text", words: [{ v, glyph, text, end }] }
  //     | { line, type: "surah" | "basmala", surah }]
  // The page's own font draws its words from U+FC41 on, in order.
  function page(n) {
    const layout = data.layout[n - 1];
    const wide = new Map(data.wide[n]);
    const lines = [];
    let v = pageStart(n);
    let left = words(v);
    let at = 0;
    let code = 0xfc41;
    let count = 0;
    for (let i = 0; i < layout.length; i += 2) {
      const line = { line: layout[i], type: "text", words: [] };
      for (let k = 0; k < layout[i + 1]; k++) {
        const size = wide.get(count++) || 1;
        let glyph = "";
        for (let c = 0; c < size; c++) glyph += String.fromCharCode(code++);
        const end = at === left.length;
        line.words.push({ v, i: at, glyph, text: end ? null : left[at], end });
        if (end) {
          left = ++v < data.text.length ? words(v) : [];
          at = 0;
        } else at++;
      }
      lines.push(line);
    }
    // Empty lines belong to the surah that begins after them
    const starts = [];
    for (const { line, words: w } of lines)
      if (w[0].i === 0 && ayahOf(w[0].v) === 1) starts.push([line, surahOf(w[0].v)]);
    const next = pageEnd(n) + 1;
    if (next < data.text.length && ayahOf(next) === 1)
      starts.push([LINES + data.layout[n][0], surahOf(next)]);
    for (const [line, s] of starts) {
      const basmala = s !== 1 && s !== 9;
      const header = line - (basmala ? 2 : 1);
      if (header >= 1 && header <= LINES) lines.push({ line: header, type: "surah", surah: s });
      if (basmala && line - 1 >= 1 && line - 1 <= LINES)
        lines.push({ line: line - 1, type: "basmala", surah: s });
    }
    return lines.sort((a, b) => a.line - b.line);
  }

  // ---- Search ------------------------------------------------------------
  // Same letters as the stored plain text: no marks, one shape of alef…
  const letters = (s) =>
    s
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[^\u0627-\u063a\u0641-\u064a]/g, "");
  const toLatin = (s) =>
    s.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15));

  function buildIndex() {
    index = data.plain.map((plain) => {
      const list = plain.split(" ");
      let at = 0;
      const starts = list.map((word) => (at += word.length) - word.length);
      return { joined: list.join(""), starts };
    });
  }

  // Spaces are ignored, so "يا أيها" and "ياأيها" both work
  function findVerses(query) {
    if (!index) buildIndex();
    const parts = query.split(/\s+/).map(letters).filter(Boolean);
    const all = parts.join("");
    if (all.length < 2) return { list: [], loose: false };
    const list = [];
    index.forEach(({ joined, starts }, v) => {
      for (let at = joined.indexOf(all); at >= 0; at = joined.indexOf(all, at + 1)) {
        const from = lastAtMost(starts, at);
        const to = lastAtMost(starts, at + all.length - 1);
        const end = starts[to + 1] ?? joined.length;
        // One word must not be found across two unrelated ones
        const whole = starts[from] === at && end === at + all.length;
        if (parts.length === 1 && from !== to && !whole) continue;
        list.push({ v, hits: [[from, to]] });
        break;
      }
    });
    if (list.length || parts.length < 2) return { list, loose: false };
    // Not as one phrase: verses that have all the words
    data.plain.forEach((plain, v) => {
      const own = plain.split(" ");
      const hits = parts.map((part) => own.findIndex((word) => word.includes(part)));
      if (hits.every((i) => i >= 0)) list.push({ v, hits: hits.map((i) => [i, i]) });
    });
    return { list, loose: true };
  }

  const bare = (name) => letters(name).replace(/^ال/, "");

  // -> { places: [{ kind, n?, v }], surahs: [n], verses: [{ v, hits }], loose }
  function search(raw) {
    const query = toLatin(raw).trim();
    const places = [];
    const numbers = (query.match(/\d+/g) || []).map(Number);
    const name = bare(query.replace(/سور[ةه]|آي[ةه]|اي[ةه]|[\d:،,]/g, ""));
    const named = name
      ? data.surahs.map(([n], i) => [bare(n), i + 1]).filter(([n]) => n.includes(name))
      : [];
    named.sort((a, b) => (b[0] === name) - (a[0] === name) || b[0].startsWith(name) - a[0].startsWith(name));
    const inRange = (s, a) => s >= 1 && s <= 114 && a >= 1 && a <= surah(s).count;

    if (/^(آي[ةه]|اي[ةه])?\s*الكرسي$/.test(query))
      places.push({ kind: "ayah", v: verse(2, 255) });
    else if (/^\d+\s*[:\s]\s*\d+$/.test(query)) {
      const [s, a] = numbers;
      if (inRange(s, a)) places.push({ kind: "ayah", v: verse(s, a) });
    } else if (/^\d+$/.test(query)) {
      const [n] = numbers;
      if (n >= 1 && n <= PAGES) places.push({ kind: "page", n, v: pageStart(n) });
      if (n >= 1 && n <= 30) places.push({ kind: "juz", n, v: juzStart(n) });
      if (n >= 1 && n <= 114) places.push({ kind: "surah", n, v: verse(n) });
    } else if (numbers.length === 1) {
      const [n] = numbers;
      if (/^(ص|صفح[ةه])\s*\d+$/.test(query) && n >= 1 && n <= PAGES)
        places.push({ kind: "page", n, v: pageStart(n) });
      else if (/^(ال)?جز[ءوا]?\s*\d+$/.test(query) && n >= 1 && n <= 30)
        places.push({ kind: "juz", n, v: juzStart(n) });
      else
        for (const [, s] of named.slice(0, 3))
          if (inRange(s, n)) places.push({ kind: "ayah", v: verse(s, n) });
    }
    const found = numbers.length ? { list: [], loose: false } : findVerses(query);
    return {
      places,
      surahs: numbers.length ? [] : named.map(([, n]) => n),
      verses: found.list,
      loose: found.loose,
    };
  }

  return {
    PAGES, LINES, load, page, text, words, search, letters, toLatin,
    surah, surahOf, ayahOf, verse, pageOf, pageStart, pageEnd, juzOf, juzStart, rubAt,
    get total() {
      return data.text.length;
    },
    get sajda() {
      return data.sajda;
    },
  };
})();
