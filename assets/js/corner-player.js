/* =========================================================
 * Quran Snippets — the small player on websites
 * One box in the top right corner for everything that can be heard: the
 * mushaf's recitation while there is one, and the radio button if the
 * person turned it on in the radio settings. One arrow folds all of it
 * into the screen edge, leaving a tiny tab to bring it back.
 * Styled by toast.css inside a shadow root.
 * ========================================================= */

(function () {
  "use strict";

  const RADIO_ICON =
    '<svg class="is-line" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="10" r="2"/><path d="M12 12v9M7.800 14.200a6 6 0 0 1 0-8.400M16.200 5.800a6 6 0 0 1 0 8.400M5 17a10 10 0 0 1 0-14M19 3a10 10 0 0 1 0 14"/></svg>';

  // What is happening; null until storage has answered
  let radio = null;
  let radioState = "off";
  let recite = null;
  let look = null; // { sheet, theme }, loaded when first needed
  let root = null;
  let q = null;

  const reciting = () => recite.status !== "off";
  const wanted = () =>
    !!radio && !!recite && (reciting() || (radio.enabled && radio.showOnSites));

  // The radio is silent, though on, while the mushaf is being recited
  const radioHeard = () => radio.on && !QS_recite.isOn(recite);
  function pressRadio() {
    if (radioHeard()) return QS_radio.set({ on: false });
    if (radio.on) return QS_recite.send("pause");
    return QS_radio.set({ on: true }); // this pauses a recitation
  }

  function build() {
    root = document.createElement("div");
    root.className = "qs-player-root";
    const shadow = root.attachShadow({ mode: "open" });
    shadow.adoptedStyleSheets = [look.sheet];
    const tool = (act, name, label) =>
      `<button type="button" class="corner__tool" data-do="${act}" title="${label}" aria-label="${label}">${QS_arch.icon(name)}</button>`;
    shadow.innerHTML = `
      <div class="corner" lang="ar" dir="rtl" role="group" aria-label="الاستماع">
        <button type="button" class="corner__tuck"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        <div class="corner__recite" role="group" aria-label="تلاوة المصحف">
          <button type="button" class="corner__star" data-do="recite"></button>
          <button type="button" class="corner__name" title="افتح المصحف"><b></b><small></small></button>
          ${tool("prev", "prev", "الآية السابقة")}${tool("next", "next", "الآية التالية")}${tool("stop", "close", "إنهاء التلاوة")}
        </div>
        <button type="button" class="corner__star" data-do="radio"></button>
      </div>`;
    q = (sel) => shadow.querySelector(sel);
    const on = (sel, act) =>
      q(sel).addEventListener("click", () => {
        try {
          act()?.catch?.(() => {});
        } catch {
          remove(); // the extension was updated; this page has the old copy
        }
      });
    on(".corner__tuck", () => QS_radio.set({ tucked: !radio.tucked }));
    on('[data-do="radio"]', pressRadio);
    on('[data-do="recite"]', () => QS_recite.toggle(recite));
    on(".corner__name", () => chrome.runtime.sendMessage({ type: "qs-recite-open" }));
    for (const act of ["prev", "next", "stop"])
      on(`[data-do="${act}"]`, () => QS_recite.send(act));
    document.documentElement.appendChild(root);
  }

  function remove() {
    root?.remove();
    root = null;
    QS_arch.setTop(0);
  }

  function star(el, { icon, label, title = label, on, live }) {
    el.innerHTML = icon;
    el.title = title;
    el.setAttribute("aria-label", label);
    el.classList.toggle("is-on", on);
    el.classList.toggle("is-live", live);
  }

  async function update() {
    if (!wanted()) return remove();
    if (!look) {
      const [sheet, theme] = await Promise.all([QS_arch.ready(), QS_arch.savedTheme()]);
      look ??= { sheet, theme };
      if (!wanted()) return remove(); // changed while loading
    }
    if (!root) build(); // from here on nothing waits, so there is only ever one
    QS_arch.applyTheme(root, look.theme);

    const both = reciting();
    const { tucked } = radio;
    const playing = QS_recite.isOn(recite);
    const box = q(".corner");
    box.classList.toggle("is-on", playing || radio.on);
    box.classList.toggle("is-tucked", tucked);
    box.classList.toggle("is-reciting", both);

    q(".corner__recite").hidden = !both;
    if (both) {
      star(q('[data-do="recite"]'), {
        icon: QS_arch.icon(playing ? "pause" : "play"),
        label: playing ? "إيقاف التلاوة مؤقتًا" : "متابعة التلاوة",
        on: playing,
        live: recite.status === "playing",
      });
      q(".corner__name b").textContent = QS_recite.title(recite);
      q(".corner__name small").textContent = QS_recite.note(recite);
    }

    const button = q('[data-do="radio"]');
    button.hidden = !radio.enabled || !radio.showOnSites;
    const heard = radioHeard();
    star(button, {
      // Beside the recitation's own button it needs a sign of its own
      icon: both ? RADIO_ICON : QS_arch.icon(heard ? "pause" : "play"),
      label: heard ? "إيقاف إذاعة القرآن" : "تشغيل إذاعة القرآن",
      title: `${QS_radio.station(radio).name}: ${
        radio.on && !heard ? "صامتة أثناء التلاوة" : QS_radio.statusText(radio, radioState)
      }`,
      on: heard,
      live: heard && radioState === "playing",
    });

    const tuck = q(".corner__tuck");
    tuck.title = tucked ? "إظهار المشغّل" : "إخفاء المشغّل";
    tuck.setAttribute("aria-label", tuck.title);
    tuck.setAttribute("aria-expanded", String(!tucked));
    QS_arch.setTop(tucked ? 0 : both ? 52 : 46); // other popups open below it
  }

  QS_radio.watch((now, state) => {
    radio = now;
    radioState = state;
    update();
  });
  QS_recite.watch((state) => {
    recite = state;
    update();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.qs_bg_theme || !look) return;
    look.theme = changes.qs_bg_theme.newValue || "minarets";
    if (root) QS_arch.applyTheme(root, look.theme);
  });
})();
