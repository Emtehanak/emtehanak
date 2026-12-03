// استكشف وتعلّم — three interactive explorers in one screen:
//   1) خريطة مصر التفاعلية: a REAL map of Egypt (the Meta maps
//      vector control, fitted to the country) with a numbered pin on
//      each of Egypt's 27 governorates at its true geocoded capital
//      coordinates — tap a pin to read about the governorate, or play
//      the "where is it?" quiz and tap the right pin. Where the vector
//      control cannot run, the same governorates show on a stored
//      static map image of Egypt (fetched from Meta's static endpoint
//      at build time); tapping the image converts the tap back to
//      coordinates and picks the nearest governorate, so the quiz
//      works there too.
//   2) جسم الإنسان التفاعلي: a real anatomical plate of the human
//      body (medical-atlas illustration, organs drawn in their true
//      positions) — tap an organ on the figure to learn what it does,
//      with a quick question per organ.
//   3) الجدول الدوري التفاعلي: the full 118-element table — tap an
//      element for its card (symbol, atomic number, mass, category,
//      state at room temperature, density, melting point, everyday
//      uses and a fun fact), with search and category filters.
// All content is built-in curriculum reference data; nothing here is
// fetched. Bilingual inline (ar/en) like the rest of the platform.

import { useEffect, useRef, useState } from "react";
import {
Atom, Bone, Brain, Check, ChevronLeft, ChevronRight, Eye, Heart,
Landmark, MapPin, Moon, Search, Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";
import { HumanBody3D } from "./HumanBody3D";
import egyptMapImg from "./assets/egypt-map.jpg";
import humanBodyImg from "./assets/human-body.webp";
// Meta maps runtime (sets globalThis.HatchMaps) + the bundled helpers.
import "./map/hatch-maps.css";
import "./map/hatch-maps.js";
import { mountMap } from "./map/map-helpers";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ==================== Egypt map ====================

interface Place {
  id: string;
  // True coordinates of the city / landmark, resolved with the map
  // geocoder (city-level matches) — the pins sit where the places
  // really are on the map of Egypt.
  lat: number;
  lng: number;
  nameAr: string;
  nameEn: string;
  kind: "gov" | "landmark";
  infoAr: string;
  infoEn: string;
  factAr: string;
  factEn: string;
}

const PLACES: Place[] = [
  { id: "cairo", lat: 30.04427, lng: 31.23525, nameAr: "القاهرة", nameEn: "Cairo", kind: "gov", infoAr: "عاصمة مصر وأكبر مدنها، وتُلقَّب بمدينة الألف مئذنة لكثرة مساجدها التاريخية.", infoEn: "Egypt's capital and largest city, nicknamed the City of a Thousand Minarets for its historic mosques.", factAr: "فيها الجامع الأزهر وقلعة صلاح الدين وخان الخليلي.", factEn: "Home to Al-Azhar Mosque, the Citadel of Saladin and Khan el-Khalili." },
  { id: "giza", lat: 29.97258, lng: 31.14564, nameAr: "الجيزة", nameEn: "Giza", kind: "gov", infoAr: "محافظة على الضفة الغربية للنيل قبالة القاهرة، فيها أهرامات الجيزة الثلاثة (خوفو وخفرع ومنقرع) وأبو الهول، وهي آخر عجائب الدنيا السبع الباقية.", infoEn: "Governorate on the Nile's west bank facing Cairo, home to the three Giza pyramids (Khufu, Khafre, Menkaure) and the Sphinx — the last surviving wonder of the ancient world.", factAr: "هرم خوفو ظل أطول بناء في العالم أكثر من 3800 سنة.", factEn: "Khufu's pyramid was the world's tallest structure for over 3,800 years." },
  { id: "alex", lat: 31.2105, lng: 29.91253, nameAr: "الإسكندرية", nameEn: "Alexandria", kind: "gov", infoAr: "ثاني أكبر مدينة مصرية وعروس البحر المتوسط، أسسها الإسكندر الأكبر سنة 331 ق.م.", infoEn: "Egypt's second city and Bride of the Mediterranean, founded by Alexander the Great in 331 BC.", factAr: "فيها مكتبة الإسكندرية الجديدة وقلعة قايتباي مكان منارة الإسكندرية القديمة.", factEn: "Home to the modern Bibliotheca Alexandrina and Qaitbay Citadel, on the site of the ancient Lighthouse." },
  { id: "beheira", lat: 31.03963, lng: 30.45817, nameAr: "البحيرة — دمنهور", nameEn: "Beheira — Damanhur", kind: "gov", infoAr: "من أكبر محافظات الدلتا الزراعية في شمال مصر، عاصمتها دمنهور، وتشتهر بزراعة القطن والقمح والفواكه.", infoEn: "One of the Delta's largest farming governorates in northern Egypt; its capital is Damanhur, and it is known for cotton, wheat and fruit.", factAr: "فيها مدينة رشيد عند مصب فرع رشيد، حيث وُجد حجر رشيد الذي ساعد في فك رموز الكتابة الهيروغليفية.", factEn: "It holds the city of Rosetta at the mouth of the Rosetta branch, where the Rosetta Stone — the key to deciphering hieroglyphs — was found." },
  { id: "kafrelsheikh", lat: 31.10917, lng: 30.93411, nameAr: "كفر الشيخ", nameEn: "Kafr El Sheikh", kind: "gov", infoAr: "محافظة في شمال الدلتا تطل على البحر المتوسط وبحيرة البرلس، ومن أهم محافظات مصر في صيد الأسماك وزراعة الأرز.", infoEn: "A northern Delta governorate on the Mediterranean and Lake Burullus, among Egypt's most important for fishing and rice farming.", factAr: "بحيرة البرلس من أكبر بحيرات مصر الشمالية، وهي محمية طبيعية ومحطة مهمة للطيور المهاجرة.", factEn: "Lake Burullus is one of Egypt's largest northern lakes — a nature reserve and a key stop for migrating birds." },
  { id: "damietta", lat: 31.4192, lng: 31.81796, nameAr: "دمياط", nameEn: "Damietta", kind: "gov", infoAr: "محافظة عند مصب فرع دمياط في البحر المتوسط، تشتهر عالمياً بصناعة الأثاث، وبصيد الأسماك والحلويات.", infoEn: "Governorate where the Damietta branch of the Nile meets the Mediterranean, world-famous for furniture making, and known for fishing and sweets.", factAr: "فيها رأس البر حيث يلتقي نهر النيل بالبحر المتوسط، وميناء دمياط من أهم موانئ مصر.", factEn: "It holds Ras El Bar, where the Nile meets the Mediterranean, and Damietta Port, one of Egypt's major ports." },
  { id: "portsaid", lat: 31.26004, lng: 32.28612, nameAr: "بورسعيد", nameEn: "Port Said", kind: "gov", infoAr: "مدينة عند المدخل الشمالي لقناة السويس، نشأت مع حفر القناة سنة 1859.", infoEn: "City at the northern entrance of the Suez Canal, founded when the canal was dug in 1859.", factAr: "قناة السويس تربط البحر المتوسط بالبحر الأحمر وتختصر رحلة السفن حول أفريقيا.", factEn: "The Suez Canal links the Mediterranean to the Red Sea, saving ships the trip around Africa." },
  { id: "northsinai", lat: 31.1269, lng: 33.8061, nameAr: "شمال سيناء — العريش", nameEn: "North Sinai — Arish", kind: "gov", infoAr: "محافظة في شمال شرق سيناء تطل على البحر المتوسط، عاصمتها العريش، وتشتهر بشواطئ النخيل وزراعة الزيتون والخوخ.", infoEn: "Governorate in northeastern Sinai on the Mediterranean; its capital Arish is known for palm-lined beaches and olive and peach farming.", factAr: "مرّ بها طريق حورس الحربي القديم الذي ربط مصر القديمة بفلسطين والشام.", factEn: "The ancient Horus military road, linking ancient Egypt with Palestine and the Levant, passed through it." },
  { id: "ismailia", lat: 30.60314, lng: 32.27927, nameAr: "الإسماعيلية", nameEn: "Ismailia", kind: "gov", infoAr: "مدينة على الضفة الغربية لقناة السويس وتشتهر بحدائقها وبطيخها ومانجوها.", infoEn: "City on the west bank of the Suez Canal, famous for its gardens and mangoes.", factAr: "فيها مقر هيئة قناة السويس.", factEn: "It hosts the Suez Canal Authority headquarters." },
  { id: "fayoum", lat: 29.30843, lng: 30.84418, nameAr: "الفيوم", nameEn: "Faiyum", kind: "gov", infoAr: "واحة خضراء جنوب غرب القاهرة، فيها بحيرة قارون ووادي الريان وشلالاته.", infoEn: "A green oasis southwest of Cairo, with Lake Qarun and the Wadi El Rayan waterfalls.", factAr: "فيها أقدم مدينة مصرية مخططة: مدينة كرانيس الأثرية، وحفريات وادي الحيتان.", factEn: "It holds the Wadi El Hitan (Whale Valley) fossil site, a UNESCO World Heritage Site." },
  { id: "benisuef", lat: 29.07583, lng: 31.09673, nameAr: "بني سويف", nameEn: "Beni Suef", kind: "gov", infoAr: "محافظة في شمال الصعيد على نهر النيل جنوب القاهرة، تشتهر بصناعة الأسمنت والنباتات الطبية والعطرية.", infoEn: "A northern Upper Egypt governorate on the Nile south of Cairo, known for cement making and medicinal and aromatic plants.", factAr: "قربها هرم ميدوم الذي بناه الملك سنفرو، وهو من أقدم الأهرامات المصرية وحلقة وصل بين الهرم المدرج والهرم الكامل.", factEn: "Near it stands the Meidum Pyramid, built by King Sneferu — one of Egypt's oldest pyramids, a link between the step pyramid and the true pyramid." },
  { id: "minya", lat: 28.08686, lng: 30.76002, nameAr: "المنيا", nameEn: "Minya", kind: "gov", infoAr: "محافظة في صعيد مصر على نهر النيل، تُلقَّب بعروس الصعيد.", infoEn: "An Upper Egypt governorate on the Nile, nicknamed the Bride of Upper Egypt.", factAr: "قربها مقابر بني حسن الفرعونية وتل العمارنة عاصمة أخناتون.", factEn: "Near it are the Beni Hassan tombs and Tell el-Amarna, Akhenaten's capital." },
  { id: "asyut", lat: 27.18261, lng: 31.18335, nameAr: "أسيوط", nameEn: "Asyut", kind: "gov", infoAr: "من أكبر محافظات الصعيد، مركز تجاري مهم على نهر النيل.", infoEn: "One of Upper Egypt's largest governorates and an important Nile trading centre.", factAr: "فيها قناطر أسيوط التي تنظّم مياه النيل للري.", factEn: "Its barrage regulates Nile water for irrigation." },
  { id: "sohag", lat: 26.55513, lng: 31.69545, nameAr: "سوهاج", nameEn: "Sohag", kind: "gov", infoAr: "محافظة صعيدية فيها مدينة أبيدوس، من أقدس المدن عند المصريين القدماء.", infoEn: "An Upper Egypt governorate containing Abydos, one of the most sacred cities of ancient Egypt.", factAr: "معبد سيتي الأول في أبيدوس يضم قائمة ملوك مصر الشهيرة.", factEn: "Seti I's temple at Abydos holds the famous Abydos King List." },
  { id: "qena", lat: 26.16534, lng: 32.72468, nameAr: "قنا", nameEn: "Qena", kind: "gov", infoAr: "محافظة عند منعطف نهر النيل، فيها معبد دندرة الشهير بزودياكه الفلكي.", infoEn: "Governorate at the Nile's great bend, home to the Dendera Temple and its famous zodiac ceiling.", factAr: "معبد دندرة كان مخصصاً لعبادة الإلهة حتحور.", factEn: "Dendera Temple was dedicated to the goddess Hathor." },
  { id: "luxor", lat: 25.70231, lng: 32.64934, nameAr: "الأقصر", nameEn: "Luxor", kind: "gov", infoAr: "طيبة القديمة، عاصمة مصر في عصر الدولة الحديثة، وتضم ثلث آثار العالم تقريباً.", infoEn: "Ancient Thebes, capital of New Kingdom Egypt, holding roughly a third of the world's monuments.", factAr: "فيها معبد الكرنك ووادي الملوك حيث مقبرة توت عنخ آمون.", factEn: "Home to Karnak Temple and the Valley of the Kings, where Tutankhamun's tomb was found." },
  { id: "aswan", lat: 24.09007, lng: 32.89857, nameAr: "أسوان", nameEn: "Aswan", kind: "gov", infoAr: "بوابة مصر الجنوبية، فيها السد العالي ومعبد فيلة وجزيرة النباتات.", infoEn: "Egypt's southern gateway, home to the High Dam, Philae Temple and the Botanical Island.", factAr: "السد العالي (1970) يحجز مياه النيل في بحيرة ناصر ويولّد كهرباء ويحمي من الفيضان والجفاف.", factEn: "The High Dam (1970) stores Nile water in Lake Nasser, generates power and guards against flood and drought." },
  { id: "hurghada", lat: 27.25055, lng: 33.81763, nameAr: "الغردقة — البحر الأحمر", nameEn: "Hurghada — Red Sea", kind: "gov", infoAr: "مدينة سياحية على البحر الأحمر تشتهر بالشعاب المرجانية والغوص.", infoEn: "A Red Sea resort city famous for coral reefs and diving.", factAr: "البحر الأحمر من أغنى بحار العالم بالشعاب المرجانية والأسماك الملونة.", factEn: "The Red Sea is among the world's richest seas in coral reefs and colourful fish." },
  { id: "sharm", lat: 27.86957, lng: 34.30423, nameAr: "شرم الشيخ — جنوب سيناء", nameEn: "Sharm El Sheikh — South Sinai", kind: "gov", infoAr: "مدينة عند طرف سيناء الجنوبي بين خليج السويس وخليج العقبة، قرب محمية رأس محمد.", infoEn: "City at Sinai's southern tip between the Gulfs of Suez and Aqaba, near Ras Mohammed National Park.", factAr: "شبه جزيرة سيناء تربط قارتي أفريقيا وآسيا.", factEn: "The Sinai Peninsula links the continents of Africa and Asia." },
  { id: "mansoura", lat: 31.04246, lng: 31.3746, nameAr: "المنصورة — الدقهلية", nameEn: "Mansoura — Dakahlia", kind: "gov", infoAr: "مدينة في دلتا النيل الشرقية، تشتهر بجامعتها وطبها خاصة مركز الكلى الشهير.", infoEn: "A city in the eastern Nile Delta, famous for its university and its renowned kidney centre.", factAr: "دلتا النيل تكونت من طمي النهر وتشبه المروحة أو حرف الدلتا اليوناني Δ.", factEn: "The Nile Delta was built from river silt and fans out like the Greek letter Δ." },
  { id: "qalyubia", lat: 30.44852, lng: 31.18244, nameAr: "القليوبية — بنها", nameEn: "Qalyubia — Banha", kind: "gov", infoAr: "محافظة عند رأس الدلتا شمال القاهرة مباشرة، عاصمتها بنها، وتُعد بوابة الدلتا وتشتهر بالعسل والبرتقال والصناعات الغذائية.", infoEn: "Governorate at the head of the Delta, just north of Cairo; its capital Banha is the Delta's gateway, known for honey, oranges and food industries.", factAr: "فيها القناطر الخيرية التي بُنيت في عصر محمد علي لتنظيم توزيع مياه النيل على فروع الدلتا.", factEn: "It holds the Delta Barrage (El-Qanater El-Khayreya), built under Muhammad Ali to regulate Nile water into the Delta's branches." },
  { id: "monufia", lat: 30.55618, lng: 31.01887, nameAr: "المنوفية — شبين الكوم", nameEn: "Monufia — Shibin El Kom", kind: "gov", infoAr: "محافظة في جنوب الدلتا بين فرعي رشيد ودمياط، عاصمتها شبين الكوم، ومن أكثر محافظات مصر كثافة سكانية وتشتهر بالزراعة.", infoEn: "A southern Delta governorate between the Rosetta and Damietta branches; its capital is Shibin El Kom, and it is among Egypt's most densely populated, farming governorates.", factAr: "وُلد فيها الرئيس محمد أنور السادات في قرية ميت أبو الكوم.", factEn: "President Muhammad Anwar El-Sadat was born here, in the village of Mit Abu El Kom." },
  { id: "tanta", lat: 30.78166, lng: 30.99566, nameAr: "طنطا — الغربية", nameEn: "Tanta — Gharbia", kind: "gov", infoAr: "مدينة في قلب دلتا النيل، تشتهر بالحلويات والحمص ومسجد السيد البدوي.", infoEn: "A city in the heart of the Nile Delta, famous for sweets and the El-Sayyid El-Badawi Mosque.", factAr: "الدلتا من أخصب أراضي مصر الزراعية وبها معظم سكان الريف.", factEn: "The Delta is among Egypt's most fertile farmland and home to most of its rural population." },
  { id: "sharkia", lat: 30.58628, lng: 31.51119, nameAr: "الشرقية — الزقازيق", nameEn: "Sharkia — Zagazig", kind: "gov", infoAr: "من أكبر محافظات الدلتا الشرقية، عاصمتها الزقازيق، وتشتهر بالزراعة وتربية الخيول العربية الأصيلة.", infoEn: "One of the largest eastern Delta governorates; its capital is Zagazig, and it is known for farming and breeding purebred Arabian horses.", factAr: "فيها آثار صان الحجر (تانيس) وتل بسطة، من أهم مدن مصر القديمة وعواصمها في عصر الأسرات الأخيرة.", factEn: "It holds the ruins of Tanis (San El Hagar) and Tell Basta — major ancient Egyptian cities and late-period capitals." },
  { id: "matrouh", lat: 31.35638, lng: 27.23842, nameAr: "مرسى مطروح", nameEn: "Marsa Matrouh", kind: "gov", infoAr: "مدينة ساحلية على البحر المتوسط في أقصى الشمال الغربي، شواطئها من أجمل شواطئ مصر.", infoEn: "A Mediterranean coastal city in the far northwest, with some of Egypt's most beautiful beaches.", factAr: "غربها واحة سيوة الشهيرة بعيون المياه ومعبد الوحي للإسكندر الأكبر.", factEn: "West of it lies Siwa Oasis, famous for its springs and the Oracle Temple visited by Alexander the Great." },
  { id: "newvalley", lat: 25.44683, lng: 30.54944, nameAr: "الوادي الجديد — الخارجة", nameEn: "New Valley — Kharga", kind: "gov", infoAr: "أكبر محافظات مصر مساحةً (حوالي 44% من مساحة البلاد) في الصحراء الغربية، عاصمتها الخارجة، وتضم واحات الخارجة والداخلة والفرافرة.", infoEn: "Egypt's largest governorate by area (about 44% of the country) in the Western Desert; its capital is Kharga, and it holds the Kharga, Dakhla and Farafra oases.", factAr: "تشتهر بأجود التمور، وفيها معبد هيبس بالخارجة وهو من أهم معابد العصر الفارسي في مصر.", factEn: "Famous for its fine dates; Kharga holds the Temple of Hibis, one of Egypt's most important Persian-period temples." },
  { id: "suez", lat: 29.97766, lng: 32.54347, nameAr: "السويس", nameEn: "Suez", kind: "gov", infoAr: "مدينة عند المدخل الجنوبي لقناة السويس على خليج السويس.", infoEn: "City at the southern entrance of the Suez Canal, on the Gulf of Suez.", factAr: "افتُتحت قناة السويس للملاحة سنة 1869 وطولها حوالي 193 كم.", factEn: "The Suez Canal opened to navigation in 1869 and is about 193 km long." },
];

// The stored static map image (Meta static endpoint, fetched at build
// time): centre / zoom / size it was rendered with. The tap handler
// converts a tap on the image back to geographic coordinates with the
// Web-Mercator maths below, so the fallback map is fully tappable.
// The centre is deliberately west-shifted (29.78°E instead of Egypt's
// ~30.8°E): at this zoom and width the provider's "ISRAEL" country
// label anchors at ~35°E, and the west shift moves the whole label —
// including its leftmost letter edge — outside the frame, while every
// one of the 27 governorate pins stays reachable (Sharm El Sheikh's pin sits
// at the frame's right edge). Verified by eye on the fetched image:
// no "ISRAEL" text or letter fragment anywhere in it.
const STATIC_MAP = { centerLat: 27.85, centerLng: 29.78, zoom: 6, width: 400, height: 560 };

function latToMercY(lat: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.log(Math.tan(rad) + 1 / Math.cos(rad));
}
function mercYToLat(y: number): number {
  return ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
}

// ---- Why the basemap carries no provider labels at all ----
//
// The owner requires that the name "Israel" never appears on this
// map, while the land is named "Palestine". Two earlier attempts
// filtered the basemap's country-label layer at runtime (reaching
// into the control for its MapLibre instance and calling setFilter
// on the geography-label layers); the label still rendered on the
// owner's phone both times, so that approach is abandoned. The map
// now mounts the provider's own NO-LABELS basemap styles
// ("light-no-labels" / "dark-no-labels" — the runtime's Canterbury
// Canvas styles): their published style JSON contains ZERO symbol
// layers, so the basemap cannot draw ANY provider place name — no
// "ISRAEL", no city names, nothing — on any device, at any zoom,
// with nothing to filter and nothing that can silently fail. The
// geography names the map needs are drawn by the platform itself as
// overlays (see the mount options below): "Palestine", "Egypt", the
// neighbouring countries and the surrounding seas, in the same
// Latin lettering the basemap used.
//
// ---- Map-instance adjustment (rotation lock) ----
//
// The bundled map control's handle exposes only destroy/selectPlace,
// and its mount options carry no interaction flags — but the owner's
// "pan and zoom only, never spin" requirement needs the MapLibre
// instance itself (dragRotate off, pinch-rotate off — pinch zoom
// stays on, two-finger tilt off, bearing reset to north-up). The
// control renders into a DOM element this component owns, in a React
// root created on that very element, and it stores the MapLibre
// instance on the `selection` object it passes as a prop to its map
// component (`onMapReady: map => { selection.map = map }` in the
// bundled runtime). The instance is therefore reachable from the
// element's React root fiber — but only by searching the fiber's
// object graph deeply: a first version of this code walked a few
// named keys (current / map / value) and never reached `selection`.
// The search below is a cycle-safe deep scan of props, hook state
// and component instances. Everything is feature-detected and
// wrapped in try/catch: if the control's internals ever differ, the
// map still pans and zooms exactly as before.
interface MapLibreLike {
  getCanvas: () => HTMLCanvasElement;
  dragRotate: { disable: () => void };
  touchZoomRotate: { disableRotation: () => void };
  touchPitch?: { disable: () => void };
  getBearing: () => number;
  setBearing: (b: number) => void;
}

function isMapLibreLike(value: unknown): value is MapLibreLike {
  if (!value || typeof value !== "object") return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.getCanvas === "function" &&
    typeof m.getStyle === "function" &&
    m.dragRotate != null &&
    m.touchZoomRotate != null
  );
}

