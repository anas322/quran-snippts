/* =========================================================
 * Quran Snippets — the small radio button on websites
 * Top right corner: a star that plays or stops, and an arrow that folds
 * the button into the screen edge, leaving a tiny tab to bring it back.
 * Off by default; the person turns it on in the radio settings.
 * Styled by toast.css inside a shadow root.
 * ========================================================= */

(function () {
  "use strict";

  let root = null;
  let q = null;

  async function build() {
    const sheet = await QS_arch.loadSheet();
    if (root) return;
    root = document.createElement("div");
    root.className = "qs-radio-root";
    const shadow = root.attachShadow({ mode: "open" });
    shadow.adoptedStyleSheets = [sheet];
    shadow.innerHTML = `
      <div class="radio" lang="ar" dir="rtl" role="group" aria-label="إذاعة القرآن">
        <button type="button" class="radio__play"></button>
        <button type="button" class="radio__tuck"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>`;
    q = (sel) => shadow.querySelector(sel);
    const act = (change) => () => {
      try {
        change().catch(remove);
      } catch {
        remove(); // the extension was updated; this page has the old copy
      }
    };
    let tucked = false;
    root._qsTucked = (value) => (tucked = value);
    q(".radio__play").addEventListener("click", act(() => QS_radio.toggle()));
    q(".radio__tuck").addEventListener(
      "click",
      act(() => QS_radio.set({ tucked: !tucked })),
    );
    document.documentElement.appendChild(root);
  }

  function remove() {
    root?.remove();
    root = null;
    QS_arch.setTop(0);
  }

  let latest = 0;
  async function render(radio, state) {
    const mine = ++latest;
    if (!radio.enabled || !radio.showOnSites) return remove();
    if (!root) {
      await build();
      if (mine !== latest) return; // a newer change is already drawing
    }
    const theme = await QS_arch.savedTheme();
    if (mine !== latest || !root) return;
    QS_arch.applyTheme(root, theme);
    root._qsTucked(radio.tucked);
    const box = q(".radio");
    box.classList.toggle("is-on", !!radio.on);
    box.classList.toggle("is-live", !!radio.on && state === "playing");
    box.classList.toggle("is-tucked", radio.tucked);
    const play = q(".radio__play");
    play.innerHTML = QS_arch.icon(radio.on ? "pause" : "play");
    play.title = `${QS_radio.station(radio).name}: ${QS_radio.statusText(radio, state)}`;
    play.setAttribute("aria-label", radio.on ? "إيقاف إذاعة القرآن" : "تشغيل إذاعة القرآن");
    play.inert = radio.tucked;
    const tuck = q(".radio__tuck");
    tuck.title = radio.tucked ? "إظهار زر الإذاعة" : "إخفاء الزر";
    tuck.setAttribute("aria-label", tuck.title);
    tuck.setAttribute("aria-expanded", String(!radio.tucked));
    QS_arch.setTop(radio.tucked ? 0 : 46); // other popups open below it
  }

  QS_radio.watch(render);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.qs_bg_theme && root)
      QS_arch.applyTheme(root, changes.qs_bg_theme.newValue || "minarets");
  });
})();
