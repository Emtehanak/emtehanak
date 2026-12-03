// لعبة تخمين الدولة — guess the country game.
//
// Three clue styles drawn from real geography, exactly as the owner
// asked: by its flag, by its capital, or by where it sits in the
// world (continent, region, neighbours and coasts). A fourth mixed
// mode shuffles all three. Ten rounds per game, 20 seconds on the
// clock for each round — the faster the correct answer, the bigger
// the time bonus — plus a streak bonus for consecutive correct
// answers, a fact about the country after every round, a star
// rating and the best score per mode kept on the device. All
// country data is real: names, capitals, continents, neighbours
// and facts are standard school geography.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Clock, Compass, Flag, Flame,
Globe, Landmark, MapPin, Moon, RotateCcw, Shuffle, Star, Sun,
Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);
function fmtTime(totalSec: number, lang: Lang): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  return lang === "ar" ? `${nf.format(m)} د ${nf.format(s)} ث` : `${m}m ${s}s`;
}

// ------------------------------------------------------------------
// Country data — real capitals, regions, neighbours and facts.
// ------------------------------------------------------------------
interface Country {
  id: string;
  nameAr: string; nameEn: string;
  capitalAr: string; capitalEn: string;
  flag: string;
  continentAr: string; continentEn: string;
  regionAr: string; regionEn: string;
  neighboursAr: string; neighboursEn: string;
  coastAr: string; coastEn: string;
  factAr: string; factEn: string;
}