// Cycle-safe deep scan of an arbitrary object graph (React fibers,
// props, hook state, refs, class instances) for a MapLibre-like
// instance. Descends into every own enumerable value — the control
// keeps its instance at props.selection.map, two hops into a prop
// object a named-key walk never followed — bounded by a shared
// visited set and a depth limit, and never descends into DOM nodes.
function deepFindMap(value: unknown, depth: number, seen: Set<unknown>): MapLibreLike | null {
  if (!value || typeof value !== "object" || seen.has(value)) return null;
  if (isMapLibreLike(value)) return value;
  if (depth > 12) return null;
  seen.add(value);
  if (typeof Node !== "undefined" && value instanceof Node) return null;
  let keys: string[];
  try {
    keys = Object.keys(value as Record<string, unknown>);
  } catch {
    return null;
  }
  for (const key of keys) {
    let child: unknown;
    try {
      child = (value as Record<string, unknown>)[key];
    } catch {
      continue;
    }
    const found = deepFindMap(child, depth + 1, seen);
    if (found) return found;
  }
  return null;
}

function findMapInstance(container: HTMLElement): MapLibreLike | null {
  try {
    const key = Object.keys(container).find(
      (k) => k.startsWith("__reactContainer$") || k.startsWith("__reactFiber$"),
    );
    if (!key) return null;
    const root = (container as unknown as Record<string, unknown>)[key];
    // One scan from the root fiber reaches the whole tree: fibers
    // link to their props, hook lists and child/sibling fibers, and
    // the map component's props carry the selection object whose
    // `.map` is the live MapLibre instance.
    return deepFindMap(root, 0, new Set());
  } catch {
    // Control internals differ — the map keeps its default behaviour.
  }
  return null;
}

// Applies the rotation lock. Idempotent and safe to call repeatedly
// — the caller re-runs it for the map's whole lifetime. Returns true
// when the lock is in place right now.
function applyMapAdjustments(map: MapLibreLike): boolean {
  try {
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();
    map.touchPitch?.disable();
    if (map.getBearing() !== 0) map.setBearing(0);
    return true;
  } catch {
    return false;
  }
}

