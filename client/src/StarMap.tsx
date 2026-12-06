// خريطة النجوم والكوكبات — the star map & constellations.
//
// A real star atlas the student can explore, built from the
// bright stars' actual equatorial coordinates (right ascension
// in hours, declination in degrees, J2000 — the standard
// catalogue values printed in every school atlas):
//   • Station 1, the ATLAS: twelve famous constellations drawn
//     from their real coordinates in true sky orientation (north
//     up, east to the left, RA compressed by cos δ so the shapes
//     are the shapes in the sky — the Big Dipper really bends
//     that way, Orion's belt really is a straight row of three).
//     Star discs are sized by their real apparent magnitude, and
//     every constellation carries its Arabic & English names,
//     its story, one true fact, its brightest star (most of them
//     carry Arabic names the whole world still uses — Aldebaran,
//     Vega, Altair, Algol…) and its best season from Egypt.
//   • Station 2, FIND THE STAR: four sky panels (the polar sky
//     in a true polar projection around Polaris, the winter sky,
//     the scorpion, and the Summer Triangle sky) drawn as bare
//     star points with NO lines and NO labels — the student must
//     tap the asked-for star or any star of the asked-for
//     constellation, and a wrong tap teaches: it names the star
//     that was tapped and the constellation it belongs to.
//     Finishing a panel draws its shapes in as the reward.
//   • Station 3, SEASONS: which of the twelve rule each
//     season's evening sky from Egypt, and why the cast changes
//     at all (the Earth's night side faces different stars as
//     we orbit the sun) — while Polaris and its circumpolar
//     neighbours never leave.
// Six challenges, six learn cards and an 8-question final quiz
// paying real points through recordChallengeResult (kind
// "starmap"). Progress persists on the device; finishing every
// station earns the Star Guide badge. Opened from the lab
// folder's seasons, moon, flight, space & market simulations
// sub-folder, beside the moon phases. (Sixth of the seven newly
// chosen features, 2026-12-06; the poetry & rhyme workshop has
// since landed as the seventh and last of the fourteen.)

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, Compass, Eye,
  Flower2, Leaf, Lightbulb, ListChecks, Moon, Navigation, RotateCcw,
  Snowflake, Sparkles, Star, Sun, Target, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));

// ------------------------------------------------------------------
// The twelve constellations — real bright-star coordinates.
// ra: right ascension in hours, dec: declination in degrees
// (J2000), mag: apparent magnitude (smaller = brighter).
// ------------------------------------------------------------------
interface StarDef {
  nameEn: string; nameAr: string;
  ra: number; dec: number; mag: number;
}

type SeasonId = "winter" | "spring" | "summer" | "autumn" | "allyear";

interface ConstellationDef {
  id: string;
  nameAr: string; nameEn: string;
  stars: StarDef[];
  lines: [number, number][];
  brightest: number;
  season: SeasonId;
  seasonNoteAr: string; seasonNoteEn: string;
  storyAr: string; storyEn: string;
  factAr: string; factEn: string;
}

const S = (nameEn: string, nameAr: string, ra: number, dec: number, mag: number): StarDef =>
  ({ nameEn, nameAr, ra, dec, mag });

