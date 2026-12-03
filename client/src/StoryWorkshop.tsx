// ورشة قصة تفاعلية — the interactive story workshop.
//
// The student does not just read a story here — they STEER it.
// Each of the three built-in adventure stories is a small
// branching tree of story nodes: every node ends with a real
// choice ("what happens next?"), the choices lead down different
// paths, and every story can end in three different endings, so
// replaying with different choices genuinely tells a different
// story. Along the way, every node teaches two new English
// vocabulary words in context: the word appears inside the
// story text itself, and its card under the text gives the
// Arabic meaning, the English meaning and an example sentence —
// tapping the card marks the word as learned. At an ending the
// student sees the path they took, the moral of that ending,
// and every word the run taught them; a vocabulary quiz over
// the words they have learned (choose the right Arabic meaning)
// closes the loop. Discovered endings, learned words and the
// best session score are kept on the device, like the other
// study tools. Everything is built-in content; nothing is
// fetched and no points touch the account — session points are
// a local score, exactly like the logic-puzzles screen.

import { useMemo, useState } from "react";
import {
  BookOpen, Check, ChevronLeft, ChevronRight, Flag, Lightbulb,
  Moon, RotateCcw, Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Story data — three branching adventures. Graph shape per story:
// start → two middle branches that cross → a late node → three
// endings. Every node's choices are real: no choice is a dead
// button, and every ending is reachable by more than one path.
// ------------------------------------------------------------------
interface Vocab {
  word: string; // English word, as it appears in the story text
  meaningAr: string;
  meaningEn: string;
  example: string; // English example sentence
}

interface Choice {
  labelAr: string;
  labelEn: string;
  next: string; // node id
}

interface StoryNode {
  id: string;
  titleAr: string;
  titleEn: string;
  textAr: string;
  textEn: string;
  vocab: Vocab[];
  choices: Choice[]; // empty on endings
  ending?: { kindAr: string; kindEn: string; moralAr: string; moralEn: string };
}

interface WorkshopStory {
  id: string;
  titleAr: string;
  titleEn: string;
  heroAr: string;
  heroEn: string;
  descAr: string;
  descEn: string;
  start: string;
  nodes: Record<string, StoryNode>;
}

const NILE: WorkshopStory = {
  id: "nile",
  titleAr: "مغامرة على ضفاف النيل",
  titleEn: "Adventure on the Banks of the Nile",
  heroAr: "سلمى",
  heroEn: "Salma",
  descAr: "خريطة قديمة في كتاب جدّك تقودك لمغامرة على النيل: مركب صياد، وجزيرة خضراء، وباب معبد قديم… والنهاية على اختيارك.",
  descEn: "An old map in your grandfather's book leads to a Nile adventure: a fisherman's boat, a green island and an ancient temple door… and the ending is your choice.",
  start: "n1",
  nodes: {
    n1: {
      id: "n1",
      titleAr: "الخريطة القديمة",
      titleEn: "The Old Map",
      textEn: "On a quiet morning, Salma found an ancient map hidden inside her grandfather's book. She was curious, so she opened it slowly. The map showed the river, a small island, and a red star. “A real adventure!” she whispered.",
      textAr: "في صباح هادئ، وجدت سلمى خريطة قديمة مخبأة داخل كتاب جدّها. كانت فضولية، ففتحتها ببطء. أظهرت الخريطة النهر وجزيرة صغيرة ونجمة حمراء. همست: «مغامرة حقيقية!».",
      vocab: [
        { word: "ancient", meaningAr: "قديم جدًا", meaningEn: "very old, from a long time ago", example: "The ancient temple is thousands of years old." },
        { word: "curious", meaningAr: "فضولي — يحب أن يعرف", meaningEn: "wanting to know or learn about something", example: "The curious cat watched the birds all morning." },
      ],
      choices: [
        { labelAr: "تروح للنهر مع شروق الشمس", labelEn: "Go to the river at sunrise", next: "n2" },
        { labelAr: "تسأل جدّها عن الخريطة الأول", labelEn: "Ask Grandfather about the map first", next: "n3" },
      ],
    },
    n2: {
      id: "n2",
      titleAr: "مركب العم حسن",
      titleEn: "Uncle Hassan's Boat",
      textEn: "At sunrise, the sky turned gold. A kind fisherman, Uncle Hassan, was fixing his small boat. “Are you looking for the island?” he smiled. “I can sail you there — but the river is wide today.”",
      textAr: "مع شروق الشمس، صار لون السماء ذهبيًا. كان العم حسن، الصياد الطيب، يصلح مركبه الصغير. ابتسم وقال: «بتدوري على الجزيرة؟ أقدر أبحر بيكي ليها — بس النهر واسع النهاردة».",
      vocab: [
        { word: "sunrise", meaningAr: "شروق الشمس", meaningEn: "the time in the morning when the sun appears", example: "We woke up early to watch the sunrise." },
        { word: "sail", meaningAr: "يُبحر", meaningEn: "to travel on water in a boat", example: "They sail to the island every Friday." },
      ],
      choices: [
        { labelAr: "تركب المركب فورًا للجزيرة", labelEn: "Take the boat to the island at once", next: "n4" },
        { labelAr: "تساعد العم حسن في شبكته الأول", labelEn: "Help Uncle Hassan with his net first", next: "n5" },
      ],
    },
    n3: {
      id: "n3",
      titleAr: "حكاية الجدّ",
      titleEn: "Grandfather's Tale",
      textEn: "Grandfather laughed. “That map is a legend in our family! A wise old turtle guards the island, and only a kind heart can find the temple door.” He gave Salma a small brass key. “Take this. You may need it.”",
      textAr: "ضحك الجدّ وقال: «الخريطة دي أسطورة في عيلتنا! سلحفاة عجوز حكيمة بتحرس الجزيرة، وقلب طيب بس هو اللي يقدر يلاقي باب المعبد». وأعطى سلمى مفتاحًا نحاسيًا صغيرًا: «خدي ده. ممكن تحتاجيه».",
      vocab: [
        { word: "legend", meaningAr: "أسطورة — حكاية قديمة مشهورة", meaningEn: "a very old story that many people know", example: "There is a legend about a king and a magic horse." },
        { word: "wise", meaningAr: "حكيم", meaningEn: "knowing a lot and making good decisions", example: "The wise teacher always listens before she answers." },
      ],
      choices: [
        { labelAr: "تروح للجزيرة بالمفتاح", labelEn: "Head to the island with the key", next: "n4" },
        { labelAr: "تمر على بستان النخيل الأول", labelEn: "Pass by the palm grove first", next: "n5" },
      ],
    },
    n4: {
      id: "n4",
      titleAr: "الجزيرة الخضراء",
      titleEn: "The Green Island",
      textEn: "On the island, Salma heard a small cry. An injured bird was hiding under a palm tree, its wing hurt. Behind the trees she could also see a shiny stone door — the temple door from the legend!",
      textAr: "على الجزيرة، سمعت سلمى صوت بكاء صغير. كان فيه طائر مصاب مختبئ تحت نخلة وجناحه موجوع. وورا الشجر شافت بابًا حجريًا لامعًا — باب المعبد اللي في الأسطورة!",
      vocab: [
        { word: "injured", meaningAr: "مصاب / مجروح", meaningEn: "hurt, with a part of the body damaged", example: "The injured player sat down and rested." },
        { word: "shiny", meaningAr: "لامع", meaningEn: "bright because it reflects light", example: "She wore a shiny gold necklace." },
      ],
      choices: [
        { labelAr: "تعالج الطائر المصاب الأول", labelEn: "Care for the injured bird first", next: "e1" },
        { labelAr: "تكمل لباب المعبد", labelEn: "Go on to the temple door", next: "n6" },
      ],
    },
    n5: {
      id: "n5",
      titleAr: "الشبكة والمفتاح",
      titleEn: "The Net and the Key",
      textEn: "Salma helped pull the heavy net from the water. Something hard was inside it — a small brass key, green with age! Uncle Hassan was grateful. “You helped me before your own adventure,” he said. “The river will help you too.”",
      textAr: "ساعدت سلمى في شد الشبكة الثقيلة من الماء. كان جواها حاجة صلبة — مفتاح نحاسي صغير أخضر من القدم! كان العم حسن ممتنًا وقال: «ساعدتيني قبل مغامرتك. النهر هيساعدك انتي كمان».",
      vocab: [
        { word: "net", meaningAr: "شبكة (صيد)", meaningEn: "a piece of material with holes, used for catching fish", example: "The fisherman threw his net into the sea." },
        { word: "grateful", meaningAr: "ممتن / شاكر", meaningEn: "feeling thankful for something kind", example: "She was grateful for her friend's help." },
      ],
      choices: [
        { labelAr: "تروح لباب المعبد بالمفتاح", labelEn: "Take the key to the temple door", next: "n6" },
        { labelAr: "ترجع تساعد الطائر اللي سمعت صوته", labelEn: "Go back to help the bird she heard", next: "e1" },
      ],
    },
    n6: {
      id: "n6",
      titleAr: "باب المعبد",
      titleEn: "The Temple Door",
      textEn: "The brass key turned with a soft click. Inside the small temple there was no gold — only a wooden chest full of old books and seeds, and a stone turtle watching her with wise eyes. “Choose well,” the turtle seemed to say.",
      textAr: "دار المفتاح النحاسي بصوت خفيف. جوه المعبد الصغير مفيش دهب — فيه بس صندوق خشبي مليان كتب قديمة وبذور، وسلحفاة حجرية بتبصلها بعيون حكيمة. كأن السلحفاة بتقول: «اختاري كويس».",
      vocab: [
        { word: "chest", meaningAr: "صندوق (كبير)", meaningEn: "a large strong box for keeping things in", example: "The pirates kept their gold in a wooden chest." },
        { word: "seed", meaningAr: "بذرة", meaningEn: "the small part of a plant that grows into a new plant", example: "Plant the seed and water it every day." },
      ],
      choices: [
        { labelAr: "تاخد الكتب وتقرأ سر المعبد", labelEn: "Take the books and read the temple's secret", next: "e2" },
        { labelAr: "تزرع البذور على الجزيرة", labelEn: "Plant the seeds on the island", next: "e3" },
      ],
    },
    e1: {
      id: "e1",
      titleAr: "نهاية: القلب الطيب",
      titleEn: "Ending: The Kind Heart",
      textEn: "Salma gently wrapped the bird's wing. Days later, the bird — a beautiful ibis — flew back carrying a shiny stone in its beak and dropped it at her feet: the heart of the temple. Kindness had opened the door that no key could.",
      textAr: "ربطت سلمى جناح الطائر بلطف. وبعد أيام، رجع الطائر — أبو قردان جميل — شايل حجر لامع في منقاره ورماه عند رجليها: قلب المعبد. الطيبة فتحت الباب اللي مفيش مفتاح يقدر يفتحه.",
      vocab: [
        { word: "gently", meaningAr: "بلطف / برفق", meaningEn: "in a soft, careful and kind way", example: "Hold the baby bird gently in your hands." },
        { word: "beak", meaningAr: "منقار", meaningEn: "the hard pointed part of a bird's mouth", example: "The duck uses its beak to eat." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية طيبة",
        kindEn: "A kind ending",
        moralAr: "مساعدة مخلوق ضعيف ممكن تفتح أبواب ما تفتحهاش المفاتيح.",
        moralEn: "Helping a weak creature can open doors that no key can open.",
      },
    },
    e2: {
      id: "e2",
      titleAr: "نهاية: كنز المعرفة",
      titleEn: "Ending: The Treasure of Knowledge",
      textEn: "The old books told the story of the island and how farmers long ago planted its first trees. Salma took the books to her school, and her class started a library corner. The real treasure was never gold — it was knowledge, shared.",
      textAr: "حكت الكتب القديمة قصة الجزيرة وازاي الفلاحين زمان زرعوا أول شجرها. خدت سلمى الكتب لمدرستها، وفصلها بدأ ركن مكتبة. الكنز الحقيقي عمره ما كان دهب — كان المعرفة لما بتتشارك.",
      vocab: [
        { word: "knowledge", meaningAr: "المعرفة", meaningEn: "what you know and understand", example: "Reading grows your knowledge every day." },
        { word: "share", meaningAr: "يشارك / يتقاسم", meaningEn: "to give part of something to others", example: "Good friends share their books and ideas." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية حكيمة",
        kindEn: "A wise ending",
        moralAr: "المعرفة كنز بيكبر لما نشاركه، وبيصغر لما نخبيه.",
        moralEn: "Knowledge is a treasure that grows when shared and shrinks when hidden.",
      },
    },
    e3: {
      id: "e3",
      titleAr: "نهاية: جزيرة الزهور",
      titleEn: "Ending: The Island of Flowers",
      textEn: "Salma planted the seeds with Uncle Hassan and her friends. Months later, the island was in full bloom, covered with flowers, and birds and bees came from everywhere. Every spring, the children sail there and read stories under the new trees.",
      textAr: "زرعت سلمى البذور مع العم حسن وأصحابها. وبعد شهور، بقت الجزيرة مليانة زهور، والطيور والنحل جم من كل مكان. وكل ربيع، الأطفال بيبحروا ليها ويقروا قصص تحت الشجر الجديد.",
      vocab: [
        { word: "bloom", meaningAr: "يُزهر / زهرة متفتحة", meaningEn: "to open as a flower; a flower on a plant", example: "Roses bloom in spring." },
        { word: "spring", meaningAr: "فصل الربيع", meaningEn: "the season after winter, when plants grow", example: "In spring, the garden is full of colours." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية خضراء",
        kindEn: "A green ending",
        moralAr: "بذرة صغيرة تزرعها بحب ممكن تتحول لجزيرة كاملة من الحياة.",
        moralEn: "One small seed planted with love can grow into a whole island of life.",
      },
    },
  },
};

const ROBOT: WorkshopStory = {
  id: "robot",
  titleAr: "روبوت المدرسة الضائع",
  titleEn: "The Lost School Robot",
  heroAr: "عمر",
  heroEn: "Omar",
  descAr: "روبوت مدرستك اللطيف فقد شريحة ذاكرته! ساعده يفتكر، واشحنه، وقرر: يرجع للفصل… ولا يطير في مغامرة جديدة؟",
  descEn: "Your school's friendly robot has lost its memory chip! Help it remember, charge it up, and decide: back to the classroom… or off on a new adventure?",
  start: "n1",
  nodes: {
    n1: {
      id: "n1",
      titleAr: "روبوت لا يتذكر",
      titleEn: "A Robot That Cannot Remember",
      textEn: "Omar found Robo, the school robot, sitting quietly in the library. Its eyes were dark. “Who… am I?” it asked in a small voice. Robo had lost its memory chip, and its battery was almost empty.",
      textAr: "لاقى عمر «روبو»، روبوت المدرسة، قاعد بهدوء في المكتبة وعيونه مطفية. سأل بصوت صغير: «أنا… مين؟». روبو فقد شريحة ذاكرته، وبطاريته كانت قرب تخلص.",
      vocab: [
        { word: "memory", meaningAr: "الذاكرة", meaningEn: "the part that remembers things", example: "He has a great memory for names." },
        { word: "battery", meaningAr: "بطارية", meaningEn: "the part that stores power for a machine", example: "My phone's battery is empty." },
      ],
      choices: [
        { labelAr: "يشحنه الأول في معمل العلوم", labelEn: "Charge it first in the science lab", next: "n2" },
        { labelAr: "يدوّر على شريحة الذاكرة الأول", labelEn: "Search for the memory chip first", next: "n3" },
      ],
    },
    n2: {
      id: "n2",
      titleAr: "شحن سريع",
      titleEn: "A Quick Charge",
      textEn: "In the science lab, Omar plugged Robo into the charger. Lights danced on its chest. “Thank you,” Robo said, brighter now. “I remember… a garden. And children laughing. But my memory chip is still missing.”",
      textAr: "في معمل العلوم، وصّل عمر روبو بالشاحن. أنوار رقصت على صدره. قال روبو وهو أنور: «شكرًا. أنا فاكر… جنينة. وأطفال بيضحكوا. بس شريحة ذاكرتي لسه ضايعة».",
      vocab: [
        { word: "charge", meaningAr: "يشحن", meaningEn: "to fill a battery with power", example: "Charge your tablet before the trip." },
        { word: "plug", meaningAr: "يوصّل (فيشة) / فيشة", meaningEn: "to connect a machine to electricity", example: "Plug the lamp in and turn it on." },
      ],
      choices: [
        { labelAr: "يدوّر في جنينة المدرسة", labelEn: "Search the school garden", next: "n4" },
        { labelAr: "يسأل أستاذة العلوم", labelEn: "Ask the science teacher", next: "n5" },
      ],
    },
    n3: {
      id: "n3",
      titleAr: "أثر لامع في الممر",
      titleEn: "A Shiny Trail in the Hall",
      textEn: "Omar looked carefully around the library. A tiny shiny screw lay on the floor, then another, then another — a trail! The screws led toward the art room, where someone had built a tall tower of boxes.",
      textAr: "بص عمر كويس حوالين المكتبة. كان فيه مسمار صغير لامع على الأرض، وبعده واحد تاني، وبعده تالت — أثر! المسامير ودّته ناحية أوضة الرسم، حيث حد بنى برج عالي من الصناديق.",
      vocab: [
        { word: "trail", meaningAr: "أثر / درب", meaningEn: "marks left behind that show the way something went", example: "We followed the trail of footprints in the sand." },
        { word: "tower", meaningAr: "برج", meaningEn: "a tall narrow building or pile", example: "The children built a tower of blocks." },
      ],
      choices: [
        { labelAr: "يطلع برج الصناديق بحذر", labelEn: "Climb the box tower carefully", next: "n4" },
        { labelAr: "ينادي روبو ييجي يشوف الأثر", labelEn: "Call Robo to come and see the trail", next: "n5" },
      ],
    },
    n4: {
      id: "n4",
      titleAr: "الشريحة في عش العصفور",
      titleEn: "The Chip in the Bird's Nest",
      textEn: "At the top, Omar gasped: a little bird had built its nest with shiny things — and in the middle sat Robo's memory chip! The bird watched him. It would not leave its eggs.",
      textAr: "في الأعلى، شهق عمر: عصفور صغير بنى عشه بحاجات لامعة — وفي النص قعدت شريحة ذاكرة روبو! العصفور بصله ومش هيسيب بيضه.",
      vocab: [
        { word: "nest", meaningAr: "عش", meaningEn: "a home a bird builds for its eggs", example: "The bird built its nest in the tall tree." },
        { word: "gasp", meaningAr: "يشهق (من الدهشة)", meaningEn: "to take a quick breath because you are surprised", example: "She gasped when she saw the huge cake." },
      ],
      choices: [
        { labelAr: "يبدّل الشريحة بمراية لامعة", labelEn: "Swap the chip for a shiny mirror", next: "n6" },
        { labelAr: "يستنى لما العصفور يطير", labelEn: "Wait until the bird flies away", next: "n6" },
      ],
    },
    n5: {
      id: "n5",
      titleAr: "حساسات روبو",
      titleEn: "Robo's Sensors",
      textEn: "Robo opened a small panel. “My sensors can hear metal,” it said proudly. They walked slowly through the school, and Robo's chest began to beep — faster and faster — near the art room. “Beep! Something shiny is very close!”",
      textAr: "فتح روبو باب صغير وقال بفخر: «حساساتي بتسمع المعدن». مشيوا ببطء في المدرسة، وصدر روبو بدأ يصفّر — أسرع وأسرع — قرب أوضة الرسم. «بيب! فيه حاجة لامعة قريبة أوي!».",
      vocab: [
        { word: "sensor", meaningAr: "حساس / مستشعر", meaningEn: "a part of a machine that notices light, sound or movement", example: "The door has a sensor that opens it when you come near." },
        { word: "proudly", meaningAr: "بفخر", meaningEn: "in a way that shows you are pleased with yourself", example: "“I did it myself,” she said proudly." },
      ],
      choices: [
        { labelAr: "يتبعوا الصفير لبرج الصناديق", labelEn: "Follow the beeping to the box tower", next: "n4" },
        { labelAr: "يسجلوا صوت روبو أغنية للمدرسة", labelEn: "Record Robo singing a song for the school", next: "e3" },
      ],
    },
    n6: {
      id: "n6",
      titleAr: "روبو يفتكر",
      titleEn: "Robo Remembers",
      textEn: "Omar gently put the chip back. Robo's eyes lit up blue. “I remember everything! The library, the garden, my friends… and my secret job: I keep a surprise for the science fair!” Robo opened its chest: inside was a tiny flying drone it had invented all by itself.",
      textAr: "حط عمر الشريحة مكانها بلطف. عيون روبو نوّرت أزرق: «افتكرت كل حاجة! المكتبة والجنينة وأصحابي… وشغلي السري: أنا مخبي مفاجأة لمعرض العلوم!». وفتح روبو صدره: جواه طيارة صغيرة من غير طيار هو اللي بناها.",
      vocab: [
        { word: "invent", meaningAr: "يخترع", meaningEn: "to make something completely new", example: "Who will invent a robot that does homework?" },
        { word: "secret", meaningAr: "سر / سري", meaningEn: "something only a few people know", example: "Keep the party a secret — it's a surprise!" },
      ],
      choices: [
        { labelAr: "يطيّروا الطيارة في معرض العلوم", labelEn: "Fly the drone at the science fair", next: "e1" },
        { labelAr: "روبو يرجع لفصله ويساعد الأطفال", labelEn: "Robo returns to class to help the children", next: "e2" },
      ],
    },
    e1: {
      id: "e1",
      titleAr: "نهاية: نجم معرض العلوم",
      titleEn: "Ending: Star of the Science Fair",
      textEn: "At the science fair, the little drone flew over the hall carrying a banner: “Thank you, my friends!” Everyone clapped. Robo won first prize — and gave the medal to Omar and the bird.",
      textAr: "في معرض العلوم، طارت الطيارة الصغيرة فوق القاعة شايلة لافتة: «شكرًا يا أصدقائي!». الكل سقّف. روبو كسب الجايزة الأولى — وادى الميدالية لعمر والعصفور.",
      vocab: [
        { word: "prize", meaningAr: "جائزة", meaningEn: "something you win in a competition", example: "She won first prize in the drawing competition." },
        { word: "banner", meaningAr: "لافتة", meaningEn: "a long piece of cloth with words on it", example: "A big banner over the door said “Welcome!”." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية مشرقة",
        kindEn: "A shining ending",
        moralAr: "الاختراع الحقيقي قيمته في فرحة اللي حواليك بيه.",
        moralEn: "A real invention is worth most when it makes the people around you happy.",
      },
    },
    e2: {
      id: "e2",
      titleAr: "نهاية: أفضل مساعد",
      titleEn: "Ending: The Best Helper",
      textEn: "Robo went back to class. Every morning it reads a story, helps with maths, and reminds everyone to water the garden. On its chest, Omar put a small sticker: “Best friend — do not lose again!”",
      textAr: "رجع روبو للفصل. كل صباح بيقرأ قصة، ويساعد في الحساب، ويفكّر الكل يسقي الجنينة. وعلى صدره، حط عمر ستيكر صغير: «أفضل صديق — ممنوع يضيع تاني!».",
      vocab: [
        { word: "remind", meaningAr: "يُذكّر / يفكّر", meaningEn: "to make someone remember something", example: "Remind me to bring my book tomorrow." },
        { word: "sticker", meaningAr: "ملصق (ستيكر)", meaningEn: "a small picture with glue on the back", example: "She put a star sticker on her notebook." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية دافئة",
        kindEn: "A warm ending",
        moralAr: "أقوى ذاكرة هي اللي بتفتكر تساعد بيها غيرها.",
        moralEn: "The strongest memory is the one that remembers to help others.",
      },
    },
    e3: {
      id: "e3",
      titleAr: "نهاية: أغنية روبو",
      titleEn: "Ending: Robo's Song",
      textEn: "Omar recorded Robo's funny beeping song, and the whole school learned it. At the morning line, hundreds of children sang “Beep beep, learn and play!” — and Robo danced to the rhythm. Its memory chip could wait one more day; today was for music.",
      textAr: "سجّل عمر أغنية روبو المضحكة بصفيره، والمدرسة كلها حفظتها. في طابور الصباح، مئات الأطفال غنّوا «بيب بيب، اتعلم والعب!» — وروبو رقص. شريحة ذاكرته تقدر تستنى يوم كمان؛ النهاردة للمزيكا.",
      vocab: [
        { word: "record", meaningAr: "يُسجّل", meaningEn: "to save sounds or pictures so you can hear or see them later", example: "Let's record Grandma telling the story." },
        { word: "rhythm", meaningAr: "إيقاع", meaningEn: "the regular beat in music", example: "Clap your hands to the rhythm of the song." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية موسيقية",
        kindEn: "A musical ending",
        moralAr: "مش كل مشكلة لازم تتحل النهاردة — أوقات الفرحة نفسها هي الحل.",
        moralEn: "Not every problem must be solved today — sometimes joy itself is the answer.",
      },
    },
  },
};

const STARS: WorkshopStory = {
  id: "stars",
  titleAr: "رحلة إلى حديقة النجوم",
  titleEn: "Journey to the Star Garden",
  heroAr: "ليلى",
  heroEn: "Layla",
  descAr: "تلسكوب جدّتك ومذنّب أخضر غامض يقودانك لرحلة فوق السحاب… وفي آخر الرحلة قرار كبير عن أمنية واحدة.",
  descEn: "Your grandmother's telescope and a mysterious green comet lead you on a journey above the clouds… and at its end, one big decision about a single wish.",
  start: "n1",
  nodes: {
    n1: {
      id: "n1",
      titleAr: "المذنّب الأخضر",
      titleEn: "The Green Comet",
      textEn: "Through her grandmother's old telescope, Layla saw something strange: a green comet, moving slowly across the night sky. It seemed to blink at her — three times — like a signal. “That's not in my astronomy book,” she said.",
      textAr: "من تلسكوب جدّتها القديم، شافت ليلى حاجة غريبة: مذنّب أخضر بيتحرك ببطء في سما الليل. بدا كأنه بيغمز لها — ثلاث مرات — زي إشارة. قالت: «ده مش في كتاب الفلك بتاعي».",
      vocab: [
        { word: "telescope", meaningAr: "تلسكوب", meaningEn: "a tool that makes faraway things in the sky look bigger", example: "With a telescope, you can see the moon's mountains." },
        { word: "comet", meaningAr: "مذنّب", meaningEn: "a ball of ice and dust that travels around the sun with a bright tail", example: "The comet's tail shone across the sky." },
      ],
      choices: [
        { labelAr: "ترسم خريطة لمسار المذنّب", labelEn: "Draw a map of the comet's path", next: "n2" },
        { labelAr: "تصعد لسطح البيت تراقبه أقرب", labelEn: "Go up to the roof to watch it closer", next: "n3" },
      ],
    },
    n2: {
      id: "n2",
      titleAr: "خريطة النجوم",
      titleEn: "The Star Map",
      textEn: "Layla drew the comet's path carefully. The dots made a shape — a flower! Old sailors used the stars like a map, she remembered. If she followed the flower of stars, she might find where the comet was going.",
      textAr: "رسمت ليلى مسار المذنّب بعناية. النقط كوّنت شكل — وردة! افتكرت إن البحارة زمان استخدموا النجوم زي خريطة. لو تبعت وردة النجوم، ممكن تلاقي المذنّب رايح فين.",
      vocab: [
        { word: "path", meaningAr: "مسار / طريق", meaningEn: "the way something moves or the route it follows", example: "The path through the forest is short and safe." },
        { word: "sailor", meaningAr: "بحّار", meaningEn: "a person who works on a ship", example: "The old sailor told stories about the sea." },
      ],
      choices: [
        { labelAr: "تتبع وردة النجوم لحد التلة", labelEn: "Follow the star flower to the hill", next: "n4" },
        { labelAr: "توري الخريطة لجدّتها الأول", labelEn: "Show the map to Grandmother first", next: "n5" },
      ],
    },
    n3: {
      id: "n3",
      titleAr: "فوق السطح",
      titleEn: "Up on the Roof",
      textEn: "From the roof, the whole sky opened above her. The comet blinked again — and this time, a tiny silver ship appeared beside it, no bigger than a toy. A small astronaut waved at her through its round window!",
      textAr: "من فوق السطح، السما كلها اتفتحت فوقها. المذنّب غمز تاني — والمرة دي ظهرت جنبه سفينة فضية صغيرة، مش أكبر من لعبة. رائد فضاء صغير لوّح لها من شباكها المدوّر!",
      vocab: [
        { word: "astronaut", meaningAr: "رائد فضاء", meaningEn: "a person who travels into space", example: "The astronaut walked on the moon." },
        { word: "wave", meaningAr: "يلوّح (بيده)", meaningEn: "to move your hand side to side to say hello", example: "Wave to your friends when the bus leaves." },
      ],
      choices: [
        { labelAr: "تلوّح وتصفّر للسفينة", labelEn: "Wave and whistle to the ship", next: "n4" },
        { labelAr: "تنادي جدّتها تشوف السفينة", labelEn: "Call Grandmother to see the ship", next: "n5" },
      ],
    },
    n4: {
      id: "n4",
      titleAr: "السفينة الفضية",
      titleEn: "The Silver Ship",
      textEn: "The tiny ship landed softly, and the little astronaut bowed. “I am Nova, keeper of the Star Garden. Our garden is losing its light, and only a child who loves the stars can help. Will you come?”",
      textAr: "هبطت السفينة الصغيرة بنعومة، ورائد الفضاء الصغير انحنى: «أنا نوفا، حارس حديقة النجوم. حديقتنا بتفقد نورها، وطفل بيحب النجوم بس هو اللي يقدر يساعد. هتيجي؟».",
      vocab: [
        { word: "keeper", meaningAr: "حارس / قيّم", meaningEn: "a person who looks after a place or a thing", example: "The keeper of the lighthouse works all night." },
        { word: "softly", meaningAr: "بنعومة / بهدوء", meaningEn: "in a gentle, quiet way", example: "The snow fell softly on the garden." },
      ],
      choices: [
        { labelAr: "تركب السفينة لحديقة النجوم", labelEn: "Ride the ship to the Star Garden", next: "n6" },
        { labelAr: "تطلب من نوفا يستنى لحد ما تقول لجدّتها", labelEn: "Ask Nova to wait while she tells Grandmother", next: "n5" },
      ],
    },
    n5: {
      id: "n5",
      titleAr: "حكاية الجدّة",
      titleEn: "Grandmother's Story",
      textEn: "Grandmother's eyes shone. “When I was your age, I saw the same green comet. The Star Garden gives one wish to every visitor — but a wish for others shines longer than a wish for yourself.” She hugged Layla. “Go. I will watch the sky.”",
      textAr: "لمعت عيون الجدّة: «وأنا في سنك شفت نفس المذنّب الأخضر. حديقة النجوم بتدي أمنية واحدة لكل زائر — بس الأمنية اللي لغيرك بتلمع أطول من اللي لنفسك». وحضنت ليلى: «روحي. أنا هراقب السما».",
      vocab: [
        { word: "wish", meaningAr: "أمنية", meaningEn: "something you hope for very much", example: "Make a wish when you see a falling star." },
        { word: "visitor", meaningAr: "زائر", meaningEn: "a person who comes to a place for a short time", example: "The museum welcomes a hundred visitors a day." },
      ],
      choices: [
        { labelAr: "تطير لحديقة النجوم دلوقتي", labelEn: "Fly to the Star Garden now", next: "n6" },
        { labelAr: "تاخد تلسكوب الجدّة معاها هدية لنوفا", labelEn: "Take Grandmother's telescope as a gift for Nova", next: "n6" },
      ],
    },
    n6: {
      id: "n6",
      titleAr: "حديقة النجوم",
      titleEn: "The Star Garden",
      textEn: "The Star Garden floated above the clouds: flowers made of light, rivers of silver, and trees whose leaves were tiny planets in orbit. But many flowers were closing, their light weak. Nova whispered: “One wish can save them. Choose with your heart.”",
      textAr: "كانت حديقة النجوم عائمة فوق السحاب: زهور من نور، وأنهار من فضة، وشجر ورقه كواكب صغيرة في مدارها. بس زهور كتير كانت بتقفل ونورها ضعيف. همست نوفا: «أمنية واحدة تقدر تنقذهم. اختاري بقلبك».",
      vocab: [
        { word: "orbit", meaningAr: "مدار", meaningEn: "the path of a planet or moon around another body in space", example: "The Earth travels in orbit around the sun." },
        { word: "float", meaningAr: "يطفو / يعوم", meaningEn: "to stay on top of water or in the air without falling", example: "The balloon floated high above the town." },
      ],
      choices: [
        { labelAr: "تتمنى نور الحديقة يرجع", labelEn: "Wish for the garden's light to return", next: "e1" },
        { labelAr: "تتمنى أمنية لجدّتها", labelEn: "Wish a wish for Grandmother", next: "e2" },
        { labelAr: "تتمنى تبقى رائدة فضاء", labelEn: "Wish to become an astronaut", next: "e3" },
      ],
    },
    e1: {
      id: "e1",
      titleAr: "نهاية: نور للجميع",
      titleEn: "Ending: Light for Everyone",
      textEn: "“I wish the garden's light back — for every star and flower!” The garden exploded in colours. Nova laughed: “A wish for others! That is the strongest magic.” Now, on clear nights, the garden shines so bright that children everywhere look up and dream.",
      textAr: "«أتمنى نور الحديقة يرجع — لكل نجومها وزهورها!». انفجرت الحديقة ألوانًا. ضحكت نوفا: «أمنية لغيرك! دي أقوى سحر». ودلوقتي، في الليالي الصافية، الحديقة بتلمع بقوة تخلي الأطفال في كل مكان يبصوا لفوق ويحلموا.",
      vocab: [
        { word: "explode", meaningAr: "ينفجر", meaningEn: "to burst with a lot of light, sound or energy", example: "The fireworks exploded in red and gold." },
        { word: "dream", meaningAr: "يحلم / حلم", meaningEn: "pictures in your mind when you sleep, or a hope for the future", example: "Her dream is to fly to the moon." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية مضيئة",
        kindEn: "A shining ending",
        moralAr: "الأمنية اللي بتنوّر لغيرك بتنوّرك انت كمان.",
        moralEn: "A wish that lights the way for others lights your way too.",
      },
    },
    e2: {
      id: "e2",
      titleAr: "نهاية: عيون الجدّة",
      titleEn: "Ending: Grandmother's Eyes",
      textEn: "Layla wished for her grandmother's eyes to see the stars clearly again. A silver light flew down to Earth like a gentle rain. That night, Grandmother stood on the roof, pointed at the green comet, and cried happy tears: “I can see it! I can see it!”",
      textAr: "تمنت ليلى إن عيون جدّتها تشوف النجوم بوضوح تاني. نور فضي طار نازل للأرض زي مطر لطيف. وفي الليلة دي، وقفت الجدّة على السطح وشاورت على المذنّب الأخضر وعيطت دموع فرحة: «شايفاه! أنا شايفاه!».",
      vocab: [
        { word: "clearly", meaningAr: "بوضوح", meaningEn: "in a way that is easy to see or understand", example: "Speak clearly so everyone can hear you." },
        { word: "gentle", meaningAr: "لطيف / رقيق", meaningEn: "kind and soft, not rough or strong", example: "A gentle wind moved the curtains." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية حنونة",
        kindEn: "A tender ending",
        moralAr: "أجمل الهدايا هي اللي بنختارها للي بنحبهم.",
        moralEn: "The best gifts are the ones we choose for the people we love.",
      },
    },
    e3: {
      id: "e3",
      titleAr: "نهاية: أول خطوة",
      titleEn: "Ending: The First Step",
      textEn: "“I wish to be an astronaut!” Nova smiled and gave her a tiny silver badge. “A wish is only the first step. Study, train, and never stop looking up — and one day, you will plant a flag beside our garden.” Layla studied harder than ever from that night.",
      textAr: "«أتمنى أبقى رائدة فضاء!». ابتسمت نوفا وادتها شارة فضية صغيرة: «الأمنية هي الخطوة الأولى بس. ادرسي واتدربي وعمرك ما تبطلي تبصي لفوق — ويوم ما هتزرعي علم جنب حديقتنا». ومن الليلة دي، ليلى ذاكرت أكتر من أي وقت.",
      vocab: [
        { word: "badge", meaningAr: "شارة", meaningEn: "a small sign you wear to show who you are or what you did", example: "The scout wore a badge on his shirt." },
        { word: "train", meaningAr: "يتدرب", meaningEn: "to practise and learn so you get better at something", example: "Athletes train every morning." },
      ],
      choices: [],
      ending: {
        kindAr: "نهاية ملهمة",
        kindEn: "An inspiring ending",
        moralAr: "الأمنية بداية الطريق — والاجتهاد هو اللي بيوصّل.",
        moralEn: "A wish is the start of the road — hard work is what gets you there.",
      },
    },
  },
};

const STORIES: WorkshopStory[] = [NILE, ROBOT, STARS];

function allVocab(story: WorkshopStory): Vocab[] {
  const seen = new Set<string>();
  const out: Vocab[] = [];
  for (const node of Object.values(story.nodes)) {
    for (const v of node.vocab) {
      if (!seen.has(v.word)) { seen.add(v.word); out.push(v); }
    }
  }
  return out;
}

// ------------------------------------------------------------------
// Device progress: discovered endings per story, learned words,
// and the best session score.
// ------------------------------------------------------------------
interface WorkshopProgress {
  endings: Record<string, string[]>;
  learned: string[]; // "storyId:word"
  best: number;
}
const PROG_KEY = "emtehanak-storyworkshop-v1";

function loadProgress(): WorkshopProgress {
  try {
    const raw = window.localStorage.getItem(PROG_KEY);
    if (!raw) return { endings: {}, learned: [], best: 0 };
    const p = JSON.parse(raw) as WorkshopProgress;
    return {
      endings: p.endings && typeof p.endings === "object" ? p.endings : {},
      learned: Array.isArray(p.learned) ? p.learned : [],
      best: typeof p.best === "number" && p.best > 0 ? Math.floor(p.best) : 0,
    };
  } catch {
    return { endings: {}, learned: [], best: 0 };
  }
}
function saveProgress(p: WorkshopProgress) {
  try { window.localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

// Deterministic shuffle (seeded by a string) so quiz options are
// stable per question while the screen is open.
function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    const j = Math.abs(h) % (i + 1);
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function StoryWorkshopScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  const [progress, setProgress] = useState<WorkshopProgress>(loadProgress);
  const [score, setScore] = useState(0);
  const [story, setStory] = useState<WorkshopStory | null>(null);
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [path, setPath] = useState<Array<{ nodeId: string; choiceAr: string; choiceEn: string }>>([]);
  const [runWords, setRunWords] = useState<string[]>([]); // words learned on this run (story-local keys)
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [quizStory, setQuizStory] = useState<WorkshopStory | null>(null);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const node = story && nodeId ? story.nodes[nodeId] ?? null : null;
  const isEnding = !!node?.ending;

  const award = (pts: number) => {
    setScore((s) => {
      const next = s + pts;
      setProgress((p) => {
        const np = { ...p, best: Math.max(p.best, next) };
        if (np.best !== p.best) saveProgress(np);
        return np;
      });
      return next;
    });
  };

  const startStory = (s: WorkshopStory) => {
    setStory(s);
    setNodeId(s.start);
    setPath([]);
    setRunWords([]);
    setFlipped({});
    setQuizStory(null);
  };

  const learnWord = (v: Vocab) => {
    if (!story) return;
    const key = `${story.id}:${v.word}`;
    setFlipped((f) => ({ ...f, [key]: true }));
    if (!progress.learned.includes(key)) {
      setProgress((p) => {
        const np = { ...p, learned: [...p.learned, key] };
        saveProgress(np);
        return np;
      });
      award(5);
    }
    if (!runWords.includes(v.word)) setRunWords((w) => [...w, v.word]);
  };

  const choose = (c: Choice) => {
    if (!story || !node) return;
    setPath((p) => [...p, { nodeId: node.id, choiceAr: c.labelAr, choiceEn: c.labelEn }]);
    const nextNode = story.nodes[c.next];
    setNodeId(c.next);
    if (nextNode?.ending) {
      setProgress((p) => {
        const cur = p.endings[story.id] ?? [];
        if (cur.includes(nextNode.id)) return p;
        const np = { ...p, endings: { ...p.endings, [story.id]: [...cur, nextNode.id] } };
        saveProgress(np);
        return np;
      });
      const cur = progress.endings[story.id] ?? [];
      if (!cur.includes(nextNode.id)) award(10);
    }
  };

  const back = () => {
    if (quizStory) { setQuizStory(null); setQuizDone(false); setQuizIdx(0); setQuizPicked(null); setQuizCorrect(0); return; }
    if (story) { setStory(null); setNodeId(null); setPath([]); return; }
    onClose();
  };

  // ---- vocabulary quiz: over the story's words the student has
  // already met (learned), falling back to the story's first six
  // words if they have not opened any card yet. ----
  const quizWords = useMemo(() => {
    if (!quizStory) return [];
    const all = allVocab(quizStory);
    const learned = all.filter((v) => progress.learned.includes(`${quizStory.id}:${v.word}`));
    const pool = learned.length >= 4 ? learned : all.slice(0, 6);
    return pool.slice(0, 6);
  }, [quizStory, progress.learned]);

  const quizWord = quizWords[quizIdx] ?? null;
  const quizOptions = useMemo(() => {
    if (!quizStory || !quizWord) return [];
    const others = seededShuffle(allVocab(quizStory).filter((v) => v.word !== quizWord.word), quizWord.word).slice(0, 3);
    return seededShuffle([quizWord, ...others], `${quizWord.word}-opts`);
  }, [quizStory, quizWord]);

  const startQuiz = (s: WorkshopStory) => {
    setQuizStory(s);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizDone(false);
  };

  const pickQuiz = (i: number) => {
    if (quizPicked !== null || !quizWord) return;
    setQuizPicked(i);
    if (quizOptions[i]?.word === quizWord.word) {
      setQuizCorrect((c) => c + 1);
      award(10);
    }
  };

  const nextQuiz = () => {
    if (quizIdx + 1 >= quizWords.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };

  const headerTitle = quizStory
    ? L(lang, "اختبار المفردات", "Vocabulary Quiz")
    : story
      ? (lang === "ar" ? story.titleAr : story.titleEn)
      : L(lang, "ورشة قصة تفاعلية", "Interactive Story Workshop");

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={back} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <BookOpen className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{headerTitle}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-accent">
          {L(lang, `نقاط الجلسة: ${score}`, `Session points: ${score}`)}
        </span>
        {progress.best > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-goldsoft px-3 py-1.5 text-gold">
            <Trophy className="h-3.5 w-3.5" />
            {L(lang, `أفضل نتيجة: ${progress.best}`, `Best: ${progress.best}`)}
          </span>
        )}
        <span className="rounded-full bg-surface2 px-3 py-1.5 text-dim">
          {L(lang, `كلمات اتعلمتها: ${progress.learned.length}`, `Words learned: ${progress.learned.length}`)}
        </span>
      </div>

      {/* ================= library ================= */}
      {!story && !quizStory && (
        <div>
          <p className="mb-4 text-sm leading-relaxed text-dim">
            {L(lang,
              "هنا انت المؤلف والبطل مع بعض: اقرأ المشهد، واختار إيه اللي هيحصل بعده — كل اختيار بيوديك لطريق مختلف ونهاية مختلفة (٣ نهايات لكل قصة). وفي كل مشهد كلمتين إنجليزي جداد في قلب الحكاية: اضغط على بطاقة الكلمة عشان تعرف معناها ومثال عليها وتتحفظ في كلماتك.",
              "Here you are both author and hero: read the scene, then choose what happens next — every choice takes you down a different path to a different ending (3 endings per story). Every scene also hides two new English words inside the tale: tap a word's card to see its meaning and an example, and it is saved to your learned words.")}
          </p>
          <div className="flex flex-col gap-3">
            {STORIES.map((s) => {
              const endingsFound = progress.endings[s.id]?.length ?? 0;
              const totalEndings = Object.values(s.nodes).filter((n) => n.ending).length;
              const wordsTotal = allVocab(s).length;
              const wordsLearned = progress.learned.filter((k) => k.startsWith(`${s.id}:`)).length;
              return (
                <article key={s.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <h2 className="font-display text-lg font-black leading-snug text-ink">
                    {lang === "ar" ? s.titleAr : s.titleEn}
                  </h2>
                  <p dir="ltr" className="text-left text-xs font-bold text-dim">{s.titleEn}</p>
                  <p className="mt-2 text-sm leading-relaxed text-dim">{lang === "ar" ? s.descAr : s.descEn}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
                    <span className="flex items-center gap-1 rounded-full bg-accentsoft px-2.5 py-1 text-accent">
                      <Flag className="h-3.5 w-3.5" />
                      {L(lang, `نهايات اكتشفتها: ${endingsFound} من ${totalEndings}`, `Endings found: ${endingsFound} of ${totalEndings}`)}
                    </span>
                    <span className="rounded-full bg-bg px-2.5 py-1 text-dim">
                      {L(lang, `كلمات: ${wordsLearned} من ${wordsTotal}`, `Words: ${wordsLearned} of ${wordsTotal}`)}
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg" role="progressbar"
                    aria-valuenow={endingsFound} aria-valuemin={0} aria-valuemax={totalEndings}
                    aria-label={L(lang, "نهايات القصة المكتشفة", "Story endings discovered")}>
                    <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(endingsFound / totalEndings) * 100}%` }} />
                  </div>
                  <div className="mt-3.5 flex gap-2">
                    <button type="button" onClick={() => startStory(s)}
                      className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 font-display font-bold text-white">
                      <BookOpen className="h-4.5 w-4.5" />
                      {endingsFound > 0 ? L(lang, "العبها تاني واكتشف نهاية جديدة", "Play again — find a new ending") : L(lang, "ابدأ القصة", "Start the story")}
                    </button>
                    <button type="button" onClick={() => startQuiz(s)}
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 font-bold text-ink"
                      aria-label={L(lang, `اختبار مفردات قصة ${s.titleAr}`, `Vocabulary quiz for ${s.titleEn}`)}>
                      <Sparkles className="h-4.5 w-4.5 text-accent" />
                      {L(lang, "اختبار الكلمات", "Word quiz")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= reading ================= */}
      {story && node && !quizStory && (
        <div key={`${story.id}-${node.id}`} className="pop-in">
          {/* path so far */}
          {path.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-bold text-dim" aria-label={L(lang, "طريقك في القصة", "Your path through the story")}>
              <span>{L(lang, "طريقك:", "Your path:")}</span>
              {path.map((p, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <span className="rounded-full bg-surface2 px-2.5 py-1">{lang === "ar" ? p.choiceAr : p.choiceEn}</span>
                  {i < path.length - 1 && <FwdIcon className="h-3.5 w-3.5" />}
                </span>
              ))}
            </div>
          )}

          <article className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-xs font-bold text-accent">
              {isEnding
                ? L(lang, "النهاية", "The Ending")
                : L(lang, `مشهد ${path.length + 1}`, `Scene ${path.length + 1}`)}
              {" · "}
              {lang === "ar" ? `البطل: ${story.heroAr}` : `Hero: ${story.heroEn}`}
            </p>
            <h2 className="mt-1 font-display text-xl font-black leading-snug text-ink">
              {lang === "ar" ? node.titleAr : node.titleEn}
            </h2>
            <p dir="ltr" className="mt-3 text-left text-[15px] leading-loose text-ink">{node.textEn}</p>
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-[15px] leading-loose text-ink">{node.textAr}</p>
            </div>
            {node.ending && (
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-goldsoft px-3.5 py-3 text-sm leading-relaxed text-ink" role="status">
                <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />
                <span>
                  <span className="font-bold">{lang === "ar" ? node.ending.kindAr : node.ending.kindEn} — </span>
                  {lang === "ar" ? node.ending.moralAr : node.ending.moralEn}
                </span>
              </p>
            )}
          </article>

          {/* vocabulary of this scene */}
          <section aria-label={L(lang, "كلمات المشهد الجديدة", "This scene's new words")} className="mt-4">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Sparkles className="h-5 w-5 text-accent" />
              {L(lang, "كلمات جديدة في المشهد ده", "New words in this scene")}
              <span className="text-xs font-bold text-dim">{L(lang, "(اضغط على الكلمة عشان تتعلمها: +٥ نقاط)", "(tap a word to learn it: +5 points)")}</span>
            </h3>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {node.vocab.map((v) => {
                const key = `${story.id}:${v.word}`;
                const openCard = !!flipped[key] || progress.learned.includes(key);
                return (
                  <button key={v.word} type="button" onClick={() => learnWord(v)}
                    aria-expanded={openCard}
                    className={`rounded-2xl border p-3.5 text-start shadow-sm transition active:scale-[0.99] ${openCard ? "border-accent bg-accentsoft" : "border-line bg-surface"}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="font-display text-lg font-black text-ink">{v.word}</span>
                      {progress.learned.includes(key)
                        ? <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--good)" }}><Check className="h-3 w-3" />{L(lang, "اتعلمتها", "Learned")}</span>
                        : <span className="rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold text-gold">{L(lang, "اضغط لتتعلمها", "Tap to learn")}</span>}
                    </span>
                    {openCard && (
                      <span className="mt-1.5 block">
                        <span className="block text-sm font-bold text-accent">{v.meaningAr}</span>
                        <span dir="ltr" className="block text-left text-sm text-dim">{v.meaningEn}</span>
                        <span dir="ltr" className="mt-1 block text-left text-sm leading-relaxed text-ink">
                          <span className="font-bold text-dim">{L(lang, "مثال", "Example")}: </span>{v.example}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* choices / ending actions */}
          {!isEnding ? (
            <section aria-label={L(lang, "اختيارات القصة", "Story choices")} className="mt-5">
              <h3 className="font-display text-base font-bold text-ink">
                {L(lang, "إيه اللي هيحصل بعد كده؟ انت اللي تقرر:", "What happens next? You decide:")}
              </h3>
              <div className="mt-2.5 flex flex-col gap-2">
                {node.choices.map((c) => (
                  <button key={c.next + c.labelEn} type="button" onClick={() => choose(c)}
                    className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 py-3 text-start font-bold text-ink shadow-sm transition active:scale-[0.99]">
                    <span className="min-w-0 flex-1">{lang === "ar" ? c.labelAr : c.labelEn}</span>
                    <FwdIcon className="h-5 w-5 shrink-0 text-accent" />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section aria-label={L(lang, "نهاية القصة", "Story ending")} className="mt-5 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} />
                {L(lang, "وصلت لنهاية!", "You reached an ending!")}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-dim">
                {L(lang,
                  `اكتشفت ${(progress.endings[story.id] ?? []).length} من ${Object.values(story.nodes).filter((n) => n.ending).length} نهايات في القصة دي، واتعلمت ${runWords.length} كلمة في الجولة دي. جرّب اختيارات مختلفة عشان تلاقي النهايات اللي لسه مستخبية!`,
                  `You have found ${(progress.endings[story.id] ?? []).length} of ${Object.values(story.nodes).filter((n) => n.ending).length} endings in this story, and learned ${runWords.length} words on this run. Try different choices to find the endings still hiding!`)}
              </p>
              {runWords.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5" dir="ltr">
                  {runWords.map((w) => (
                    <span key={w} className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">{w}</span>
                  ))}
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                <button type="button" onClick={() => startStory(story)}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white shadow-sm">
                  <RotateCcw className="h-5 w-5" /> {L(lang, "العب القصة تاني باختيارات مختلفة", "Replay with different choices")}
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => startQuiz(story)}
                    className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 font-bold text-ink">
                    <Sparkles className="h-4.5 w-4.5 text-accent" /> {L(lang, "اختبار الكلمات", "Word quiz")}
                  </button>
                  <button type="button" onClick={back}
                    className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 font-bold text-ink">
                    <BookOpen className="h-4.5 w-4.5 text-accent" /> {L(lang, "كل القصص", "All stories")}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================= vocabulary quiz ================= */}
      {quizStory && (
        <div>
          <p className="mb-4 text-sm leading-relaxed text-dim">
            {L(lang,
              `اختبار سريع على كلمات قصة «${quizStory.titleAr}» اللي قابلتها واتعلمتها: اختار المعنى العربي الصح لكل كلمة إنجليزية. الإجابة الصح = ١٠ نقاط.`,
              `A quick quiz on the words of “${quizStory.titleEn}” that you have met and learned: choose the right Arabic meaning for each English word. A correct answer = 10 points.`)}
          </p>
          {quizDone || !quizWord ? (
            <section className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm" aria-label={L(lang, "نتيجة الاختبار", "Quiz result")}>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <Trophy className="h-7 w-7" />
              </div>
              <h2 className="mt-3 font-display text-xl font-bold text-ink">{L(lang, "خلّصت الاختبار!", "Quiz complete!")}</h2>
              <p className="mt-1.5 text-sm text-dim">
                {L(lang, `جاوبت ${quizCorrect} من ${quizWords.length} كلمات صح.`, `You got ${quizCorrect} of ${quizWords.length} words right.`)}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => startQuiz(quizStory)}
                  className="flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                  <RotateCcw className="h-4 w-4" /> {L(lang, "العب الاختبار تاني", "Replay the quiz")}
                </button>
                <button type="button" onClick={back}
                  className="flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 font-bold text-ink">
                  {L(lang, "رجوع للقصص", "Back to the stories")}
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "سؤال مفردات", "Vocabulary question")}>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-accentsoft px-3 py-1 text-xs font-bold text-accent">
                  {lang === "ar" ? quizStory.titleAr : quizStory.titleEn}
                </span>
                <span className="text-xs font-bold text-dim">
                  {L(lang, `كلمة ${quizIdx + 1} من ${quizWords.length}`, `Word ${quizIdx + 1} of ${quizWords.length}`)}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={quizIdx + 1} aria-valuemin={1} aria-valuemax={quizWords.length}
                aria-label={L(lang, "تقدم الاختبار", "Quiz progress")}>
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((quizIdx + (quizPicked !== null ? 1 : 0)) / quizWords.length) * 100}%` }} />
              </div>
              <h2 className="mt-4 text-center font-display text-base font-bold text-ink">
                {L(lang, "إيه معنى الكلمة دي؟", "What does this word mean?")}
              </h2>
              <p dir="ltr" className="mt-2 text-center font-display text-3xl font-black text-accent">{quizWord.word}</p>
              <p dir="ltr" className="mt-1 text-center text-sm text-dim">{quizWord.example}</p>
              <div className="mt-4 flex flex-col gap-2" role="group" aria-label={L(lang, "اختيارات المعنى", "Meaning choices")}>
                {quizOptions.map((opt, i) => {
                  const isRight = opt.word === quizWord.word;
                  const isPicked = quizPicked === i;
                  let style: React.CSSProperties | undefined;
                  let cls = "border-line bg-bg text-ink";
                  if (quizPicked !== null && isRight) { style = { borderColor: "var(--good)", background: "var(--good-soft)" }; cls = ""; }
                  else if (quizPicked !== null && isPicked && !isRight) { style = { borderColor: "var(--bad)", background: "var(--bad-soft)" }; cls = ""; }
                  return (
                    <button key={opt.word} type="button" disabled={quizPicked !== null} onClick={() => pickQuiz(i)}
                      className={`flex min-h-12 items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-start font-bold transition ${cls} ${quizPicked === null ? "active:scale-[0.99]" : ""}`}
                      style={style}>
                      <span className="min-w-0 flex-1">{opt.meaningAr}</span>
                      {quizPicked !== null && isRight && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                      {quizPicked !== null && isPicked && !isRight && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                    </button>
                  );
                })}
              </div>
              {quizPicked !== null && (
                <div className="pop-in mt-4" role="status">
                  <p className="font-display text-base font-bold" style={{ color: quizOptions[quizPicked]?.word === quizWord.word ? "var(--good)" : "var(--bad)" }}>
                    {quizOptions[quizPicked]?.word === quizWord.word
                      ? L(lang, "صح! 🎉", "Correct! 🎉")
                      : L(lang, `مش دي — «${quizWord.word}» معناها: ${quizWord.meaningAr}`, `Not that one — “${quizWord.word}” means: ${quizWord.meaningAr}`)}
                  </p>
                  <button type="button" onClick={nextQuiz}
                    className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                    {quizIdx + 1 >= quizWords.length ? L(lang, "شوف النتيجة", "See the result") : L(lang, "الكلمة اللي بعدها", "Next word")}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