function EgyptMap({ lang, theme }: { lang: Lang; theme: "light" | "dark" }) {
  const [sel, setSel] = useState<Place | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [target, setTarget] = useState<Place | null>(null);
  const [score, setScore] = useState(0);
  const [asked, setAsked] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  // false until the vector control reports it cannot run here; then
  // the stored static map image + place list take over.
  const [mapFailed, setMapFailed] = useState(false);
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapHandleRef = useRef<{ destroy: () => void; selectPlace: (i: number | null) => void } | null>(null);
  const tapRef = useRef<(p: Place) => void>(() => {});

  const startQuiz = () => {
    setQuiz(true); setScore(0); setAsked(0); setSel(null); setFeedback(null);
    setTarget(PLACES[Math.floor(Math.random() * PLACES.length)] ?? null);
  };
  const nextTarget = () => {
    setFeedback(null);
    setTarget(PLACES[Math.floor(Math.random() * PLACES.length)] ?? null);
  };
  const tapPlace = (p: Place) => {
    if (!quiz) { setSel(p); return; }
    if (!target) return;
    if (p.id === target.id) {
      setScore((s) => s + 1); setAsked((a) => a + 1);
      setFeedback(L(lang, `صح! دي ${p.nameAr} 🎉`, `Correct! That's ${p.nameEn} 🎉`));
      setSel(p);
      setTimeout(nextTarget, 1400);
    } else {
      setAsked((a) => a + 1);
      setFeedback(L(lang, `مش دي — دي ${p.nameAr}. حاول تاني!`, `Not that one — that's ${p.nameAr}. Try again!`));
    }
  };
  tapRef.current = tapPlace;

  // Mount the real interactive map once (and again if the theme flips
  // the basemap style). Pin clicks and list clicks stay in sync with
  // the React selection through onSelectPlace / selectPlace.
  useEffect(() => {
    const el = mapElRef.current;
    if (!el || mapFailed) return;
    const handle = mountMap(el, {
      places: PLACES.map((p) => ({ lat: p.lat, lng: p.lng, label: L(lang, p.nameAr, p.nameEn) })),
      // The provider's NO-LABELS basemap (Canterbury Canvas): its
      // style contains no symbol layers at all, so no provider place
      // name — above all "ISRAEL" — can ever be drawn, on any device
      // or zoom. See the long note above applyMapAdjustments. The
      // geography names are the platform's own overlays below.
      baseStyle: theme === "dark" ? "dark-no-labels" : "light-no-labels",
      overlays: [
        {
          // The platform's own map label for Palestine, drawn by the
          // app over the Palestinian territories (Jerusalem–
          // Bethlehem–Hebron corridor), in Latin letters like the
          // basemap's own typography.
          id: "palestine",
          data: {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [35.15, 31.78] },
                properties: { label: "Palestine" },
              },
            ],
          },
          layers: [
            {
              id: "palestine-label",
              type: "symbol",
              source: "palestine",
              layout: {
                "text-field": ["get", "label"],
                "text-font": ["Optimistic-SemiBold", "NotoSans-Kurrent-Regular"],
                "text-size": 16,
                "text-letter-spacing": 0.08,
                // Always drawn: this is the platform's own name for
                // the land, not an optional annotation that label
                // collision may drop.
                "text-allow-overlap": true,
              },
              paint: {
                "text-color": theme === "dark" ? "#cfc9ee" : "#5f549e",
                "text-halo-color": theme === "dark" ? "#141a24" : "#ffffff",
                "text-halo-width": 2,
              },
            },
          ],
        },
        {
          // The regional geography names the no-labels basemap no
          // longer supplies, drawn by the platform at their true
          // locations: Egypt and its neighbours, and the surrounding
          // seas. (Palestine has its own always-drawn layer above.)
          id: "geo-labels",
          data: {
            type: "FeatureCollection",
            features: [
              { type: "Feature", geometry: { type: "Point", coordinates: [30.3, 26.4] }, properties: { label: "Egypt", kind: "land", size: 17 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [23.8, 27.6] }, properties: { label: "Libya", kind: "land", size: 14 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [30.2, 21.2] }, properties: { label: "Sudan", kind: "land", size: 14 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [36.9, 31.1] }, properties: { label: "Jordan", kind: "land", size: 13 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [39.2, 26.6] }, properties: { label: "Saudi Arabia", kind: "land", size: 13 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [29.0, 34.5] }, properties: { label: "Mediterranean Sea", kind: "water", size: 13 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [36.2, 23.6] }, properties: { label: "Red Sea", kind: "water", size: 13 } },
              { type: "Feature", geometry: { type: "Point", coordinates: [32.9, 28.7] }, properties: { label: "Gulf of Suez", kind: "water", size: 11 } },
            ],
          },
          layers: [
            {
              id: "geo-labels-land",
              type: "symbol",
              source: "geo-labels",
              filter: ["==", ["get", "kind"], "land"],
              layout: {
                "text-field": ["get", "label"],
                "text-font": ["Optimistic-SemiBold", "NotoSans-Kurrent-Regular"],
                "text-size": ["get", "size"],
                "text-letter-spacing": 0.1,
                "text-allow-overlap": false,
                "text-optional": true,
              },
              paint: {
                "text-color": theme === "dark" ? "#b9b3d9" : "#6a5f9e",
                "text-halo-color": theme === "dark" ? "#141a24" : "#ffffff",
                "text-halo-width": 1.6,
              },
            },
            {
              id: "geo-labels-water",
              type: "symbol",
              source: "geo-labels",
              filter: ["==", ["get", "kind"], "water"],
              layout: {
                "text-field": ["get", "label"],
                "text-font": ["Optimistic-SemiBold", "NotoSans-Kurrent-Regular"],
                "text-size": ["get", "size"],
                "text-letter-spacing": 0.12,
                "text-allow-overlap": false,
                "text-optional": true,
              },
              paint: {
                "text-color": theme === "dark" ? "#7fb2d9" : "#3d6e9e",
                "text-halo-color": theme === "dark" ? "#141a24" : "#ffffff",
                "text-halo-width": 1.4,
              },
            },
          ],
        },
      ],
      marker: (_place: unknown, index: number, selected: boolean) =>
        `<div class="pin${selected ? " pin--on" : ""}">${index + 1}</div>`,
      onSelectPlace: (index: number | null) => {
        if (index === null) return;
        const p = PLACES[index];
        if (p) tapRef.current(p);
      },
    }, () => setMapFailed(true));
    mapHandleRef.current = handle;
    // The map instance appears asynchronously inside the control's
    // own React root, so poll for it until the rotation lock is
    // verified in — then keep a slow maintenance pass for the map's
    // whole lifetime that re-applies it if the control ever
    // re-creates its instance. (No label handling happens here any
    // more: the no-labels basemap has no labels to handle.)
    let cachedMap: MapLibreLike | null = null;
    let settled = false;
    const tick = () => {
      if (!cachedMap) cachedMap = findMapInstance(el);
      if (cachedMap && applyMapAdjustments(cachedMap)) {
        settled = true;
        window.clearInterval(fastTimer);
      }
    };
    const fastTimer = window.setInterval(tick, 400);
    const slowTimer = window.setInterval(() => {
      if (settled) tick();
    }, 2500);
    tick();
    return () => {
      window.clearInterval(fastTimer);
      window.clearInterval(slowTimer);
      handle?.destroy();
      mapHandleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, mapFailed]);

  const pickFromList = (p: Place, index: number) => {
    mapHandleRef.current?.selectPlace(index);
    tapPlace(p);
  };

  // Fallback static image: convert the tap point to coordinates and
  // pick the nearest place (within ~1.5°), exactly like tapping its pin.
  const tapStaticMap = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    const worldPx = 256 * 2 ** STATIC_MAP.zoom;
    const cx = ((STATIC_MAP.centerLng + 180) / 360) * worldPx;
    const cy = ((1 - latToMercY(STATIC_MAP.centerLat) / Math.PI) / 2) * worldPx;
    const px = cx + (fx - 0.5) * STATIC_MAP.width;
    const py = cy + (fy - 0.5) * STATIC_MAP.height;
    const lng = (px / worldPx) * 360 - 180;
    const lat = mercYToLat(Math.PI * (1 - (2 * py) / worldPx));
    let best: Place | null = null;
    let bestD = Infinity;
    for (const p of PLACES) {
      const d = (p.lat - lat) ** 2 + (p.lng - lng) ** 2;
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && bestD <= 1.5 * 1.5) tapPlace(best);
  };

  return (
    <div>
      <div className="mb-3 flex gap-2">
        <button type="button" onClick={() => { setQuiz(false); setFeedback(null); }}
          className="min-h-11 flex-1 rounded-xl font-bold"
          style={!quiz ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
          {L(lang, "استكشف الأماكن", "Explore places")}
        </button>
        <button type="button" onClick={startQuiz}
          className="min-h-11 flex-1 rounded-xl font-bold"
          style={quiz ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
          {L(lang, "اختبار: فين المكان ده؟", "Quiz: where is it?")}
        </button>
      </div>
      {quiz && target && (
        <p className="mb-3 rounded-2xl bg-accentsoft px-4 py-3 text-center font-display font-bold text-ink" role="status">
          {L(lang, `اضغط على: ${target.nameAr}`, `Tap: ${target.nameEn}`)}
          <span className="mt-0.5 block text-sm font-normal text-dim">
            {L(lang, `نتيجتك: ${score} من ${asked}`, `Your score: ${score} of ${asked}`)}
          </span>
        </p>
      )}
      {feedback && <p className="mb-3 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">{feedback}</p>}

      {!mapFailed ? (
        <div ref={mapElRef} role="application"
          aria-label={L(lang, "خريطة مصر التفاعلية", "Interactive map of Egypt")}
          className="h-115 w-full overflow-hidden rounded-3xl border border-line shadow-sm" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-line shadow-sm">
          <img src={egyptMapImg} onClick={tapStaticMap}
            alt={L(lang, "خريطة مصر الحقيقية بكل محافظاتها السبع والعشرين", "A real map of Egypt with all twenty-seven governorates")}
            className="block w-full cursor-pointer" width={400} height={560} />
        </div>
      )}
      <p className="mt-1.5 text-end text-[11px] text-dim">
        <a href="https://www.facebook.com/maps/attribution_terms" target="_blank" rel="noopener" className="underline">
          © OpenStreetMap contributors, Map Data Legal Notices
        </a>
      </p>

      {/* Place list: numbered to match the pins; tapping a row selects
          the same place on the map. */}
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "أماكن على الخريطة", "Places on the map")}>
        {PLACES.map((p, i) => (
          <button key={p.id} type="button" onClick={() => pickFromList(p, i)}
            aria-label={L(lang, p.nameAr, p.nameEn)}
            className="flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold"
            style={sel?.id === p.id
              ? { background: "var(--accent)", color: "#fff" }
              : { background: "var(--surface-2)", color: "var(--ink)" }}>
            <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px] font-black"
              style={sel?.id === p.id ? { background: "#fff", color: "var(--accent)" } : { background: "var(--accent)", color: "#fff" }}>
              {i + 1}
            </span>
            {p.kind === "landmark"
              ? <Landmark style={{ width: 11, height: 11 }} />
              : <MapPin style={{ width: 11, height: 11 }} />}
            {L(lang, p.nameAr, p.nameEn)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">{L(lang, "خريطة مصر الحقيقية بكل محافظاتها الـ27: اضغط على أي دبوس مرقّم أو اسم محافظة عشان تعرف معلومات عنها — وجرّب الاختبار وخمّن مكان كل محافظة على الخريطة.", "The real map of Egypt with all 27 governorates: tap any numbered pin or governorate name to read about it — and try the quiz to find each governorate on the map.")}</p>

      {sel && (
        <article className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            {sel.kind === "landmark" ? <Landmark className="h-5 w-5 text-gold" /> : <MapPin className="h-5 w-5 text-accent" />}
            {L(lang, sel.nameAr, sel.nameEn)}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, sel.infoAr, sel.infoEn)}</p>
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
            {L(lang, sel.factAr, sel.factEn)}
          </p>
        </article>
      )}
    </div>
  );
}

// ==================== Human body ====================

interface Organ {
  id: string;
  x: number; y: number; // % position on the anatomical plate (measured on the illustration)
  nameAr: string; nameEn: string;
  systemAr: string; systemEn: string;
  funcAr: string; funcEn: string;
  factAr: string; factEn: string;
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
}