const CONSTELLATIONS: ConstellationDef[] = [
  {
    id: "ursa-major",
    nameAr: "الدب الأكبر", nameEn: "Ursa Major",
    stars: [
      S("Dubhe", "ظهر الدب الأكبر", 11.062, 61.75, 1.8),
      S("Merak", "المراق", 11.031, 56.38, 2.4),
      S("Phecda", "الفخذة", 11.897, 53.69, 2.4),
      S("Megrez", "مغرز الذنب", 12.257, 57.03, 3.3),
      S("Alioth", "الألية", 12.901, 55.96, 1.8),
      S("Mizar", "المئزر", 13.399, 54.93, 2.3),
      S("Alkaid", "القائد", 13.792, 49.31, 1.9),
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
    brightest: 0,
    season: "spring",
    seasonNoteAr: "أحلى ما يُرى في ليالي الربيع عاليًا في الشمال، ويُرى معظم السنة من مصر",
    seasonNoteEn: "Best on spring evenings, high in the north — and visible most of the year from Egypt",
    storyAr: "اليونانيون شافوا فيها دبًّا عظيمًا: كاليستو اللي حوّلتها الآلهة لدب ورفعتها للسما. أما العرب فشافوا منظرًا تاني خالص وسمّوا نجومها «بنات نعش»: المربّع هو النعش (سرير الجنازة)، والنجوم الثلاثة اللي في الذيل هنّ البنات الباكيات ماشيين وراه، وأولهم «القائد» — ولهذا اسم آخر نجم فيها لحد النهاردة هو القائد.",
    storyEn: "The Greeks saw a great bear: Callisto, turned into a bear and lifted into the sky. The Arabs saw a completely different picture and named its stars “Banat Na'sh” — the Daughters of the Bier: the bowl is the funeral bier, and the three handle stars are the mourning daughters walking behind it, led by Alkaid, “the Leader” — still its name today.",
    factAr: "أول نجمين في المغرفة (ظهر الدب والمراق) اسمهم «الدليلان»: لو مدّيت الخط الواصل بينهم خمس مرات قدّ المسافة بينهم هتوصل للنجم القطبي بالضبط — أقدم بوصلة في تاريخ البشر.",
    factEn: "The first two stars of the Dipper (Dubhe and Merak) are called “the Pointers”: extend the line between them five times their own distance and you land exactly on the Pole Star — humanity's oldest compass.",
  },
  {
    id: "ursa-minor",
    nameAr: "الدب الأصغر", nameEn: "Ursa Minor",
    stars: [
      S("Polaris", "النجم القطبي", 2.530, 89.26, 2.0),
      S("Yildun", "يلدون", 17.536, 86.59, 4.4),
      S("Epsilon", "إبسيلون", 16.766, 82.04, 4.2),
      S("Zeta", "زيتا", 15.734, 77.79, 4.3),
      S("Anwar al Farkadain", "أنور الفرقدين", 16.291, 75.76, 4.9),
      S("Kochab", "كوكب", 14.845, 74.16, 2.1),
      S("Pherkad", "الفرقد", 15.345, 71.83, 3.0),
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 6], [6, 5], [5, 4], [4, 3]],
    brightest: 0,
    season: "allyear",
    seasonNoteAr: "حول القطب الشمالي: لا تغيب أبدًا عن سماء مصر في أي ليلة من السنة",
    seasonNoteEn: "Around the north pole: it never sets from Egypt's sky on any night of the year",
    storyAr: "الدب الصغير حارس القطب: في آخر ذيله يقعد النجم القطبي ثابتًا تقريبًا لا يتحرك طول الليل ولا طول السنة، لأن محور الأرض نفسه بيشاور عليه. آلاف السنين والبحّارة وقوافل الصحراء بيهتدوا بيه لمعرفة الشمال — نجم صغير في نوره، عظيم في مكانه.",
    storyEn: "The little bear guards the pole: at the tip of its tail sits the Pole Star, almost perfectly still all night and all year, because the Earth's own axis points at it. For thousands of years sailors and desert caravans have steered by it to find north — a modest star in brightness, a giant in importance.",
    factAr: "نجما «كوكب» و«الفرقد» في مغرفة الدب الأصغر سماهم العرب «الفرقدان» (العجلان الصغيران) وكانوا حرّاس القطب القدامى: قبل نحو ٣٠٠٠ سنة كان «كوكب» هو أقرب نجم لامع للقطب، والأرض بتميل ببطء فانتقل اللقب للنجم القطبي الحالي.",
    factEn: "Kochab and Pherkad in the little dipper were called by Arab astronomers “al-Farkadan”, the two calves, and they were the pole's old guards: about 3,000 years ago Kochab was the bright star nearest the pole, until the Earth's slow wobble handed the title to today's Polaris.",
  },
  {
    id: "cassiopeia",
    nameAr: "ذات الكرسي", nameEn: "Cassiopeia",
    stars: [
      S("Caph", "الكف", 0.153, 59.15, 2.3),
      S("Schedar", "صدر ذات الكرسي", 0.675, 56.54, 2.2),
      S("Gamma", "غاما", 0.945, 60.72, 2.5),
      S("Ruchbah", "الركبة", 1.430, 60.24, 2.7),
      S("Segin", "سجين", 1.907, 63.67, 3.4),
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
    brightest: 1,
    season: "autumn",
    seasonNoteAr: "أجمل ما تُرى في ليالي الخريف، وتدور حول القطب فتُرى طوال السنة",
    seasonNoteEn: "Finest on autumn evenings, and it circles the pole so it can be seen all year",
    storyAr: "ذات الكرسي هي الملكة كاسيوبيا اللي غرورها ودانها في مشكلة: افتخرت إنها أجمل من حوريات البحر، فعقابها إنها اتربطت في كرسيها وبتلف حول القطب للأبد — نص السنة قاعدة باعتدال، ونصها التاني مقلوبة ورأسها لتحت. وشكل نجومها الخمسة حرف W الإنجليزي لا يُخطئه أحد.",
    storyEn: "Cassiopeia is the queen whose vanity got her into trouble: she boasted she was more beautiful than the sea nymphs, so her punishment is to circle the pole tied to her chair forever — half the year sitting upright, the other half upside down. Her five stars make an unmistakable letter W.",
    factAr: "كوكبة ذات الكرسي بتمرّ في قلب مجرة درب التبانة، فهي غنية بعناقيد النجوم والسدم؛ ومنها ظهر ألمع نجم مستعر (سوبرنوفا) شافه الفلكي تيخو براهي سنة ١٥٧٢ وكان بيبان بالنهار.",
    factEn: "Cassiopeia runs through the heart of the Milky Way, so it is rich in star clusters and nebulae; it also hosted the brilliant supernova Tycho Brahe recorded in 1572, bright enough to be seen in daylight.",
  },
  {
    id: "orion",
    nameAr: "الجبار", nameEn: "Orion",
    stars: [
      S("Betelgeuse", "منكب الجوزاء", 5.919, 7.41, 0.5),
      S("Bellatrix", "بيلاتريكس", 5.418, 6.35, 1.6),
      S("Alnitak", "النطاق", 5.603, -1.94, 1.9),
      S("Alnilam", "النظام", 5.586, -1.20, 1.7),
      S("Mintaka", "المنطقة", 5.533, -0.30, 2.2),
      S("Saiph", "سيف الجبار", 5.796, -9.67, 2.1),
      S("Rigel", "رجل الجوزاء", 5.242, -8.20, 0.1),
    ],
    lines: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]],
    brightest: 6,
    season: "winter",
    seasonNoteAr: "ملك سماء الشتاء: يسيطر على ليالي ديسمبر ويناير وفبراير",
    seasonNoteEn: "The king of the winter sky: it rules the nights of December, January and February",
    storyAr: "الجبار هو الصياد العملاق أوريون اللي اتفاخر إنه هيقتل كل حيوان على الأرض، فبعتت له الأرض عقربًا صغيرًا لدغه وقتله. الآلهة حطّتهم على طرفي السما المتقابلين عشان ما يتقابلوش أبدًا: أول ما العقرب يطلع في الصيف، الجبار يهرب تحت الأفق — ولهذا عمرك ما هتشوفهم مع بعض في ليلة واحدة.",
    storyEn: "Orion is the giant hunter who boasted he would kill every animal on Earth, so the Earth sent a small scorpion whose sting killed him. The gods placed them at opposite ends of the sky so they can never meet: the moment the scorpion rises in summer, Orion flees below the horizon — which is why you will never see them together on the same night.",
    factAr: "«منكب الجوزاء» نجم أحمر عملاق فائق: لو حطيناه مكان الشمس لسطحه عدّى مدار المريخ. ونجوم الحزام الثلاثة (النطاق والنظام والمنطقة) لو مدّيت صفّهم لتحت لجهة الجنوب الشرقي هتوصل لألمع نجم في السما كلها: الشعرى اليمانية (سيريوس) — ولو مدّيته للجهة العكسية لفوق هتوصل للدبران في الثور.",
    factEn: "Betelgeuse is a red supergiant: put it where the Sun is and its surface would reach past the orbit of Mars. And if you follow the belt's three stars (Alnitak, Alnilam, Mintaka) down their line, you arrive at Sirius — the brightest star in the whole sky.",
  },
  {
    id: "taurus",
    nameAr: "الثور", nameEn: "Taurus",
    stars: [
      S("Aldebaran", "الدبران", 4.599, 16.51, 0.9),
      S("Gamma", "غاما الثور", 4.329, 15.63, 3.7),
      S("Delta", "دلتا الثور", 4.382, 17.54, 3.8),
      S("Epsilon (Ain)", "العين", 4.475, 19.18, 3.5),
      S("Elnath", "النطح", 5.438, 28.61, 1.7),
      S("Theta", "ثيتا الثور", 4.486, 15.87, 3.4),
      S("Zeta", "زيتا الثور", 5.627, 21.14, 3.0),
    ],
    lines: [[3, 2], [2, 1], [1, 0], [0, 5], [3, 4], [5, 6]],
    brightest: 0,
    season: "winter",
    seasonNoteAr: "من علامات الشتاء: يعلو في السما في ليالي ديسمبر ويناير",
    seasonNoteEn: "A sign of winter: it climbs high on December and January nights",
    storyAr: "الثور هو زيوس نفسه متنكرًا: اتحوّل لثور أبيض وديع عشان يخطف الأميرة أوروبا ويعدّي بيها البحر لجزيرة كريت — وعشان كده ما بيبانش في السما غير نصّه اللي قدام بس، كأنه لسه بيسبح في المية وباقيه تحت الموج.",
    storyEn: "The Bull is Zeus in disguise: he turned himself into a gentle white bull to carry Princess Europa across the sea to Crete — which is why only its front half shows in the sky, as if it were still swimming with the rest of it under the waves.",
    factAr: "اسم «الدبران» معناه «اللي بيمشي ورا»: لأنه بيتبع عنقود الثريا الشهير في رحلته عبر السما. وهو عين الثور البرتقالية في وجهه اللي على شكل حرف V (عنقود القلائص)، لكنه في الحقيقة أقرب لنا بكتير من العنقود: ٦٥ سنة ضوئية مقابل ١٥٠.",
    factEn: "Aldebaran's name means “the Follower”, because it trails the famous Pleiades cluster across the sky. It is the bull's orange eye in the V-shaped face (the Hyades cluster) — but in truth it is much closer to us than the cluster: 65 light-years against 150.",
  },
  {
    id: "gemini",
    nameAr: "التوأمان", nameEn: "Gemini",
    stars: [
      S("Castor", "رأس التوأم المقدم", 7.577, 31.89, 1.6),
      S("Pollux", "رأس التوأم المؤخر", 7.755, 28.03, 1.1),
      S("Mebsuta", "المبسوطة", 6.728, 25.13, 2.9),
      S("Tejat", "تيجات", 6.382, 22.51, 2.9),
      S("Alhena", "الهنعة", 6.628, 16.40, 1.9),
      S("Wasat", "الوسط", 7.333, 21.98, 3.5),
      S("Mekbuda", "مكبودا", 7.067, 20.57, 3.8),
    ],
    lines: [[0, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 4]],
    brightest: 1,
    season: "winter",
    seasonNoteAr: "يُرى في الشتاء وأوائل الربيع، ورأسا التوأمين جنب بعض لا يفترقان",
    seasonNoteEn: "Seen in winter and early spring, the twins' two heads side by side, never parted",
    storyAr: "كاستور وبولوكس أخوين توأم ما كانش حد يقدر يفرّقهم: واحد مات والتاني خالد. لما مات كاستور، بولوكس رفض يعيش للأبد من غير أخوه وطلب يشاركه خلوده، فزيوس رفعهم للسما مع بعض للأبد — ومن يومها وهم واقفين جنب بعض، رأسين وجسمين متوازيين لا يفترقان.",
    storyEn: "Castor and Pollux were twin brothers no one could separate: one mortal, one immortal. When Castor died, Pollux refused to live forever without him and asked to share his own immortality, so Zeus set them in the sky together for good — two heads and two parallel bodies, side by side ever since.",
    factAr: "مفاجأة: «رأس التوأم المؤخر» بولوكس ألمع في الحقيقة من «المقدم» كاستور رغم ترتيب الأسماء. وكاستور نفسه مش نجم واحد: بالتلسكوب بيبان إنه منظومة من ستة نجوم بتلف حول بعضها ومرتبطة بالجاذبية.",
    factEn: "A surprise: Pollux, the “second” twin's head, is actually brighter than Castor, the “first”, despite the naming order. And Castor is not one star at all: through a telescope it resolves into a system of six stars orbiting one another, bound by gravity.",
  },
  {
    id: "perseus",
    nameAr: "حامل رأس الغول", nameEn: "Perseus",
    stars: [
      S("Gamma", "غاما برشاوس", 3.079, 53.51, 2.9),
      S("Mirfak", "المرفق", 3.405, 49.86, 1.8),
      S("Delta", "دلتا برشاوس", 3.715, 47.79, 3.0),
      S("Epsilon", "إبسيلون برشاوس", 3.964, 40.01, 2.9),
      S("Algol", "رأس الغول", 3.136, 40.96, 2.1),
      S("Rho", "رو برشاوس", 3.089, 38.84, 3.4),
    ],
    lines: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5]],
    brightest: 1,
    season: "autumn",
    seasonNoteAr: "أحلى ما يُرى في ليالي الخريف وبداية الشتاء في الشمال الشرقي",
    seasonNoteEn: "Finest on autumn and early-winter evenings in the north-east",
    storyAr: "برشاوس هو البطل اللي قتل ميدوسا — الوحش اللي شعرها تعابين وكل اللي يبصّ في عينها يتحوّل لحجر — مستخدمًا درعًا مصقولًا كمراية عشان ما يبصّش لها مباشرة. وبعدها أنقذ الأميرة أندروميدا من وحش البحر. وفي الرسمة هو شايل رأس ميدوسا في إيده، وعينها الغمّازة هي نجم «رأس الغول».",
    storyEn: "Perseus is the hero who slew Medusa — the monster with snakes for hair whose gaze turned men to stone — using a polished shield as a mirror so he never looked at her directly, then rescued Princess Andromeda from a sea monster. In the picture he carries Medusa's head in his hand, and its winking eye is the star Algol.",
    factAr: "«رأس الغول» (ألغول) نجم غريب: كل يومين و٢٠ ساعة و٤٩ دقيقة بالضبط بيخفت نوره فجأة لنحو ١٠ ساعات وبعدين يرجع. السبب إنه نجمين بيلفوا حول بعض، والخافت منهم بيعدّي قدام اللامع وبيحجبه — فلكيو العرب لاحظوا غرابته من ألف سنة وسمّوه الغول.",
    factEn: "Algol, “the Ghoul's Head”, is a strange star: every 2 days, 20 hours and 49 minutes exactly, its light suddenly drops for about 10 hours, then returns. It is two stars orbiting each other, and the dimmer one passes in front of the brighter and eclipses it — Arab astronomers noticed its odd behaviour a thousand years ago and named it the Ghoul.",
  },
  {
    id: "leo",
    nameAr: "الأسد", nameEn: "Leo",
    stars: [
      S("Ras Elased", "رأس الأسد الشمالي", 9.761, 23.77, 2.8),
      S("Adhafera", "الضفيرة", 10.278, 23.42, 3.3),
      S("Algieba", "الجبهة", 10.332, 19.84, 2.1),
      S("Eta", "إيتا الأسد", 10.122, 16.77, 3.5),
      S("Regulus", "قلب الأسد", 10.139, 11.97, 1.4),
      S("Zosma", "زوسما", 11.235, 20.52, 2.6),
      S("Chertan", "الخراطان", 11.237, 15.43, 3.3),
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 4]],
    brightest: 4,
    season: "spring",
    seasonNoteAr: "ملك سماء الربيع: يسيطر على ليالي مارس وأبريل ومايو",
    seasonNoteEn: "The king of the spring sky: it rules the nights of March, April and May",
    storyAr: "الأسد النيمي وحش جلده ما كانش بيخترقه أي سلاح، وكان أول مهمة من مهمات هرقل الاثنتاشر المستحيلة: صارعه هرقل بإيديه العريانة وخنقه، وبعدين لبس جلده درعًا عمره ما اتقطع. ورأسه في السما مرسومة بعلامة استفهام معكوسة اسمها «المنجل».",
    storyEn: "The Nemean Lion's hide could be pierced by no weapon, and it was the first of Hercules' twelve impossible labours: he wrestled it with his bare hands and strangled it, then wore its skin as armour that never tore. Its head is drawn in the sky as a backwards question mark called “the Sickle”.",
    factAr: "«قلب الأسد» (ريغيولوس، أي الملك الصغير) قاعد تقريبًا على خط مسار الشمس والقمر والكواكب نفسه (دائرة البروج)، فالقمر بيعدّي قدامه وبيحجبه من وقت للتاني. وهو في الحقيقة منظومة من أربعة نجوم مش نجم واحد.",
    factEn: "Regulus, “the little king”, sits almost exactly on the ecliptic — the path of the sun, moon and planets — so the Moon regularly passes in front of it and covers it. And it is really a system of four stars, not one.",
  },
  {
    id: "scorpius",
    nameAr: "العقرب", nameEn: "Scorpius",
    stars: [
      S("Acrab", "العقرب", 16.090, -19.80, 2.6),
      S("Dschubba", "الجبهة", 16.005, -22.62, 2.3),
      S("Pi", "باي العقرب", 15.981, -26.11, 2.9),
      S("Sigma", "سيغما العقرب", 16.353, -25.59, 2.9),
      S("Antares", "قلب العقرب", 16.490, -26.43, 1.1),
      S("Tau", "تاو العقرب", 16.598, -28.22, 2.8),
      S("Epsilon", "إبسيلون العقرب", 16.836, -34.29, 2.3),
      S("Mu", "مو العقرب", 16.911, -38.05, 3.0),
      S("Zeta", "زيتا العقرب", 16.908, -42.36, 3.6),
      S("Eta", "إيتا العقرب", 17.202, -43.24, 3.3),
      S("Sargas", "سرجس", 17.621, -42.99, 1.9),
      S("Iota", "أيوتا العقرب", 17.793, -40.13, 3.0),
      S("Kappa", "كابا العقرب", 17.708, -39.02, 2.4),
      S("Shaula", "الشولة", 17.560, -37.10, 1.6),
      S("Lesath", "اللسعة", 17.512, -37.30, 2.7),
    ],
    lines: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14]],
    brightest: 4,
    season: "summer",
    seasonNoteAr: "ملك سماء الصيف: يزحف فوق الأفق الجنوبي في ليالي يونيو ويوليو وأغسطس",
    seasonNoteEn: "The king of the summer sky: it crawls over the southern horizon on June, July and August nights",
    storyAr: "ده هو العقرب الصغير اللي لدغ الصياد المتفاخر الجبار وقتله، فكافأته الآلهة بمكان في السما — وحطّت الجبار على الطرف المقابل بالضبط، فالعقرب بتاع الصيف والجبار بتاع الشتاء، وكل واحد فيهم بيغيب قبل ما التاني يطلع. ذيله المعقوف ولسعته المرفوعة بيخلوه أكثر كوكبة شبهًا باسمها في السما كلها.",
    storyEn: "This is the little scorpion that stung the boasting hunter Orion and killed him, so the gods rewarded it with a place in the sky — and set Orion at exactly the opposite end: the scorpion owns the summer, Orion the winter, and each sets before the other rises. Its curving tail and raised sting make it the constellation that most looks like its name in the whole sky.",
    factAr: "«قلب العقرب» (أنتاريس، أي منافس المريخ) عملاق أحمر فائق عرضه نحو ٧٠٠ مرة قدّ الشمس: لو مكانه مكانها لابتلع عطارد والزهرة والأرض والمريخ. ونجما اللسعة في آخر الذيل اسمهم «الشولة» و«اللسعة» — حيث يقعد السم.",
    factEn: "Antares, “the rival of Mars”, is a red supergiant about 700 times wider than the Sun: in the Sun's place it would swallow Mercury, Venus, Earth and Mars. The two sting stars at the tail's tip are Shaula and Lesath — where the poison sits.",
  },
  {
    id: "lyra",
    nameAr: "القيثارة", nameEn: "Lyra",
    stars: [
      S("Vega", "النسر الواقع", 18.616, 38.78, 0.0),
      S("Epsilon", "إبسيلون القيثارة", 18.745, 39.67, 3.9),
      S("Zeta", "زيتا القيثارة", 18.742, 37.61, 4.3),
      S("Sheliak", "الشلياق", 18.834, 33.36, 3.5),
      S("Sulafat", "السلحفاة", 18.982, 32.69, 3.2),
      S("Delta", "دلتا القيثارة", 18.908, 36.90, 4.3),
    ],
    lines: [[0, 1], [0, 2], [2, 5], [5, 4], [4, 3], [3, 2]],
    brightest: 0,
    season: "summer",
    seasonNoteAr: "من نجوم الصيف الأولى: تعلو فوق الرأس تقريبًا في ليالي أغسطس",
    seasonNoteEn: "One of summer's first stars: it passes almost overhead on August nights",
    storyAr: "القيثارة هي آلة أورفيوس الموسيقية، الشاعر اللي كانت موسيقاه بتسحر الحجر والأنهار وحتى آلهة العالم السفلي فسمحوا له يرجع بحبيبته من الموت. لما مات أورفيوس، الآلهة علّقت قيثارته في السما وحطّت ألمع جوهرة فيها على طرفها: النسر الواقع.",
    storyEn: "The Lyre is the instrument of Orpheus, the poet whose music charmed stones, rivers and even the gods of the underworld, who let him lead his beloved back from death. When Orpheus died, the gods hung his lyre in the sky and set its brightest jewel at its corner: Vega.",
    factAr: "النسر الواقع كان هو النجم القطبي قبل نحو ١٢٬٠٠٠ سنة، وهيبقى النجم القطبي تاني بعد نحو ١٣٬٠٠٠ سنة، لأن محور الأرض بيلف ببطء زي النحلة (حركة بدارية) وبيغيّر النجم اللي بيشاور عليه كل آلاف السنين.",
    factEn: "Vega was the Pole Star about 12,000 years ago, and will be again in about 13,000 years, because the Earth's axis slowly spins like a top (precession) and changes the star it points at every few thousand years.",
  },
  {
    id: "cygnus",
    nameAr: "الدجاجة", nameEn: "Cygnus",
    stars: [
      S("Deneb", "ذنب الدجاجة", 20.690, 45.28, 1.3),
      S("Sadr", "صدر الدجاجة", 20.370, 40.26, 2.2),
      S("Albireo", "منقار الدجاجة", 19.512, 27.96, 3.1),
      S("Fawaris", "الفوارس", 19.749, 45.13, 2.9),
      S("Gienah", "الجناح", 20.770, 33.97, 2.5),
    ],
    lines: [[0, 1], [1, 2], [3, 1], [1, 4]],
    brightest: 0,
    season: "summer",
    seasonNoteAr: "تسبح على طول درب التبانة في ليالي الصيف وأوائل الخريف",
    seasonNoteEn: "It swims along the Milky Way on summer and early-autumn nights",
    storyAr: "الدجاجة (البجعة) طايرة على طول نهر درب التبانة اللبني: في الحكاية اليونانية زيوس نفسه اتحوّل لبجعة، والعرب كمان شافوا طائرًا في نفس النجوم. وبجناحيها المفرودين وجسمها الطويل بترسم صليبًا عظيمًا في السما، وعشان كده ليها اسم تاني مشهور: «الصليب الشمالي».",
    storyEn: "The Swan flies along the milky river of the Milky Way: in the Greek tale Zeus himself took a swan's shape, and Arab astronomers also saw a bird in these same stars. With its outstretched wings and long body it draws a great cross in the sky, earning its other famous name: “the Northern Cross”.",
    factAr: "«ذنب الدجاجة» (دنيب) من أضخم النجوم المعروفة نورًا: بيبثّ نورًا قدّ الشمس نحو ٢٠٠ ألف مرة، وعشان كده لسه لامع وهو على بُعد نحو ٢٬٦٠٠ سنة ضوئية. ونجم المنقار «ألبيريو» نجم مزدوج مشهور: واحد ذهبي وواحد أزرق.",
    factEn: "Deneb is one of the most luminous stars known: it pours out roughly 200,000 times the Sun's light, which is why it still shines brightly from about 2,600 light-years away. And the beak star, Albireo, is a famous double: one gold, one blue.",
  },
  {
    id: "aquila",
    nameAr: "العقاب", nameEn: "Aquila",
    stars: [
      S("Altair", "النسر الطائر", 19.846, 8.87, 0.8),
      S("Tarazed", "تارازد", 19.770, 10.61, 2.7),
      S("Alshain", "الشاهين", 19.921, 6.41, 3.7),
      S("Delta", "دلتا العقاب", 19.424, 3.11, 3.4),
      S("Zeta", "زيتا العقاب", 19.090, 13.86, 3.0),
      S("Theta", "ثيتا العقاب", 20.193, -0.82, 3.2),
      S("Lambda", "لامبدا العقاب", 19.106, -4.89, 3.4),
    ],
    lines: [[1, 0], [0, 2], [0, 3], [3, 4], [0, 5], [5, 6]],
    brightest: 0,
    season: "summer",
    seasonNoteAr: "من علامات الصيف: النسر الطائر يعبر السما في ليالي يوليو وأغسطس وسبتمبر",
    seasonNoteEn: "A sign of summer: the Flying Eagle crosses the sky on July, August and September nights",
    storyAr: "العقاب هو نسر زيوس حامل صواعقه، بينقضّ عبر سماء الصيف. ونجمه «النسر الطائر» بطل حكاية آسيوية حزينة: هو الراعي اللي بيقابله حبيبته النسّاجة (النسر الواقع) مرة واحدة في السنة على جسر فوق نهر درب التبانة — ولهذا النجمان على ضفتي النهر اللبني فعلًا.",
    storyEn: "Aquila is Zeus's eagle, bearer of his thunderbolts, swooping across the summer sky. Its star Altair is the hero of a sad Asian tale: the cowherd who meets his beloved, the weaver (Vega), only once a year on a bridge over the Milky Way river — and indeed the two stars stand on opposite banks of that milky river.",
    factAr: "النسر الطائر بيلف حول نفسه بسرعة مرعبة: دورة كاملة في نحو ٩ ساعات (الأرض بتاخد ٢٤)، فانتفخ من عند خط استوائه وبقى أعرض من عرضه بين قطبيه. وهو ركن من أركان «مثلث الصيف» الثلاثة مع النسر الواقع وذنب الدجاجة.",
    factEn: "Altair spins at a frightening speed: one full turn in about 9 hours (the Earth takes 24), so it has bulged at its equator and is wider across than pole to pole. With Vega and Deneb it forms the three corners of the Summer Triangle.",
  },
];