const COUNTRIES: Country[] = [
  { id: "eg", nameAr: "مصر", nameEn: "Egypt", capitalAr: "القاهرة", capitalEn: "Cairo", flag: "🇪🇬",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "شمال أفريقيا", regionEn: "North Africa",
    neighboursAr: "ليبيا والسودان وفلسطين", neighboursEn: "Libya, Sudan and Palestine",
    coastAr: "تطل على البحر المتوسط والبحر الأحمر ويمر بها نهر النيل", coastEn: "On the Mediterranean and the Red Sea, with the Nile running through it",
    factAr: "القاهرة أكبر مدينة عربية، ومصر موطن الأهرامات — أقدم عجائب الدنيا الباقية.", factEn: "Cairo is the largest Arab city, and Egypt is home to the Pyramids — the oldest surviving wonder of the world." },
  { id: "sa", nameAr: "السعودية", nameEn: "Saudi Arabia", capitalAr: "الرياض", capitalEn: "Riyadh", flag: "🇸🇦",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "شبه الجزيرة العربية", regionEn: "The Arabian Peninsula",
    neighboursAr: "الأردن والعراق والكويت وقطر واليمن وعُمان والإمارات", neighboursEn: "Jordan, Iraq, Kuwait, Qatar, Yemen, Oman and the UAE",
    coastAr: "تطل على الخليج العربي والبحر الأحمر، وأغلبها صحراء", coastEn: "On the Arabian Gulf and the Red Sea, and mostly desert",
    factAr: "السعودية أكبر دولة عربية مساحةً، وبها مكة المكرمة والمدينة المنورة.", factEn: "Saudi Arabia is the largest Arab country by area and holds Mecca and Medina." },
  { id: "ae", nameAr: "الإمارات", nameEn: "United Arab Emirates", capitalAr: "أبوظبي", capitalEn: "Abu Dhabi", flag: "🇦🇪",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "شبه الجزيرة العربية", regionEn: "The Arabian Peninsula",
    neighboursAr: "السعودية وعُمان", neighboursEn: "Saudi Arabia and Oman",
    coastAr: "تطل على الخليج العربي وخليج عُمان", coastEn: "On the Arabian Gulf and the Gulf of Oman",
    factAr: "برج خليفة في دبي هو أطول مبنى في العالم (٨٢٨ مترًا).", factEn: "The Burj Khalifa in Dubai is the tallest building in the world (828 metres)." },
  { id: "qa", nameAr: "قطر", nameEn: "Qatar", capitalAr: "الدوحة", capitalEn: "Doha", flag: "🇶🇦",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "شبه الجزيرة العربية", regionEn: "The Arabian Peninsula",
    neighboursAr: "السعودية بريًا، وتحيط بها مياه الخليج", neighboursEn: "Saudi Arabia by land, surrounded by Gulf waters",
    coastAr: "شبه جزيرة صغيرة داخل الخليج العربي", coastEn: "A small peninsula jutting into the Arabian Gulf",
    factAr: "قطر استضافت كأس العالم لكرة القدم سنة ٢٠٢٢.", factEn: "Qatar hosted the FIFA World Cup in 2022." },
  { id: "kw", nameAr: "الكويت", nameEn: "Kuwait", capitalAr: "مدينة الكويت", capitalEn: "Kuwait City", flag: "🇰🇼",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "الخليج العربي", regionEn: "The Arabian Gulf",
    neighboursAr: "العراق والسعودية", neighboursEn: "Iraq and Saudi Arabia",
    coastAr: "تطل على شمال الخليج العربي", coastEn: "On the northern shore of the Arabian Gulf",
    factAr: "أبراج الكويت المشهورة تُستخدم خزانات للمياه ومَعلمًا سياحيًا.", factEn: "The famous Kuwait Towers serve as water reservoirs and a landmark." },
  { id: "jo", nameAr: "الأردن", nameEn: "Jordan", capitalAr: "عمّان", capitalEn: "Amman", flag: "🇯🇴",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "بلاد الشام", regionEn: "The Levant",
    neighboursAr: "سوريا والعراق والسعودية وفلسطين", neighboursEn: "Syria, Iraq, Saudi Arabia and Palestine",
    coastAr: "منفذ صغير على خليج العقبة، وبه البحر الميت أخفض نقطة على الأرض", coastEn: "A small outlet on the Gulf of Aqaba, and the Dead Sea — the lowest point on Earth",
    factAr: "مدينة البتراء الوردية المنحوتة في الصخر من عجائب الدنيا السبع الجديدة.", factEn: "The rose-red rock city of Petra is one of the New Seven Wonders of the World." },
  { id: "ma", nameAr: "المغرب", nameEn: "Morocco", capitalAr: "الرباط", capitalEn: "Rabat", flag: "🇲🇦",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "شمال غرب أفريقيا", regionEn: "Northwest Africa",
    neighboursAr: "الجزائر وموريتانيا، وقريب جدًا من إسبانيا عبر المضيق", neighboursEn: "Algeria and Mauritania, and very close to Spain across the strait",
    coastAr: "يطل على المحيط الأطلسي والبحر المتوسط معًا", coastEn: "On both the Atlantic Ocean and the Mediterranean Sea",
    factAr: "المغرب أقرب دولة أفريقية لأوروبا: يفصله عن إسبانيا مضيق جبل طارق فقط.", factEn: "Morocco is the closest African country to Europe: only the Strait of Gibraltar separates it from Spain." },
  { id: "dz", nameAr: "الجزائر", nameEn: "Algeria", capitalAr: "الجزائر", capitalEn: "Algiers", flag: "🇩🇿",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "شمال أفريقيا", regionEn: "North Africa",
    neighboursAr: "المغرب وتونس وليبيا ومالي والنيجر وموريتانيا", neighboursEn: "Morocco, Tunisia, Libya, Mali, Niger and Mauritania",
    coastAr: "تطل على البحر المتوسط، وأغلب مساحتها صحراء كبرى", coastEn: "On the Mediterranean Sea, with most of its area in the Sahara",
    factAr: "الجزائر أكبر دولة أفريقية وعربية من حيث المساحة.", factEn: "Algeria is the largest country in Africa and the Arab world by area." },
  { id: "tn", nameAr: "تونس", nameEn: "Tunisia", capitalAr: "تونس", capitalEn: "Tunis", flag: "🇹🇳",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "شمال أفريقيا", regionEn: "North Africa",
    neighboursAr: "الجزائر وليبيا", neighboursEn: "Algeria and Libya",
    coastAr: "تطل على البحر المتوسط بساحل طويل", coastEn: "On the Mediterranean Sea with a long coastline",
    factAr: "قرطاج القديمة في تونس نافست روما قديمًا، وأسسها الفينيقيون.", factEn: "Ancient Carthage in Tunisia once rivalled Rome and was founded by the Phoenicians." },
  { id: "ly", nameAr: "ليبيا", nameEn: "Libya", capitalAr: "طرابلس", capitalEn: "Tripoli", flag: "🇱🇾",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "شمال أفريقيا", regionEn: "North Africa",
    neighboursAr: "مصر والسودان وتشاد والنيجر والجزائر وتونس", neighboursEn: "Egypt, Sudan, Chad, Niger, Algeria and Tunisia",
    coastAr: "تطل على البحر المتوسط، وأغلبها صحراء", coastEn: "On the Mediterranean Sea, and mostly desert",
    factAr: "سُجّلت في ليبيا قديمًا من أعلى درجات الحرارة على الأرض في منطقة العزيزية.", factEn: "One of the highest temperatures ever recorded on Earth was in Libya's Aziziya region." },
  { id: "sd", nameAr: "السودان", nameEn: "Sudan", capitalAr: "الخرطوم", capitalEn: "Khartoum", flag: "🇸🇩",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "شمال شرق أفريقيا", regionEn: "Northeast Africa",
    neighboursAr: "مصر وليبيا وتشاد وإثيوبيا وإريتريا وجنوب السودان", neighboursEn: "Egypt, Libya, Chad, Ethiopia, Eritrea and South Sudan",
    coastAr: "يطل على البحر الأحمر، ويلتقي عنده النيل الأزرق بالنيل الأبيض", coastEn: "On the Red Sea, where the Blue Nile meets the White Nile",
    factAr: "في الخرطوم يلتقي النيل الأزرق بالنيل الأبيض ليكوّنا نهر النيل.", factEn: "In Khartoum the Blue Nile and the White Nile meet to form the Nile." },
  { id: "iq", nameAr: "العراق", nameEn: "Iraq", capitalAr: "بغداد", capitalEn: "Baghdad", flag: "🇮🇶",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "بلاد الرافدين", regionEn: "Mesopotamia",
    neighboursAr: "تركيا وإيران والكويت والسعودية والأردن وسوريا", neighboursEn: "Turkey, Iran, Kuwait, Saudi Arabia, Jordan and Syria",
    coastAr: "منفذ صغير على الخليج العربي، ويجري فيه نهرا دجلة والفرات", coastEn: "A small outlet on the Arabian Gulf, with the Tigris and Euphrates rivers",
    factAr: "العراق موطن أقدم حضارات العالم بين دجلة والفرات، وبغداد أسسها العباسيون.", factEn: "Iraq is home to the world's oldest civilisations between the Tigris and Euphrates; Baghdad was founded by the Abbasids." },
  { id: "lb", nameAr: "لبنان", nameEn: "Lebanon", capitalAr: "بيروت", capitalEn: "Beirut", flag: "🇱🇧",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "بلاد الشام", regionEn: "The Levant",
    neighboursAr: "سوريا وفلسطين", neighboursEn: "Syria and Palestine",
    coastAr: "يطل على البحر المتوسط، ومشهور بجبال الأرز", coastEn: "On the Mediterranean Sea, famous for its cedar mountains",
    factAr: "شجرة الأرز في علم لبنان رمز للخلود، وجبيل اللبنانية من أقدم مدن العالم.", factEn: "The cedar on Lebanon's flag symbolises eternity, and Byblos is among the world's oldest cities." },
  { id: "ps", nameAr: "فلسطين", nameEn: "Palestine", capitalAr: "القدس", capitalEn: "Jerusalem", flag: "🇵🇸",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "بلاد الشام", regionEn: "The Levant",
    neighboursAr: "لبنان وسوريا والأردن ومصر", neighboursEn: "Lebanon, Syria, Jordan and Egypt",
    coastAr: "تطل على البحر المتوسط، وبها نهر الأردن والبحر الميت", coastEn: "On the Mediterranean Sea, with the Jordan River and the Dead Sea",
    factAr: "القدس بها المسجد الأقصى وقبة الصخرة، وأريحا من أقدم مدن العالم المأهولة.", factEn: "Jerusalem holds Al-Aqsa Mosque and the Dome of the Rock, and Jericho is among the oldest inhabited cities." },
  { id: "tr", nameAr: "تركيا", nameEn: "Turkey", capitalAr: "أنقرة", capitalEn: "Ankara", flag: "🇹🇷",
    continentAr: "آسيا وأوروبا", continentEn: "Asia and Europe", regionAr: "بين قارتين", regionEn: "Between two continents",
    neighboursAr: "اليونان وبلغاريا وجورجيا وأرمينيا وإيران والعراق وسوريا", neighboursEn: "Greece, Bulgaria, Georgia, Armenia, Iran, Iraq and Syria",
    coastAr: "تطل على البحر المتوسط وبحر إيجه والبحر الأسود، ويقسمها مضيق البوسفور", coastEn: "On the Mediterranean, Aegean and Black Seas, split by the Bosphorus",
    factAr: "إسطنبول مدينة واحدة على قارتين: أوروبا وآسيا، يفصل بينهما البوسفور.", factEn: "Istanbul is one city on two continents — Europe and Asia — split by the Bosphorus." },
  { id: "fr", nameAr: "فرنسا", nameEn: "France", capitalAr: "باريس", capitalEn: "Paris", flag: "🇫🇷",
    continentAr: "أوروبا", continentEn: "Europe", regionAr: "غرب أوروبا", regionEn: "Western Europe",
    neighboursAr: "إسبانيا وإيطاليا وسويسرا وألمانيا وبلجيكا", neighboursEn: "Spain, Italy, Switzerland, Germany and Belgium",
    coastAr: "تطل على المحيط الأطلسي والبحر المتوسط والقنال الإنجليزي", coastEn: "On the Atlantic, the Mediterranean and the English Channel",
    factAr: "برج إيفل في باريس بُني سنة ١٨٨٩ وكان أطول بناء في العالم وقتها.", factEn: "The Eiffel Tower in Paris was built in 1889 and was the world's tallest structure then." },
  { id: "de", nameAr: "ألمانيا", nameEn: "Germany", capitalAr: "برلين", capitalEn: "Berlin", flag: "🇩🇪",
    continentAr: "أوروبا", continentEn: "Europe", regionAr: "وسط أوروبا", regionEn: "Central Europe",
    neighboursAr: "فرنسا وبولندا والنمسا وسويسرا وهولندا والدنمارك", neighboursEn: "France, Poland, Austria, Switzerland, the Netherlands and Denmark",
    coastAr: "تطل على بحر الشمال وبحر البلطيق، ويجري فيها نهر الراين", coastEn: "On the North Sea and the Baltic Sea, with the Rhine river",
    factAr: "جدار برلين قسم المدينة من ١٩٦١ حتى سقوطه سنة ١٩٨٩.", factEn: "The Berlin Wall divided the city from 1961 until it fell in 1989." },
  { id: "it", nameAr: "إيطاليا", nameEn: "Italy", capitalAr: "روما", capitalEn: "Rome", flag: "🇮🇹",
    continentAr: "أوروبا", continentEn: "Europe", regionAr: "جنوب أوروبا", regionEn: "Southern Europe",
    neighboursAr: "فرنسا وسويسرا والنمسا وسلوفينيا", neighboursEn: "France, Switzerland, Austria and Slovenia",
    coastAr: "شبه جزيرة على شكل حذاء داخل البحر المتوسط", coastEn: "A boot-shaped peninsula in the Mediterranean Sea",
    factAr: "روما عاصمة الإمبراطورية الرومانية القديمة، وبها الكولوسيوم الشهير.", factEn: "Rome was the capital of the ancient Roman Empire and holds the famous Colosseum." },
  { id: "es", nameAr: "إسبانيا", nameEn: "Spain", capitalAr: "مدريد", capitalEn: "Madrid", flag: "🇪🇸",
    continentAr: "أوروبا", continentEn: "Europe", regionAr: "جنوب غرب أوروبا — شبه جزيرة أيبيريا", regionEn: "Southwest Europe — the Iberian Peninsula",
    neighboursAr: "فرنسا والبرتغال، وقريبة من المغرب عبر المضيق", neighboursEn: "France and Portugal, close to Morocco across the strait",
    coastAr: "تطل على المحيط الأطلسي والبحر المتوسط", coastEn: "On the Atlantic Ocean and the Mediterranean Sea",
    factAr: "الأندلس في إسبانيا كانت مركزًا للحضارة الإسلامية لقرون، وبها قصر الحمراء.", factEn: "Al-Andalus in Spain was a centre of Islamic civilisation for centuries, with the Alhambra palace." },
  { id: "gb", nameAr: "بريطانيا", nameEn: "United Kingdom", capitalAr: "لندن", capitalEn: "London", flag: "🇬🇧",
    continentAr: "أوروبا", continentEn: "Europe", regionAr: "شمال غرب أوروبا — جزر", regionEn: "Northwest Europe — islands",
    neighboursAr: "جزيرة جارتها الوحيدة بريًا أيرلندا", neighboursEn: "An island whose only land neighbour is Ireland",
    coastAr: "جزر تحيط بها مياه المحيط الأطلسي وبحر الشمال", coastEn: "Islands surrounded by the Atlantic and the North Sea",
    factAr: "ساعة بيج بن في لندن من أشهر رموز العالم، ويمر بها خط غرينتش.", factEn: "Big Ben in London is a world-famous symbol, and the Greenwich meridian passes through it." },
  { id: "us", nameAr: "أمريكا", nameEn: "United States", capitalAr: "واشنطن", capitalEn: "Washington, D.C.", flag: "🇺🇸",
    continentAr: "أمريكا الشمالية", continentEn: "North America", regionAr: "أمريكا الشمالية", regionEn: "North America",
    neighboursAr: "كندا والمكسيك", neighboursEn: "Canada and Mexico",
    coastAr: "تطل على المحيط الأطلسي والمحيط الهادي معًا", coastEn: "On both the Atlantic and Pacific Oceans",
    factAr: "أمريكا ٥٠ ولاية، وتمثال الحرية في نيويورك هدية من فرنسا.", factEn: "The USA has 50 states, and the Statue of Liberty in New York was a gift from France." },
  { id: "ca", nameAr: "كندا", nameEn: "Canada", capitalAr: "أوتاوا", capitalEn: "Ottawa", flag: "🇨🇦",
    continentAr: "أمريكا الشمالية", continentEn: "North America", regionAr: "شمال أمريكا الشمالية", regionEn: "Northern North America",
    neighboursAr: "أمريكا فقط بريًا", neighboursEn: "The United States only, by land",
    coastAr: "تطل على الأطلسي والهادي والقطبي، وبها شلالات نياجرا", coastEn: "On the Atlantic, Pacific and Arctic Oceans, with Niagara Falls",
    factAr: "كندا ثاني أكبر دولة في العالم مساحةً، ومشهورة بورقة القيقب في علمها.", factEn: "Canada is the world's second-largest country, famous for the maple leaf on its flag." },
  { id: "br", nameAr: "البرازيل", nameEn: "Brazil", capitalAr: "برازيليا", capitalEn: "Brasília", flag: "🇧🇷",
    continentAr: "أمريكا الجنوبية", continentEn: "South America", regionAr: "أمريكا الجنوبية", regionEn: "South America",
    neighboursAr: "الأرجنتين وبيرو وكولومبيا وفنزويلا وبوليفيا وغيرها", neighboursEn: "Argentina, Peru, Colombia, Venezuela, Bolivia and more",
    coastAr: "تطل على المحيط الأطلسي، وبها نهر الأمازون وأكبر غابة مطيرة", coastEn: "On the Atlantic Ocean, with the Amazon river and the largest rainforest",
    factAr: "البرازيل أكبر دولة في أمريكا الجنوبية، والبرتغالية لغتها الرسمية.", factEn: "Brazil is South America's largest country, and Portuguese is its official language." },
  { id: "jp", nameAr: "اليابان", nameEn: "Japan", capitalAr: "طوكيو", capitalEn: "Tokyo", flag: "🇯🇵",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "شرق آسيا — جزر", regionEn: "East Asia — islands",
    neighboursAr: "أرخبيل جزر، أقرب جيرانها كوريا والصين وروسيا عبر البحر", neighboursEn: "An island archipelago; its nearest neighbours across the sea are Korea, China and Russia",
    coastAr: "جزر تحيط بها مياه المحيط الهادي وبحر اليابان", coastEn: "Islands surrounded by the Pacific Ocean and the Sea of Japan",
    factAr: "اليابان تُسمى أرض الشمس المشرقة، وبها جبل فوجي الشهير.", factEn: "Japan is called the Land of the Rising Sun and holds the famous Mount Fuji." },
  { id: "cn", nameAr: "الصين", nameEn: "China", capitalAr: "بكين", capitalEn: "Beijing", flag: "🇨🇳",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "شرق آسيا", regionEn: "East Asia",
    neighboursAr: "روسيا والهند ومنغوليا وكوريا الشمالية وفيتنام وغيرها", neighboursEn: "Russia, India, Mongolia, North Korea, Vietnam and more",
    coastAr: "تطل على المحيط الهادي، وبها سور الصين العظيم", coastEn: "On the Pacific Ocean, with the Great Wall of China",
    factAr: "سور الصين العظيم أطول بناء صنعه الإنسان، والصين أكثر دول العالم سكانًا مع الهند.", factEn: "The Great Wall is the longest human-made structure, and China rivals India as the most populous country." },
  { id: "in", nameAr: "الهند", nameEn: "India", capitalAr: "نيودلهي", capitalEn: "New Delhi", flag: "🇮🇳",
    continentAr: "آسيا", continentEn: "Asia", regionAr: "جنوب آسيا", regionEn: "South Asia",
    neighboursAr: "باكستان والصين ونيبال وبنغلاديش وميانمار", neighboursEn: "Pakistan, China, Nepal, Bangladesh and Myanmar",
    coastAr: "شبه جزيرة تطل على المحيط الهندي وبحر العرب وخليج البنغال", coastEn: "A peninsula on the Indian Ocean, the Arabian Sea and the Bay of Bengal",
    factAr: "تاج محل في الهند من عجائب الدنيا، والهند موطن نهر الجانج المقدس عند الهندوس.", factEn: "The Taj Mahal in India is a world wonder, and India is home to the sacred Ganges river." },
  { id: "au", nameAr: "أستراليا", nameEn: "Australia", capitalAr: "كانبرا", capitalEn: "Canberra", flag: "🇦🇺",
    continentAr: "أوقيانوسيا", continentEn: "Oceania", regionAr: "قارة كاملة في نصف الكرة الجنوبي", regionEn: "A whole continent in the Southern Hemisphere",
    neighboursAr: "قارة جزيرة لا جيران بريين لها، أقربها إندونيسيا ونيوزيلندا", neighboursEn: "An island continent with no land neighbours; nearest are Indonesia and New Zealand",
    coastAr: "تحيط بها مياه المحيط الهادي والمحيط الهندي من كل جهة", coastEn: "Surrounded on all sides by the Pacific and Indian Oceans",
    factAr: "أستراليا أصغر قارة وأكبر جزيرة، ومشهورة بالكنغر والحاجز المرجاني العظيم.", factEn: "Australia is the smallest continent and largest island, famous for kangaroos and the Great Barrier Reef." },
  { id: "ru", nameAr: "روسيا", nameEn: "Russia", capitalAr: "موسكو", capitalEn: "Moscow", flag: "🇷🇺",
    continentAr: "أوروبا وآسيا", continentEn: "Europe and Asia", regionAr: "شمال أوراسيا", regionEn: "Northern Eurasia",
    neighboursAr: "الصين ومنغوليا وكازاخستان وأوكرانيا وفنلندا وغيرها كتير", neighboursEn: "China, Mongolia, Kazakhstan, Ukraine, Finland and many more",
    coastAr: "تطل على المحيط القطبي الشمالي والهادي، وهي أكبر دولة في العالم", coastEn: "On the Arctic and Pacific Oceans — the largest country in the world",
    factAr: "روسيا أكبر دولة في العالم مساحةً وتمتد على ١١ منطقة زمنية.", factEn: "Russia is the world's largest country and spans 11 time zones." },
  { id: "za", nameAr: "جنوب أفريقيا", nameEn: "South Africa", capitalAr: "بريتوريا", capitalEn: "Pretoria", flag: "🇿🇦",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "أقصى جنوب أفريقيا", regionEn: "The far south of Africa",
    neighboursAr: "ناميبيا وبوتسوانا وزيمبابوي وموزمبيق", neighboursEn: "Namibia, Botswana, Zimbabwe and Mozambique",
    coastAr: "تطل على المحيط الأطلسي والمحيط الهندي، وبها رأس الرجاء الصالح", coastEn: "On the Atlantic and Indian Oceans, with the Cape of Good Hope",
    factAr: "جنوب أفريقيا لها ٣ عواصم، وجبل الطاولة في كيب تاون من رموزها.", factEn: "South Africa has three capitals, and Table Mountain in Cape Town is its icon." },
  { id: "ng", nameAr: "نيجيريا", nameEn: "Nigeria", capitalAr: "أبوجا", capitalEn: "Abuja", flag: "🇳🇬",
    continentAr: "أفريقيا", continentEn: "Africa", regionAr: "غرب أفريقيا", regionEn: "West Africa",
    neighboursAr: "بنين والنيجر وتشاد والكاميرون", neighboursEn: "Benin, Niger, Chad and Cameroon",
    coastAr: "تطل على المحيط الأطلسي (خليج غينيا)، وبها نهر النيجر", coastEn: "On the Atlantic (Gulf of Guinea), with the Niger river",
    factAr: "نيجيريا أكبر دولة أفريقية من حيث عدد السكان.", factEn: "Nigeria is Africa's most populous country." },
];