const ORGANS: Organ[] = [
  { id: "brain", x: 50, y: 7, nameAr: "المخ", nameEn: "Brain", systemAr: "الجهاز العصبي", systemEn: "Nervous system", funcAr: "مركز التحكم في الجسم كله: يفكر ويتذكر ويستقبل الإحساس من الحواس ويرسل أوامر الحركة للعضلات.", funcEn: "The body's control centre: it thinks, remembers, receives senses and sends movement commands to the muscles.", factAr: "المخ فيه حوالي 86 مليار خلية عصبية.", factEn: "The brain has about 86 billion nerve cells.", qAr: "ما وظيفة المخ الأساسية؟", qEn: "What is the brain's main job?", optionsAr: ["ضخ الدم", "التحكم والتفكير", "هضم الطعام", "تنقية الدم"], optionsEn: ["Pumping blood", "Control and thinking", "Digesting food", "Filtering blood"], answer: 1 },
  { id: "eye", x: 54, y: 10, nameAr: "العين", nameEn: "Eye", systemAr: "الحواس", systemEn: "Senses", funcAr: "تستقبل الضوء وتحوّله لإشارات عصبية يفسرها المخ كصور — هي حاسة البصر.", funcEn: "It receives light and turns it into nerve signals the brain reads as images — the sense of sight.", factAr: "العين تميز حوالي 10 ملايين لون مختلف.", factEn: "The eye can distinguish about 10 million colours.", qAr: "بأي حاسة نرى الألوان؟", qEn: "Which sense lets us see colours?", optionsAr: ["السمع", "الشم", "البصر", "التذوق"], optionsEn: ["Hearing", "Smell", "Sight", "Taste"], answer: 2 },
  { id: "heart", x: 52, y: 29, nameAr: "القلب", nameEn: "Heart", systemAr: "الجهاز الدوري", systemEn: "Circulatory system", funcAr: "مضخة عضلية تضخ الدم المحمل بالأكسجين والغذاء لكل خلايا الجسم، وينبض حوالي 100 ألف مرة في اليوم.", funcEn: "A muscular pump that pushes oxygen- and food-rich blood to every cell; it beats about 100,000 times a day.", factAr: "حجم القلب تقريباً قد قبضة يد صاحبه.", factEn: "The heart is roughly the size of its owner's fist.", qAr: "كم حجرة في القلب؟", qEn: "How many chambers does the heart have?", optionsAr: ["حجرتان", "3 حجرات", "4 حجرات", "5 حجرات"], optionsEn: ["2", "3", "4", "5"], answer: 2 },
  { id: "lungs", x: 41, y: 28, nameAr: "الرئتان", nameEn: "Lungs", systemAr: "الجهاز التنفسي", systemEn: "Respiratory system", funcAr: "فيهما يتم تبادل الغازات: يدخل الأكسجين للدم ويخرج ثاني أكسيد الكربون مع الزفير.", funcEn: "Where gas exchange happens: oxygen enters the blood and carbon dioxide leaves with each breath out.", factAr: "الرئة اليمنى أكبر قليلاً من اليسرى لأن القلب يشغل مكاناً بجانب اليسرى.", factEn: "The right lung is slightly larger — the heart takes space beside the left one.", qAr: "أي غاز نأخذه من الهواء عند الشهيق؟", qEn: "Which gas do we take in when we breathe in?", optionsAr: ["ثاني أكسيد الكربون", "الأكسجين", "النيتروجين فقط", "الهيدروجين"], optionsEn: ["Carbon dioxide", "Oxygen", "Nitrogen only", "Hydrogen"], answer: 1 },
  { id: "liver", x: 48, y: 35, nameAr: "الكبد", nameEn: "Liver", systemAr: "الجهاز الهضمي", systemEn: "Digestive system", funcAr: "أكبر غدة في الجسم: يصنع العصارة الصفراوية لهضم الدهون، ويخزن الطاقة، وينقّي الدم من السموم.", funcEn: "The body's largest gland: it makes bile to digest fats, stores energy and cleans toxins from the blood.", factAr: "الكبد يقوم بأكثر من 500 وظيفة مختلفة.", factEn: "The liver performs more than 500 different jobs.", qAr: "ماذا تصنع الكبد لهضم الدهون؟", qEn: "What does the liver make to digest fats?", optionsAr: ["اللعاب", "العصارة الصفراوية", "العرق", "الدموع"], optionsEn: ["Saliva", "Bile", "Sweat", "Tears"], answer: 1 },
  { id: "stomach", x: 54, y: 37, nameAr: "المعدة", nameEn: "Stomach", systemAr: "الجهاز الهضمي", systemEn: "Digestive system", funcAr: "كيس عضلي يخلط الطعام بالعصارة المعدية ويحوّله لسائل سميك ينتقل للأمعاء.", funcEn: "A muscular bag that churns food with gastric juice into a thick liquid that moves to the intestines.", factAr: "المعدة تجدد بطانتها كل أيام حتى لا تهضم نفسها.", factEn: "The stomach renews its lining every few days so it doesn't digest itself.", qAr: "أين يبدأ هضم الطعام كيميائياً بالعصارة المعدية؟", qEn: "Where does gastric-juice digestion happen?", optionsAr: ["الفم", "المعدة", "الكبد", "الرئة"], optionsEn: ["Mouth", "Stomach", "Liver", "Lung"], answer: 1 },
  { id: "intestines", x: 50, y: 46, nameAr: "الأمعاء", nameEn: "Intestines", systemAr: "الجهاز الهضمي", systemEn: "Digestive system", funcAr: "الأمعاء الدقيقة تمتص الغذاء المهضوم للدم، والغليظة تمتص الماء وتكوّن الفضلات.", funcEn: "The small intestine absorbs digested food into the blood; the large intestine absorbs water and forms waste.", factAr: "طول الأمعاء الدقيقة حوالي 6 أمتار.", factEn: "The small intestine is about 6 metres long.", qAr: "أين يُمتص معظم الغذاء للدم؟", qEn: "Where is most food absorbed into the blood?", optionsAr: ["المعدة", "الأمعاء الدقيقة", "الفم", "المريء"], optionsEn: ["Stomach", "Small intestine", "Mouth", "Oesophagus"], answer: 1 },
  { id: "kidneys", x: 43, y: 40, nameAr: "الكليتان", nameEn: "Kidneys", systemAr: "الجهاز البولي", systemEn: "Urinary system", funcAr: "ترشّح الدم من الفضلات والأملاح الزائدة وتكوّن البول، وتحافظ على توازن الماء في الجسم.", funcEn: "They filter waste and extra salts from the blood to make urine, keeping the body's water balanced.", factAr: "الكليتان ترشحان حوالي 180 لتراً من السوائل يومياً.", factEn: "The kidneys filter about 180 litres of fluid every day.", qAr: "ما وظيفة الكليتين؟", qEn: "What do the kidneys do?", optionsAr: ["ضخ الدم", "ترشيح الدم وتكوين البول", "هضم الدهون", "إنتاج الأكسجين"], optionsEn: ["Pump blood", "Filter blood and make urine", "Digest fats", "Produce oxygen"], answer: 1 },
  { id: "bones", x: 38, y: 60, nameAr: "العظام", nameEn: "Bones", systemAr: "الجهاز الهيكلي", systemEn: "Skeletal system", funcAr: "الهيكل العظمي يدعم الجسم ويحمي الأعضاء الداخلية (الجمجمة تحمي المخ والضلوع تحمي القلب والرئتين) ويساعد على الحركة مع العضلات.", funcEn: "The skeleton supports the body, protects inner organs (skull guards the brain, ribs guard heart and lungs) and works with muscles for movement.", factAr: "جسم الإنسان البالغ فيه 206 عظمة، والطفل يولد بحوالي 300 عظمة تلتحم مع النمو.", factEn: "An adult has 206 bones; a baby is born with about 300 that fuse as they grow.", qAr: "كم عظمة في جسم الإنسان البالغ؟", qEn: "How many bones does an adult have?", optionsAr: ["106", "206", "306", "406"], optionsEn: ["106", "206", "306", "406"], answer: 1 },
  { id: "muscles", x: 27, y: 33, nameAr: "العضلات", nameEn: "Muscles", systemAr: "الجهاز العضلي", systemEn: "Muscular system", funcAr: "تنقبض وتنبسط لتحريك العظام والمفاصل، وبعضها يعمل دون إرادتنا مثل عضلة القلب وعضلات الهضم.", funcEn: "They contract and relax to move bones and joints; some work without our control, like the heart and digestion muscles.", factAr: "في الجسم أكثر من 600 عضلة.", factEn: "The body has more than 600 muscles.", qAr: "كيف تتحرك العظام؟", qEn: "How do bones move?", optionsAr: ["بانقباض العضلات وانبساطها", "بالهواء", "بالماء", "بالعظام نفسها"], optionsEn: ["By muscles contracting and relaxing", "By air", "By water", "By bones themselves"], answer: 0 },
  { id: "skin", x: 44, y: 17, nameAr: "الجلد", nameEn: "Skin", systemAr: "الحواس والحماية", systemEn: "Senses & protection", funcAr: "أكبر عضو في الجسم: يحمي من الجراثيم، وينظّم الحرارة بالعرق، وفيه مستقبلات اللمس والحرارة والألم.", funcEn: "The body's largest organ: it guards against germs, regulates temperature through sweat, and holds touch, heat and pain receptors.", factAr: "الجلد يتجدد باستمرار — نتخلص من ملايين الخلايا الميتة كل يوم.", factEn: "Skin renews itself constantly — we shed millions of dead cells daily.", qAr: "ما أكبر عضو في جسم الإنسان؟", qEn: "What is the body's largest organ?", optionsAr: ["الكبد", "القلب", "الجلد", "الرئة"], optionsEn: ["Liver", "Heart", "Skin", "Lung"], answer: 2 },
];

const ORGAN_ICONS: Record<string, typeof Brain> = {
  brain: Brain, eye: Eye, heart: Heart, lungs: Eye, liver: Sparkles, stomach: Sparkles,
  intestines: Sparkles, kidneys: Sparkles, bones: Bone, muscles: Sparkles, skin: Sparkles,
};

function HumanBody({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  const [sel, setSel] = useState<Organ | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (o: Organ) => { setSel(o); setPicked(null); };
  const SelIcon = sel ? (ORGAN_ICONS[sel.id] ?? Sparkles) : Sparkles;
  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-1.5" role="tablist" aria-label={L(lang, "طريقة عرض جسم الإنسان", "Human body view")}>
        <button type="button" role="tab" aria-selected={mode === "3d"} onClick={() => setMode("3d")}
          className="min-h-11 rounded-xl px-2 font-display text-sm font-bold"
          style={mode === "3d" ? { background: "var(--accent)", color: "#fff" } : { color: "var(--dim)" }}>
          {L(lang, "ثلاثي الأبعاد", "3D body")}
        </button>
        <button type="button" role="tab" aria-selected={mode === "2d"} onClick={() => setMode("2d")}
          className="min-h-11 rounded-xl px-2 font-display text-sm font-bold"
          style={mode === "2d" ? { background: "var(--accent)", color: "#fff" } : { color: "var(--dim)" }}>
          {L(lang, "اللوحة التشريحية", "Anatomical plate")}
        </button>
      </div>
      {mode === "3d" ? (
        <HumanBody3D lang={lang} />
      ) : (
      <>
      <p className="mb-3 text-sm leading-relaxed text-dim">{L(lang, "اضغط على أي عضو في الجسم عشان تعرف وظيفته وتجاوب سؤاله السريع.", "Tap any organ on the body to learn what it does and answer its quick question.")}</p>
      <div className="mx-auto max-w-85 overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
       <div className="relative">
        {/* A real anatomical plate: the organs are drawn in their true
            positions, and each numbered hotspot sits on its organ. */}
        <img src={humanBodyImg}
          alt={L(lang, "رسم تشريحي حقيقي لجسم الإنسان تظهر فيه الأعضاء الداخلية في أماكنها", "A real anatomical illustration of the human body with the internal organs in place")}
          className="block w-full" width={1120} height={2240} />
        {ORGANS.map((o, i) => (
          <button key={o.id} type="button" onClick={() => pick(o)} aria-label={L(lang, o.nameAr, o.nameEn)}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow transition active:scale-95"
            style={{
              left: `${o.x}%`, top: `${o.y}%`,
              width: 30, height: 30, color: "#fff", border: "2px solid #fff",
              background: sel?.id === o.id ? "var(--gold)" : "var(--accent)",
            }}>
            <span className="text-[11px] font-black">{i + 1}</span>
          </button>
        ))}
       </div>
        <div className="flex flex-wrap justify-center gap-1.5 p-3">
          {ORGANS.map((o, i) => (
            <button key={o.id} type="button" onClick={() => pick(o)}
              className="min-h-9 rounded-full px-3 text-xs font-bold"
              style={sel?.id === o.id
                ? { background: "var(--accent)", color: "#fff" }
                : { background: "var(--surface-2)", color: "var(--ink)" }}>
              {i + 1}. {L(lang, o.nameAr, o.nameEn)}
            </button>
          ))}
        </div>
      </div>

      {sel && (
        <article className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <SelIcon className="h-5 w-5 text-accent" /> {L(lang, sel.nameAr, sel.nameEn)}
            <span className="rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-bold text-accent">{L(lang, sel.systemAr, sel.systemEn)}</span>
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, sel.funcAr, sel.funcEn)}</p>
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} /> {L(lang, sel.factAr, sel.factEn)}
          </p>
          <p className="mt-3 font-display text-sm font-bold text-ink">{L(lang, sel.qAr, sel.qEn)}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(lang === "ar" ? sel.optionsAr : sel.optionsEn).map((opt, i) => {
              const isRight = picked !== null && i === sel.answer;
              const isWrong = picked === i && i !== sel.answer;
              return (
                <button key={opt} type="button" onClick={() => setPicked(i)}
                  className="min-h-11 rounded-xl border-2 px-2 text-sm font-bold"
                  style={isRight
                    ? { borderColor: "var(--good)", background: "var(--good-soft)", color: "var(--good)" }
                    : isWrong
                      ? { borderColor: "var(--bad)", background: "var(--bad-soft)", color: "var(--bad)" }
                      : { borderColor: "var(--border)", color: "var(--ink)" }}>
                  {opt} {isRight ? "✓" : isWrong ? "✗" : ""}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <p className="mt-2 text-sm font-bold" role="status" style={{ color: picked === sel.answer ? "var(--good)" : "var(--bad)" }}>
              {picked === sel.answer ? L(lang, "إجابة صحيحة! أحسنت", "Correct! Well done") : L(lang, "مش صح — بص على الإجابة الخضراء", "Not quite — look at the green answer")}
            </p>
          )}
        </article>
      )}
      </>
      )}
    </div>
  );
}

