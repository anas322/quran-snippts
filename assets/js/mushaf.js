/* =========================================================
 * Quran Snippets — the mushaf page
 * The whole tab as an open Madinah mushaf: turning pages, choosing a
 * verse to hear, the index, the search and the settings.
 * Text and search: mushaf-quran.js. Recitation: mushaf-player.js.
 * ========================================================= */

(async function () {
  "use strict";

  const $ = (id) => document.getElementById("m-" + id);
  const Q = QS_quran;
  const player = QS_mushafPlayer;
  const toAr = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GLIDE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  // ---- What is remembered ------------------------------------------------
  const KEY = "qs_mushaf";
  const DEFAULTS = {
    page: 1,
    reciter: 4, // أبو بكر الشاطري
    paper: "cream", // "cream" | "white" | "night"
    view: "book", // "book" | "large"
    repeat: 1, // 0 = until stopped
    until: "end", // "end" | "surah" | "page"
    speed: 1,
    marks: [], // verses
  };
  const read = (keys) =>
    new Promise((resolve) => chrome.storage.local.get(keys, resolve));
  const [saved] = await Promise.all([read([KEY, "qs_bg_theme", "qs_prefs"]), Q.load()]);
  const prefs = { ...DEFAULTS, ...saved[KEY] };
  const save = (change) => {
    Object.assign(prefs, change);
    chrome.storage.local.set({ [KEY]: prefs });
  };

  const root = document.documentElement;
  const applyTheme = (key) => (root.dataset.bgTheme = key || "minarets");
  applyTheme(saved.qs_bg_theme);

  const nameOf = (v) => `${Q.surah(Q.surahOf(v)).name} ${toAr(Q.ayahOf(v))}`;

  let toastTimer = null;
  function toast(text) {
    $("toast").textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("toast").textContent = ""), 2600);
  }

  // ---- Page fonts --------------------------------------------------------
  // Every page of the printed mushaf has its own font. They are fetched as
  // pages come near and then stay in the browser's cache.
  const FONTS = "https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/";
  const fonts = new Map(); // page -> promise of true (ready) or false
  function font(page) {
    if (!fonts.has(page)) {
      const face = new FontFace(`mushaf-${page}`, `url(${FONTS}p${page}.woff2)`);
      fonts.set(
        page,
        face.load().then(
          () => !!document.fonts.add(face),
          () => {
            fonts.delete(page); // try again next time
            return false;
          },
        ),
      );
    }
    return fonts.get(page);
  }

  // ---- Drawing a page ----------------------------------------------------
  const canvas = document.createElement("canvas").getContext("2d");
  const widthOf = (family, text) => {
    canvas.font = `100px ${family}`;
    return canvas.measureText(text).width / 100;
  };

  function drawPage(n) {
    const el = document.createElement("article");
    el.className = "page";
    el.dataset.page = n;
    const first = Q.pageStart(n);
    const juz = Q.juzOf(first);
    const rub = Q.rubAt(n);
    const quarter = rub && (rub - 1) % 4;
    const hizb = rub && Math.ceil(rub / 4);
    const rubText =
      rub && `${["", "ربع ", "نصف ", "ثلاثة أرباع "][quarter]}الحزب ${toAr(hizb)}`;
    el.innerHTML = `
      <header><span>${Q.surah(Q.surahOf(first)).name}</span><span>${rubText || ""}</span><span>الجزء ${toAr(juz)}</span></header>
      <div class="lines${n <= 2 ? " is-opening" : ""}" role="img"></div>
      <footer><button type="button" class="number" title="انتقل إلى صفحة">${toAr(n)}</button></footer>`;
    const box = el.querySelector(".lines");
    const lines = Q.page(n);
    let spoken = "";
    for (const { type, surah, words } of lines) {
      const line = document.createElement("div");
      line.className = `line is-${type}`;
      if (type === "surah") {
        line.innerHTML = `<b>سُورَةُ ${Q.surah(surah).name}</b>`;
        spoken += `سورة ${Q.surah(surah).name}. `;
      } else if (type === "basmala") line.textContent = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
      else
        for (const { v, i, glyph, text, end } of words) {
          const word = document.createElement("span");
          word.className = end ? "w is-end" : "w";
          word.dataset.v = v;
          word.dataset.i = i;
          word.dataset.glyph = glyph;
          word.dataset.text = text?.replaceAll("\u00a0", " ") ?? `\u06dd${toAr(Q.ayahOf(v))}`;
          line.append(word);
        }
      box.append(line);
    }
    for (let v = first; v <= Q.pageEnd(n); v++) spoken += `${Q.text(v)} ${Q.ayahOf(v)}. `;
    box.setAttribute("aria-label", spoken);

    el.fill = (ready) => {
      const family = ready ? `mushaf-${n}` : '"QS Quran"';
      const texts = [...box.querySelectorAll(".is-text")];
      const widths = texts.map((line) => {
        const parts = [...line.children].map((w) => {
          w.textContent = ready ? w.dataset.glyph : w.dataset.text;
          return w.textContent;
        });
        return widthOf(family, parts.join(ready ? "" : " "));
      });
      const most = Math.max(...widths);
      texts.forEach((line, i) => line.classList.toggle("is-full", n > 2 && widths[i] > most * 0.86));
      el.style.setProperty("--face", family);
      el.style.setProperty("--em", most.toFixed(3)); // width of a full line
      el.classList.toggle("is-plain", !ready);
      el.classList.add("is-filled");
    };
    el.ready = font(n).then(async (ready) => {
      if (!ready) {
        await document.fonts.load('20px "QS Quran"', "ا");
        toast("تعذّر تحميل خط المصحف، فظهر النص بخط بديل");
      }
      el.fill(ready);
      paint(el);
    });
    return el;
  }

  // ---- The book ----------------------------------------------------------
  const book = $("book");
  const stage = $("stage");
  let spread = false; // two pages side by side
  let shown = []; // page numbers on screen, the right one first
  let turning = null; // finishes a turn that is still moving

  const pagesAt = (page) => {
    if (!spread) return [page];
    const right = page % 2 ? page : page - 1;
    return [right, right + 1];
  };

  function layout() {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const wide = W > H * 1.18 && W > 780;
    const was = spread;
    spread = prefs.view === "book" && wide;
    root.dataset.view = prefs.view;
    // A printed page is about 1.5 times as high as it is wide
    const room = W - (W > 620 ? 128 : 16);
    const width =
      prefs.view === "large" && W > 620
        ? Math.min(room, 860)
        : Math.min(room / (spread ? 2 : 1), (H - 12) / 1.5);
    book.style.setProperty("--page", `${Math.floor(width)}px`);
    book.classList.toggle("is-spread", spread);
    if (was !== spread && shown.length) show(prefs.page, { still: true });
  }
  new ResizeObserver(layout).observe(stage);

  function show(page, { still } = {}) {
    page = Math.max(1, Math.min(Q.PAGES, page));
    const next = pagesAt(page);
    const way = Math.sign(next[0] - (shown[0] ?? next[0]));
    if (next.join() === shown.join()) {
      save({ page });
      return;
    }
    turning?.();
    const old = [...book.children];
    const fresh = next.map(drawPage);
    const moves = shown.length && way && !still && !calm;
    shown = next;
    save({ page });
    updateFrame();
    for (const p of [next[0] - 1, next.at(-1) + 1, next[0] - 2, next.at(-1) + 2])
      if (p >= 1 && p <= Q.PAGES) font(p);
    if (!moves) {
      book.replaceChildren(...fresh);
      stage.scrollTop = 0;
      return;
    }
    // A moment for the font, so the page that arrives is already written
    const ready = Promise.all(fresh.map((el) => el.ready));
    let cancelled = false;
    turning = () => {
      cancelled = true;
      turning = null;
      book.replaceChildren(...fresh);
    };
    const late = new Promise((resolve) => setTimeout(resolve, 350));
    Promise.race([ready, late]).then(() => {
      if (cancelled) return;
      stage.scrollTop = 0;
      if (spread) turnLeaf(old, fresh, way);
      else slide(fresh[0], way);
    });
  }

  // One leaf turns around the spine: forward from left to right
  function turnLeaf([oldRight, oldLeft], [newRight, newLeft], way) {
    const forward = way > 0;
    const leaf = document.createElement("div");
    leaf.className = `leaf3d ${forward ? "is-left" : "is-right"}`;
    const front = forward ? oldLeft : oldRight;
    const back = forward ? newRight : newLeft;
    // What lies under the leaf
    if (forward) book.replaceChildren(oldRight, newLeft);
    else book.replaceChildren(newRight, oldLeft);
    leaf.append(front, back);
    back.classList.add("is-back");
    book.append(leaf);
    const move = leaf.animate(
      { transform: ["rotateY(0deg)", `rotateY(${forward ? 180 : -180}deg)`] },
      { duration: 620, easing: "cubic-bezier(0.45, 0.05, 0.25, 1)", fill: "forwards" },
    );
    turning = () => {
      turning = null;
      move.cancel();
      back.classList.remove("is-back");
      book.replaceChildren(newRight, newLeft);
    };
    move.onfinish = () => turning?.();
  }

  function slide(el, way) {
    turning = null;
    book.replaceChildren(el);
    el.animate(
      { opacity: [0, 1], translate: [`${way * -56}px 0`, "0 0"] },
      { duration: 380, easing: GLIDE },
    );
  }

  const turn = (by) => show(shown[by > 0 ? shown.length - 1 : 0] + by);
  const goTo = (v) => {
    show(Q.pageOf(v));
    select(v);
  };

  function updateFrame() {
    const first = Q.pageStart(shown[0]);
    const surah = Q.surah(Q.surahOf(first)).name;
    $("place").innerHTML = `<b>سورة ${surah}</b><small>ص ${shown.map(toAr).join("، ")} · الجزء ${toAr(Q.juzOf(first))}</small>`;
    document.title = `سورة ${surah} · ص ${toAr(shown[0])}`;
    $("slider").value = shown[0];
    $("before").disabled = shown[0] === 1;
    $("after").disabled = shown.at(-1) === Q.PAGES;
    updateMark();
  }

  $("before").addEventListener("click", () => turn(-1));
  $("after").addEventListener("click", () => turn(1));
  const slider = $("slider");
  slider.addEventListener("input", () => {
    const page = Number(slider.value);
    toast(`ص ${toAr(page)} · سورة ${Q.surah(Q.surahOf(Q.pageStart(page))).name}`);
  });
  slider.addEventListener("change", () => show(Number(slider.value)));

  // ---- Verses ------------------------------------------------------------
  let chosen = null; // the verse that was clicked or looked for
  let hits = null; // { v, hits } words found by the search

  // Colours the chosen verse, the one being read and the words found
  function paint(el) {
    const reading = player.state.status === "off" ? null : player.state.v;
    for (const word of (el || book).querySelectorAll(".w")) {
      const v = Number(word.dataset.v);
      const i = Number(word.dataset.i);
      word.classList.toggle("is-chosen", v === chosen);
      word.classList.toggle("is-read", v === reading);
      word.classList.toggle(
        "is-hit",
        hits?.v === v && hits.hits.some(([from, to]) => i >= from && i <= to),
      );
    }
    for (const word of (el || book).querySelectorAll(".is-end"))
      word.classList.toggle("is-marked", prefs.marks.includes(Number(word.dataset.v)));
  }

  function select(v, found = null) {
    chosen = v;
    hits = found;
    paint();
  }

  const menu = $("verse");
  function openMenu(v, x, y) {
    select(v);
    $("verse-name").textContent = `سورة ${Q.surah(Q.surahOf(v)).name}، الآية ${toAr(Q.ayahOf(v))}`;
    menu.querySelector('[data-do="mark"] span').textContent = prefs.marks.includes(v)
      ? "إزالة العلامة"
      : "ضع علامة هنا";
    menu.showPopover();
    const { offsetWidth: w, offsetHeight: h } = menu;
    menu.style.left = Math.max(8, Math.min(x - w / 2, innerWidth - w - 8)) + "px";
    const above = y + 18 + h > innerHeight - 8;
    menu.style.top = Math.max(8, above ? y - h - 18 : y + 18) + "px";
  }
  book.addEventListener("click", (e) => {
    if (e.target.closest(".number")) return openIndex("ص ");
    const word = e.target.closest(".w");
    if (word) openMenu(Number(word.dataset.v), e.clientX, e.clientY);
    else select(null);
  });
  // The whole verse answers to the pointer, also across lines
  book.addEventListener("pointerover", (e) => {
    const v = e.target.closest(".w")?.dataset.v;
    for (const word of book.querySelectorAll(".w"))
      word.classList.toggle("is-over", word.dataset.v === v);
  });
  book.addEventListener("pointerleave", () => {
    for (const word of book.querySelectorAll(".is-over")) word.classList.remove("is-over");
  });

  const actions = {
    from: () => player.play(chosen),
    only: () => player.play(chosen, { only: true }),
    tafsir: () => openTafsir(chosen),
    mark: () => toggleMark(chosen),
    async copy() {
      await navigator.clipboard.writeText(
        `﴿${Q.text(chosen)}﴾ [${Q.surah(Q.surahOf(chosen)).name}: ${toAr(Q.ayahOf(chosen))}]`,
      );
      toast("نُسخت الآية");
      did("share", { key: `m${chosen}` });
    },
  };
  menu.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    menu.hidePopover();
    actions[button.dataset.do]();
  });

  // ---- Marks
  function toggleMark(v) {
    const has = prefs.marks.includes(v);
    save({ marks: has ? prefs.marks.filter((m) => m !== v) : [v, ...prefs.marks] });
    toast(has ? "أُزيلت العلامة" : `وُضعت علامة عند ${nameOf(v)}`);
    paint();
    updateMark();
  }
  const markHere = () =>
    prefs.marks.find((v) => shown.includes(Q.pageOf(v)));
  function updateMark() {
    const on = markHere() !== undefined;
    $("mark").setAttribute("aria-pressed", String(on));
    $("mark").title = on ? "إزالة العلامة من هذه الصفحة" : "ضع علامة على هذه الصفحة";
    $("mark").setAttribute("aria-label", $("mark").title);
  }
  $("mark").addEventListener("click", () =>
    toggleMark(markHere() ?? Q.pageStart(shown[0])),
  );

  // ---- Tafsir
  async function openTafsir(v) {
    const id = saved.qs_prefs?.tafsirId || 16;
    $("tafsir-name").textContent = `تفسير ${nameOf(v)}`;
    const box = $("tafsir-text");
    box.innerHTML = `<p class="quote">﴿${Q.text(v)}﴾</p><p class="soft">جاري التحميل…</p>`;
    $("tafsir").showPopover();
    const key = `${Q.surahOf(v)}:${Q.ayahOf(v)}`;
    try {
      const res = await fetch(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${key}`);
      if (!res.ok) throw new Error(String(res.status));
      const { tafsir } = await res.json();
      if (chosen !== v) return;
      // Plain text only: nothing from outside becomes part of the page
      const doc = new DOMParser().parseFromString(
        tafsir.text.replace(/<\/(p|h\d|div)>|<br\s*\/?>/g, "$&\n"),
        "text/html",
      );
      box.lastElementChild.remove();
      for (const part of doc.body.textContent.split(/\n+/).filter((t) => t.trim())) {
        const p = document.createElement("p");
        p.textContent = part;
        box.append(p);
      }
      const source = document.createElement("p");
      source.className = "soft";
      source.textContent = tafsir.resource_name || "";
      did("tafsir", { key });
      box.append(source);
    } catch (err) {
      console.warn("[QS mushaf] tafsir failed", err);
      box.lastElementChild.textContent = "تعذّر تحميل التفسير. تحقق من الاتصال بالإنترنت.";
    }
  }

  // ---- Index and search --------------------------------------------------
  const search = $("search");
  const list = $("list");
  const SHOWN = 60; // results added at a time

  const row = (v, start, title, end, extra = "") =>
    `<button type="button" class="item" data-v="${v}"${extra}><i>${start}</i><span><b>${title[0]}</b><small>${title[1]}</small></span><em>${end}</em></button>`;
  const surahRow = (n) => {
    const { name, count, makki, first } = Q.surah(n);
    return row(
      first,
      toAr(n),
      [`سورة ${name}`, `${makki ? "مكية" : "مدنية"} · آياتها ${toAr(count)}`],
      `ص ${toAr(Q.pageOf(first))}`,
      Q.surahOf(Q.pageStart(shown[0])) === n ? ' aria-current="true"' : "",
    );
  };
  const placeRow = (v, icon, title) =>
    row(v, icon, [title, `من سورة ${nameOf(v)}`], `ص ${toAr(Q.pageOf(v))}`);

  function renderIndex() {
    const tab = document.querySelector('[name="m-tab"]:checked').value;
    $("count").textContent = "";
    if (tab === "surahs")
      list.innerHTML = [...Array(114).keys()].map((i) => surahRow(i + 1)).join("");
    else if (tab === "juz")
      list.innerHTML = [...Array(30).keys()]
        .map((i) => placeRow(Q.juzStart(i + 1), toAr(i + 1), `الجزء ${toAr(i + 1)}`))
        .join("");
    else if (prefs.marks.length)
      list.innerHTML = prefs.marks.map((v) => verseRow({ v, hits: [] })).join("");
    else
      list.innerHTML =
        '<p class="empty">لا توجد علامات بعد. اضغط على آية ثم «ضع علامة هنا».</p>';
    list.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
  }

  function verseRow({ v, hits: found }) {
    const words = Q.words(v);
    // A long verse begins a little before the words that were found
    const first = Math.min(...found.map(([from]) => from), words.length);
    const from = found.length && first > 8 ? first - 4 : 0;
    const part = words.slice(from, from + 26);
    const html = part
      .map((word, k) => {
        const on = found.some(([a, b]) => k + from >= a && k + from <= b);
        return on ? `<mark>${word}</mark>` : word;
      })
      .join(" ")
      .replaceAll("</mark> <mark>", " ");
    return `<button type="button" class="item item--verse" data-v="${v}" data-hits='${JSON.stringify(found)}'><span><q>${from ? "… " : ""}${html}${from + 26 < words.length ? " …" : ""}</q><small>سورة ${nameOf(v)} · ص ${toAr(Q.pageOf(v))}</small></span></button>`;
  }

  const counted = (n) =>
    n === 1 ? "آية واحدة" : n === 2 ? "آيتان" : `${toAr(n)} ${n <= 10 ? "آيات" : "آية"}`;

  let results = null;
  function renderSearch() {
    const query = search.value.trim();
    $("tabs").hidden = !!query;
    if (!query) return renderIndex();
    results = Q.search(query);
    const { places, surahs, verses, loose } = results;
    const KINDS = { page: "صفحة", juz: "الجزء", surah: "سورة رقم" };
    const html = places.map(({ kind, n, v }) =>
      kind === "ayah"
        ? verseRow({ v, hits: [] })
        : placeRow(v, toAr(n), `${KINDS[kind]} ${toAr(n)}`),
    );
    html.push(...surahs.slice(0, verses.length ? 5 : 20).map(surahRow));
    html.push(...verses.slice(0, SHOWN).map(verseRow));
    list.innerHTML = html.join("");
    list.scrollTop = 0;
    more(SHOWN);
    $("count").textContent = verses.length
      ? `${counted(verses.length)}${loose ? " فيها كل هذه الكلمات" : ""}`
      : "";
    if (!html.length)
      list.innerHTML = `<p class="empty">${
        Q.letters(query).length < 2 && !/\d/.test(Q.toLatin(query)) && !/^ص$/.test(query)
          ? "اكتب حرفين على الأقل"
          : /^ص$/.test(query)
            ? "اكتب رقم الصفحة، من ١ إلى ٦٠٤"
            : "لا توجد نتائج. جرّب كلمة أقصر أو تأكد من الإملاء."
      }</p>`;
  }
  function more(from) {
    const left = results.verses.length - from;
    if (left <= 0) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = `عرض المزيد (${toAr(left)})`;
    button.onclick = () => {
      button.remove();
      list.insertAdjacentHTML(
        "beforeend",
        results.verses.slice(from, from + SHOWN).map(verseRow).join(""),
      );
      more(from + SHOWN);
    };
    list.append(button);
  }

  search.addEventListener("input", renderSearch);
  search.addEventListener("keydown", (e) => {
    if (e.key === "Enter") list.querySelector(".item")?.click();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      list.querySelector(".item")?.focus();
    }
  });
  list.addEventListener("keydown", (e) => {
    const step = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key];
    if (!step) return;
    e.preventDefault();
    (document.activeElement[step] || search).focus();
  });
  $("tabs").addEventListener("change", renderIndex);
  list.addEventListener("click", (e) => {
    const item = e.target.closest(".item");
    if (!item) return;
    const v = Number(item.dataset.v);
    $("index").hidePopover();
    if (item.dataset.hits) {
      show(Q.pageOf(v));
      select(v, { v, hits: JSON.parse(item.dataset.hits) });
    } else {
      show(Q.pageOf(v));
      select(null);
    }
  });
  function openIndex(text) {
    search.value = text ?? search.value;
    $("index").showPopover();
  }
  $("index").addEventListener("toggle", (e) => {
    if (e.newState !== "open") return;
    renderSearch();
    search.focus();
    if (!/^ص $/.test(search.value)) search.select();
  });
  // The name opens the index; the search field opens an empty search
  $("place").addEventListener("click", () => (search.value = ""));

  // ---- Reciters ----------------------------------------------------------
  const voiceOf = (id) => QS_RECITERS.find(([i]) => i === id) || QS_RECITERS[0];
  const voiceName = ([, name, style]) => (style ? `${name} (${style})` : name);
  function renderVoices() {
    const query = $("voice-search").value.trim();
    const wanted = Q.letters(query);
    const latin = query.toLowerCase().replace(/[^a-z]/g, "");
    const found = QS_RECITERS.filter(
      ([, name, style, folder]) =>
        !query ||
        (wanted && Q.letters(name + style).includes(wanted)) ||
        (latin && folder.replace(/[^a-z]/g, "").includes(latin)),
    );
    $("voice-list").innerHTML = found.length
      ? found
          .map(
            ([id, name, style]) =>
              `<label class="voice-row"><input type="radio" name="m-voice" value="${id}"${id === prefs.reciter ? " checked" : ""} /><span><b>${name}</b>${style ? `<small>${style}</small>` : ""}</span></label>`,
          )
          .join("")
      : '<p class="empty">لا يوجد قارئ بهذا الاسم</p>';
  }
  $("voice-search").addEventListener("input", renderVoices);
  $("voice-list").addEventListener("change", (e) => {
    save({ reciter: Number(e.target.value) });
    applyVoice();
  });
  function applyVoice() {
    const voice = voiceOf(prefs.reciter);
    $("voice").textContent = voiceName(voice);
    player.set({ reciter: voice });
  }
  $("voices").addEventListener("toggle", (e) => {
    if (e.newState !== "open") return;
    $("voice-search").value = "";
    renderVoices();
    $("voice-list").querySelector(":checked")?.closest("label").scrollIntoView({ block: "center" });
    $("voice-search").focus({ preventScroll: true });
  });

  // ---- Settings ----------------------------------------------------------
  const seg = (key, label, options) => `
    <div class="ak-row" role="radiogroup" aria-label="${label}"><span>${label}</span><span class="ak-seg">${options
      .map(
        ([value, text]) =>
          `<label><input type="radio" name="m-${key}" data-key="${key}" value="${value}"${String(prefs[key]) === String(value) ? " checked" : ""} /><span>${text}</span></label>`,
      )
      .join("")}</span></div>`;
  $("options-form").innerHTML =
    seg("until", "بعد «اقرأ من هنا»", [["end", "تابع"], ["surah", "آخر السورة"], ["page", "آخر الصفحة"]]) +
    seg("repeat", "تكرار كل آية", [[1, "١"], [2, "٢"], [3, "٣"], [5, "٥"], [0, "دائمًا"]]) +
    seg("speed", "السرعة", [[0.75, "٠٫٧٥"], [1, "١"], [1.25, "١٫٢٥"], [1.5, "١٫٥"]]);
  $("settings-form").innerHTML =
    seg("view", "العرض", [["book", "الكتاب"], ["large", "خط كبير"]]) +
    seg("paper", "الورق", [["cream", "كريمي"], ["white", "أبيض"], ["night", "ليلي"]]);
  for (const form of [$("options-form"), $("settings-form")])
    form.addEventListener("change", ({ target }) => {
      const { key } = target.dataset;
      const number = typeof DEFAULTS[key] === "number";
      save({ [key]: number ? Number(target.value) : target.value });
      applySettings();
    });
  function applySettings() {
    root.dataset.paper = prefs.paper;
    layout();
    player.set({
      repeat: prefs.repeat || Infinity,
      until: prefs.until,
      speed: prefs.speed,
    });
  }

  // For the journey (see journey.js): only background.js keeps the score
  const did = (action, details) => {
    try {
      chrome.runtime.sendMessage({ type: "qs-did", action, ...details }).catch(() => {});
    } catch {}
  };
  player.onHeard((v, reciter) => did("listen", { reciter }));
  // A page counts once it has been open, and looked at, long enough to read
  const READ_SECONDS = 15;
  let openFor = 0;
  let openPages = "";
  setInterval(() => {
    if (openPages !== shown.join()) {
      openPages = shown.join();
      openFor = 0;
    }
    if (document.visibilityState !== "visible" || ++openFor !== READ_SECONDS * shown.length) return;
    for (const page of shown) did("page", { key: page });
  }, 1000);

  // ---- The player's bar --------------------------------------------------
  const PLAY = "M8 5v14l11-7z";
  const PAUSE = "M7 5h4v14H7zM13 5h4v14h-4z";
  let lastRead = null;
  player.onChange(({ status, v, only }) => {
    const on = status === "playing" || status === "loading";
    const play = $("play");
    play.className = `play is-${status}`;
    play.querySelector("span").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${on ? PAUSE : PLAY}"/></svg>`;
    play.setAttribute("aria-label", on ? "إيقاف مؤقت" : "تشغيل التلاوة");
    play.title = `${on ? "إيقاف مؤقت" : "تشغيل"} (مسافة)`;
    $("stop").hidden = status === "off";
    for (const id of ["prev", "next"]) $(id).disabled = status === "off";
    $("now").textContent = {
      off: "اضغط على أي آية للاستماع",
      error: "تعذّر تشغيل التلاوة. تحقق من الاتصال ثم أعد المحاولة.",
      loading: `جاري تحميل ${v === null ? "" : nameOf(v)}…`,
    }[status] ?? `${nameOf(v)}${only ? " · هذه الآية فقط" : ""}`;

    // Turn the page with the reading, unless the person has looked elsewhere
    const began = lastRead === null;
    const watching = began || shown.includes(Q.pageOf(lastRead));
    if (status === "off") lastRead = null;
    else if (v !== lastRead) {
      if (watching) {
        show(Q.pageOf(v));
        requestAnimationFrame(() =>
          book
            .querySelector(`.w[data-v="${v}"]`)
            ?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }),
        );
      }
      lastRead = v;
      if (chosen !== null) {
        chosen = null;
        hits = null;
      }
      setMedia(v);
    }
    if (navigator.mediaSession)
      navigator.mediaSession.playbackState = status === "off" ? "none" : on ? "playing" : "paused";
    paint();
  });

  function playPause() {
    const { status } = player.state;
    if (status === "playing" || status === "loading") player.pause();
    else if (status === "off") player.play(chosen ?? Q.pageStart(shown[0]));
    else player.resume();
  }
  $("play").addEventListener("click", playPause);
  $("prev").addEventListener("click", () => player.step(-1));
  $("next").addEventListener("click", () => player.step(1));
  $("stop").addEventListener("click", () => player.stop());

  // The keyboard's media keys and the browser's own media button
  function setMedia(v) {
    if (!navigator.mediaSession) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `سورة ${nameOf(v)}`,
      artist: voiceName(voiceOf(prefs.reciter)),
    });
  }
  for (const [name, act] of [
    ["play", () => player.resume()],
    ["pause", () => player.pause()],
    ["previoustrack", () => player.step(-1)],
    ["nexttrack", () => player.step(1)],
    ["stop", () => player.stop()],
  ])
    navigator.mediaSession?.setActionHandler(name, act);

  // The radio is quiet while a verse is read; the azan pauses the reading
  QS_radio.quietDuring(player.audio);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.qs_bg_theme) applyTheme(changes.qs_bg_theme.newValue);
    if (changes.qs_azan_active?.newValue) player.pause();
  });

  // ---- Keys --------------------------------------------------------------
  const fullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
  $("full").addEventListener("click", fullscreen);
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest("input, [popover]")) return;
    const act = {
      ArrowLeft: () => turn(1),
      PageDown: () => turn(1),
      ArrowRight: () => turn(-1),
      PageUp: () => turn(-1),
      Home: () => show(1),
      End: () => show(Q.PAGES),
      " ": () => !e.target.closest("button, a") && (playPause(), true),
      f: fullscreen,
      "/": () => openIndex(""),
    }[e.key] || { KeyF: fullscreen, Slash: () => openIndex("") }[e.code];
    if (act && act() !== false) e.preventDefault();
  });
  // Swiping, for touch screens: the page follows the finger's direction
  let touch = null;
  stage.addEventListener("touchstart", (e) => (touch = e.changedTouches[0]), { passive: true });
  stage.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].clientX - touch.clientX;
      const dy = e.changedTouches[0].clientY - touch.clientY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) turn(Math.sign(dx));
    },
    { passive: true },
  );

  // ---- Begin -------------------------------------------------------------
  applyVoice();
  applySettings();
  player.stop();
  const asked = new URLSearchParams(location.search).get("v"); // "2:255"
  const [s, a] = (asked || "").split(":").map(Number);
  if (s >= 1 && s <= 114 && a >= 1 && a <= Q.surah(s).count) goTo(Q.verse(s, a));
  else show(prefs.page);
  history.replaceState(null, "", location.pathname); // a reload keeps the page
  root.classList.add("is-open");
})();