// ------------------------------------------------------------------
// Modes & rounds
// ------------------------------------------------------------------
type ClueKind = "flag" | "capital" | "location";
type ModeId = ClueKind | "mixed";

interface ModeDef {
  id: ModeId;
  icon: typeof Flag;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
}
const MODES: ModeDef[] = [
  { id: "flag", icon: Flag, titleAr: "خمّن من العلم", titleEn: "Guess from the Flag",
    descAr: "هتشوف علم الدولة كبير قدامك — ألوانه ورموزه هي دليلك الوحيد. ١٠ جولات.", descEn: "You see the country's flag up large — its colours and symbols are your only clue. 10 rounds." },
  { id: "capital", icon: Landmark, titleAr: "خمّن من العاصمة", titleEn: "Guess from the Capital",
    descAr: "هتاخد اسم العاصمة بس، والمطلوب اسم الدولة اللي هي عاصمتها. ١٠ جولات.", descEn: "You get only the capital's name — name the country it belongs to. 10 rounds." },
  { id: "location", icon: MapPin, titleAr: "خمّن من مكانها على الخريطة", titleEn: "Guess from Its Place on the Map",
    descAr: "هتاخد مكانها في العالم: قارتها ومنطقتها وجيرانها وبحارها — من غير علم ولا عاصمة. ١٠ جولات.", descEn: "You get its place in the world: continent, region, neighbours and seas — no flag, no capital. 10 rounds." },
  { id: "mixed", icon: Shuffle, titleAr: "التحدي الشامل", titleEn: "Mixed Challenge",
    descAr: "كل جولة بدليل مختلف: مرة علم ومرة عاصمة ومرة موقع على الخريطة. ١٠ جولات.", descEn: "Every round brings a different clue: a flag, a capital, or a map location. 10 rounds." },
];