// ==================== Periodic table ====================

type Cat = "alkali" | "alkaline" | "transition" | "post" | "nonmetal" | "halogen" | "noble" | "lanth" | "actin" | "unknown";
const CAT_COLORS: Record<Cat, string> = {
  alkali: "#ef9a9a", alkaline: "#ffcc80", transition: "#fff59d", post: "#a5d6a7",
  nonmetal: "#90caf9", halogen: "#80cbc4", noble: "#ce93d8", lanth: "#f48fb1", actin: "#b39ddb", unknown: "#cfd8dc",
};
const CAT_NAMES: Record<Cat, { ar: string; en: string }> = {
  alkali: { ar: "فلزات قلوية", en: "Alkali metals" }, alkaline: { ar: "فلزات قلوية ترابية", en: "Alkaline earth" },
  transition: { ar: "فلزات انتقالية", en: "Transition metals" }, post: { ar: "فلزات بعد انتقالية", en: "Post-transition" },
  nonmetal: { ar: "لا فلزات", en: "Nonmetals" }, halogen: { ar: "هالوجينات", en: "Halogens" },
  noble: { ar: "غازات نبيلة", en: "Noble gases" }, lanth: { ar: "لانثانيدات", en: "Lanthanides" },
  actin: { ar: "أكتينيدات", en: "Actinides" }, unknown: { ar: "غير مؤكد", en: "Unknown" },
};

interface El { n: number; s: string; en: string; ar: string; cat: Cat; x: number; y: number; mass: string; useAr?: string; useEn?: string }

// [n, symbol, en, ar, cat, group(1-18 or 0=f-block), period, mass, useAr, useEn]
const RAW: Array<[number, string, string, string, Cat, number, number, string, string?, string?]> = [
  [1, "H", "Hydrogen", "هيدروجين", "nonmetal", 1, 1, "1.008", "وقود الصواريخ ويدخل في الماء والمركبات العضوية", "Rocket fuel; part of water and organic compounds"],
  [2, "He", "Helium", "هيليوم", "noble", 18, 1, "4.003", "ملء البالونات والمناطيد لأنه خفيف ولا يشتعل", "Fills balloons and airships — light and non-flammable"],
  [3, "Li", "Lithium", "ليثيوم", "alkali", 1, 2, "6.94", "بطاريات الهواتف والسيارات الكهربائية", "Phone and electric-car batteries"],
  [4, "Be", "Beryllium", "بريليوم", "alkaline", 2, 2, "9.012"],
  [5, "B", "Boron", "بورون", "post", 13, 2, "10.81"],
  [6, "C", "Carbon", "كربون", "nonmetal", 14, 2, "12.011", "أساس كل الكائنات الحية؛ صورته الألماس والجرافيت (قلم الرصاص)", "Basis of all life; its forms include diamond and graphite (pencil lead)"],
  [7, "N", "Nitrogen", "نيتروجين", "nonmetal", 15, 2, "14.007", "يكوّن 78% من الهواء ويدخل في الأسمدة", "Makes up 78% of air and is used in fertilisers"],
  [8, "O", "Oxygen", "أكسجين", "nonmetal", 16, 2, "15.999", "غاز التنفس والاحتراق", "The gas of breathing and burning"],
  [9, "F", "Fluorine", "فلور", "halogen", 17, 2, "18.998", "في معجون الأسنان لحمايتها من التسوس", "In toothpaste to protect against decay"],
  [10, "Ne", "Neon", "نيون", "noble", 18, 2, "20.180", "إضاءة اللافتات الملونة", "Coloured sign lighting"],
  [11, "Na", "Sodium", "صوديوم", "alkali", 1, 3, "22.990", "مع الكلور يكوّن ملح الطعام", "With chlorine it forms table salt"],
  [12, "Mg", "Magnesium", "ماغنيسيوم", "alkaline", 2, 3, "24.305", "سبائك خفيفة للطائرات؛ مهم للعضلات والعظام", "Light aircraft alloys; vital for muscles and bones"],
  [13, "Al", "Aluminium", "ألومنيوم", "post", 13, 3, "26.982", "أواني الطهي وعلب المشروبات وهياكل الطائرات", "Cookware, drink cans and aircraft bodies"],
  [14, "Si", "Silicon", "سيليكون", "post", 14, 3, "28.085", "رقائق الكمبيوتر والزجاج والرمل", "Computer chips, glass and sand"],
  [15, "P", "Phosphorus", "فوسفور", "nonmetal", 15, 3, "30.974", "الأسمدة وأعواد الثقاب؛ مهم للعظام والأسنان", "Fertilisers and matches; vital for bones and teeth"],
  [16, "S", "Sulfur", "كبريت", "nonmetal", 16, 3, "32.06", "صناعة حمض الكبريتيك والمطاط", "Sulfuric acid and rubber making"],
  [17, "Cl", "Chlorine", "كلور", "halogen", 17, 3, "35.45", "تعقيم مياه الشرب وحمامات السباحة", "Disinfecting drinking water and pools"],
  [18, "Ar", "Argon", "أرجون", "noble", 18, 3, "39.948"],
  [19, "K", "Potassium", "بوتاسيوم", "alkali", 1, 4, "39.098", "الأسمدة؛ مهم للأعصاب والعضلات (في الموز)", "Fertilisers; vital for nerves and muscles (in bananas)"],
  [20, "Ca", "Calcium", "كالسيوم", "alkaline", 2, 4, "40.078", "بناء العظام والأسنان؛ في الأسمنت والطباشير", "Builds bones and teeth; in cement and chalk"],
  [21, "Sc", "Scandium", "سكانديوم", "transition", 3, 4, "44.956"],
  [22, "Ti", "Titanium", "تيتانيوم", "transition", 4, 4, "47.867", "طائرات وزرعات طبية — قوي وخفيف ولا يصدأ", "Aircraft and medical implants — strong, light, rust-proof"],
  [23, "V", "Vanadium", "فاناديوم", "transition", 5, 4, "50.942"],
  [24, "Cr", "Chromium", "كروم", "transition", 6, 4, "51.996", "الاستانلس ستيل ولمعة الكروم", "Stainless steel and chrome shine"],
  [25, "Mn", "Manganese", "منجنيز", "transition", 7, 4, "54.938"],
  [26, "Fe", "Iron", "حديد", "transition", 8, 4, "55.845", "الصلب والبناء والجسور؛ في دم الإنسان (الهيموجلوبين)", "Steel, buildings and bridges; in human blood (haemoglobin)"],
  [27, "Co", "Cobalt", "كوبالت", "transition", 9, 4, "58.933"],
  [28, "Ni", "Nickel", "نيكل", "transition", 10, 4, "58.693", "العملات والاستانلس ستيل والبطاريات", "Coins, stainless steel and batteries"],
  [29, "Cu", "Copper", "نحاس", "transition", 11, 4, "63.546", "أسلاك الكهرباء والمواسير", "Electrical wires and pipes"],
  [30, "Zn", "Zinc", "زنك", "transition", 12, 4, "65.38", "جلفنة الحديد ضد الصدأ وبطاريات", "Galvanising iron against rust; batteries"],
  [31, "Ga", "Gallium", "جاليوم", "post", 13, 4, "69.723"],
  [32, "Ge", "Germanium", "جرمانيوم", "post", 14, 4, "72.630"],
  [33, "As", "Arsenic", "زرنيخ", "post", 15, 4, "74.922"],
  [34, "Se", "Selenium", "سيلينيوم", "nonmetal", 16, 4, "78.971"],
  [35, "Br", "Bromine", "بروم", "halogen", 17, 4, "79.904"],
  [36, "Kr", "Krypton", "كريبتون", "noble", 18, 4, "83.798"],
  [37, "Rb", "Rubidium", "روبيديوم", "alkali", 1, 5, "85.468"],
  [38, "Sr", "Strontium", "سترونشيوم", "alkaline", 2, 5, "87.62"],
  [39, "Y", "Yttrium", "إيتريوم", "transition", 3, 5, "88.906"],
  [40, "Zr", "Zirconium", "زركونيوم", "transition", 4, 5, "91.224"],
  [41, "Nb", "Niobium", "نيوبيوم", "transition", 5, 5, "92.906"],
  [42, "Mo", "Molybdenum", "موليبدينوم", "transition", 6, 5, "95.95"],
  [43, "Tc", "Technetium", "تكنيشيوم", "transition", 7, 5, "98"],
  [44, "Ru", "Ruthenium", "روثينيوم", "transition", 8, 5, "101.07"],
  [45, "Rh", "Rhodium", "روديوم", "transition", 9, 5, "102.91"],
  [46, "Pd", "Palladium", "بالاديوم", "transition", 10, 5, "106.42"],
  [47, "Ag", "Silver", "فضة", "transition", 11, 5, "107.87", "المجوهرات والعملات؛ أفضل موصل للكهرباء", "Jewellery and coins; the best electrical conductor"],
  [48, "Cd", "Cadmium", "كادميوم", "transition", 12, 5, "112.41"],
  [49, "In", "Indium", "إنديوم", "post", 13, 5, "114.82"],
  [50, "Sn", "Tin", "قصدير", "post", 14, 5, "118.71", "طلاء علب الطعام ولحام الإلكترونيات", "Coating food cans; electronics solder"],
  [51, "Sb", "Antimony", "أنتيمون", "post", 15, 5, "121.76"],
  [52, "Te", "Tellurium", "تيلوريوم", "post", 16, 5, "127.60"],
  [53, "I", "Iodine", "يود", "halogen", 17, 5, "126.90", "مطهر للجروح؛ مهم للغدة الدرقية ويضاف للملح", "Wound antiseptic; vital for the thyroid, added to salt"],
  [54, "Xe", "Xenon", "زينون", "noble", 18, 5, "131.29"],
  [55, "Cs", "Caesium", "سيزيوم", "alkali", 1, 6, "132.91", "الساعات الذرية الأدق في العالم", "The world's most accurate atomic clocks"],
  [56, "Ba", "Barium", "باريوم", "alkaline", 2, 6, "137.33"],
  [57, "La", "Lanthanum", "لانثانوم", "lanth", 0, 9, "138.91"],
  [58, "Ce", "Cerium", "سيريوم", "lanth", 0, 9, "140.12"],
  [59, "Pr", "Praseodymium", "براسيوديميوم", "lanth", 0, 9, "140.91"],
  [60, "Nd", "Neodymium", "نيوديميوم", "lanth", 0, 9, "144.24", "مغناطيسات قوية جداً في السماعات والمحركات", "Very strong magnets in speakers and motors"],
  [61, "Pm", "Promethium", "بروميثيوم", "lanth", 0, 9, "145"],
  [62, "Sm", "Samarium", "ساماريوم", "lanth", 0, 9, "150.36"],
  [63, "Eu", "Europium", "يوروبيوم", "lanth", 0, 9, "151.96"],
  [64, "Gd", "Gadolinium", "جادولينيوم", "lanth", 0, 9, "157.25"],
  [65, "Tb", "Terbium", "تيربيوم", "lanth", 0, 9, "158.93"],
  [66, "Dy", "Dysprosium", "ديسبروسيوم", "lanth", 0, 9, "162.50"],
  [67, "Ho", "Holmium", "هولميوم", "lanth", 0, 9, "164.93"],
  [68, "Er", "Erbium", "إربيوم", "lanth", 0, 9, "167.26"],
  [69, "Tm", "Thulium", "ثوليوم", "lanth", 0, 9, "168.93"],
  [70, "Yb", "Ytterbium", "إيتربيوم", "lanth", 0, 9, "173.05"],
  [71, "Lu", "Lutetium", "لوتيتيوم", "lanth", 0, 9, "174.97"],
  [72, "Hf", "Hafnium", "هافنيوم", "transition", 4, 6, "178.49"],
  [73, "Ta", "Tantalum", "تانتالوم", "transition", 5, 6, "180.95"],
  [74, "W", "Tungsten", "تنجستن", "transition", 6, 6, "183.84", "فتيل المصابيح القديمة — أعلى نقطة انصهار", "Old bulb filaments — highest melting point of all metals"],
  [75, "Re", "Rhenium", "رينيوم", "transition", 7, 6, "186.21"],
  [76, "Os", "Osmium", "أوزميوم", "transition", 8, 6, "190.23", "أكثف عنصر طبيعي", "The densest natural element"],
  [77, "Ir", "Iridium", "إيريديوم", "transition", 9, 6, "192.22"],
  [78, "Pt", "Platinum", "بلاتين", "transition", 10, 6, "195.08", "مجوهرات ومحفزات عوادم السيارات", "Jewellery and car catalytic converters"],
  [79, "Au", "Gold", "ذهب", "transition", 11, 6, "196.97", "المجوهرات والعملات؛ لا يصدأ أبداً", "Jewellery and coins; never rusts"],
  [80, "Hg", "Mercury", "زئبق", "transition", 12, 6, "200.59", "الفلز السائل الوحيد؛ كان يستخدم في الترمومترات (سام)", "The only liquid metal; once used in thermometers (toxic)"],
  [81, "Tl", "Thallium", "ثاليوم", "post", 13, 6, "204.38"],
  [82, "Pb", "Lead", "رصاص", "post", 14, 6, "207.2", "بطاريات السيارات والحماية من الإشعاع", "Car batteries and radiation shielding"],
  [83, "Bi", "Bismuth", "بزموت", "post", 15, 6, "208.98"],
  [84, "Po", "Polonium", "بولونيوم", "post", 16, 6, "209"],
  [85, "At", "Astatine", "أستاتين", "halogen", 17, 6, "210"],
  [86, "Rn", "Radon", "رادون", "noble", 18, 6, "222"],
  [87, "Fr", "Francium", "فرانسيوم", "alkali", 1, 7, "223"],
  [88, "Ra", "Radium", "راديوم", "alkaline", 2, 7, "226"],
  [89, "Ac", "Actinium", "أكتينيوم", "actin", 0, 10, "227"],
  [90, "Th", "Thorium", "ثوريوم", "actin", 0, 10, "232.04"],
  [91, "Pa", "Protactinium", "بروتكتينيوم", "actin", 0, 10, "231.04"],
  [92, "U", "Uranium", "يورانيوم", "actin", 0, 10, "238.03", "وقود محطات الطاقة النووية", "Fuel for nuclear power stations"],
  [93, "Np", "Neptunium", "نبتونيوم", "actin", 0, 10, "237"],
  [94, "Pu", "Plutonium", "بلوتونيوم", "actin", 0, 10, "244"],
  [95, "Am", "Americium", "أمريسيوم", "actin", 0, 10, "243"],
  [96, "Cm", "Curium", "كوريوم", "actin", 0, 10, "247"],
  [97, "Bk", "Berkelium", "بيركيليوم", "actin", 0, 10, "247"],
  [98, "Cf", "Californium", "كاليفورنيوم", "actin", 0, 10, "251"],
  [99, "Es", "Einsteinium", "أينشتاينيوم", "actin", 0, 10, "252"],
  [100, "Fm", "Fermium", "فيرميوم", "actin", 0, 10, "257"],
  [101, "Md", "Mendelevium", "مندليفيوم", "actin", 0, 10, "258"],
  [102, "No", "Nobelium", "نوبليوم", "actin", 0, 10, "259"],
  [103, "Lr", "Lawrencium", "لورنسيوم", "actin", 0, 10, "266"],
  [104, "Rf", "Rutherfordium", "رذرفورديوم", "unknown", 4, 7, "267"],
  [105, "Db", "Dubnium", "دوبنيوم", "unknown", 5, 7, "268"],
  [106, "Sg", "Seaborgium", "سيبورجيوم", "unknown", 6, 7, "269"],
  [107, "Bh", "Bohrium", "بوريوم", "unknown", 7, 7, "270"],
  [108, "Hs", "Hassium", "هاسيوم", "unknown", 8, 7, "277"],
  [109, "Mt", "Meitnerium", "مايتنريوم", "unknown", 9, 7, "278"],
  [110, "Ds", "Darmstadtium", "دارمشتاتيوم", "unknown", 10, 7, "281"],
  [111, "Rg", "Roentgenium", "رونتجينيوم", "unknown", 11, 7, "282"],
  [112, "Cn", "Copernicium", "كوبرنيسيوم", "unknown", 12, 7, "285"],
  [113, "Nh", "Nihonium", "نيهونيوم", "unknown", 13, 7, "286"],
  [114, "Fl", "Flerovium", "فليروفيوم", "unknown", 14, 7, "289"],
  [115, "Mc", "Moscovium", "موسكوفيوم", "unknown", 15, 7, "290"],
  [116, "Lv", "Livermorium", "ليفرموريوم", "unknown", 16, 7, "293"],
  [117, "Ts", "Tennessine", "تينيسين", "unknown", 17, 7, "294"],
  [118, "Og", "Oganesson", "أوجانيسون", "unknown", 18, 7, "294"],
];