const CON_BY_ID = new Map(CONSTELLATIONS.map((c) => [c.id, c]));

const SEASON_LABEL: Record<SeasonId, { ar: string; en: string }> = {
  winter: { ar: "الشتاء", en: "Winter" },
  spring: { ar: "الربيع", en: "Spring" },
  summer: { ar: "الصيف", en: "Summer" },
  autumn: { ar: "الخريف", en: "Autumn" },
  allyear: { ar: "طوال السنة", en: "All year" },
};

// ------------------------------------------------------------------
// Chart geometry. Sky orientation: north up, east to the left —
// RA increases leftwards, and RA spans are compressed by
// cos(mean declination) exactly as on printed star atlases, so
// the drawn shapes are the true sky shapes.
// ------------------------------------------------------------------
interface Pt { x: number; y: number }

function projectLinear(items: { ra: number; dec: number }[], w: number, h: number, pad: number): Pt[] {
  const ras = items.map((s) => s.ra);
  const decs = items.map((s) => s.dec);
  const raMin = Math.min(...ras), raMax = Math.max(...ras);
  const decMin = Math.min(...decs), decMax = Math.max(...decs);
  const midDec = ((decMin + decMax) / 2) * (Math.PI / 180);
  const kx = Math.max(0.25, Math.cos(midDec)) * 15;
  const spanX = Math.max(1, (raMax - raMin) * kx);
  const spanY = Math.max(1, decMax - decMin);
  const scale = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
  const offX = (w - spanX * scale) / 2;
  const offY = (h - spanY * scale) / 2;
  return items.map((s) => ({
    x: offX + (raMax - s.ra) * kx * scale,
    y: offY + (decMax - s.dec) * scale,
  }));
}

