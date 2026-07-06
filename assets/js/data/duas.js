/* =========================================================
 * Quran Snippets — curated dua library
 * Categorised authentic supplications. `contexts` describes
 * when each dua is most relevant so the extension can surface
 * the right one at the right time.
 *
 * Exposes: window.QS_DUAS
 * ========================================================= */

self.QS_DUAS = [
  // ---- Morning adhkar (05:00 – 10:00) ----
  {
    id: "morning-1",
    contexts: ["morning"],
    category: "أذكار الصباح",
    text: "أَصْبَحْنا وأَصْبَحَ المُلْكُ لله، والحَمْدُ لله، لا إله إلَّا اللهُ وحدَه لا شَريكَ له",
    translit: "Asbaḥna wa aṣbaḥa-l-mulku lillāh…",
    source: "مسلم",
  },
  {
    id: "morning-2",
    contexts: ["morning"],
    category: "أذكار الصباح",
    text: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
    translit: "Allāhumma bika aṣbaḥnā…",
    source: "الترمذي",
  },
  {
    id: "morning-3",
    contexts: ["morning"],
    category: "أذكار الصباح",
    text: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
    translit: "Bismillāhi-lladhī lā yaḍurru maʿasmihi shayʾ…",
    source: "أبو داود والترمذي",
  },

  // ---- Evening adhkar (17:00 – 22:00) ----
  {
    id: "evening-1",
    contexts: ["evening"],
    category: "أذكار المساء",
    text: "أَمْسَيْنا وأَمْسى المُلْكُ لله، والحَمْدُ لله، لا إله إلَّا اللهُ وحدَه لا شَريكَ له",
    translit: "Amsaynā wa amsa-l-mulku lillāh…",
    source: "مسلم",
  },
  {
    id: "evening-2",
    contexts: ["evening"],
    category: "أذكار المساء",
    text: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    translit: "Aʿūdhu bi-kalimāti-llāhi-t-tāmmāt…",
    source: "مسلم",
  },

  // ---- Before sleep (22:00 – 04:00) ----
  {
    id: "sleep-1",
    contexts: ["night"],
    category: "قبل النوم",
    text: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا",
    translit: "Bismika-llāhumma amūtu wa aḥyā",
    source: "البخاري",
  },
  {
    id: "sleep-2",
    contexts: ["night"],
    category: "قبل النوم",
    text: "اللَّهُمَّ إِنَّكَ خَلَقْتَ نَفْسِي وَأَنْتَ تَوَفَّاهَا، لَكَ مَمَاتُهَا وَمَحْيَاهَا",
    translit: "Allāhumma innaka khalaqta nafsī…",
    source: "مسلم",
  },

  // ---- General any-time duas ----
  {
    id: "general-1",
    contexts: ["general"],
    category: "الاستغفار",
    text: "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ",
    translit: "Astaghfiru-llāha-l-ʿaẓīm…",
    source: "أبو داود والترمذي",
  },
  {
    id: "general-2",
    contexts: ["general"],
    category: "دعاء الفرج",
    text: "لا إلهَ إلَّا اللهُ العظيمُ الحليمُ، لا إلهَ إلَّا اللهُ ربُّ العرشِ العظيمِ، لا إلهَ إلَّا اللهُ ربُّ السماواتِ وربُّ الأرضِ وربُّ العرشِ الكريمِ",
    translit: "Lā ilāha illā-llāhu-l-ʿaẓīm…",
    source: "البخاري ومسلم",
  },
  {
    id: "general-3",
    contexts: ["general"],
    category: "خير الدنيا والآخرة",
    text: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    translit: "Rabbanā ātinā fī-d-dunyā ḥasanah…",
    source: "القرآن — البقرة 201",
  },
  {
    id: "general-4",
    contexts: ["general"],
    category: "دعاء الهم والحزن",
    text: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ",
    translit: "Allāhumma innī aʿūdhu bika mina-l-hammi wa-l-ḥazan…",
    source: "البخاري",
  },
  {
    id: "general-5",
    contexts: ["general"],
    category: "دعاء الاستفتاح",
    text: "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَى جَدُّكَ، وَلَا إِلَهَ غَيْرُكَ",
    translit: "Subḥānaka-llāhumma wa bi-ḥamdik…",
    source: "أبو داود",
  },

  // ---- Contextual: travel, food, entering home ----
  {
    id: "travel-1",
    contexts: ["travel"],
    category: "دعاء السفر",
    text: "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ، وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ",
    translit: "Subḥāna-lladhī sakhkhara lanā hādhā…",
    source: "مسلم",
  },
  {
    id: "food-1",
    contexts: ["food"],
    category: "قبل الطعام",
    text: "بِسْمِ اللَّهِ وَعَلَى بَرَكَةِ اللَّه",
    translit: "Bismillāhi wa ʿalā barakati-llāh",
    source: "أبو داود",
  },
];

// Given the current hour (0-23), return the list of contexts that apply.
self.QS_getDuaContexts = function (hour) {
  const contexts = ["general"];
  if (hour >= 5 && hour < 11) contexts.unshift("morning");
  else if (hour >= 17 && hour < 22) contexts.unshift("evening");
  else if (hour >= 22 || hour < 4) contexts.unshift("night");
  return contexts;
};

// Pick one dua that matches any of the given contexts. The choice is
// deterministic per (day, primary context) so it doesn't jitter every
// page-load; a fresh dua appears the next day.
self.QS_pickDua = function (contexts, seed) {
  const list = self.QS_DUAS.filter((d) =>
    d.contexts.some((c) => contexts.includes(c)),
  );
  if (!list.length) return self.QS_DUAS[0];
  const day =
    seed != null
      ? seed
      : Math.floor(Date.now() / (24 * 60 * 60 * 1000)) +
        contexts.join("").length;
  return list[day % list.length];
};