const ELEMENTS: El[] = RAW.map(([n, s, en, ar, cat, g, per, mass, useAr, useEn]) => {
  let x = g; let y = per;
  if (cat === "lanth") { x = 3 + (n - 57); y = 9; }
  if (cat === "actin") { x = 3 + (n - 89); y = 10; }
  return { n, s, en, ar, cat, x, y, mass, useAr, useEn };
});

// Extra reference data per element (standard published values):
// physical state at room temperature, density (g/cm³) and melting
// point (°C), plus a short extra fact for elements whose RAW row has
// no everyday-use note. Values for the heaviest synthetic elements
// (104–118) are theoretical predictions — only their state is listed.
interface ElExtra { state: "solid" | "liquid" | "gas"; density?: string; melt?: string; factAr?: string; factEn?: string }
const EL_EXTRA: Record<number, ElExtra> = {
  1: { state: "gas", density: "0.00009", melt: "-259", factAr: "أخف عنصر في الكون وأكثره وفرة — النجوم تتكون معظمه منه.", factEn: "The lightest and most abundant element in the universe — stars are mostly made of it." },
  2: { state: "gas", density: "0.00018", melt: "-272", factAr: "لا يتجمد إلا قرب الصفر المطلق، وصوتك يصير رفيعاً مضحكاً لو استنشقته.", factEn: "It only freezes near absolute zero, and it makes your voice squeaky if inhaled." },
  3: { state: "solid", density: "0.53", melt: "181", factAr: "أخف فلز على الإطلاق — يطفو على الماء.", factEn: "The lightest metal of all — it floats on water." },
  4: { state: "solid", density: "1.85", melt: "1287", factAr: "خفيف وقوي، يدخل في صناعة الطائرات والصواريخ، ومركباته سامة.", factEn: "Light and strong, used in aircraft and rockets; its compounds are toxic." },
  5: { state: "solid", density: "2.34", melt: "2075", factAr: "يدخل في صناعة الزجاج المقاوم للحرارة (البيركس) والمنظفات.", factEn: "Used in heat-resistant glass (Pyrex) and detergents." },
  6: { state: "solid", density: "2.27", melt: "3550", factAr: "الألماس والجرافيت صورتان لنفس العنصر — اختلاف الترتيب فقط.", factEn: "Diamond and graphite are two forms of the same element — only the arrangement differs." },
  7: { state: "gas", density: "0.00125", melt: "-210" },
  8: { state: "gas", density: "0.00143", melt: "-219", factAr: "يشكل حوالي 21% من الهواء و65% من كتلة جسم الإنسان.", factEn: "It makes up about 21% of air and 65% of the human body's mass." },
  9: { state: "gas", density: "0.0017", melt: "-220", factAr: "أنشط العناصر كيميائياً على الإطلاق — يتفاعل مع كل شيء تقريباً.", factEn: "The most reactive element of all — it reacts with almost everything." },
  10: { state: "gas", density: "0.0009", melt: "-249" },
  11: { state: "solid", density: "0.97", melt: "98", factAr: "فلز طري يُقطع بالسكين ويشتعل عند ملامسته الماء.", factEn: "A soft metal you can cut with a knife; it bursts into flame in water." },
  12: { state: "solid", density: "1.74", melt: "650", factAr: "يحترق بلهب أبيض ساطع جداً، لذلك كان يستخدم في فلاش التصوير القديم.", factEn: "It burns with a blinding white flame — once used in camera flash powder." },
  13: { state: "solid", density: "2.70", melt: "660", factAr: "أكثر فلز وفرة في القشرة الأرضية، وإعادة تدويره توفر 95% من طاقة إنتاجه.", factEn: "The most abundant metal in Earth's crust; recycling it saves 95% of its production energy." },
  14: { state: "solid", density: "2.33", melt: "1414", factAr: "ثاني أكثر عنصر وفرة في القشرة الأرضية بعد الأكسجين — الرمل معظمه مركباته.", factEn: "The second most abundant element in the crust after oxygen — sand is mostly its compounds." },
  15: { state: "solid", density: "1.82", melt: "44" },
  16: { state: "solid", density: "2.07", melt: "115", factAr: "رائحته تشبه البيض الفاسد في مركباته، وتشتهر به الينابيع الكبريتية.", factEn: "Its compounds smell like rotten eggs; sulfur springs are famous for it." },
  17: { state: "gas", density: "0.0032", melt: "-101" },
  18: { state: "gas", density: "0.0018", melt: "-189", factAr: "ثالث أكثر غاز في الهواء بعد النيتروجين والأكسجين، ويملأ المصابيح واللحام.", factEn: "The third most common gas in air, after nitrogen and oxygen; fills lamps and welding torches." },
  19: { state: "solid", density: "0.86", melt: "63" },
  20: { state: "solid", density: "1.55", melt: "842", factAr: "جسمك فيه حوالي 1 كجم كالسيوم، 99% منها في العظام والأسنان.", factEn: "Your body holds about 1 kg of calcium, 99% of it in bones and teeth." },
  21: { state: "solid", density: "2.99", melt: "1541", factAr: "تنبأ به مندليف قبل اكتشافه وسماه «إيكا بورون».", factEn: "Mendeleev predicted it before its discovery and called it 'eka-boron'." },
  22: { state: "solid", density: "4.51", melt: "1668" },
  23: { state: "solid", density: "6.11", melt: "1910", factAr: "إضافته للصلب تجعله أصلب — يستخدم في أدوات القطع السريعة.", factEn: "Added to steel it makes it much harder — used in high-speed cutting tools." },
  24: { state: "solid", density: "7.19", melt: "1907" },
  25: { state: "solid", density: "7.21", melt: "1246", factAr: "مهم لعمل إنزيمات الجسم، وبطاريات كثيرة تعتمد على مركباته.", factEn: "Essential for body enzymes, and many batteries rely on its compounds." },
  26: { state: "solid", density: "7.87", melt: "1538", factAr: "قلب الأرض نفسه سائل من الحديد والنيكل، وهو ما يولّد المجال المغناطيسي لكوكبنا.", factEn: "Earth's own core is liquid iron and nickel — it generates our planet's magnetic field." },
  27: { state: "solid", density: "8.90", melt: "1495", factAr: "مركباته زرقاء جميلة تلوّن الزجاج، ويدخل في بطاريات السيارات الكهربائية.", factEn: "Its blue compounds colour glass, and it goes into electric-car batteries." },
  28: { state: "solid", density: "8.91", melt: "1455" },
  29: { state: "solid", density: "8.96", melt: "1085", factAr: "أول فلز استخدمه الإنسان منذ أكثر من 10,000 سنة.", factEn: "The first metal humans ever used, more than 10,000 years ago." },
  30: { state: "solid", density: "7.13", melt: "420" },
  31: { state: "solid", density: "5.91", melt: "30", factAr: "ينصهر في كف يدك! نقطة انصهاره 30°م فقط.", factEn: "It melts in the palm of your hand — its melting point is only 30°C." },
  32: { state: "solid", density: "5.32", melt: "938", factAr: "من أشباه الموصلات، وكان أساس الترانزستورات الأولى قبل السيليكون.", factEn: "A semiconductor that powered the first transistors before silicon took over." },
  33: { state: "solid", density: "5.78", melt: "817", factAr: "سام جداً في صورته العنصرية، لكن مركباته تستخدم بجرعات دقيقة في الطب.", factEn: "Highly toxic in elemental form, yet its compounds are used in precise medical doses." },
  34: { state: "solid", density: "4.81", melt: "221", factAr: "يحوّل الضوء إلى كهرباء، لذلك كان قلب آلات التصوير وعدادات الضوء.", factEn: "It turns light into electricity — once the heart of cameras and light meters." },
  35: { state: "liquid", density: "3.11", melt: "-7", factAr: "أحد عنصرين فقط سائلين في درجة حرارة الغرفة (مع الزئبق).", factEn: "One of only two elements liquid at room temperature (with mercury)." },
  36: { state: "gas", density: "0.0037", melt: "-157", factAr: "غاز نبيل يستخدم في مصابيح التصوير القوية وكشافات المطارات.", factEn: "A noble gas used in powerful photographic lamps and airport beacons." },
  37: { state: "solid", density: "1.53", melt: "39", factAr: "أنشط الفلزات القلوية بعد السيزيوم — ينفجر بعنف مع الماء.", factEn: "The most reactive alkali metal after caesium — it explodes violently in water." },
  38: { state: "solid", density: "2.64", melt: "777", factAr: "مركباته تعطي الألعاب النارية لونها الأحمر القرمزي.", factEn: "Its compounds give fireworks their crimson-red colour." },
  39: { state: "solid", density: "4.47", melt: "1526", factAr: "مركباته كانت تصنع اللون الأحمر في شاشات التلفزيون القديمة.", factEn: "Its compounds made the red colour in old television screens." },
  40: { state: "solid", density: "6.52", melt: "1855", factAr: "يقاوم التآكل بشدة، فيستخدم في المفاعلات النووية وزرعات الأسنان.", factEn: "Extremely corrosion-resistant — used in nuclear reactors and dental implants." },
  41: { state: "solid", density: "8.57", melt: "2477", factAr: "فلز فائق التوصيل يستخدم في مغناطيسات أجهزة الرنين المغناطيسي.", factEn: "A superconducting metal used in the magnets of MRI scanners." },
  42: { state: "solid", density: "10.28", melt: "2623", factAr: "ثاني أعلى نقطة انصهار بين الفلزات بعد التنجستن.", factEn: "The second-highest melting point of any metal, after tungsten." },
  43: { state: "solid", density: "11", melt: "2157", factAr: "أول عنصر صُنع اصطناعياً في المختبر (1937) قبل أن يوجد في الطبيعة.", factEn: "The first element made artificially in a lab (1937) before being found in nature." },
  44: { state: "solid", density: "12.45", melt: "2334", factAr: "من أندر وأغلى فلزات مجموعة البلاتين، يستخدم في الإلكترونيات الدقيقة.", factEn: "One of the rarest, priciest platinum-group metals, used in precision electronics." },
  45: { state: "solid", density: "12.41", melt: "1964", factAr: "أغلى فلز ثمين في العالم غالباً — أغلى من الذهب والبلاتين.", factEn: "Often the world's most expensive precious metal — pricier than gold or platinum." },
  46: { state: "solid", density: "12.02", melt: "1555", factAr: "يمتص الهيدروجين بمئات أضعاف حجمه، فيستخدم في خلايا الوقود.", factEn: "It absorbs hundreds of times its volume of hydrogen — used in fuel cells." },
  47: { state: "solid", density: "10.50", melt: "962" },
  48: { state: "solid", density: "8.69", melt: "321", factAr: "سام، لذلك تُستبدل بطارياته القديمة تدريجياً ببدائل أكثر أماناً.", factEn: "Toxic — its old rechargeable batteries are being phased out for safer alternatives." },
  49: { state: "solid", density: "7.31", melt: "157", factAr: "مركبه مع القصدير والأكسجين شفاف وموصّل، وهو طبقة اللمس في شاشات الهواتف.", factEn: "Its tin-oxide compound is transparent and conductive — the touch layer in phone screens." },
  50: { state: "solid", density: "7.29", melt: "232" },
  51: { state: "solid", density: "6.69", melt: "631", factAr: "يدخل في مثبطات اللهب وبطاريات الرصاص، وكان أساس الكحل قديماً.", factEn: "Used in flame retardants and lead batteries; its ore was the basis of ancient kohl eyeliner." },
  52: { state: "solid", density: "6.24", melt: "450", factAr: "يدخل في الألواح الشمسية وأقراص التخزين القابلة لإعادة الكتابة.", factEn: "Used in solar panels and rewritable discs." },
  53: { state: "solid", density: "4.93", melt: "114" },
  54: { state: "gas", density: "0.0059", melt: "-112", factAr: "مصابيحه تعطي ضوءاً أبيض مزرقاً قوياً يستخدم في كشافات السيارات والسينما.", factEn: "Its lamps give a powerful blue-white light used in car headlights and cinema projectors." },
  55: { state: "solid", density: "1.88", melt: "28", factAr: "ينصهر في يوم صيفي حار! وتعريفه اهتزاز ذراته هو أساس الثانية عالمياً.", factEn: "It melts on a hot summer day, and its atoms' vibration defines the second worldwide." },
  56: { state: "solid", density: "3.59", melt: "727", factAr: "مركباته تعطي الألعاب النارية لونها الأخضر، وكبريتاته تستخدم في أشعة الجهاز الهضمي.", factEn: "Its compounds colour fireworks green, and its sulfate is used in digestive X-rays." },
  57: { state: "solid", density: "6.15", melt: "920", factAr: "أول عناصر اللانثانيدات، يستخدم في عدسات الكاميرات والتلسكوبات.", factEn: "The first lanthanide, used in camera and telescope lenses." },
  58: { state: "solid", density: "6.77", melt: "798", factAr: "يشتعل تلقائياً في الهواء أحياناً، وهو حجر ولاعات السجائر القديمة.", factEn: "It can ignite spontaneously in air — it is the 'flint' in old lighter stones." },
  59: { state: "solid", density: "6.77", melt: "931", factAr: "من العناصر الأرضية النادرة المستخدمة في الزجاج الملون والنظارات الواقية.", factEn: "A rare-earth element used in coloured glass and protective goggles." },
  60: { state: "solid", density: "7.01", melt: "1024" },
  61: { state: "solid", density: "7.26", melt: "1042", factAr: "عنصر مشع نادر جداً في الطبيعة، يستخدم في بعض كاشفات الدخان والبطاريات النووية الصغيرة.", factEn: "A very rare radioactive element, used in some smoke detectors and tiny nuclear batteries." },
  62: { state: "solid", density: "7.52", melt: "1072", factAr: "مغناطيساته تعمل في حرارة عالية، في محركات الطائرات والصواريخ.", factEn: "Its magnets work at high temperatures, in aircraft and missile motors." },
  63: { state: "solid", density: "5.24", melt: "822", factAr: "يضيء بالأحمر في شاشات التلفزيون واليورو — عملات اليورو فيها علامات منه ضد التزوير.", factEn: "It glows red in TV screens, and euro banknotes carry its anti-counterfeit markers." },
  64: { state: "solid", density: "7.90", melt: "1313", factAr: "يُحقن مركبه في الجسم ليُظهر الأورام بوضوح في الرنين المغناطيسي.", factEn: "Its compound is injected to make tumours show clearly in MRI scans." },
  65: { state: "solid", density: "8.23", melt: "1356", factAr: "مركباته تضيء بالأخضر في الشاشات والمصابيح الموفرة.", factEn: "Its compounds glow green in screens and energy-saving lamps." },
  66: { state: "solid", density: "8.55", melt: "1407", factAr: "يُضاف لمغناطيسات السيارات الكهربائية لتتحمل الحرارة العالية.", factEn: "Added to electric-car magnets so they withstand high heat." },
  67: { state: "solid", density: "8.80", melt: "1474", factAr: "له أقوى مغناطيسية بين العناصر، وليزره يستخدم في جراحات دقيقة.", factEn: "It has the strongest magnetism of any element, and its laser is used in delicate surgery." },
  68: { state: "solid", density: "9.07", melt: "1529", factAr: "أليافه الضوئية تحمل إشارات الإنترنت عبر المحيطات.", factEn: "Its optical fibres carry internet signals across the oceans." },
  69: { state: "solid", density: "9.32", melt: "1545", factAr: "أندر العناصر الأرضية النادرة المستقرة، وليزره يستخدم في جراحة الجلد.", factEn: "The rarest stable rare-earth element; its laser is used in skin surgery." },
  70: { state: "solid", density: "6.90", melt: "824", factAr: "ساعاته الذرية من أدق ساعات العالم — تخطئ ثانية في مليارات السنين.", factEn: "Its atomic clocks are among the world's most accurate — off by a second in billions of years." },
  71: { state: "solid", density: "9.84", melt: "1663", factAr: "آخر اللانثانيدات وأثقلها، ومركباته تعالج بعض الأورام بالإشعاع الموجه.", factEn: "The last and heaviest lanthanide; its compounds treat some tumours with targeted radiation." },
  72: { state: "solid", density: "13.31", melt: "2233", factAr: "يمتص النيوترونات بقوة، فيستخدم في قضبان التحكم بالمفاعلات النووية.", factEn: "It strongly absorbs neutrons — used in nuclear reactor control rods." },
  73: { state: "solid", density: "16.65", melt: "3017", factAr: "لا يصدأ أبداً تقريباً، فيصنع منه مكثفات الهواتف وزرعات جراحية.", factEn: "It almost never corrodes — used in phone capacitors and surgical implants." },
  74: { state: "solid", density: "19.25", melt: "3422" },
  75: { state: "solid", density: "21.02", melt: "3186", factAr: "أندر عنصر طبيعي مستقر على الأرض، ونقطة انصهاره ثالث أعلى نقطة معروفة.", factEn: "The rarest stable natural element on Earth, with the third-highest melting point known." },
  76: { state: "solid", density: "22.59", melt: "3033" },
  77: { state: "solid", density: "22.56", melt: "2446", factAr: "طبقة منه في الصخور دلّت العلماء على انقراض الديناصورات بنيزك قبل 66 مليون سنة.", factEn: "A layer of it in rocks told scientists a meteorite wiped out the dinosaurs 66 million years ago." },
  78: { state: "solid", density: "21.45", melt: "1768" },
  79: { state: "solid", density: "19.32", melt: "1064", factAr: "كل الذهب الذي استخرجه البشر عبر التاريخ يملأ مكعباً طول ضلعه حوالي 22 متراً فقط.", factEn: "All the gold humans have ever mined would fill a cube only about 22 metres on each side." },
  80: { state: "liquid", density: "13.53", melt: "-39" },
  81: { state: "solid", density: "11.85", melt: "304", factAr: "من أسمّ العناصر — كان سبب تسمم تاريخية شهيرة، وحلّت محله بدائل آمنة.", factEn: "One of the most poisonous elements — behind famous historical poisonings, now replaced by safer alternatives." },
  82: { state: "solid", density: "11.34", melt: "327" },
  83: { state: "solid", density: "9.78", melt: "271", factAr: "بلوراته تصنع قوس قزح معدنياً جميلاً، ومركبه الشهير يهدئ اضطراب المعدة.", factEn: "Its crystals form a beautiful metallic rainbow, and its famous compound soothes upset stomachs." },
  84: { state: "solid", density: "9.20", melt: "254", factAr: "اكتشفته ماري كوري وسمته باسم وطنها بولندا، وهو مشع وسام جداً.", factEn: "Discovered by Marie Curie and named after her homeland Poland; highly radioactive and toxic." },
  85: { state: "solid", melt: "302", factAr: "أندر عنصر طبيعي على الأرض — يوجد منه أقل من جرام واحد في القشرة الأرضية كلها.", factEn: "The rarest natural element on Earth — less than one gram exists in the whole crust." },
  86: { state: "gas", density: "0.0097", melt: "-71", factAr: "غاز مشع يتسرب من الصخور إلى البيوت، لذلك تُهوى الأقبية جيداً.", factEn: "A radioactive gas that seeps from rocks into houses — basements should be well ventilated." },
  87: { state: "solid", melt: "27", factAr: "أندر وأقصر العناصر عمراً — يختفي بالتحلل في دقائق، فلا يوجد منه إلا ذرات معدودة.", factEn: "The rarest, shortest-lived element — it decays within minutes, so only a few atoms ever exist." },
  88: { state: "solid", density: "5.5", melt: "700", factAr: "اكتشفته ماري كوري أيضاً، وكان يطلى به عقارب الساعات المضيئة قديماً.", factEn: "Also discovered by Marie Curie; it once painted glow-in-the-dark watch hands." },
  89: { state: "solid", density: "10", melt: "1050", factAr: "يتوهج بالأزرق في الظلام لشدة إشعاعه.", factEn: "It glows blue in the dark from its intense radioactivity." },
  90: { state: "solid", density: "11.72", melt: "1750", factAr: "يُدرَس كوقود نووي بديل لليورانيوم لأنه أكثر وفرة وأقل نفايات طويلة العمر.", factEn: "Studied as an alternative nuclear fuel to uranium — more abundant, with less long-lived waste." },
  91: { state: "solid", density: "15.37", melt: "1568", factAr: "عنصر مشع نادر سمي على اسم إله يوناني بحري متغير الشكل.", factEn: "A rare radioactive element named after a shape-shifting Greek sea god." },
  92: { state: "solid", density: "19.05", melt: "1132" },
  93: { state: "solid", density: "20.45", melt: "639", factAr: "أول عنصر اكتُشف ما وراء اليورانيوم، وسمي باسم كوكب نبتون.", factEn: "The first element discovered beyond uranium, named after the planet Neptune." },
  94: { state: "solid", density: "19.85", melt: "640", factAr: "يولّد حرارة بتحلله، فيشغّل مركبات الفضاء البعيدة مثل فوياجر.", factEn: "Its decay heat powers distant space probes like Voyager." },
  95: { state: "solid", density: "12", melt: "1176", factAr: "موجود في معظم كاشفات الدخان المنزلية بكميات ضئيلة وآمنة.", factEn: "Found in tiny, safe amounts inside most household smoke detectors." },
  96: { state: "solid", density: "13.51", melt: "1340", factAr: "سمي باسم ماري وبيير كوري، ويستخدم مصدراً للنيوترونات في الأبحاث.", factEn: "Named after Marie and Pierre Curie; used as a neutron source in research." },
  97: { state: "solid", density: "14.78", melt: "986", factAr: "صُنع في مدينة بيركلي الأمريكية وسمي باسمها.", factEn: "Made in Berkeley, California, and named after the city." },
  98: { state: "solid", density: "15.1", melt: "900", factAr: "مصدر نيوترونات قوي يستخدم لبدء المفاعلات النووية وكشف المعادن.", factEn: "A strong neutron source used to start reactors and detect metals." },
  99: { state: "solid", density: "8.84", melt: "860", factAr: "اكتُشف في بقايا أول انفجار لقنبلة هيدروجينية وسمي باسم أينشتاين.", factEn: "Discovered in the debris of the first hydrogen bomb and named after Einstein." },
  100: { state: "solid", melt: "1127", factAr: "سمي باسم الفيزيائي إنريكو فيرمي، ولا يوجد إلا في المختبرات.", factEn: "Named after physicist Enrico Fermi; it exists only in laboratories." },
  101: { state: "solid", melt: "827", factAr: "سمي باسم ديمتري مندليف، صاحب الجدول الدوري نفسه.", factEn: "Named after Dmitri Mendeleev, creator of the periodic table itself." },
  102: { state: "solid", melt: "827", factAr: "سمي باسم ألفريد نوبل، صاحب الجائزة الشهيرة.", factEn: "Named after Alfred Nobel, founder of the famous prizes." },
  103: { state: "solid", melt: "1627", factAr: "سمي باسم مخترع السيكلوترون إرنست لورنس، وهو آخر الأكتينيدات.", factEn: "Named after cyclotron inventor Ernest Lawrence; the last of the actinides." },
};
for (let n = 104; n <= 118; n += 1) {
  EL_EXTRA[n] = { state: "solid", factAr: "عنصر فائق الثقل يُصنع ذرةً ذرةً في المختبرات ولا يوجد في الطبيعة، وخواصه ما زالت قيد الدراسة.", factEn: "A superheavy element made atom by atom in laboratories; it does not exist in nature and its properties are still being studied." };
}

