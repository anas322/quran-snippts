/* =========================================================
 * Quran Snippets — extension popup logic
 * ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "qs_prefs";
  const DEFAULT_PREFS = {
    reciterId: 4, // أبو بكر الشاطري
    showTranslation: true,
    frequency: "hourly",
    theme: "all",
    tafsirId: 16,
    wordByWord: true,
    wordLang: "ar", // "ar" | "en" | "both"
    readAlong: true,
    city: "Cairo",
    country: "EG",
    calcMethod: 5,
    azanEnabled: true,
    notificationsEnabled: true,
    azanReciter: "azan1",
    prayerReminderEnabled: true,
  };

  const RECITERS = [
    { id: 7, name: "مشاري راشد العفاسي" },
    { id: 1, name: "عبد الباسط عبد الصمد (مجوّد)" },
    { id: 2, name: "عبد الباسط عبد الصمد (مرتل)" },
    { id: 3, name: "عبد الرحمن السديس" },
    { id: 4, name: "أبو بكر الشاطري" },
    { id: 5, name: "هاني الرفاعي" },
    { id: 9, name: "محمد صديق المنشاوي (مرتل)" },
    { id: 8, name: "محمد صديق المنشاوي (مجوّد)" },
    { id: 6, name: "محمود خليل الحصري" },
    { id: 12, name: "محمود خليل الحصري (معلم)" },
    { id: 10, name: "سعود الشريم" },
    { id: 11, name: "محمد الطبلاوي" },
  ];

  const THEMES = [
    ["all", "كل القرآن (عشوائي)"],
    ["mercy", "الرحمة"],
    ["patience", "الصبر"],
    ["gratitude", "الشكر"],
    ["repentance", "التوبة"],
    ["paradise", "الجنة"],
    ["guidance", "النور"],
    ["remembrance", "الذكر"],
    ["hope", "الرجاء"],
  ];

  const TAFSIRS = [
    { id: 16, name: "الميسر" },
    { id: 91, name: "السعدي" },
    { id: 14, name: "ابن كثير" },
    { id: 93, name: "الوسيط (طنطاوي)" },
    { id: 94, name: "البغوي" },
    { id: 15, name: "الطبري" },
    { id: 90, name: "القرطبي" },
  ];

  // Adhan recitations — keys must match AZAN_RECITERS in background.js.
  const AZAN_RECITERS = [
    ["azan1", "أذان 1"],
    ["azan2", "أذان 2"],
    ["azan3", "أذان 3"],
    ["azan4", "أذان 4"],
    ["azan5", "أذان 5"],
  ];

  // ---- Countries & cities (MENA region) ----------------------------------
  // `name` is what we send to aladhan (must match its city DB).
  // `ar` is the Arabic label shown in the dropdown.
  const COUNTRIES = [
    {
      code: "EG",
      name: "مصر",
      cities: [
        { name: "Cairo", ar: "القاهرة" },
        { name: "Alexandria", ar: "الإسكندرية" },
        { name: "Giza", ar: "الجيزة" },
        { name: "Mansoura", ar: "المنصورة" },
        { name: "Tanta", ar: "طنطا" },
        { name: "Asyut", ar: "أسيوط" },
        { name: "Luxor", ar: "الأقصر" },
        { name: "Aswan", ar: "أسوان" },
        { name: "Port Said", ar: "بورسعيد" },
        { name: "Suez", ar: "السويس" },
        { name: "Ismailia", ar: "الإسماعيلية" },
        { name: "Zagazig", ar: "الزقازيق" },
        { name: "Sohag", ar: "سوهاج" },
        { name: "Damanhur", ar: "دمنهور" },
        { name: "Minya", ar: "المنيا" },
        { name: "Beni Suef", ar: "بني سويف" },
        { name: "Hurghada", ar: "الغردقة" },
        { name: "Sharm El Sheikh", ar: "شرم الشيخ" },
        { name: "Damietta", ar: "دمياط" },
        { name: "Fayoum", ar: "الفيوم" },
        { name: "Qena", ar: "قنا" },
        { name: "Banha", ar: "بنها" },
        { name: "Kafr El Sheikh", ar: "كفر الشيخ" },
        { name: "Arish", ar: "العريش" },
        { name: "Marsa Matrouh", ar: "مرسى مطروح" },
      ],
    },
    {
      code: "SA",
      name: "السعودية",
      cities: [
        { name: "Riyadh", ar: "الرياض" },
        { name: "Jeddah", ar: "جدة" },
        { name: "Mecca", ar: "مكة المكرمة" },
        { name: "Medina", ar: "المدينة المنورة" },
        { name: "Dammam", ar: "الدمام" },
        { name: "Khobar", ar: "الخبر" },
        { name: "Taif", ar: "الطائف" },
        { name: "Tabuk", ar: "تبوك" },
        { name: "Abha", ar: "أبها" },
        { name: "Hail", ar: "حائل" },
        { name: "Jubail", ar: "الجبيل" },
        { name: "Yanbu", ar: "ينبع" },
        { name: "Najran", ar: "نجران" },
        { name: "Buraydah", ar: "بريدة" },
        { name: "Khamis Mushait", ar: "خميس مشيط" },
        { name: "Jazan", ar: "جازان" },
        { name: "Hofuf", ar: "الهفوف" },
        { name: "Qatif", ar: "القطيف" },
        { name: "Arar", ar: "عرعر" },
        { name: "Sakaka", ar: "سكاكا" },
      ],
    },
    {
      code: "AE",
      name: "الإمارات",
      cities: [
        { name: "Dubai", ar: "دبي" },
        { name: "Abu Dhabi", ar: "أبوظبي" },
        { name: "Sharjah", ar: "الشارقة" },
        { name: "Ajman", ar: "عجمان" },
        { name: "Al Ain", ar: "العين" },
        { name: "Ras Al Khaimah", ar: "رأس الخيمة" },
        { name: "Fujairah", ar: "الفجيرة" },
        { name: "Umm Al Quwain", ar: "أم القيوين" },
      ],
    },
    {
      code: "QA",
      name: "قطر",
      cities: [
        { name: "Doha", ar: "الدوحة" },
        { name: "Al Rayyan", ar: "الريان" },
        { name: "Al Wakrah", ar: "الوكرة" },
        { name: "Al Khor", ar: "الخور" },
        { name: "Mesaieed", ar: "مسيعيد" },
        { name: "Dukhan", ar: "دخان" },
      ],
    },
    {
      code: "BH",
      name: "البحرين",
      cities: [
        { name: "Manama", ar: "المنامة" },
        { name: "Riffa", ar: "الرفاع" },
        { name: "Muharraq", ar: "المحرق" },
        { name: "Hamad Town", ar: "مدينة حمد" },
        { name: "Isa Town", ar: "مدينة عيسى" },
        { name: "Sitra", ar: "سترة" },
        { name: "Budaiya", ar: "البديع" },
      ],
    },
    {
      code: "KW",
      name: "الكويت",
      cities: [
        { name: "Kuwait City", ar: "مدينة الكويت" },
        { name: "Hawalli", ar: "حولي" },
        { name: "Salmiya", ar: "السالمية" },
        { name: "Jahra", ar: "الجهراء" },
        { name: "Farwaniya", ar: "الفروانية" },
        { name: "Mubarak Al-Kabeer", ar: "مبارك الكبير" },
        { name: "Fahaheel", ar: "الفحيحيل" },
        { name: "Ahmadi", ar: "الأحمدي" },
      ],
    },
    {
      code: "OM",
      name: "عُمان",
      cities: [
        { name: "Muscat", ar: "مسقط" },
        { name: "Salalah", ar: "صلالة" },
        { name: "Sohar", ar: "صحار" },
        { name: "Nizwa", ar: "نزوى" },
        { name: "Sur", ar: "صور" },
        { name: "Ibri", ar: "عبري" },
        { name: "Buraimi", ar: "البريمي" },
        { name: "Rustaq", ar: "الرستاق" },
        { name: "Khasab", ar: "خصب" },
      ],
    },
    {
      code: "YE",
      name: "اليمن",
      cities: [
        { name: "Sanaa", ar: "صنعاء" },
        { name: "Aden", ar: "عدن" },
        { name: "Taiz", ar: "تعز" },
        { name: "Hodeidah", ar: "الحديدة" },
        { name: "Ibb", ar: "إب" },
        { name: "Mukalla", ar: "المكلا" },
        { name: "Dhamar", ar: "ذمار" },
        { name: "Saada", ar: "صعدة" },
      ],
    },
    {
      code: "JO",
      name: "الأردن",
      cities: [
        { name: "Amman", ar: "عمان" },
        { name: "Zarqa", ar: "الزرقاء" },
        { name: "Irbid", ar: "إربد" },
        { name: "Aqaba", ar: "العقبة" },
        { name: "Salt", ar: "السلط" },
        { name: "Mafraq", ar: "المفرق" },
        { name: "Jerash", ar: "جرش" },
        { name: "Madaba", ar: "مادبا" },
        { name: "Karak", ar: "الكرك" },
      ],
    },
    {
      code: "LB",
      name: "لبنان",
      cities: [
        { name: "Beirut", ar: "بيروت" },
        { name: "Tripoli", ar: "طرابلس" },
        { name: "Sidon", ar: "صيدا" },
        { name: "Tyre", ar: "صور" },
        { name: "Zahle", ar: "زحلة" },
        { name: "Baalbek", ar: "بعلبك" },
        { name: "Jounieh", ar: "جونية" },
        { name: "Byblos", ar: "جبيل" },
      ],
    },
    {
      code: "SY",
      name: "سوريا",
      cities: [
        { name: "Damascus", ar: "دمشق" },
        { name: "Aleppo", ar: "حلب" },
        { name: "Homs", ar: "حمص" },
        { name: "Latakia", ar: "اللاذقية" },
        { name: "Hama", ar: "حماة" },
        { name: "Deir ez-Zor", ar: "دير الزور" },
        { name: "Tartus", ar: "طرطوس" },
        { name: "Idlib", ar: "إدلب" },
        { name: "Daraa", ar: "درعا" },
      ],
    },
    {
      code: "IQ",
      name: "العراق",
      cities: [
        { name: "Baghdad", ar: "بغداد" },
        { name: "Basra", ar: "البصرة" },
        { name: "Mosul", ar: "الموصل" },
        { name: "Erbil", ar: "أربيل" },
        { name: "Karbala", ar: "كربلاء" },
        { name: "Najaf", ar: "النجف" },
        { name: "Sulaymaniyah", ar: "السليمانية" },
        { name: "Kirkuk", ar: "كركوك" },
        { name: "Hillah", ar: "الحلة" },
        { name: "Ramadi", ar: "الرمادي" },
        { name: "Tikrit", ar: "تكريت" },
      ],
    },
    {
      code: "PS",
      name: "فلسطين",
      cities: [
        { name: "Jerusalem", ar: "القدس" },
        { name: "Gaza", ar: "غزة" },
        { name: "Hebron", ar: "الخليل" },
        { name: "Nablus", ar: "نابلس" },
        { name: "Ramallah", ar: "رام الله" },
        { name: "Bethlehem", ar: "بيت لحم" },
        { name: "Jenin", ar: "جنين" },
        { name: "Tulkarm", ar: "طولكرم" },
        { name: "Khan Yunis", ar: "خان يونس" },
        { name: "Rafah", ar: "رفح" },
      ],
    },
    {
      code: "IR",
      name: "إيران",
      cities: [
        { name: "Tehran", ar: "طهران" },
        { name: "Mashhad", ar: "مشهد" },
        { name: "Isfahan", ar: "أصفهان" },
        { name: "Shiraz", ar: "شيراز" },
        { name: "Tabriz", ar: "تبريز" },
        { name: "Karaj", ar: "كرج" },
        { name: "Qom", ar: "قم" },
        { name: "Ahvaz", ar: "الأهواز" },
        { name: "Kerman", ar: "كرمان" },
      ],
    },
    {
      code: "TR",
      name: "تركيا",
      cities: [
        { name: "Istanbul", ar: "إسطنبول" },
        { name: "Ankara", ar: "أنقرة" },
        { name: "Izmir", ar: "إزمير" },
        { name: "Bursa", ar: "بورصة" },
        { name: "Adana", ar: "أضنة" },
        { name: "Gaziantep", ar: "غازي عنتاب" },
        { name: "Konya", ar: "قونية" },
        { name: "Antalya", ar: "أنطاليا" },
        { name: "Diyarbakir", ar: "ديار بكر" },
        { name: "Sanliurfa", ar: "شانلي أورفا" },
      ],
    },
    {
      code: "LY",
      name: "ليبيا",
      cities: [
        { name: "Tripoli", ar: "طرابلس" },
        { name: "Benghazi", ar: "بنغازي" },
        { name: "Misrata", ar: "مصراتة" },
        { name: "Bayda", ar: "البيضاء" },
        { name: "Sebha", ar: "سبها" },
        { name: "Tobruk", ar: "طبرق" },
        { name: "Sirte", ar: "سرت" },
        { name: "Zawiya", ar: "الزاوية" },
      ],
    },
    {
      code: "SD",
      name: "السودان",
      cities: [
        { name: "Khartoum", ar: "الخرطوم" },
        { name: "Omdurman", ar: "أم درمان" },
        { name: "Port Sudan", ar: "بورتسودان" },
        { name: "Kassala", ar: "كسلا" },
        { name: "El Obeid", ar: "الأبيض" },
        { name: "Wad Madani", ar: "ود مدني" },
        { name: "Atbara", ar: "عطبرة" },
        { name: "Nyala", ar: "نيالا" },
      ],
    },
    {
      code: "DZ",
      name: "الجزائر",
      cities: [
        { name: "Algiers", ar: "الجزائر" },
        { name: "Oran", ar: "وهران" },
        { name: "Constantine", ar: "قسنطينة" },
        { name: "Annaba", ar: "عنابة" },
        { name: "Blida", ar: "البليدة" },
        { name: "Batna", ar: "باتنة" },
        { name: "Setif", ar: "سطيف" },
        { name: "Tlemcen", ar: "تلمسان" },
      ],
    },
    {
      code: "MA",
      name: "المغرب",
      cities: [
        { name: "Rabat", ar: "الرباط" },
        { name: "Casablanca", ar: "الدار البيضاء" },
        { name: "Marrakech", ar: "مراكش" },
        { name: "Fez", ar: "فاس" },
        { name: "Tangier", ar: "طنجة" },
        { name: "Agadir", ar: "أكادير" },
        { name: "Meknes", ar: "مكناس" },
        { name: "Oujda", ar: "وجدة" },
        { name: "Kenitra", ar: "القنيطرة" },
      ],
    },
    {
      code: "TN",
      name: "تونس",
      cities: [
        { name: "Tunis", ar: "تونس" },
        { name: "Sfax", ar: "صفاقس" },
        { name: "Sousse", ar: "سوسة" },
        { name: "Kairouan", ar: "القيروان" },
        { name: "Bizerte", ar: "بنزرت" },
        { name: "Gabes", ar: "قابس" },
        { name: "Ariana", ar: "أريانة" },
        { name: "Gafsa", ar: "قفصة" },
      ],
    },
  ];

  const reciterSel = document.getElementById("qs-reciter");
  const themeSel = document.getElementById("qs-theme");
  const tafsirSel = document.getElementById("qs-tafsir");
  const frequencySel = document.getElementById("qs-frequency");
  const translationToggle = document.getElementById("qs-translation");
  const wordbywordToggle = document.getElementById("qs-wordbyword");
  const readalongToggle = document.getElementById("qs-readalong");
  const showNowBtn = document.getElementById("qs-show-now");
  const status = document.getElementById("qs-status");
  const wordLangSel = document.getElementById("qs-wordlang");
  const wordLangRow = document.getElementById("qs-wordlang-row");
  const countrySel = document.getElementById("qs-country");
  const citySel = document.getElementById("qs-city");
  const methodSel = document.getElementById("qs-method");
  const prayerList = document.getElementById("qs-prayer-list");
  const prayerNext = document.getElementById("qs-prayer-next");
  const prayerHint = document.getElementById("qs-prayer-hint");
  const notifyToggle = document.getElementById("qs-notify");
  const azanToggle = document.getElementById("qs-azan");
  const reminderToggle = document.getElementById("qs-reminder");
  const azanReciterSel = document.getElementById("qs-azan-reciter");
  const testAzanBtn = document.getElementById("qs-test-azan");
  const stopAzanBtn = document.getElementById("qs-stop-azan");

  // ---- Populate selects ---------------------------------------------------
  RECITERS.forEach((r) => {
    const opt = document.createElement("option");
    opt.value = String(r.id);
    opt.textContent = r.name;
    reciterSel.appendChild(opt);
  });
  THEMES.forEach(([key, label]) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = label;
    themeSel.appendChild(opt);
  });
  TAFSIRS.forEach((t) => {
    const opt = document.createElement("option");
    opt.value = String(t.id);
    opt.textContent = t.name;
    tafsirSel.appendChild(opt);
  });

  if (azanReciterSel) {
    AZAN_RECITERS.forEach(([key, label]) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = label;
      azanReciterSel.appendChild(opt);
    });
  }

  // Populate country dropdown (with a placeholder first option)
  {
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = "— الدولة —";
    countrySel.appendChild(ph);
    COUNTRIES.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.code;
      opt.textContent = c.name;
      countrySel.appendChild(opt);
    });
  }

  function findCountry(code) {
    return COUNTRIES.find((c) => c.code === code) || null;
  }

  function populateCities(countryCode, selectedCityName) {
    citySel.innerHTML = "";
    const country = findCountry(countryCode);
    if (!country) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "— المدينة —";
      citySel.appendChild(opt);
      citySel.disabled = true;
      return;
    }
    citySel.disabled = false;
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = "— المدينة —";
    citySel.appendChild(ph);
    country.cities.forEach((city) => {
      const opt = document.createElement("option");
      opt.value = city.name;
      opt.textContent = city.ar;
      if (selectedCityName && city.name === selectedCityName)
        opt.selected = true;
      citySel.appendChild(opt);
    });
  }

  // ---- Storage helpers ----------------------------------------------------
  function getPrefs() {
    return new Promise((resolve) => {
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (data) => {
          resolve({ ...DEFAULT_PREFS, ...(data[STORAGE_KEY] || {}) });
        });
      } else {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          resolve({ ...DEFAULT_PREFS, ...(raw ? JSON.parse(raw) : {}) });
        } catch {
          resolve({ ...DEFAULT_PREFS });
        }
      }
    });
  }

  function setPrefs(patch) {
    return new Promise((resolve) => {
      getPrefs().then((current) => {
        const next = { ...current, ...patch };
        if (chrome && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ [STORAGE_KEY]: next }, () =>
            resolve(next),
          );
        } else {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {}
          resolve(next);
        }
      });
    });
  }

  let savedTimer = null;
  function flashSaved() {
    showStatus("تم الحفظ ✓", "ok");
  }

  function showStatus(text, kind) {
    if (savedTimer) clearTimeout(savedTimer);
    status.textContent = text;
    status.classList.remove("pop-status--ok", "pop-status--err");
    if (kind) status.classList.add("pop-status--" + kind);
    savedTimer = setTimeout(() => {
      status.textContent = "";
      status.classList.remove("pop-status--ok", "pop-status--err");
    }, 2000);
  }

  // ---- Initialize all controls from stored prefs --------------------------
  getPrefs().then((prefs) => {
    reciterSel.value = String(prefs.reciterId);
    themeSel.value = prefs.theme;
    tafsirSel.value = String(prefs.tafsirId);
    frequencySel.value = prefs.frequency;
    translationToggle.checked = !!prefs.showTranslation;
    wordbywordToggle.checked = !!prefs.wordByWord;
    wordLangSel.value = prefs.wordLang;
    wordLangRow.hidden = !prefs.wordByWord;
    readalongToggle.checked = !!prefs.readAlong;
    if (notifyToggle)
      notifyToggle.checked = prefs.notificationsEnabled !== false;
    if (azanToggle) azanToggle.checked = prefs.azanEnabled !== false;
    if (reminderToggle)
      reminderToggle.checked = prefs.prayerReminderEnabled !== false;
    if (azanReciterSel) azanReciterSel.value = prefs.azanReciter || "azan1";

    // Country + city dropdowns. Fall back to Egypt/Cairo when nothing
    // useful was previously stored (e.g. existing users upgrading).
    const country = prefs.country || "EG";
    const city = prefs.city || "Cairo";
    countrySel.value = country;
    populateCities(country, city);

    methodSel.value = String(prefs.calcMethod || 5);
    refreshPrayer(city, country, prefs.calcMethod || 5);
  });

  reciterSel.addEventListener("change", async () => {
    await setPrefs({ reciterId: Number(reciterSel.value) });
    flashSaved();
  });
  themeSel.addEventListener("change", async () => {
    await setPrefs({ theme: themeSel.value });
    flashSaved();
  });
  tafsirSel.addEventListener("change", async () => {
    await setPrefs({ tafsirId: Number(tafsirSel.value) });
    flashSaved();
  });
  frequencySel.addEventListener("change", async () => {
    await setPrefs({ frequency: frequencySel.value });
    flashSaved();
  });
  translationToggle.addEventListener("change", async () => {
    await setPrefs({ showTranslation: translationToggle.checked });
    flashSaved();
  });
  wordbywordToggle.addEventListener("change", async () => {
    wordLangRow.hidden = !wordbywordToggle.checked;
    await setPrefs({ wordByWord: wordbywordToggle.checked });
    flashSaved();
  });
  wordLangSel.addEventListener("change", async () => {
    await setPrefs({ wordLang: wordLangSel.value });
    flashSaved();
  });
  readalongToggle.addEventListener("change", async () => {
    await setPrefs({ readAlong: readalongToggle.checked });
    flashSaved();
  });

  if (notifyToggle) {
    notifyToggle.addEventListener("change", async () => {
      await setPrefs({ notificationsEnabled: notifyToggle.checked });
      flashSaved();
    });
  }
  if (azanToggle) {
    azanToggle.addEventListener("change", async () => {
      await setPrefs({ azanEnabled: azanToggle.checked });
      if (!azanToggle.checked) {
        try {
          chrome.runtime.sendMessage({ type: "qs-stop-azan" });
        } catch {}
      }
      flashSaved();
    });
  }
  if (reminderToggle) {
    reminderToggle.addEventListener("change", async () => {
      await setPrefs({ prayerReminderEnabled: reminderToggle.checked });
      flashSaved();
    });
  }
  if (azanReciterSel) {
    azanReciterSel.addEventListener("change", async () => {
      await setPrefs({ azanReciter: azanReciterSel.value });
      flashSaved();
    });
  }
  if (testAzanBtn) {
    testAzanBtn.addEventListener("click", () => {
      try {
        chrome.runtime.sendMessage({
          type: "qs-test-prayer",
          prayerKey: "Dhuhr",
        });
        showStatus("جاري تشغيل الأذان…", "ok");
      } catch (err) {
        showStatus("تعذّر تشغيل الأذان", "err");
      }
    });
  }
  if (stopAzanBtn) {
    stopAzanBtn.addEventListener("click", () => {
      try {
        chrome.runtime.sendMessage({ type: "qs-stop-azan" });
        showStatus("تم الإيقاف", "ok");
      } catch {}
    });
  }

  // ---- Prayer times (aladhan.com) -----------------------------------------
  let prayerTimer = null;

  async function fetchPrayerTimes(city, country, method) {
    const params = new URLSearchParams({
      city,
      country: country || "",
      method: String(method || 5),
    });
    const res = await fetch(
      `https://api.aladhan.com/v1/timingsByCity?${params.toString()}`,
    );
    if (!res.ok) throw new Error("aladhan " + res.status);
    const json = await res.json();
    return json && json.data;
  }

  function toMinutes(hhmm) {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function fmtHHMM(hhmm) {
    // Convert "04:10" (24h) → Arabic 12h with ص (AM) / م (PM): "٤:١٠ ص"
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
    if (!m) return "";
    let h = Number(m[1]);
    const mm = m[2];
    const period = h >= 12 ? "م" : "ص";
    h = h % 12 || 12;
    return (h + ":" + mm + " " + period).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  const PRAYER_NAMES_AR = {
    Fajr: "الفجر",
    Sunrise: "الشروق",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء",
  };
  const PRAYER_KEYS = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

  function renderPrayers(data) {
    if (!data || !data.timings) {
      prayerList.hidden = true;
      prayerNext.hidden = true;
      prayerHint.hidden = false;
      prayerHint.textContent = "تعذّر تحميل المواقيت";
      return;
    }
    const t = data.timings;
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    // Find next prayer
    let nextKey = null;
    let nextMin = Infinity;
    PRAYER_KEYS.forEach((k) => {
      if (k === "Sunrise") return; // not a salah, skip for "next"
      const m = toMinutes(t[k]);
      if (m == null) return;
      if (m > nowMin && m < nextMin) {
        nextMin = m;
        nextKey = k;
      }
    });
    // If no next today, next is tomorrow's Fajr
    if (!nextKey) {
      const fajr = toMinutes(t.Fajr);
      if (fajr != null) {
        nextKey = "Fajr";
        nextMin = fajr + 24 * 60;
      }
    }

    // Header card: next prayer + countdown
    if (nextKey) {
      const diff = nextMin - nowMin;
      prayerNext.innerHTML = `
        <div class="pop-prayer__next-label">الصلاة القادمة</div>
        <div class="pop-prayer__next-name">${PRAYER_NAMES_AR[nextKey] || nextKey}</div>
        <div class="pop-prayer__next-time">${fmtHHMM(t[nextKey])} <span>· ${QS_prayerArch.countdown(diff)}</span></div>`;
      prayerNext.hidden = false;
      QS_prayerArch.draw(t);
    } else {
      prayerNext.hidden = true;
    }

    // Full list
    prayerList.innerHTML = "";
    PRAYER_KEYS.forEach((k) => {
      if (!t[k]) return;
      const row = document.createElement("div");
      row.className =
        "pop-prayer__row" + (k === nextKey ? " pop-prayer__row--next" : "");
      const name = document.createElement("span");
      name.className = "pop-prayer__name";
      name.textContent = PRAYER_NAMES_AR[k] || k;
      const time = document.createElement("span");
      time.className = "pop-prayer__time";
      time.textContent = fmtHHMM(t[k]);
      row.appendChild(name);
      row.appendChild(time);
      prayerList.appendChild(row);
    });
    prayerList.hidden = false;
    prayerHint.hidden = true;
  }

  async function refreshPrayer(city, country, method) {
    lastPrayerData = null;
    QS_prayerArch.clear();
    if (!city || !country) {
      prayerList.hidden = true;
      prayerNext.hidden = true;
      prayerHint.hidden = false;
      prayerHint.textContent = "اختر دولتك ومدينتك لعرض مواقيت الصلاة";
      return;
    }
    try {
      const data = await fetchPrayerTimes(city, country, method);
      renderPrayers(data);
    } catch (err) {
      console.warn("[Quran Snippets popup] prayer fetch failed", err);
      prayerList.hidden = true;
      prayerNext.hidden = true;
      prayerHint.hidden = false;
      prayerHint.textContent = "تعذّر تحميل المواقيت. تحقق من الاتصال بالإنترنت ثم أعد فتح اللوحة.";
    }
    // Re-render countdown every 30s while popup is open
    if (prayerTimer) clearInterval(prayerTimer);
    prayerTimer = setInterval(async () => {
      const prefs = await getPrefs();
      if (!prefs.city) return;
      // Re-render from cache without re-fetching (countdown only needs current time)
      const data = lastPrayerData;
      if (data) renderPrayers(data);
    }, 30 * 1000);
  }

  let lastPrayerData = null;
  // Patch renderPrayers to cache the latest data
  const _renderPrayers = renderPrayers;
  renderPrayers = function (data) {
    if (data) lastPrayerData = data;
    return _renderPrayers(data);
  };

  // Country / city / method dropdowns
  countrySel.addEventListener("change", async () => {
    const code = countrySel.value;
    populateCities(code, null);
    // Clear the saved city; user will pick a new one
    await setPrefs({ country: code, city: "" });
    refreshPrayer("", code, Number(methodSel.value) || 5);
    flashSaved();
  });

  citySel.addEventListener("change", async () => {
    const city = citySel.value;
    const country = countrySel.value;
    const method = Number(methodSel.value) || 5;
    await setPrefs({ city, country, calcMethod: method });
    if (city) refreshPrayer(city, country, method);
    flashSaved();
  });

  methodSel.addEventListener("change", async () => {
    const method = Number(methodSel.value) || 5;
    const city = citySel.value;
    const country = countrySel.value;
    await setPrefs({ calcMethod: method });
    if (city && country) refreshPrayer(city, country, method);
    flashSaved();
  });

  // ---- "Show verse now" button -------------------------------------------
  function clearThrottle() {
    return new Promise((resolve) => {
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.remove(["qs_last_shown"], resolve);
      } else {
        try {
          localStorage.removeItem("qs_last_shown");
        } catch {}
        resolve();
      }
    });
  }

  function queryActiveTab() {
    return new Promise((resolve) => {
      if (!(chrome && chrome.tabs && chrome.tabs.query)) return resolve(null);
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        resolve(tabs && tabs[0] ? tabs[0] : null);
      });
    });
  }

  function sendShowNow(tabId) {
    return new Promise((resolve) => {
      if (!(chrome && chrome.tabs && chrome.tabs.sendMessage)) {
        return resolve({ ok: false, reason: "no-tabs-api" });
      }
      try {
        chrome.tabs.sendMessage(tabId, { type: "qs-show-now" }, (response) => {
          if (chrome.runtime.lastError) {
            return resolve({ ok: false, reason: "no-receiver" });
          }
          resolve({ ok: !!(response && response.ok), reason: "ok" });
        });
      } catch {
        resolve({ ok: false, reason: "throw" });
      }
    });
  }

  if (showNowBtn) {
    showNowBtn.addEventListener("click", async () => {
      showNowBtn.disabled = true;
      await clearThrottle();
      // Ask the background worker to open a fresh tab with a random
      // Google search query so the content-script surfaces a verse
      // on top of it. Falls back to opening the new-tab page.
      try {
        chrome.runtime.sendMessage(
          { type: "qs-open-verse-tab" },
          (response) => {
            void chrome.runtime.lastError;
            if (response && response.ok) {
              window.close();
            } else {
              // Fallback: open the extension's own new-tab page.
              try {
                chrome.tabs.create({ url: "chrome://newtab" });
                window.close();
              } catch {
                showStatus("تعذّر فتح تبويب جديد", "err");
              }
            }
            showNowBtn.disabled = false;
          },
        );
      } catch {
        showStatus("تعذّر فتح تبويب جديد", "err");
        showNowBtn.disabled = false;
      }
    });
  }

  document.getElementById("qs-open-mushaf").addEventListener("click", () => {
    chrome.tabs.create({ url: "mushaf.html" });
    window.close();
  });

  // ---- Side panel button --------------------------------------------------
  // Opening it needs a user gesture, which the click provides.
  async function openSidePanel() {
    try {
      if (!chrome.sidePanel || !chrome.sidePanel.open) {
        showStatus("يتطلب Chrome 114+", "err");
        return;
      }
      // Prefer the currently focused window so the panel opens beside
      // the active tab, not on a random one.
      let winId = null;
      try {
        const focused = await chrome.windows.getLastFocused({
          populate: false,
        });
        if (focused) winId = focused.id;
      } catch {}
      if (winId == null) {
        const wins = await chrome.windows.getAll({ populate: false });
        if (wins && wins[0]) winId = wins[0].id;
      }
      if (winId == null) {
        showStatus("لم يتم العثور على نافذة", "err");
        return;
      }
      await chrome.sidePanel.open({ windowId: winId });
      window.close();
    } catch (err) {
      console.warn("[QS popup] side panel open failed", err);
      showStatus("تعذّر فتح اللوحة", "err");
    }
  }

  document
    .getElementById("qs-open-sidepanel")
    .addEventListener("click", openSidePanel);

  // ---- Tabs ---------------------------------------------------------------
  const tabList = document.querySelector(".tabs");
  const tabs = [...tabList.children];
  function selectTab(tab) {
    tabs.forEach((t, i) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      if (on) tabList.style.setProperty("--tab", i);
    });
    document.querySelector(".panels").scrollTop = 0;
  }
  tabList.addEventListener("click", (e) => {
    const tab = e.target.closest("button");
    if (tab) selectTab(tab);
  });
  tabList.addEventListener("keydown", (e) => {
    // Right to left: the next tab is on the left
    const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = tabs.indexOf(document.activeElement);
    const next = tabs[(at + step + tabs.length) % tabs.length];
    next.focus();
    selectTab(next);
  });

  // ---- Quran radio ----------------------------------------------------
  const radioEl = (name) => document.getElementById("qs-radio-" + name);
  for (const { id, name } of QS_radio.STATIONS)
    radioEl("station").add(new Option(name, id));
  QS_radio.watch((radio, state) => {
    const play = radioEl("play");
    play.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${
      radio.on ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4v16l13-8z"
    }"/></svg>`;
    play.classList.toggle("is-live", !!radio.on && state === "playing");
    play.setAttribute("aria-label", radio.on ? "إيقاف الإذاعة" : "تشغيل الإذاعة");
    radioEl("name").textContent = QS_radio.station(radio).name;
    radioEl("status").textContent = QS_radio.statusText(radio, state);
    radioEl("station").value = radio.station;
    if (document.activeElement !== radioEl("volume"))
      radioEl("volume").value = radio.volume;
    radioEl("site").checked = radio.showOnSites;
    radioEl("enabled").checked = radio.enabled;
    radioEl("options").inert = !radio.enabled;
  });
  radioEl("play").addEventListener("click", () => QS_radio.toggle());
  radioEl("station").addEventListener("change", (e) =>
    QS_radio.set({ station: e.target.value }),
  );
  radioEl("volume").addEventListener("input", (e) =>
    QS_radio.set({ volume: Number(e.target.value) }),
  );
  radioEl("site").addEventListener("change", (e) =>
    QS_radio.set({ showOnSites: e.target.checked }),
  );
  radioEl("enabled").addEventListener("change", (e) =>
    QS_radio.set({ enabled: e.target.checked }),
  );

  // ---- Athkar ---------------------------------------------------------
  const athkarOn = document.getElementById("qs-athkar-enabled");
  const athkarForm = document.getElementById("qs-athkar-form");
  QS_athkarReader.settingsForm(athkarForm);
  QS_athkarReader.cards(
    document.getElementById("qs-athkar-cards"),
    ({ settings }) => {
      athkarOn.checked = settings.enabled;
      athkarForm.hidden = !settings.enabled;
    },
  );
  athkarOn.addEventListener("change", () =>
    QS_athkar.set({ enabled: athkarOn.checked }),
  );

  // ---- Background theme picker ----------------------------------------
  const BG_THEME_KEY = "qs_bg_theme";

  function activateSwatch(key) {
    // Highlight the active swatch.
    document.querySelectorAll(".pop-bg__swatch").forEach((s) => {
      const on = s.dataset.theme === key;
      s.classList.toggle("pop-bg__swatch--active", on);
      s.setAttribute("aria-pressed", String(on));
    });
    // The panel takes the photo and its colours.
    document.documentElement.setAttribute("data-bg-theme", key);
  }

  // Initialise from storage
  if (chrome?.storage?.local) {
    chrome.storage.local.get([BG_THEME_KEY], (data) => {
      activateSwatch(data[BG_THEME_KEY] || "minarets");
    });
  }

  const bgGrid = document.getElementById("qs-bg-grid");
  if (bgGrid) {
    bgGrid.addEventListener("click", (e) => {
      const swatch = e.target.closest(".pop-bg__swatch");
      if (!swatch) return;
      const key = swatch.dataset.theme;
      if (!key) return;
      activateSwatch(key);
      if (chrome?.storage?.local) {
        chrome.storage.local.set({ [BG_THEME_KEY]: key }, () => {
          flashSaved();
        });
      }
    });
  }
})();