const ROUNDS = 10;
const ROUND_SECONDS = 20;

interface Round {
  country: Country;
  kind: ClueKind;
  options: Country[];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function buildRounds(mode: ModeId): Round[] {
  const picked = shuffle(COUNTRIES).slice(0, ROUNDS);
  return picked.map((country, i) => {
    const kind: ClueKind = mode === "mixed"
      ? (["flag", "capital", "location"] as ClueKind[])[i % 3]!
      : mode;
    const others = shuffle(COUNTRIES.filter((c) => c.id !== country.id)).slice(0, 3);
    return { country, kind, options: shuffle([country, ...others]) };
  });
}

// ------------------------------------------------------------------
// Persistence — best run per mode lives on the device.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.country-guess.v1";
interface GuessBest { bestScore: number; bestCorrect: number; plays: number }
type BestMap = Partial<Record<ModeId, GuessBest>>;
function loadBest(): BestMap {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") return parsed as BestMap;
  } catch { /* private mode */ }
  return {};
}
function saveBest(map: BestMap) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function CountryGuessScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [phase, setPhase] = useState<"pick" | "play" | "done">("pick");
  const [mode, setMode] = useState<ModeId>("flag");
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lastGain, setLastGain] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [elapsed, setElapsed] = useState(0);
  const [best, setBest] = useState<BestMap>(loadBest);
  const timerRef = useRef<number | null>(null);

  const round = rounds[roundIdx] ?? null;
  const answered = picked !== null || timedOut;
  const isCorrect = round !== null && picked === round.country.id;
  const modeDef = MODES.find((m) => m.id === mode) ?? MODES[0]!;
  const maxPossible = ROUNDS * (100 + ROUND_SECONDS * 3 + 40);
  const stars = correctCount >= 9 ? 3 : correctCount >= 6 ? 2 : correctCount >= 3 ? 1 : 0;

  const stopTimer = useCallback(() => {
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  // Per-round countdown: ticks in tenths so the bar drains smoothly.
  useEffect(() => {
    if (phase !== "play" || answered) { stopTimer(); return; }
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.round((prev - 0.1) * 10) / 10;
        if (next <= 0) {
          stopTimer();
          setTimedOut(true);
          setStreak(0);
          setLastGain(0);
          return 0;
        }
        return next;
      });
      setElapsed((e) => e + 0.1);
    }, 100);
    return stopTimer;
  }, [phase, roundIdx, answered, stopTimer]);

  useEffect(() => stopTimer, [stopTimer]);

  const startGame = (m: ModeId) => {
    stopTimer();
    setMode(m);
    setRounds(buildRounds(m));
    setRoundIdx(0);
    setPicked(null);
    setTimedOut(false);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setBestStreak(0);
    setLastGain(0);
    setTimeLeft(ROUND_SECONDS);
    setElapsed(0);
    setPhase("play");
  };

  const answer = (countryId: string) => {
    if (!round || answered) return;
    stopTimer();
    setPicked(countryId);
    if (countryId === round.country.id) {
      const gain = 100 + Math.ceil(timeLeft) * 3 + streak * 10;
      setLastGain(gain);
      setScore((s) => s + gain);
      setCorrectCount((c) => c + 1);
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
    } else {
      setLastGain(0);
      setStreak(0);
    }
  };

  const finishGame = useCallback((finalScore: number, finalCorrect: number) => {
    setBest((prev) => {
      const old = prev[mode];
      const entry: GuessBest = {
        bestScore: Math.max(old?.bestScore ?? 0, finalScore),
        bestCorrect: Math.max(old?.bestCorrect ?? 0, finalCorrect),
        plays: (old?.plays ?? 0) + 1,
      };
      const map = { ...prev, [mode]: entry };
      saveBest(map);
      return map;
    });
    setPhase("done");
  }, [mode]);

  const nextRound = () => {
    if (roundIdx + 1 >= rounds.length) {
      finishGame(score, correctCount);
      return;
    }
    setRoundIdx(roundIdx + 1);
    setPicked(null);
    setTimedOut(false);
    setLastGain(0);
    setTimeLeft(ROUND_SECONDS);
  };

  const clueKindLabel = (kind: ClueKind) =>
    kind === "flag" ? L(lang, "من العلم", "From the flag")
      : kind === "capital" ? L(lang, "من العاصمة", "From the capital")
      : L(lang, "من موقعها على الخريطة", "From its map location");

  const completedModes = useMemo(
    () => MODES.filter((m) => (best[m.id]?.plays ?? 0) > 0).length,
    [best],
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={phase === "play" ? () => { stopTimer(); setPhase("pick"); } : onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Globe className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "لعبة تخمين الدولة", "Guess the Country")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {phase === "pick" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "لعبة جغرافيا سريعة: ١٠ دول، وكل دولة بدليل واحد — علمها، أو عاصمتها، أو مكانها على خريطة العالم. عندك ٢٠ ثانية في كل جولة: كل ما جاوبت أسرع خدت نقاط أكتر، والإجابات الصح ورا بعض بتعمل سلسلة نارية ببونص زيادة. وبعد كل جولة هتاخد معلومة حقيقية عن الدولة.",
                "A fast geography game: 10 countries, each with a single clue — its flag, its capital, or its place on the world map. You have 20 seconds per round: the faster you answer, the more you score, and consecutive correct answers build a fire streak with bonus points. After every round you get a real fact about the country.")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <Trophy className="h-4 w-4" />
                {L(lang, `جرّبت ${num(completedModes, lang)} من ${num(MODES.length, lang)} أوضاع`, `Tried ${completedModes} of ${MODES.length} modes`)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1">
                <Globe className="h-4 w-4 text-accent" />
                {L(lang, `${num(COUNTRIES.length, lang)} دولة حقيقية بعواصمها وأعلامها`, `${COUNTRIES.length} real countries with their capitals and flags`)}
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-3" role="group" aria-label={L(lang, "اختر وضع اللعب", "Choose a game mode")}>
            {MODES.map((m) => {
              const b = best[m.id];
              return (
                <button key={m.id} type="button" onClick={() => startGame(m.id)}
                  className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <m.icon className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-ink">{L(lang, m.titleAr, m.titleEn)}</span>
                        <span className="flex items-center gap-1 rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                          <Clock className="h-3 w-3" /> {L(lang, "٢٠ ثانية × ١٠ جولات", "20s × 10 rounds")}
                        </span>
                        {b && (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                            <Check className="h-3 w-3" /> {L(lang, "اتلعبت قبل كده", "Played before")}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-dim">{L(lang, m.descAr, m.descEn)}</span>
                      {b && (
                        <span className="mt-1.5 block text-xs font-bold text-dim">
                          {L(lang, `أحسن نتيجة: ${num(b.bestScore, lang)} نقطة (${num(b.bestCorrect, lang)} من ١٠ صح) · لعبتها ${num(b.plays, lang)} مرة`,
                            `Best: ${b.bestScore} points (${b.bestCorrect} of 10 correct) · played ${b.plays}×`)}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === "play" && round && (
        <div>
          {/* ---- run stats ---- */}
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-ink">{L(lang, modeDef.titleAr, modeDef.titleEn)}</span>
              <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">{clueKindLabel(round.kind)}</span>
              <span className="ms-auto flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1 text-sm font-bold" style={{ color: "var(--gold)" }}>
                <Star className="h-4 w-4" /> {num(score, lang)} {L(lang, "نقطة", "pts")}
              </span>
              {streak >= 2 && (
                <span className="flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold text-white" style={{ background: "#e0641f" }}>
                  <Flame className="h-4 w-4" /> ×{num(streak, lang)}
                </span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={roundIdx + (answered ? 1 : 0)} aria-valuemin={0} aria-valuemax={ROUNDS}
                aria-label={L(lang, "تقدم الجولات", "Round progress")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${((roundIdx + (answered ? 1 : 0)) / ROUNDS) * 100}%`, background: "var(--accent)" }} />
              </div>
              <span className="text-xs font-bold text-dim">
                {L(lang, `جولة ${num(roundIdx + 1, lang)} من ${num(ROUNDS, lang)}`, `Round ${roundIdx + 1} of ${ROUNDS}`)}
              </span>
            </div>
            {/* countdown bar */}
            <div className="mt-3 flex items-center gap-2">
              <span className={`flex items-center gap-1 text-sm font-black ${timeLeft <= 5 && !answered ? "anim-shake" : ""}`}
                style={{ color: timeLeft <= 5 && !answered ? "var(--bad)" : "var(--text)" }} role="timer"
                aria-label={L(lang, "الوقت المتبقي", "Time left")}>
                <Clock className="h-4 w-4" /> {num(Math.ceil(timeLeft), lang)}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface2">
                <div className="h-full rounded-full transition-[width] duration-100"
                  style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%`, background: timeLeft <= 5 ? "var(--bad)" : "var(--accent)" }} />
              </div>
              <span className="text-xs font-bold text-dim">
                {L(lang, `صح: ${num(correctCount, lang)}`, `Correct: ${correctCount}`)}
              </span>
            </div>
          </div>

          {/* ---- the clue card ---- */}
          <section aria-label={L(lang, "دليل الدولة", "Country clue")}
            className="pop-in overflow-hidden rounded-3xl border border-line bg-surface shadow-sm" key={roundIdx}>
            {round.kind === "flag" && (
              <div className="flex flex-col items-center px-4 py-7 text-center">
                <span className="text-[92px] leading-none" role="img"
                  aria-label={L(lang, "علم الدولة المطلوب تخمينها", "Flag of the country to guess")}>
                  {round.country.flag}
                </span>
                <p className="mt-4 font-display text-lg font-bold text-ink">
                  {L(lang, "علم أي دولة ده؟", "Which country's flag is this?")}
                </p>
                <p className="mt-1 text-sm text-dim">
                  {L(lang, "بص على الألوان والرموز اللي في العلم كويس.", "Look closely at the flag's colours and symbols.")}
                </p>
              </div>
            )}
            {round.kind === "capital" && (
              <div className="flex flex-col items-center px-4 py-7 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accentsoft text-accent">
                  <Landmark className="h-8 w-8" />
                </span>
                <p className="mt-3 text-sm font-bold text-dim">{L(lang, "العاصمة هي", "The capital is")}</p>
                <p className="mt-1 font-display text-3xl font-black text-ink">
                  {lang === "ar" ? round.country.capitalAr : round.country.capitalEn}
                </p>
                <p className="mt-2 font-display text-lg font-bold text-ink">
                  {L(lang, "دي عاصمة أي دولة؟", "Which country is this the capital of?")}
                </p>
              </div>
            )}
            {round.kind === "location" && (
              <div className="px-4 py-5">
                <div className="flex flex-col items-center text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accentsoft text-accent">
                    <Compass className="h-8 w-8" />
                  </span>
                  <p className="mt-3 font-display text-lg font-bold text-ink">
                    {L(lang, "أي دولة مكانها كده على الخريطة؟", "Which country sits here on the map?")}
                  </p>
                </div>
                <dl className="mt-4 grid gap-2">
                  <div className="flex items-start gap-2.5 rounded-2xl bg-surface2 px-3.5 py-2.5">
                    <Globe className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                    <p className="text-sm leading-relaxed text-ink">
                      <span className="font-bold">{L(lang, "القارة والمنطقة: ", "Continent & region: ")}</span>
                      {lang === "ar" ? `${round.country.continentAr} — ${round.country.regionAr}` : `${round.country.continentEn} — ${round.country.regionEn}`}
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-2xl bg-surface2 px-3.5 py-2.5">
                    <MapPin className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                    <p className="text-sm leading-relaxed text-ink">
                      <span className="font-bold">{L(lang, "جيرانها: ", "Its neighbours: ")}</span>
                      {lang === "ar" ? round.country.neighboursAr : round.country.neighboursEn}
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-2xl bg-surface2 px-3.5 py-2.5">
                    <Compass className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                    <p className="text-sm leading-relaxed text-ink">
                      <span className="font-bold">{L(lang, "سواحلها وطبيعتها: ", "Its coasts & nature: ")}</span>
                      {lang === "ar" ? round.country.coastAr : round.country.coastEn}
                    </p>
                  </div>
                </dl>
              </div>
            )}
          </section>

          {/* ---- options ---- */}
          <div className="mt-4 grid grid-cols-2 gap-2.5" role="group" aria-label={L(lang, "اختر الدولة", "Choose the country")}>
            {round.options.map((opt) => {
              const isPicked = picked === opt.id;
              const isAnswer = opt.id === round.country.id;
              const showState = answered;
              return (
                <button key={opt.id} type="button" disabled={answered}
                  onClick={() => answer(opt.id)}
                  aria-label={lang === "ar" ? opt.nameAr : opt.nameEn}
                  className="flex items-center gap-2 rounded-2xl border px-3.5 py-3.5 text-start font-display text-base font-bold transition active:scale-[0.98]"
                  style={{
                    borderColor: showState && isAnswer ? "var(--good)" : showState && isPicked ? "var(--bad)" : "var(--border)",
                    background: showState && isAnswer ? "var(--good-soft)" : showState && isPicked ? "var(--bad-soft)" : "var(--surface)",
                    color: showState && isAnswer ? "var(--good)" : showState && isPicked ? "var(--bad)" : "var(--text)",
                    opacity: showState && !isAnswer && !isPicked ? 0.6 : 1,
                  }}>
                  <span className="text-2xl leading-none" aria-hidden="true">{answered ? opt.flag : "🌍"}</span>
                  <span className="min-w-0 flex-1 truncate">{lang === "ar" ? opt.nameAr : opt.nameEn}</span>
                  {showState && isAnswer && <Check className="h-5 w-5 shrink-0" />}
                  {showState && isPicked && !isAnswer && <X className="h-5 w-5 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* ---- feedback ---- */}
          {answered && (
            <div className="pop-in mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" role="status">
              <p className="font-display text-base font-bold"
                style={{ color: timedOut ? "var(--bad)" : isCorrect ? "var(--good)" : "var(--bad)" }}>
                {timedOut
                  ? L(lang, `⏰ الوقت خلص! الدولة كانت «${round.country.nameAr}» — عاصمتها ${round.country.capitalAr}.`,
                      `⏰ Time's up! It was ${round.country.nameEn} — capital ${round.country.capitalEn}.`)
                  : isCorrect
                    ? L(lang, `🎉 صح! «${round.country.nameAr}» — كسبت ${num(lastGain, lang)} نقطة${streak >= 2 ? ` وسلسلتك وصلت ×${num(streak, lang)}` : ""}.`,
                        `🎉 Correct! ${round.country.nameEn} — you earned ${lastGain} points${streak >= 2 ? ` and your streak is ×${streak}` : ""}.`)
                    : L(lang, `مش دي — الدولة الصح «${round.country.nameAr}» وعاصمتها ${round.country.capitalAr}.`,
                        `Not that one — it was ${round.country.nameEn}, capital ${round.country.capitalEn}.`)}
              </p>
              <p className="mt-2 rounded-2xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-accent">
                {L(lang, "معلومة: ", "Fact: ")}{lang === "ar" ? round.country.factAr : round.country.factEn}
              </p>
              <button type="button" onClick={nextRound}
                className="mt-3 w-full rounded-2xl px-4 py-3 font-display text-base font-bold text-white transition active:scale-[0.99]"
                style={{ background: "var(--accent)" }}>
                {roundIdx + 1 >= rounds.length ? L(lang, "شوف النتيجة", "See the result") : L(lang, "الدولة اللي بعدها", "Next country")}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in rounded-3xl border border-line bg-surface p-6 text-center shadow-sm">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-goldsoft" style={{ color: "var(--gold)" }}>
            <Trophy className="h-8 w-8" />
          </span>
          <h2 className="mt-3 font-display text-2xl font-black text-ink">
            {correctCount >= 9 ? L(lang, "خبير جغرافيا!", "Geography expert!")
              : correctCount >= 6 ? L(lang, "رحّالة ممتاز!", "Great explorer!")
              : correctCount >= 3 ? L(lang, "بداية حلوة يا رحّالة!", "Nice start, explorer!")
              : L(lang, "الخريطة لسه مستنياك!", "The map is still waiting for you!")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang, `خمّنت ${num(correctCount, lang)} من ${num(ROUNDS, lang)} دول صح في وضع «${modeDef.titleAr}» خلال ${fmtTime(Math.round(elapsed), lang)}.`,
              `You guessed ${correctCount} of ${ROUNDS} countries in “${modeDef.titleEn}” mode in ${fmtTime(Math.round(elapsed), lang)}.`)}
          </p>
          <div className="mt-3 flex items-center justify-center gap-1" aria-label={L(lang, `تقييم ${num(stars, lang)} من ٣ نجوم`, `Rated ${stars} of 3 stars`)}>
            {[1, 2, 3].map((i) => (
              <Star key={i} className="h-7 w-7" style={{ color: "var(--gold)", fill: i <= stars ? "var(--gold)" : "transparent" }} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="font-display text-lg font-black text-ink">{num(score, lang)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "نقطة", "points")}</div>
            </div>
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="font-display text-lg font-black text-ink">{num(correctCount, lang)}/{num(ROUNDS, lang)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "إجابات صح", "correct")}</div>
            </div>
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="flex items-center justify-center gap-1 font-display text-lg font-black text-ink">
                <Flame className="h-4.5 w-4.5" style={{ color: "#e0641f" }} /> {num(bestStreak, lang)}
              </div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "أطول سلسلة", "best streak")}</div>
            </div>
          </div>
          {best[mode] && (
            <p className="mt-3 text-xs font-bold text-dim">
              {L(lang, `أحسن نتيجة في الوضع ده: ${num(best[mode]!.bestScore, lang)} نقطة (${num(best[mode]!.bestCorrect, lang)} من ١٠ صح)`,
                `Best in this mode: ${best[mode]!.bestScore} points (${best[mode]!.bestCorrect} of 10 correct)`)}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={() => startGame(mode)}
              className="flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-display text-base font-bold text-white transition active:scale-[0.99]"
              style={{ background: "var(--accent)" }}>
              <RotateCcw className="h-5 w-5" />
              {L(lang, "العب تاني بنفس الوضع", "Play again in this mode")}
            </button>
            <button type="button" onClick={() => setPhase("pick")}
              className="rounded-2xl border border-line bg-surface px-4 py-3 font-display text-base font-bold text-ink transition active:scale-[0.99]">
              {L(lang, "جرّب وضع تاني", "Try another mode")}
            </button>
          </div>
          <p className="mt-3 text-[11px] text-dim">
            {L(lang, `النقاط من أصل تقريبي ${num(maxPossible, lang)} — السرعة والسلسلة بيزوّدوك.`, `Points out of roughly ${maxPossible} — speed and streaks push you up.`)}
          </p>
        </div>
      )}
    </main>
  );
}