const STATE_NAMES: Record<ElExtra["state"], { ar: string; en: string }> = {
  solid: { ar: "صلب", en: "Solid" },
  liquid: { ar: "سائل", en: "Liquid" },
  gas: { ar: "غاز", en: "Gas" },
};

function PeriodicTable({ lang }: { lang: Lang }) {
  const [sel, setSel] = useState<El | null>(ELEMENTS[7] ?? null); // oxygen by default
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<Cat | null>(null);
  const q = query.trim().toLowerCase();
  const matches = (e: El) => !q || e.s.toLowerCase() === q || e.en.toLowerCase().includes(q) || e.ar.includes(query.trim()) || String(e.n) === q;
  const dimmed = (e: El) => (q !== "" && !matches(e)) || (catFilter !== null && e.cat !== catFilter);

  return (
    <div>
      <label className="mb-2 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
        <Search className="h-4.5 w-4.5 shrink-0 text-dim" />
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={L(lang, "دوّر بالاسم أو الرمز أو العدد الذري… (مثال: Fe أو حديد)", "Search by name, symbol or number… (e.g. Fe or iron)")}
          aria-label={L(lang, "بحث في الجدول الدوري", "Search the periodic table")}
          className="min-h-9 w-full bg-transparent text-sm text-ink outline-none" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={L(lang, "مسح البحث", "Clear search")} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface2">
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "تصنيف العناصر", "Element categories")}>
        <button type="button" onClick={() => setCatFilter(null)}
          className="min-h-9 rounded-full px-3 text-xs font-bold"
          style={catFilter === null ? { background: "var(--accent)", color: "#fff" } : { background: "var(--surface-2)", color: "var(--ink)" }}>
          {L(lang, "الكل (118)", "All (118)")}
        </button>
        {(Object.keys(CAT_NAMES) as Cat[]).map((c) => (
          <button key={c} type="button" onClick={() => setCatFilter(catFilter === c ? null : c)}
            className="flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold"
            style={catFilter === c ? { background: "var(--accent)", color: "#fff" } : { background: "var(--surface-2)", color: "var(--ink)" }}>
            <span className="h-3 w-3 rounded" style={{ background: CAT_COLORS[c], border: "1px solid rgba(0,0,0,0.15)" }} />
            {L(lang, CAT_NAMES[c].ar, CAT_NAMES[c].en)}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-3xl border border-line bg-surface p-2 shadow-sm">
        <div className="grid min-w-135 gap-0.5" style={{ gridTemplateColumns: "repeat(18, minmax(0,1fr))" }} role="grid" aria-label={L(lang, "الجدول الدوري", "Periodic table")}>
          {ELEMENTS.map((e) => (
            <button key={e.n} type="button" onClick={() => setSel(e)}
              aria-label={`${L(lang, e.ar, e.en)} (${e.s})`}
              className="flex aspect-square flex-col items-center justify-center rounded-md transition active:scale-95"
              style={{
                gridColumn: e.x, gridRow: e.y === 9 ? 8 : e.y === 10 ? 9 : e.y,
                background: CAT_COLORS[e.cat],
                opacity: dimmed(e) ? 0.22 : 1,
                outline: sel?.n === e.n ? "2.5px solid var(--accent)" : "none",
                color: "#263238",
              }}>
              <span className="text-[8px] font-bold leading-none">{e.n}</span>
              <span className="text-[11px] font-black leading-tight">{e.s}</span>
            </button>
          ))}
          {/* f-block placeholders */}
          <span dir="ltr" className="flex aspect-square flex-col items-center justify-center rounded-md text-[9px] font-black" style={{ gridColumn: 3, gridRow: 6, background: CAT_COLORS.lanth, color: "#263238" }}>57–71</span>
          <span dir="ltr" className="flex aspect-square flex-col items-center justify-center rounded-md text-[9px] font-black" style={{ gridColumn: 3, gridRow: 7, background: CAT_COLORS.actin, color: "#263238" }}>89–103</span>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">{L(lang, "صفّا اللانثانيدات والأكتينيدات مرسومان تحت الجدول كالمعتاد. اضغط أي عنصر لعرض بطاقته.", "The lanthanide and actinide rows are drawn below the main table, as usual. Tap any element for its card.")}</p>

      {sel && (
        <article className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
          <div className="flex items-start gap-3.5">
            <span className="flex h-18 w-18 shrink-0 flex-col items-center justify-center rounded-2xl shadow-sm" style={{ background: CAT_COLORS[sel.cat], color: "#263238", minWidth: 72, minHeight: 72 }}>
              <span className="text-xs font-bold">{sel.n}</span>
              <span className="font-display text-2xl font-black leading-none">{sel.s}</span>
              <span className="text-[10px] font-bold">{sel.mass}</span>
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg font-bold text-ink">{L(lang, sel.ar, sel.en)} · {sel.en}</h3>
              <p className="mt-0.5 text-sm text-dim">
                {L(lang, `العدد الذري: ${sel.n} · الكتلة الذرية: ${sel.mass} · التصنيف: ${CAT_NAMES[sel.cat].ar}`,
                  `Atomic number: ${sel.n} · Atomic mass: ${sel.mass} · Category: ${CAT_NAMES[sel.cat].en}`)}
              </p>
              {(() => {
                const ex = EL_EXTRA[sel.n];
                if (!ex) return null;
                const chips: string[] = [
                  L(lang, `الحالة: ${STATE_NAMES[ex.state].ar}`, `State: ${STATE_NAMES[ex.state].en}`),
                ];
                if (ex.density) chips.push(L(lang, `الكثافة: ${ex.density} جم/سم³`, `Density: ${ex.density} g/cm³`));
                if (ex.melt) chips.push(L(lang, `الانصهار: ${ex.melt}°م`, `Melts at: ${ex.melt}°C`));
                return (
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    {chips.map((c) => (
                      <span key={c} className="rounded-full bg-accentsoft px-2.5 py-1 text-[11px] font-bold text-accent">{c}</span>
                    ))}
                  </p>
                );
              })()}
              {sel.useAr || sel.useEn ? (
                <>
                  <p className="mt-2 text-xs font-bold text-dim">{L(lang, "استخداماته في حياتنا:", "In everyday life:")}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink">{L(lang, sel.useAr ?? "", sel.useEn ?? "")}</p>
                </>
              ) : null}
              {(() => {
                const fact = EL_EXTRA[sel.n]?.factAr || EL_EXTRA[sel.n]?.factEn
                  ? L(lang, EL_EXTRA[sel.n]?.factAr ?? "", EL_EXTRA[sel.n]?.factEn ?? "")
                  : null;
                return fact ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} /> {fact}
                  </p>
                ) : null;
              })()}
            </div>
          </div>
        </article>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-dim">{L(lang, "الكثافة ونقطة الانصهار قيم مرجعية منشورة للعنصر النقي؛ وقيم العناصر فائقة الثقل (104–118) تنبؤات نظرية لأنها تُصنع ذرات معدودة في المختبر.", "Density and melting point are published reference values for the pure element; values for the superheavy elements (104–118) are theoretical predictions, as they are made only a few atoms at a time.")}</p>
    </div>
  );
}

// ==================== screen shell ====================

type ExploreTab = "egypt" | "body" | "table";

export function ExploreScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<ExploreTab>("egypt");
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const tabs: Array<{ id: ExploreTab; label: string; icon: typeof MapPin }> = [
    { id: "egypt", label: L(lang, "خريطة مصر", "Egypt Map"), icon: MapPin },
    { id: "body", label: L(lang, "جسم الإنسان", "Human Body"), icon: Heart },
    { id: "table", label: L(lang, "الجدول الدوري", "Periodic Table"), icon: Atom },
  ];
  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "استكشف وتعلّم", "Explore & Learn")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-1.5" role="tablist" aria-label={L(lang, "أقسام الاستكشاف", "Explore sections")}>
        {tabs.map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id} onClick={() => setTab(tb.id)}
            className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 font-display text-sm font-bold sm:flex-row sm:gap-1.5"
            style={tab === tb.id ? { background: "var(--accent)", color: "#fff" } : { color: "var(--dim)" }}>
            <tb.icon className="h-4.5 w-4.5" /> {tb.label}
          </button>
        ))}
      </div>
      {tab === "egypt" && <EgyptMap lang={lang} theme={theme} />}
      {tab === "body" && <HumanBody lang={lang} />}
      {tab === "table" && <PeriodicTable lang={lang} />}
      <p className="mt-4 flex items-center gap-1.5 text-xs text-dim">
        <Trophy className="h-3.5 w-3.5" />
        {L(lang, "الاستكشاف للمتعة والمعرفة — النقاط تُكسب من الامتحانات والألعاب والتحديات.", "Exploring is for fun and knowledge — points are earned from exams, games and challenges.")}
      </p>
      <span className="hidden"><Check /></span>
    </main>
  );
}