function projectPolar(items: { ra: number; dec: number }[], w: number, h: number, pad: number): Pt[] {
  const maxR = Math.max(...items.map((s) => 90 - s.dec), 1);
  const scale = (Math.min(w, h) / 2 - pad) / maxR;
  const cx = w / 2, cy = h / 2;
  return items.map((s) => {
    const r = (90 - s.dec) * scale;
    const th = s.ra * 15 * (Math.PI / 180);
    return { x: cx + r * Math.sin(th), y: cy - r * Math.cos(th) };
  });
}

const starR = (mag: number) => Math.max(0.85, 2.5 - mag * 0.42);

// ------------------------------------------------------------------
// One constellation's chart (atlas view, with lines & labels).
// ------------------------------------------------------------------
function ConstellationChart({ c, lang, showLabels, highlight, onPickStar }: {
  c: ConstellationDef;
  lang: Lang;
  showLabels: boolean;
  highlight: number | null;
  onPickStar: (idx: number) => void;
}) {
  const W = 100, H = 78;
  const pts = useMemo(() => projectLinear(c.stars, W, H, 9), [c]);
  // Greedy label placement: each star's name tries right-top,
  // left-top, below, then above, and takes the first spot that
  // keeps clear of the labels already placed and of every other
  // star — so tight groups (Orion's belt, the scorpion's head)
  // stay readable instead of stacking into one smudge.
  const labels = useMemo(() => {
    const placed: Pt[] = [];
    return pts.map((p, i) => {
      const cands: { x: number; y: number; anchor: "start" | "end" | "middle" }[] = [
        { x: p.x + 2.2, y: p.y - 1.8, anchor: "start" },
        { x: p.x - 2.2, y: p.y - 1.8, anchor: "end" },
        { x: p.x, y: p.y + 4.8, anchor: "middle" },
        { x: p.x, y: p.y - 3.6, anchor: "middle" },
      ];
      const clear = (q: Pt) =>
        placed.every((o) => Math.hypot(o.x - q.x, o.y - q.y) >= 6) &&
        pts.every((o, j) => j === i || Math.hypot(o.x - q.x, o.y - q.y) >= 3.6);
      const chosen = cands.find((cd) => clear(cd)) ?? cands[0]!;
      placed.push({ x: chosen.x, y: chosen.y });
      return chosen;
    });
  }, [pts]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
      aria-label={L(lang, c.nameAr, c.nameEn)}
      style={{ background: "linear-gradient(180deg,#0b1026,#131c3f)", borderRadius: 16 }}>
      {c.lines.map(([a, b], i) => (
        <line key={i} x1={pts[a]?.x} y1={pts[a]?.y} x2={pts[b]?.x} y2={pts[b]?.y}
          stroke="#7d8fc9" strokeWidth={0.45} strokeLinecap="round" opacity={0.85} />
      ))}
      {c.stars.map((s, i) => (
        <g key={i}>
          <circle cx={pts[i]?.x} cy={pts[i]?.y} r={5} fill="transparent"
            onClick={() => onPickStar(i)} style={{ cursor: "pointer" }}>
            <title>{L(lang, s.nameAr, s.nameEn)}</title>
          </circle>
          {highlight === i && (
            <circle cx={pts[i]?.x} cy={pts[i]?.y} r={4.6} fill="none" stroke="var(--gold)" strokeWidth={0.7} />
          )}
          <circle cx={pts[i]?.x} cy={pts[i]?.y} r={starR(s.mag)}
            fill={i === c.brightest ? "#ffd97a" : "#eef2ff"} pointerEvents="none" />
          {showLabels && labels[i] && (
            <text x={labels[i]!.x} y={labels[i]!.y}
              fontSize={3.1} fill="#c6cfef" pointerEvents="none"
              textAnchor={labels[i]!.anchor}>
              {L(lang, s.nameAr, s.nameEn)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

// ------------------------------------------------------------------
// Find-the-star panels. Each panel draws its constellations'
// stars as bare points — no lines, no labels — from the same
// real coordinates; the polar panel uses the polar projection
// around Polaris. A task asks for one star, or for any star of
// one constellation; a wrong tap names what was tapped.
// ------------------------------------------------------------------
interface PanelStar { key: string; cId: string; idx: number; ra: number; dec: number; mag: number }
interface FindTask {
  id: string; panel: string;
  kind: "star" | "constellation";
  cId: string; idx?: number;
  promptAr: string; promptEn: string;
}
interface PanelDef {
  id: string; titleAr: string; titleEn: string;
  proj: "linear" | "polar"; cons: string[]; h: number;
}

const PANELS: PanelDef[] = [
  { id: "polar", titleAr: "سما القطب الشمالي", titleEn: "The Polar Sky", proj: "polar", cons: ["ursa-minor", "ursa-major", "cassiopeia"], h: 96 },
  { id: "winter", titleAr: "سما الشتاء", titleEn: "The Winter Sky", proj: "linear", cons: ["orion", "taurus", "gemini"], h: 74 },
  { id: "scorpion", titleAr: "العقرب في الجنوب", titleEn: "The Scorpion in the South", proj: "linear", cons: ["scorpius"], h: 92 },
  { id: "triangle", titleAr: "سما مثلث الصيف", titleEn: "The Summer Triangle Sky", proj: "linear", cons: ["lyra", "cygnus", "aquila"], h: 88 },
];

const TASKS: FindTask[] = [
  { id: "t-polaris", panel: "polar", kind: "star", cId: "ursa-minor", idx: 0, promptAr: "اعثر على النجم القطبي — النجم الثابت في قلب السما", promptEn: "Find the Pole Star — the still star at the sky's very centre" },
  { id: "t-dipper", panel: "polar", kind: "constellation", cId: "ursa-major", promptAr: "اعثر على أي نجم من الدب الأكبر (المغرفة الكبيرة)", promptEn: "Find any star of Ursa Major (the Big Dipper)" },
  { id: "t-cass", panel: "polar", kind: "constellation", cId: "cassiopeia", promptAr: "اعثر على أي نجم من ذات الكرسي (حرف W)", promptEn: "Find any star of Cassiopeia (the letter W)" },
  { id: "t-orion", panel: "winter", kind: "constellation", cId: "orion", promptAr: "اعثر على أي نجم من الجبار", promptEn: "Find any star of Orion" },
  { id: "t-betelgeuse", panel: "winter", kind: "star", cId: "orion", idx: 0, promptAr: "اعثر على «منكب الجوزاء» — كتف الجبار اللامع", promptEn: "Find Betelgeuse — Orion's bright shoulder" },
  { id: "t-aldebaran", panel: "winter", kind: "star", cId: "taurus", idx: 0, promptAr: "اعثر على «الدبران» — عين الثور البرتقالية", promptEn: "Find Aldebaran — the Bull's orange eye" },
  { id: "t-scorp", panel: "scorpion", kind: "constellation", cId: "scorpius", promptAr: "اعثر على أي نجم من العقرب", promptEn: "Find any star of Scorpius" },
  { id: "t-antares", panel: "scorpion", kind: "star", cId: "scorpius", idx: 4, promptAr: "اعثر على «قلب العقرب» — النجم الأحمر في صدره", promptEn: "Find Antares — the red star in the Scorpion's chest" },
  { id: "t-vega", panel: "triangle", kind: "star", cId: "lyra", idx: 0, promptAr: "اعثر على «النسر الواقع» — ألمع نجوم القيثارة", promptEn: "Find Vega — the Lyre's brightest star" },
  { id: "t-altair", panel: "triangle", kind: "star", cId: "aquila", idx: 0, promptAr: "اعثر على «النسر الطائر» — قلب العقاب", promptEn: "Find Altair — the heart of the Eagle" },
  { id: "t-cygnus", panel: "triangle", kind: "constellation", cId: "cygnus", promptAr: "اعثر على أي نجم من الدجاجة (الصليب الشمالي)", promptEn: "Find any star of Cygnus (the Northern Cross)" },
];

function panelStars(panel: PanelDef): PanelStar[] {
  const out: PanelStar[] = [];
  for (const cId of panel.cons) {
    const c = CON_BY_ID.get(cId);
    if (!c) continue;
    c.stars.forEach((s, idx) => out.push({ key: `${cId}:${idx}`, cId, idx, ra: s.ra, dec: s.dec, mag: s.mag }));
  }
  return out;
}

function FindStation({ lang, found, onFound }: {
  lang: Lang;
  found: string[];
  onFound: (taskId: string) => void;
}) {
  const [panelId, setPanelId] = useState("polar");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastHit, setLastHit] = useState<string | null>(null);
  const panel = PANELS.find((p) => p.id === panelId) ?? PANELS[0]!;
  const stars = useMemo(() => panelStars(panel), [panel]);
  const pts = useMemo(
    () => (panel.proj === "polar" ? projectPolar(stars, 100, panel.h, 7) : projectLinear(stars, 100, panel.h, 7)),
    [stars, panel],
  );
  const panelTasks = TASKS.filter((tk) => tk.panel === panel.id);
  const current = panelTasks.find((tk) => !found.includes(tk.id)) ?? null;
  const panelDone = current === null;

  const pick = (ps: PanelStar) => {
    setLastHit(ps.key);
    if (!current) return;
    const c = CON_BY_ID.get(ps.cId);
    const star = c?.stars[ps.idx];
    const hit = current.kind === "star"
      ? ps.cId === current.cId && ps.idx === current.idx
      : ps.cId === current.cId;
    if (hit) {
      onFound(current.id);
      setMsg({
        ok: true,
        text: current.kind === "star"
          ? L(lang, `أحسنت! ده «${star ? L(lang, star.nameAr, star.nameEn) : ""}» فعلًا.`, `Well done! That really is ${star ? L(lang, star.nameAr, star.nameEn) : ""}.`)
          : L(lang, `صح! ده نجم من «${c ? L(lang, c.nameAr, c.nameEn) : ""}».`, `Correct! That is a star of ${c ? L(lang, c.nameAr, c.nameEn) : ""}.`),
      });
    } else {
      setMsg({
        ok: false,
        text: L(lang,
          `ده «${star ? L(lang, star.nameAr, star.nameEn) : ""}» من كوكبة «${c ? L(lang, c.nameAr, c.nameEn) : ""}» — مش هو المطلوب. بصّ على الشكل كويس وجرّب تاني.`,
          `That is ${star ? L(lang, star.nameAr, star.nameEn) : ""}, of ${c ? L(lang, c.nameAr, c.nameEn) : ""} — not the one asked for. Study the shapes and try again.`),
      });
    }
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Target className="h-5 w-5 text-accent" />
        {L(lang, "تحدي: اعثر على النجم", "Challenge: Find the Star")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "هنا النجوم من غير خطوط ولا أسماء — زي السما الحقيقية بالضبط. اقرأ المطلوب واضغط النجم الصحيح؛ والغلط هيعلّمك: هيقولك ضغطت على أي نجم ومن أي كوكبة. خلّص مهام اللوحة وهتترسم أشكالها مكافأة لك.",
          "Here the stars come with no lines and no labels — exactly like the real sky. Read the task and tap the right star; a wrong tap teaches you: it names the star you tapped and its constellation. Finish a panel's tasks and its shapes are drawn in as your reward.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label={L(lang, "لوحات السما", "Sky panels")}>
        {PANELS.map((p) => {
          const doneCount = TASKS.filter((tk) => tk.panel === p.id && found.includes(tk.id)).length;
          const total = TASKS.filter((tk) => tk.panel === p.id).length;
          const active = p.id === panelId;
          return (
            <button key={p.id} type="button" role="tab" aria-selected={active}
              onClick={() => { setPanelId(p.id); setMsg(null); setLastHit(null); }}
              className="flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 font-display text-sm font-bold"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, p.titleAr, p.titleEn)}
              <span className="text-xs text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, total)}</span>
              {doneCount === total && <Check className="h-4 w-4" style={{ color: "var(--good)" }} />}
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-2xl px-3 py-2.5" style={{ background: "var(--gold-soft)" }} role="status">
        {panelDone ? (
          <p className="flex items-center gap-1.5 font-display text-sm font-bold" style={{ color: "var(--gold)" }}>
            <Sparkles className="h-4 w-4 shrink-0" />
            {L(lang, "خلّصت لوحة «" + L(lang, panel.titleAr, panel.titleEn) + "» كلها — الأشكال اترسمت! جرّب لوحة تانية.", "You finished the whole “" + L(lang, panel.titleAr, panel.titleEn) + "” panel — the shapes are drawn in! Try another panel.")}
          </p>
        ) : (
          <p className="font-display text-sm font-bold text-ink">
            <span className="text-dim">{L(lang, "المطلوب: ", "Task: ")}</span>
            {current ? L(lang, current.promptAr, current.promptEn) : ""}
          </p>
        )}
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl">
        <svg viewBox={`0 0 100 ${panel.h}`} className="w-full" role="img"
          aria-label={L(lang, panel.titleAr, panel.titleEn)}
          style={{ background: "linear-gradient(180deg,#0b1026,#131c3f)" }}>
          {panelDone && panel.cons.map((cId) => {
            const c = CON_BY_ID.get(cId);
            if (!c) return null;
            return c.lines.map(([a, b], i) => {
              const ia = stars.findIndex((s) => s.cId === cId && s.idx === a);
              const ib = stars.findIndex((s) => s.cId === cId && s.idx === b);
              if (ia < 0 || ib < 0) return null;
              return <line key={`${cId}-${i}`} x1={pts[ia]?.x} y1={pts[ia]?.y} x2={pts[ib]?.x} y2={pts[ib]?.y}
                stroke="#7d8fc9" strokeWidth={0.4} strokeLinecap="round" opacity={0.8} />;
            });
          })}
          {stars.map((ps, i) => (
            <g key={ps.key}>
              <circle cx={pts[i]?.x} cy={pts[i]?.y} r={4.6} fill="transparent"
                onClick={() => pick(ps)} style={{ cursor: "pointer" }}>
                <title>{L(lang, "نجم", "A star")}</title>
              </circle>
              {lastHit === ps.key && (
                <circle cx={pts[i]?.x} cy={pts[i]?.y} r={4.2} fill="none"
                  stroke={msg?.ok ? "var(--good)" : "var(--bad)"} strokeWidth={0.7} pointerEvents="none" />
              )}
              <circle cx={pts[i]?.x} cy={pts[i]?.y} r={starR(ps.mag)} fill="#eef2ff" pointerEvents="none" />
            </g>
          ))}
          {panel.proj === "polar" && (
            <text x={50} y={panel.h / 2 - 4.6} fontSize={3} fill="#8fa1d9" textAnchor="middle" pointerEvents="none">
              {L(lang, "القطب", "Pole")}
            </text>
          )}
        </svg>
      </div>

      {msg && (
        <p className="pop-in mt-2.5 text-sm font-bold leading-relaxed" role="status"
          style={{ color: msg.ok ? "var(--good)" : "var(--bad)" }}>
          {msg.text}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-1.5">
        {panelTasks.map((tk) => {
          const done = found.includes(tk.id);
          const isCurrent = current?.id === tk.id;
          return (
            <p key={tk.id} className="flex items-center gap-2 text-sm"
              style={{ color: done ? "var(--good)" : isCurrent ? "var(--text)" : "var(--dim)" }}>
              {done
                ? <Check className="h-4 w-4 shrink-0" />
                : <Star className="h-4 w-4 shrink-0" />}
              <span className={isCurrent ? "font-bold" : ""}>{L(lang, tk.promptAr, tk.promptEn)}</span>
            </p>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Seasons station — who rules each season's evening sky.
// ------------------------------------------------------------------
const SEASON_PANELS: {
  id: SeasonId; icon: typeof Sun; monthsAr: string; monthsEn: string;
  cons: string[]; noteAr: string; noteEn: string;
}[] = [
  {
    id: "winter", icon: Snowflake, monthsAr: "ديسمبر – فبراير", monthsEn: "December – February",
    cons: ["orion", "taurus", "gemini", "perseus"],
    noteAr: "ليالي الشتاء أطول ليالي السنة، وسما مصر صافية أغلبها — وده موسم ألمع نجوم السنة كلها: الجبار بوسطه الثور والتوأمان، وفي أول الليل برشاوس لسه عالي في الشمال الشرقي.",
    noteEn: "Winter nights are the year's longest, and Egypt's sky is clear for most of them — this is the season of the year's brightest stars: Orion flanked by Taurus and Gemini, with Perseus still high in the north-east in the early evening.",
  },
  {
    id: "spring", icon: Flower2, monthsAr: "مارس – مايو", monthsEn: "March – May",
    cons: ["leo", "ursa-major", "gemini"],
    noteAr: "في الربيع الأسد بيحكم السما من وسطها، والدب الأكبر بيبقى في أعلى نقطة له فوق الشمال — أحسن وقت في السنة تشوف فيه المغرفة كاملة. والتوأمان بيودّعوا في الغرب في أول الليل.",
    noteEn: "In spring the Lion rules from the middle of the sky, and the Great Bear reaches its highest point over the north — the best time of year to see the whole Dipper. The Twins take their leave in the west in the early evening.",
  },
  {
    id: "summer", icon: Sun, monthsAr: "يونيو – أغسطس", monthsEn: "June – August",
    cons: ["scorpius", "lyra", "cygnus", "aquila"],
    noteAr: "الصيف هو موسم درب التبانة ومثلث الصيف (النسر الواقع وذنب الدجاجة والنسر الطائر)، والعقرب بيزحف بقلبه الأحمر فوق الجنوب. لياليه قصيرة لكنها أغنى ليالي السنة بالنجوم.",
    noteEn: "Summer is the season of the Milky Way and the Summer Triangle (Vega, Deneb and Altair), with the Scorpion crawling, red heart and all, over the south. Its nights are short but the richest in stars of the whole year.",
  },
  {
    id: "autumn", icon: Leaf, monthsAr: "سبتمبر – نوفمبر", monthsEn: "September – November",
    cons: ["cassiopeia", "perseus", "cygnus", "aquila"],
    noteAr: "في الخريف ذات الكرسي بتبقى في أعلى مكان لها في الشمال الشرقي وورائها برشاوس طالع، ونجوم مثلث الصيف لسه موجودة في أول الليل بتودّع ناحية الغرب.",
    noteEn: "In autumn Cassiopeia rides at her highest in the north-east with Perseus rising behind her, while the Summer Triangle's stars are still there in the early evening, saying goodbye toward the west.",
  },
];

function SeasonsStation({ lang, seen, onSeen, onOpenCons }: {
  lang: Lang;
  seen: string[];
  onSeen: (id: string) => void;
  onOpenCons: (id: string) => void;
}) {
  const [seasonId, setSeasonId] = useState<SeasonId>("winter");
  const panel = SEASON_PANELS.find((p) => p.id === seasonId) ?? SEASON_PANELS[0]!;
  const Icon = panel.icon;
  const seenRef = useMemo(() => ({ current: "" }), []);
  useEffect(() => {
    if (seenRef.current !== panel.id) {
      seenRef.current = panel.id;
      onSeen(panel.id);
    }
  }, [panel.id, onSeen, seenRef]);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Compass className="h-5 w-5 text-accent" />
        {L(lang, "كوكبات الفصول — مين بيظهر إمتى؟", "Season Constellations — Who Appears When?")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "الأرض بتلف حول الشمس، فجهة الليل منها بتواجه نجومًا مختلفة كل كام شهر — عشان كده طاقم السما بيتبدّل مع الفصول. اللي حوالين القطب الشمالي بس (الدب الأصغر ونجمه القطبي، وذات الكرسي والدب الأكبر أغلب السنة) ما بيغيبوش أبدًا عن سماء مصر.",
          "As the Earth orbits the sun, its night side faces different stars every few months — that is why the sky's cast changes with the seasons. Only the stars around the north pole (Ursa Minor and its Pole Star, Cassiopeia, and Ursa Major for most of the year) never set from Egypt's sky.")}
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {SEASON_PANELS.map((p) => {
          const PIcon = p.icon;
          const active = p.id === seasonId;
          const wasSeen = seen.includes(p.id);
          return (
            <button key={p.id} type="button" onClick={() => setSeasonId(p.id)} aria-pressed={active}
              className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-1.5 font-display text-sm font-bold"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              <PIcon className="h-5 w-5 text-accent" />
              {L(lang, SEASON_LABEL[p.id].ar, SEASON_LABEL[p.id].en)}
              {wasSeen && <Check className="h-3.5 w-3.5" style={{ color: "var(--good)" }} />}
            </button>
          );
        })}
      </div>
      <div key={panel.id} className="pop-in mt-3">
        <p className="flex items-center gap-1.5 text-sm font-bold text-dim">
          <Icon className="h-4 w-4 text-accent" />
          {L(lang, panel.monthsAr, panel.monthsEn)}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, panel.noteAr, panel.noteEn)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {panel.cons.map((cId) => {
            const c = CON_BY_ID.get(cId);
            if (!c) return null;
            return (
              <button key={cId} type="button" onClick={() => onOpenCons(cId)}
                className="flex min-h-10 items-center gap-1.5 rounded-full border-2 border-line bg-bg px-3 py-1.5 font-display text-sm font-bold text-ink">
                <Star className="h-4 w-4 text-accent" />
                {L(lang, c.nameAr, c.nameEn)}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 1 — the atlas.
// ------------------------------------------------------------------
function AtlasStation({ lang, selectedId, onSelect, viewed }: {
  lang: Lang;
  selectedId: string;
  onSelect: (id: string) => void;
  viewed: string[];
}) {
  const [showLabels, setShowLabels] = useState(true);
  const [hotStar, setHotStar] = useState<number | null>(null);
  const c = CON_BY_ID.get(selectedId) ?? CONSTELLATIONS[0]!;
  const bright = c.stars[c.brightest];
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Eye className="h-5 w-5 text-accent" />
        {L(lang, "أطلس الكوكبات", "The Constellation Atlas")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, viewed.length)}/{fmtNum(lang, CONSTELLATIONS.length)}
        </span>
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "١٢ كوكبة مشهورة مرسومة من إحداثيات نجومها الحقيقية (المطلع المستقيم والميل)، باتجاه السما الحقيقي: الشمال لفوق والشرق لليسار — فالشكل اللي هنا هو الشكل اللي هتلاقيه بعينك بره. حجم كل نجم على قدّ لمعانه الحقيقي، واضغط أي نجم عشان تتعرف عليه.",
          "Twelve famous constellations drawn from their stars' real coordinates (right ascension and declination), in true sky orientation — north up, east to the left — so the shape here is the shape your eyes will find outside. Each star's disc matches its real brightness, and tapping any star identifies it.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {CONSTELLATIONS.map((cc) => {
          const active = cc.id === c.id;
          const seenIt = viewed.includes(cc.id);
          return (
            <button key={cc.id} type="button" aria-pressed={active}
              onClick={() => { onSelect(cc.id); setHotStar(null); }}
              className="flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 font-display text-sm font-bold"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, cc.nameAr, cc.nameEn)}
              {seenIt && <Check className="h-4 w-4" style={{ color: "var(--good)" }} />}
            </button>
          );
        })}
      </div>

      <div key={c.id} className="pop-in mt-3">
        <div className="overflow-hidden rounded-2xl border border-line">
          <ConstellationChart c={c} lang={lang} showLabels={showLabels} highlight={hotStar}
            onPickStar={(i) => setHotStar(i)} />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 font-display text-base font-bold text-ink">
            {L(lang, c.nameAr, c.nameEn)}
            {lang === "ar" && <span className="ms-2 text-sm font-bold text-dim">{c.nameEn}</span>}
          </p>
          <button type="button" onClick={() => setShowLabels((v) => !v)} aria-pressed={showLabels}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-line bg-bg px-3 py-1.5 font-display text-sm font-bold text-ink">
            <Eye className="h-4 w-4 text-accent" />
            {showLabels ? L(lang, "إخفاء الأسماء", "Hide names") : L(lang, "إظهار الأسماء", "Show names")}
          </button>
        </div>

        {hotStar !== null && c.stars[hotStar] && (
          <p className="pop-in mt-2 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" role="status"
            style={{ background: "var(--accent-soft)", color: "var(--text)" }}>
            {L(lang, `«${c.stars[hotStar]!.nameAr}» (${c.stars[hotStar]!.nameEn}) — القدر الظاهري ${fmtNum(lang, c.stars[hotStar]!.mag)}`,
              `${c.stars[hotStar]!.nameEn} — apparent magnitude ${c.stars[hotStar]!.mag}`)}
            {hotStar === c.brightest ? L(lang, " · ألمع نجوم الكوكبة", " · the constellation's brightest star") : ""}
          </p>
        )}

        <dl className="mt-3 grid gap-2 text-sm leading-relaxed">
          <div className="rounded-2xl border border-line bg-bg px-3 py-2.5">
            <dt className="flex items-center gap-1.5 font-display font-bold text-ink">
              <Sparkles className="h-4 w-4 text-accent" />
              {L(lang, "ألمع نجم", "Brightest star")}
            </dt>
            <dd className="mt-0.5 text-dim">
              {bright ? L(lang, `«${bright.nameAr}» (${bright.nameEn}) — قدره الظاهري ${fmtNum(lang, bright.mag)}`, `${bright.nameEn} — apparent magnitude ${bright.mag}`) : ""}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-3 py-2.5">
            <dt className="flex items-center gap-1.5 font-display font-bold text-ink">
              <Navigation className="h-4 w-4 text-accent" />
              {L(lang, "أحسن وقت للمشاهدة من مصر", "Best time to watch from Egypt")}
            </dt>
            <dd className="mt-0.5 text-dim">
              {L(lang, SEASON_LABEL[c.season].ar, SEASON_LABEL[c.season].en)} — {L(lang, c.seasonNoteAr, c.seasonNoteEn)}
            </dd>
          </div>
          <div className="rounded-2xl border border-line bg-bg px-3 py-2.5">
            <dt className="flex items-center gap-1.5 font-display font-bold text-ink">
              <BookOpen className="h-4 w-4 text-accent" />
              {L(lang, "الحكاية", "The story")}
            </dt>
            <dd className="mt-0.5 text-ink">{L(lang, c.storyAr, c.storyEn)}</dd>
          </div>
          <div className="rounded-2xl px-3 py-2.5" style={{ background: "var(--gold-soft)" }}>
            <dt className="flex items-center gap-1.5 font-display font-bold" style={{ color: "var(--gold)" }}>
              <Lightbulb className="h-4 w-4" />
              {L(lang, "معلومة حقيقية", "A true fact")}
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-ink">{L(lang, c.factAr, c.factEn)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
const CARDS: {
  id: string; icon: typeof Star;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}[] = [
  {
    id: "k1", icon: Sparkles,
    titleAr: "إيه هي الكوكبة أصلًا؟", titleEn: "What is a constellation, really?",
    bodyAr: "الكوكبة رسمة وهمية: نجوم شكلها جنب بعض من مكاننا على الأرض، لكنها في الحقيقة على مسافات مختلفة تمامًا — نجم يبعد ٢٠ سنة ضوئية وجنبه في نفس الرسمة نجم يبعد ٢٠٠٠. الفلكيون قسّموا السما كلها رسميًا لـ٨٨ كوكبة، وكل نقطة في السما بتنتمي لواحدة منها زي ما كل مدينة بتنتمي لمحافظة.",
    bodyEn: "A constellation is an imaginary picture: its stars look side by side from our place on Earth, but in truth they lie at wildly different distances — one star 20 light-years away, its pictured neighbour 2,000. Astronomers have officially divided the whole sky into 88 constellations, and every point of the sky belongs to one of them, just as every town belongs to a province.",
    ruleAr: "الكوكبات خرائط للسما، مش عائلات حقيقية للنجوم.",
    ruleEn: "Constellations are maps of the sky, not real star families.",
  },
  {
    id: "k2", icon: Navigation,
    titleAr: "إزاي تلاقي الشمال بالنجوم؟", titleEn: "How do you find north by the stars?",
    bodyAr: "هات المغرفة الكبيرة (الدب الأكبر): أول نجمين فيها، ظهر الدب والمراق، اسمهم «الدليلان». مدّ الخط بينهم لقدام خمس مرات قدّ المسافة بينهم وهتوصل لنجم متوسط اللمعان واقف لوحده تقريبًا: ده النجم القطبي، وفوقه بالضبط الشمال الجغرافي. ارتفاعه فوق الأفق بيساوي خط عرضك: في القاهرة بيبقى على ارتفاع ٣٠ درجة تقريبًا.",
    bodyEn: "Find the Big Dipper (Ursa Major): its first two stars, Dubhe and Merak, are “the Pointers”. Extend their line forward five times the distance between them and you reach a medium-bright star standing almost alone: the Pole Star, with true north exactly beneath it. Its height above the horizon equals your latitude: in Cairo it stands about 30° up.",
    ruleAr: "الدليلان ← خمس مرات المسافة ← النجم القطبي ← الشمال.",
    ruleEn: "The Pointers → five times the gap → the Pole Star → north.",
  },
  {
    id: "k3", icon: Compass,
    titleAr: "ليه الكوكبات بتتغيّر مع الفصول؟", titleEn: "Why do constellations change with the seasons?",
    bodyAr: "النجوم نفسها ما بتتحركش تقريبًا — الأرض هي اللي بتتحرك: وهي بتلف حول الشمس، جهة الليل منها بتواجه اتجاهات مختلفة من السما. في يناير بنبصّ بعيدًا عن الشمس في اتجاه، وبعد ست شهور الأرض بتكون على الطرف التاني من مدارها فبنبصّ في الاتجاه المعاكس تمامًا — سما تانية خالص. وعشان كده الجبار بتاع الشتاء والعقرب بتاع الصيف.",
    bodyEn: "The stars themselves barely move — it is the Earth that moves: as it orbits the sun, its night side faces different directions of the sky. In January we look away from the sun one way; six months later the Earth is on the far side of its orbit and we look in exactly the opposite direction — a completely different sky. That is why Orion owns the winter and the Scorpion the summer.",
    ruleAr: "إحنا اللي بنلف، فبانوراما الليل بتتبدّل حوالينا.",
    ruleEn: "We are the ones moving, so the night panorama changes around us.",
  },
  {
    id: "k4", icon: BookOpen,
    titleAr: "أسماء النجوم العربية اللي العالم كله بيستخدمها", titleEn: "The Arabic star names the whole world uses",
    bodyAr: "مئات من أسماء النجوم المستخدمة عالميًا النهاردة أصلها عربي، من عصر ما كان فلكيو العرب والمسلمين أبرع أهل الأرض في رصد السما: الدبران (اللي بيمشي ورا)، والنسر الواقع والنسر الطائر، ورأس الغول، وقلب العقرب، ومنكب الجوزاء ورجلها، وذنب الدجاجة، والمئزر والقائد والمراق. كل مرة فلكي أجنبي بيقول Aldebaran أو Vega أو Algol فهو بينطق عربي من غير ما يقصد.",
    bodyEn: "Hundreds of star names used worldwide today are Arabic in origin, from the age when Arab and Muslim astronomers were Earth's finest sky-watchers: Aldebaran (the Follower), Vega (the Falling Eagle), Altair (the Flying Eagle), Algol (the Ghoul's Head), Antares (the Scorpion's Heart), Betelgeuse and Rigel (the Giant's shoulder and foot), Deneb (the Tail), Mizar, Alkaid and Merak. Every time a foreign astronomer says Aldebaran, Vega or Algol, they are speaking Arabic without meaning to.",
    ruleAr: "نص أسماء النجوم اللامعة تقريبًا كلمات عربية الأصل.",
    ruleEn: "Roughly half the bright stars' names are Arabic words in origin.",
  },
  {
    id: "k5", icon: Star,
    titleAr: "القدر الظاهري: نجم «أصغر» يعني ألمع!", titleEn: "Magnitude: a “smaller” star is brighter!",
    bodyAr: "لمعان النجوم بيتقاس بـ«القدر الظاهري»، ومقياسه مقلوب: كل ما الرقم قلّ النجم ألمع. النسر الواقع قدره ٠، والنجم القطبي ٢، وأخفت نجم تقدر عينك تشوفه في ليلة صافية ومظلمة قدره نحو ٦. وكل ٥ درجات قدر الفرق في اللمعان ١٠٠ مرة. الشمس قدرها −٢٧ طبعًا لأنها قريبة جدًا، مش لأنها ألمع نجوم الكون.",
    bodyEn: "Star brightness is measured by “apparent magnitude”, and its scale runs backwards: the smaller the number, the brighter the star. Vega is magnitude 0, the Pole Star 2, and the faintest star your eye can catch on a clear dark night is about 6. Every 5 magnitude steps mean 100 times the brightness. The Sun is −27, of course — because it is so close, not because it is the universe's brightest star.",
    ruleAr: "قدر أصغر = نجم ألمع. والعين بتوصل لحد القدر ٦ تقريبًا.",
    ruleEn: "Smaller magnitude = brighter star. The eye reaches about magnitude 6.",
  },
  {
    id: "k6", icon: Moon,
    titleAr: "إزاي ترصد النجوم من مصر؟", titleEn: "How to stargaze from Egypt",
    bodyAr: "ثلاث قواعد عملية: (١) ابعد عن نور المدينة — سما الصحراء والفيوم ووادي النطرون وشواطئ البحر الأحمر بتوريك آلاف النجوم بدل عشرات. (٢) ادّي عينك ٢٠ دقيقة في الضلمة من غير ما تبصّ في موبايل؛ حساسيتها بتتضاعف. (٣) اختار ليالي أول وآخر الشهر الهجري لما القمر غايب أو هلال رفيع، لأن البدر بيغسل السما بنوره وبيخفي النجوم الخفيفة ودرب التبانة.",
    bodyEn: "Three practical rules: (1) Get away from city light — the skies of the desert, Fayoum, Wadi Natrun and the Red Sea coasts show you thousands of stars instead of dozens. (2) Give your eyes 20 minutes in the dark without looking at a phone; their sensitivity multiplies. (3) Pick nights at the start or end of the Hijri month when the moon is absent or a thin crescent, because a full moon washes the sky with its light and hides the faint stars and the Milky Way.",
    ruleAr: "ضلمة + صبر ٢٠ دقيقة + قمر غايب = سما ما تتنسيش.",
    ruleEn: "Darkness + 20 patient minutes + no moon = an unforgettable sky.",
  },
];

// ------------------------------------------------------------------
// Challenges
// ------------------------------------------------------------------
const CHALLENGES: { id: string; titleAr: string; titleEn: string }[] = [
  { id: "c1", titleAr: "مستكشف الأطلس: شوف ٦ كوكبات مختلفة في الأطلس", titleEn: "Atlas explorer: view 6 different constellations in the atlas" },
  { id: "c2", titleAr: "مستكشف القطب: خلّص مهام لوحة سما القطب الثلاث", titleEn: "Polar explorer: finish all 3 polar-sky panel tasks" },
  { id: "c3", titleAr: "صياد الشتاء: خلّص مهام لوحة سما الشتاء الثلاث", titleEn: "Winter hunter: finish all 3 winter-sky panel tasks" },
  { id: "c4", titleAr: "صياد الصيف: خلّص مهام لوحتي العقرب ومثلث الصيف الخمس", titleEn: "Summer hunter: finish all 5 scorpion & triangle panel tasks" },
  { id: "c5", titleAr: "راصد الفصول: افتح فصول السنة الأربعة", titleEn: "Seasons watcher: open all four seasons" },
  { id: "c6", titleAr: "حافظ الحكايات: اقرأ حكايات ٦ كوكبات", titleEn: "Story keeper: read the stories of 6 constellations" },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "النجم القطبي موجود في كوكبة…",
    qEn: "The Pole Star belongs to the constellation…",
    optionsAr: ["الدب الأكبر", "الدب الأصغر", "ذات الكرسي", "الجبار"],
    optionsEn: ["Ursa Major", "Ursa Minor", "Cassiopeia", "Orion"],
    answer: 1,
    whyAr: "النجم القطبي في آخر ذيل الدب الأصغر، وفوق قطب الأرض الشمالي بالضبط تقريبًا — وعشان كده ثابت في مكانه طول الليل.",
    whyEn: "The Pole Star sits at the tip of Ursa Minor's tail, almost exactly above the Earth's north pole — which is why it stays fixed in its place all night.",
  },
  {
    qAr: "حزام الجبار بيتكوّن من…",
    qEn: "Orion's Belt is made of…",
    optionsAr: ["نجمين متقاطعين", "أربعة نجوم في مربع", "ثلاثة نجوم في صف مستقيم", "خمسة نجوم في قوس"],
    optionsEn: ["Two crossed stars", "Four stars in a square", "Three stars in a straight row", "Five stars in an arc"],
    answer: 2,
    whyAr: "الحزام ثلاثة نجوم في صف واحد: النطاق والنظام والمنطقة — وهي من أسهل العلامات في سما الشتاء كلها.",
    whyEn: "The belt is three stars in one row: Alnitak, Alnilam and Mintaka — among the easiest signposts in the whole winter sky.",
  },
  {
    qAr: "إيه السبب الحقيقي إن الكوكبات اللي بنشوفها بتتغيّر مع فصول السنة؟",
    qEn: "What is the real reason the constellations we see change with the seasons?",
    optionsAr: ["النجوم نفسها بتتحرك بسرعة", "الأرض بتلف حول الشمس فجهة ليلها بتواجه نجومًا مختلفة", "القمر بيحجب كوكبات مختلفة", "الغيوم بتخفي نص السما"],
    optionsEn: ["The stars themselves move fast", "The Earth orbits the sun, so its night side faces different stars", "The moon hides different constellations", "Clouds hide half the sky"],
    answer: 1,
    whyAr: "النجوم ثابتة تقريبًا؛ إحنا اللي بنتحرك حول الشمس، فكل كام شهر بنبصّ بالليل في اتجاه مختلف من الكون.",
    whyEn: "The stars are nearly fixed; we are the ones moving around the sun, so every few months our nights look out toward a different direction of the universe.",
  },
  {
    qAr: "ألمع نجم في كوكبة القيثارة هو…",
    qEn: "The brightest star of Lyra is…",
    optionsAr: ["النسر الطائر", "ذنب الدجاجة", "النسر الواقع", "قلب العقرب"],
    optionsEn: ["Altair", "Deneb", "Vega", "Antares"],
    answer: 2,
    whyAr: "النسر الواقع (فيغا) قدره الظاهري ٠ تقريبًا، وهو ركن من أركان مثلث الصيف — وكان النجم القطبي قبل ١٢ ألف سنة.",
    whyEn: "Vega's apparent magnitude is about 0; it is one corner of the Summer Triangle — and it was the Pole Star 12,000 years ago.",
  },
  {
    qAr: "كوكبة ذات الكرسي شكل نجومها الخمسة بيشبه…",
    qEn: "Cassiopeia's five stars are shaped like…",
    optionsAr: ["حرف W", "صليب", "مغرفة", "علامة استفهام"],
    optionsEn: ["The letter W", "A cross", "A dipper", "A question mark"],
    answer: 0,
    whyAr: "نجوم ذات الكرسي الخمسة بترسم حرف W (وأحيانًا M على حسب وضعها وهي بتلف حول القطب) — علامة لا تُخطأ في الشمال.",
    whyEn: "Cassiopeia's five stars draw the letter W (sometimes an M, depending on its pose as it circles the pole) — an unmistakable signpost in the north.",
  },
  {
    qAr: "«الدبران» نجم برتقالي لامع وهو عين كوكبة…",
    qEn: "Aldebaran is a bright orange star, the eye of the constellation…",
    optionsAr: ["الأسد", "الثور", "العقرب", "التوأمان"],
    optionsEn: ["Leo", "Taurus", "Scorpius", "Gemini"],
    answer: 1,
    whyAr: "الدبران هو عين الثور البرتقالية في وجهه اللي على شكل V، واسمه معناه «اللي بيمشي ورا» لأنه بيتبع عنقود الثريا.",
    whyEn: "Aldebaran is the Bull's orange eye in its V-shaped face, and its name means “the Follower” because it trails the Pleiades cluster.",
  },
  {
    qAr: "نجما «الدليلان» في الدب الأكبر لو مدّيت الخط بينهم هتوصل لـ…",
    qEn: "Extending the line of the two “Pointer” stars in Ursa Major leads to…",
    optionsAr: ["الشمس", "النجم القطبي", "القمر", "كوكب المشتري"],
    optionsEn: ["The Sun", "The Pole Star", "The Moon", "Jupiter"],
    answer: 1,
    whyAr: "ظهر الدب والمراق (الدليلان): مدّ خطهم خمس مرات قدّ المسافة بينهم وهتلاقي النجم القطبي — أقدم طريقة لمعرفة الشمال.",
    whyEn: "Dubhe and Merak (the Pointers): extend their line five times their own gap and you find the Pole Star — the oldest way of finding north.",
  },
  {
    qAr: "«قلب العقرب» نجم عملاق لونه…",
    qEn: "Antares, the Scorpion's Heart, is a giant star whose colour is…",
    optionsAr: ["أزرق", "أبيض", "أحمر", "أخضر"],
    optionsEn: ["Blue", "White", "Red", "Green"],
    answer: 2,
    whyAr: "قلب العقرب (أنتاريس) عملاق أحمر فائق، واسمه الأجنبي معناه «منافس المريخ» عشان لونه الأحمر شبه لون الكوكب الأحمر.",
    whyEn: "Antares is a red supergiant; its foreign name means “rival of Mars” because its red colour resembles the red planet's.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "starmap.v1";

interface StarStore {
  viewed: string[];
  foundTasks: string[];
  seasonsSeen: string[];
  cardsRead: string[];
  quizBest: number;
  master: boolean;
}

const EMPTY_STORE: StarStore = { viewed: [], foundTasks: [], seasonsSeen: [], cardsRead: [], quizBest: 0, master: false };

function loadStore(): StarStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<StarStore>;
    return {
      viewed: p.viewed ?? [], foundTasks: p.foundTasks ?? [], seasonsSeen: p.seasonsSeen ?? [],
      cardsRead: p.cardsRead ?? [], quizBest: p.quizBest ?? 0, master: p.master ?? false,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: StarStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

function challengesOf(s: StarStore): string[] {
  const done: string[] = [];
  if (s.viewed.length >= 6) done.push("c1");
  if (["t-polaris", "t-dipper", "t-cass"].every((id) => s.foundTasks.includes(id))) done.push("c2");
  if (["t-orion", "t-betelgeuse", "t-aldebaran"].every((id) => s.foundTasks.includes(id))) done.push("c3");
  if (["t-scorp", "t-antares", "t-vega", "t-altair", "t-cygnus"].every((id) => s.foundTasks.includes(id))) done.push("c4");
  if (s.seasonsSeen.length >= 4) done.push("c5");
  if (s.viewed.length >= 6) done.push("c6");
  return done;
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "starmap").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const elapsedRef = useMemo(() => ({ current: 0 }), []);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done, elapsedRef]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "starmap", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const pick = (i: number) => {
    if (picked !== null || !current) return;
    setPicked(i);
    if (i === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= QUIZ.length) {
      setDone(true);
      onFinished(correct);
      const dur = Math.max(1, elapsedRef.current);
      if (token && correct > 0) recordM.mutate({ correct, durationSec: dur });
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!started) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <ListChecks className="mx-auto h-8 w-8 text-accent" />
        <h2 className="mt-2 font-display text-base font-bold text-ink">{L(lang, "الاختبار الختامي", "The Final Quiz")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "٨ أسئلة من كل اللي شفته هنا — كوكبات ونجوم وفصول وحكايات — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "8 questions from everything you met here — constellations, stars, seasons and stories — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { elapsedRef.current = 0; setStarted(true); }}
          className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {L(lang, "ابدأ الاختبار", "Start the quiz")}
        </button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, QUIZ.length)}`, `You scored ${correct} of ${QUIZ.length}`)}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {token
            ? awarded !== null
              ? awarded > 0
                ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
              : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
            : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
        </p>
        <button type="button" onClick={() => {
          setStarted(false); setIdx(0); setPicked(null); setCorrect(0); setDone(false); setAwarded(null);
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب الاختبار تاني", "Play the quiz again")}
        </button>
      </section>
    );
  }
  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ListChecks className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "The Final Quiz")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.qAr, current.qEn)}</p>
        <div className="mt-3 flex flex-col gap-2">
          {(lang === "ar" ? current.optionsAr : current.optionsEn).map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = current.answer === i;
            const revealed = picked !== null;
            return (
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt}
                className="min-h-12 rounded-xl border-2 px-3 py-2 text-start font-display text-sm font-bold transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                <span className="flex items-center gap-2">
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// The screen
// ------------------------------------------------------------------
export function StarMapScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<StarStore>(() => loadStore());
  const [selectedId, setSelectedId] = useState("orion");
  const [openCard, setOpenCard] = useState<string | null>(null);

  const withMaster = (s: StarStore): StarStore => ({
    ...s,
    master:
      challengesOf(s).length >= CHALLENGES.length &&
      s.cardsRead.length >= CARDS.length &&
      s.quizBest >= 6,
  });

  const update = (patch: Partial<StarStore>) => {
    setStore((prev) => {
      const next = withMaster({ ...prev, ...patch });
      saveStore(next);
      return next;
    });
  };

  const selectCons = (id: string) => {
    setSelectedId(id);
    setStore((prev) => {
      if (prev.viewed.includes(id)) return prev;
      const next = withMaster({ ...prev, viewed: [...prev.viewed, id] });
      saveStore(next);
      return next;
    });
  };

  useEffect(() => { selectCons("orion"); }, []);

  const challengesDone = challengesOf(store);
  const milestones = [
    challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.quizBest >= 6,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "خريطة النجوم والكوكبات", "Star Map & Constellations")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "السما فوقك مش نقط عشوائية — هي خريطة ليها رسوم وحكايات ومواعيد. هنا هتلاقي أطلسًا حقيقيًا من ١٢ كوكبة مرسومة بإحداثيات نجومها الفعلية وأحجامها على قدّ لمعانها، وكل كوكبة بحكايتها ومعلومتها وألمع نجومها وموسمها من مصر — وبعدين التحدي الحقيقي: لوحات سما من غير خطوط ولا أسماء تدور فيها على النجوم بعينك زي الراصدين القدامى، ولوحات فصول بتوريك مين بيحكم سما كل موسم وليه الطاقم بيتبدّل. ستة تحديات وست بطاقات تعلّم واختبار ختامي من ٨ أسئلة بنقاط حقيقية — وخلّص كل المحطات واكسب شارة «مرشد النجوم».",
              "The sky above you is not random dots — it is a map with pictures, stories and appointments. Here is a real atlas of 12 constellations drawn from their stars' actual coordinates, each star sized by its true brightness, every constellation with its story, its fact, its brightest star and its season from Egypt — then the real challenge: sky panels with no lines and no labels where you hunt the stars with your own eyes like the ancient watchers, and season panels showing who rules each season's sky and why the cast changes. Six challenges, six learn cards and an 8-question final quiz paying real points — finish every station and earn the “Star Guide” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.master
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة مرشد النجوم — كسبتها!", "Star Guide badge — earned!")}</>
                  : <><Sparkles className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة مرشد النجوم", "Your road to the Star Guide badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة مرشد النجوم", "Star Guide badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.master ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `التحديات: ${fmtNum(lang, challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٦ أو أكثر) · مهام البحث: ${fmtNum(lang, store.foundTasks.length)}/${fmtNum(lang, TASKS.length)}`,
                `Challenges: ${challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 6 or more) · find tasks: ${store.foundTasks.length}/${TASKS.length}`)}
            </p>
          </div>
        </section>

        {/* Challenges checklist */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "تحديات مرشد النجوم", "Star Guide Challenges")}
          </h2>
          <div className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((ch) => {
              const done = challengesDone.includes(ch.id);
              return (
                <p key={ch.id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm font-bold"
                  style={{ color: done ? "var(--good)" : "var(--text)" }}>
                  {done
                    ? <Check className="h-5 w-5 shrink-0" />
                    : <Star className="h-5 w-5 shrink-0 text-dim" />}
                  {L(lang, ch.titleAr, ch.titleEn)}
                </p>
              );
            })}
          </div>
        </section>

        <AtlasStation lang={lang} selectedId={selectedId} viewed={store.viewed}
          onSelect={selectCons} />

        <FindStation lang={lang} found={store.foundTasks}
          onFound={(taskId) => {
            setStore((prev) => {
              if (prev.foundTasks.includes(taskId)) return prev;
              const next = withMaster({ ...prev, foundTasks: [...prev.foundTasks, taskId] });
              saveStore(next);
              return next;
            });
          }} />

        <SeasonsStation lang={lang} seen={store.seasonsSeen}
          onSeen={(id) => {
            setStore((prev) => {
              if (prev.seasonsSeen.includes(id)) return prev;
              const next = withMaster({ ...prev, seasonsSeen: [...prev.seasonsSeen, id] });
              saveStore(next);
              return next;
            });
          }}
          onOpenCons={selectCons} />

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم النجوم", "Star Learn Cards")}
          </h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {CARDS.map((card) => {
              const open = openCard === card.id;
              const read = store.cardsRead.includes(card.id);
              const Icon = card.icon;
              return (
                <article key={card.id} className="rounded-2xl border border-line bg-bg">
                  <button type="button" onClick={() => {
                    setOpenCard(open ? null : card.id);
                    if (!read) update({ cardsRead: [...store.cardsRead, card.id] });
                  }}
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-sm font-bold text-ink">{L(lang, card.titleAr, card.titleEn)}</span>
                    {read && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتقرأت", "Read")} />}
                    {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
                  </button>
                  {open && (
                    <div className="pop-in px-3.5 pb-3.5">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, card.bodyAr, card.bodyEn)}</p>
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed"
                        style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                        {L(lang, card.ruleAr, card.ruleEn)}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => {
          if (correct > store.quizBest) update({ quizBest: correct });
        }} />
      </div>
    </main>
  );
}
