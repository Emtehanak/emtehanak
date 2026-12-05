// محادثة إنجليزية صوتية مع الروبوت — English voice conversation
// with the robot.
//
// The student picks an everyday situation (at the restaurant, at
// the clothes shop, a new friend at school, at the airport, at the
// doctor, asking for directions) and holds a real spoken
// conversation in English: the robot — playing the other person in
// the scene — says its line OUT LOUD in the platform's natural
// voice (the neural chain in voice.ts, never the device
// synthesizer), and the student answers with their own voice (the
// browser's speech recognizer, en-US) or by typing where the
// browser has no speech input. Every answer is checked two ways:
// the scene's key words (did the reply actually do the job — order
// the juice, ask the price, ask for the bill…) and a word-by-word
// match against a model reply, and the platform's pronunciation
// coach (checkPronunciation — the same action the pronunciation
// trainer uses, present in both editions) adds a short spoken-style
// correction note. The robot reacts out loud to each answer
// (praise, or a gentle nudge naming the missed key word), and the
// student can retry any turn before moving on. Best score per
// scene and finished scenes persist device-locally, like the other
// labs. (Third of the seven newly chosen features, 2026-12-05;
// client-only — no new server action, no points.)

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Backpack, Check, ChevronLeft, ChevronRight, Ear, Keyboard, Lightbulb,
  Loader2, MapPin, Mic, Moon, Plane, RotateCcw, Send, ShoppingBag,
  Signpost, Speech, Square, Star, Stethoscope, Sun, Trophy,
  UtensilsCrossed, Volume2, X,
} from "lucide-react";
import { api } from "./api";
import { t, type Lang } from "./i18n";
import {
  SegmentSpeaker, speechRecognitionSupported, startListening,
  stopBrowserSpeech, type ListenHandle,
} from "./voice";
import robotWave from "./assets/robot-wave.webp";
import robotThink from "./assets/robot-think.webp";
import robotHappy from "./assets/robot-happy.webp";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Scenes and their scripted conversations. The robot's lines are
// real everyday English at school level; every student turn carries
// an Arabic goal (what to say, not the words to copy), a model
// reply the student can listen to, and the key words that make the
// reply do its job in the scene.
// ------------------------------------------------------------------
interface ChatTurn {
  robotEn: string;
  robotAr: string;
  goalAr: string;
  goalEn: string;
  modelEn: string;
  keys: string[];
}

interface Scene {
  id: string;
  icon: typeof Speech;
  titleAr: string; titleEn: string;
  placeAr: string; placeEn: string;
  roleAr: string; roleEn: string;
  introAr: string; introEn: string;
  closingEn: string; closingAr: string;
  turns: ChatTurn[];
}

const SCENES: Scene[] = [
  {
    id: "restaurant",
    icon: UtensilsCrossed,
    titleAr: "في المطعم", titleEn: "At the Restaurant",
    placeAr: "مطعم صغير ودود", placeEn: "A small, friendly restaurant",
    roleAr: "الروبوت هو الجرسون", roleEn: "The robot is your waiter",
    introAr: "انت ضيف في مطعم، والروبوت هو الجرسون. اطلب أكلك وشربك وحاسب في الآخر — كله بالإنجليزية وبصوتك.",
    introEn: "You are a guest at a restaurant and the robot is your waiter. Order your food and drink and ask for the bill at the end — all in English, with your voice.",
    closingEn: "Thank you for coming! We hope to see you again soon. Goodbye!",
    closingAr: "شكرًا لزيارتك! نتمنى نشوفك تاني قريب. مع السلامة!",
    turns: [
      {
        robotEn: "Good evening! Welcome to our restaurant. How many people are with you?",
        robotAr: "مساء الخير! أهلًا بيك في مطعمنا. انتوا كام شخص؟",
        goalAr: "رحّب بيه وقول إنكم اتنين واطلب ترابيزة جنب الشباك",
        goalEn: "Greet him, say you are two people, and ask for a table by the window",
        modelEn: "Good evening! We are two people. Can we have a table by the window, please?",
        keys: ["two", "table", "window", "please"],
      },
      {
        robotEn: "Of course! Here is the menu. What would you like to drink?",
        robotAr: "طبعًا! اتفضل المنيو. تحب تشرب إيه؟",
        goalAr: "اطلب عصير برتقال",
        goalEn: "Order an orange juice",
        modelEn: "I would like an orange juice, please.",
        keys: ["orange", "juice"],
      },
      {
        robotEn: "Great choice. And what would you like to eat?",
        robotAr: "اختيار جميل. وتحب تاكل إيه؟",
        goalAr: "اطلب فراخ مشوية مع رز",
        goalEn: "Order grilled chicken with rice",
        modelEn: "I would like grilled chicken with rice, please.",
        keys: ["chicken", "rice"],
      },
      {
        robotEn: "Would you like a dessert after your meal?",
        robotAr: "تحب حاجة حلوة بعد الأكل؟",
        goalAr: "قول أيوه واطلب آيس كريم",
        goalEn: "Say yes and ask for ice cream",
        modelEn: "Yes, please. I would like some ice cream.",
        keys: ["yes", "ice cream"],
      },
      {
        robotEn: "Here is your ice cream. Is everything all right?",
        robotAr: "اتفضل الآيس كريم. كل حاجة تمام؟",
        goalAr: "اشكره وقول الأكل كان لذيذ واطلب الحساب",
        goalEn: "Thank him, say the food was delicious, and ask for the bill",
        modelEn: "Yes, thank you. The food was delicious. Can I have the bill, please?",
        keys: ["thank", "delicious", "bill"],
      },
    ],
  },
  {
    id: "shop",
    icon: ShoppingBag,
    titleAr: "في محل الملابس", titleEn: "At the Clothes Shop",
    placeAr: "محل ملابس في المول", placeEn: "A clothes shop at the mall",
    roleAr: "الروبوت هو البائع", roleEn: "The robot is the shop assistant",
    introAr: "انت بتشتري تيشيرت جديد، والروبوت هو البائع. دور على اللي انت عايزه، جرّبه، اسأل عن سعره وادفع — بالإنجليزية.",
    introEn: "You are buying a new T-shirt and the robot is the shop assistant. Find what you want, try it on, ask its price and pay — in English.",
    closingEn: "Thank you for shopping with us. Have a nice day!",
    closingAr: "شكرًا لتسوقك معانا. يومك سعيد!",
    turns: [
      {
        robotEn: "Hello! Welcome to our shop. Can I help you?",
        robotAr: "أهلًا! مرحبًا بيك في محلنا. أقدر أساعدك؟",
        goalAr: "قول إنك بتدور على تيشيرت أزرق",
        goalEn: "Say you are looking for a blue T-shirt",
        modelEn: "Yes, please. I am looking for a blue T-shirt.",
        keys: ["looking", "blue", "t-shirt"],
      },
      {
        robotEn: "We have this nice blue T-shirt. What size do you wear?",
        robotAr: "عندنا التيشيرت الأزرق الجميل ده. مقاسك كام؟",
        goalAr: "قول إن مقاسك ميديام",
        goalEn: "Say your size is medium",
        modelEn: "I wear size medium, please.",
        keys: ["size", "medium"],
      },
      {
        robotEn: "Here you are. Would you like to try it on?",
        robotAr: "اتفضل. تحب تقيسه؟",
        goalAr: "قول أيوه واسأل: أوضة القياس فين؟",
        goalEn: "Say yes and ask where the fitting room is",
        modelEn: "Yes, please. Where is the fitting room?",
        keys: ["where", "fitting room"],
      },
      {
        robotEn: "The fitting room is over there. How is the T-shirt?",
        robotAr: "أوضة القياس هناك. إيه أخبار التيشيرت؟",
        goalAr: "قول إنه جميل واسأل عن سعره",
        goalEn: "Say it is nice and ask how much it is",
        modelEn: "It is very nice. How much is it?",
        keys: ["nice", "how much"],
      },
      {
        robotEn: "It is two hundred pounds. Would you like to buy it?",
        robotAr: "سعره مئتين جنيه. تحب تشتريه؟",
        goalAr: "قول أيوه هتشتريه واشكره",
        goalEn: "Say yes, you will take it, and thank him",
        modelEn: "Yes, I will take it. Thank you very much.",
        keys: ["yes", "take it", "thank"],
      },
    ],
  },
  {
    id: "friend",
    icon: Backpack,
    titleAr: "صديق جديد في المدرسة", titleEn: "A New Friend at School",
    placeAr: "فناء المدرسة في الفسحة", placeEn: "The school yard at break time",
    roleAr: "الروبوت هو زميل جديد", roleEn: "The robot is a new classmate",
    introAr: "زميل جديد انضم لفصلك والروبوت هو الزميل ده. اتعرف عليه واعرف مادته ورياضته المفضلة — واعمل صاحب جديد بالإنجليزية.",
    introEn: "A new classmate has joined your class and the robot plays him. Get to know him — his favourite subject and sport — and make a new friend in English.",
    closingEn: "You made a new friend today. Well done!",
    closingAr: "عملت صاحب جديد النهاردة. برافو عليك!",
    turns: [
      {
        robotEn: "Hi! I am Omar. I am new here. What is your name?",
        robotAr: "أهلًا! أنا عمر. أنا جديد هنا. اسمك إيه؟",
        goalAr: "عرّف بنفسك وقول اسمك ورحّب بيه",
        goalEn: "Introduce yourself, say your name and welcome him",
        modelEn: "Hello, Omar! My name is Adam. Nice to meet you.",
        keys: ["name", "nice to meet"],
      },
      {
        robotEn: "Nice to meet you too! Which class are you in?",
        robotAr: "وأنا كمان مبسوط! انت في فصل إيه؟",
        goalAr: "قول انت في الصف السادس",
        goalEn: "Say you are in class six",
        modelEn: "I am in class six. And you?",
        keys: ["class"],
      },
      {
        robotEn: "I am in class six too! What is your favourite subject?",
        robotAr: "أنا كمان في الصف السادس! إيه مادتك المفضلة؟",
        goalAr: "قول مادتك المفضلة وليه بتحبها",
        goalEn: "Say your favourite subject and why you like it",
        modelEn: "My favourite subject is English because it is fun.",
        keys: ["favourite", "subject"],
      },
      {
        robotEn: "English is fun! Do you like sports? I love football.",
        robotAr: "الإنجليزي ممتع! بتحب الرياضة؟ أنا بحب كرة القدم.",
        goalAr: "قول رياضتك المفضلة وإمتى بتلعبها",
        goalEn: "Say your favourite sport and when you play it",
        modelEn: "Yes, I like football too. I play every Friday.",
        keys: ["like", "play"],
      },
      {
        robotEn: "Great! The bell is ringing. See you in class!",
        robotAr: "رائع! الجرس بيرن. أشوفك في الفصل!",
        goalAr: "ودّعه وقول هتشوفه بكرة",
        goalEn: "Say goodbye and that you will see him tomorrow",
        modelEn: "See you tomorrow, Omar. Goodbye!",
        keys: ["see you", "tomorrow"],
      },
    ],
  },
  {
    id: "airport",
    icon: Plane,
    titleAr: "في المطار", titleEn: "At the Airport",
    placeAr: "كاونتر تسجيل الوصول", placeEn: "The check-in desk",
    roleAr: "الروبوت هو موظف المطار", roleEn: "The robot is the check-in officer",
    introAr: "انت مسافر في رحلة، والروبوت هو موظف تسجيل الوصول في المطار. ورّيه باسبورك، اختار كرسيك، وعدّي إجراءات السفر بالإنجليزية.",
    introEn: "You are travelling and the robot is the airport check-in officer. Show your passport, choose your seat and finish the travel steps in English.",
    closingEn: "Have a safe flight! Enjoy your trip!",
    closingAr: "رحلة سعيدة وآمنة! استمتع بسفرك!",
    turns: [
      {
        robotEn: "Good morning. Can I see your passport, please?",
        robotAr: "صباح الخير. أقدر أشوف باسبورك لو سمحت؟",
        goalAr: "صبّح عليه واديله الباسبور",
        goalEn: "Greet him back and hand over your passport",
        modelEn: "Good morning. Here is my passport.",
        keys: ["here", "passport"],
      },
      {
        robotEn: "Thank you. Where are you flying to today?",
        robotAr: "شكرًا. انت مسافر فين النهاردة؟",
        goalAr: "قول إنك مسافر لندن",
        goalEn: "Say you are flying to London",
        modelEn: "I am flying to London.",
        keys: ["flying", "london"],
      },
      {
        robotEn: "Would you like a window seat or an aisle seat?",
        robotAr: "تحب كرسي جنب الشباك ولا جنب الممر؟",
        goalAr: "اختار كرسي جنب الشباك",
        goalEn: "Choose a window seat",
        modelEn: "A window seat, please.",
        keys: ["window", "seat"],
      },
      {
        robotEn: "How many bags do you have?",
        robotAr: "معاك كام شنطة؟",
        goalAr: "قول عندك شنطة واحدة",
        goalEn: "Say you have one bag",
        modelEn: "I have one bag.",
        keys: ["one", "bag"],
      },
      {
        robotEn: "Here is your boarding pass. Your gate is number five.",
        robotAr: "اتفضل بطاقة الصعود. بوابتك رقم خمسة.",
        goalAr: "اشكره وودّعه",
        goalEn: "Thank him and say goodbye",
        modelEn: "Thank you very much. Goodbye!",
        keys: ["thank", "goodbye"],
      },
    ],
  },
  {
    id: "doctor",
    icon: Stethoscope,
    titleAr: "عند الطبيب", titleEn: "At the Doctor",
    placeAr: "عيادة الطبيب", placeEn: "The doctor's clinic",
    roleAr: "الروبوت هو الطبيب", roleEn: "The robot is the doctor",
    introAr: "انت تعبان ورحت للطبيب، والروبوت هو الطبيب. اشرح له تعبك واسأله عن الدواء — بالإنجليزية.",
    introEn: "You are ill and went to the doctor; the robot plays the doctor. Explain how you feel and ask about the medicine — in English.",
    closingEn: "Get well soon! Take care of yourself.",
    closingAr: "ألف سلامة عليك! خد بالك من نفسك.",
    turns: [
      {
        robotEn: "Hello. Please sit down. What is wrong with you?",
        robotAr: "أهلًا. اتفضل اقعد. مالك؟ بتشتكي من إيه؟",
        goalAr: "قول إن عندك صداع وحرارة عالية",
        goalEn: "Say you have a headache and a high temperature",
        modelEn: "I have a headache and a high temperature.",
        keys: ["headache", "temperature"],
      },
      {
        robotEn: "I am sorry to hear that. When did it start?",
        robotAr: "ألف سلامة. التعب ده بدأ إمتى؟",
        goalAr: "قول إنه بدأ إمبارح",
        goalEn: "Say it started yesterday",
        modelEn: "It started yesterday.",
        keys: ["started", "yesterday"],
      },
      {
        robotEn: "Do you have a cough too?",
        robotAr: "وعندك كحة كمان؟",
        goalAr: "قول أيوه عندك كحة بسيطة",
        goalEn: "Say yes, you have a small cough",
        modelEn: "Yes, I have a small cough.",
        keys: ["yes", "cough"],
      },
      {
        robotEn: "You need this medicine twice a day, and lots of water and rest.",
        robotAr: "محتاج الدواء ده مرتين في اليوم، ومية كتير وراحة.",
        goalAr: "اسأله: تاخد الدواء قبل الأكل ولا بعده؟",
        goalEn: "Ask whether to take the medicine before or after food",
        modelEn: "Should I take it before or after food?",
        keys: ["take", "food"],
      },
      {
        robotEn: "Take it after food. You will feel better in two days.",
        robotAr: "خده بعد الأكل. هتحس بتحسن في يومين.",
        goalAr: "اشكر الطبيب وودّعه",
        goalEn: "Thank the doctor and say goodbye",
        modelEn: "Thank you, doctor. Goodbye!",
        keys: ["thank", "doctor"],
      },
    ],
  },
  {
    id: "directions",
    icon: Signpost,
    titleAr: "سؤال عن الطريق", titleEn: "Asking for Directions",
    placeAr: "شارع في مدينة جديدة", placeEn: "A street in a new city",
    roleAr: "الروبوت هو شخص ودود في الشارع", roleEn: "The robot is a friendly passer-by",
    introAr: "انت في مدينة جديدة وبتدور على المتحف، والروبوت شخص ودود في الشارع. اسأله عن الطريق واوصل بنفسك — بالإنجليزية.",
    introEn: "You are in a new city looking for the museum, and the robot is a friendly passer-by. Ask him the way and find it yourself — in English.",
    closingEn: "You found your way! Great asking!",
    closingAr: "وصلت لطريقك! سؤالك كان ممتاز!",
    turns: [
      {
        robotEn: "Hello! You look lost. Can I help you?",
        robotAr: "أهلًا! شكلك تايه. أقدر أساعدك؟",
        goalAr: "اعتذر بأدب واسأل عن مكان المتحف",
        goalEn: "Say excuse me politely and ask where the museum is",
        modelEn: "Excuse me, where is the museum, please?",
        keys: ["where", "museum"],
      },
      {
        robotEn: "The museum is near the big park. Go straight, then turn left.",
        robotAr: "المتحف جنب الحديقة الكبيرة. امشِ على طول وبعدين لف شمال.",
        goalAr: "اسأل: هو بعيد من هنا؟",
        goalEn: "Ask if it is far from here",
        modelEn: "Is it far from here?",
        keys: ["far", "here"],
      },
      {
        robotEn: "No, it is not far. It takes ten minutes on foot.",
        robotAr: "لأ، مش بعيد. عشر دقائق مشي.",
        goalAr: "اسأل: أقدر أمشي لحد هناك؟",
        goalEn: "Ask if you can walk there",
        modelEn: "Can I walk there?",
        keys: ["can i", "walk"],
      },
      {
        robotEn: "Yes, you can walk. Or take bus number four.",
        robotAr: "أيوه تقدر تمشي. أو اركب أتوبيس رقم أربعة.",
        goalAr: "قول إنك هتمشي واشكره",
        goalEn: "Say you will walk, and thank him",
        modelEn: "I will walk, then. Thank you.",
        keys: ["walk", "thank"],
      },
      {
        robotEn: "You are welcome. Enjoy your visit to the museum!",
        robotAr: "العفو. استمتع بزيارتك للمتحف!",
        goalAr: "اشكره جدًا وودّعه",
        goalEn: "Thank him warmly and say goodbye",
        modelEn: "Thank you very much. Goodbye!",
        keys: ["thank", "goodbye"],
      },
    ],
  },
];

// ------------------------------------------------------------------
// Answer checking: key-word coverage (did the reply do its job?)
// plus a word-by-word match against the model reply — the same
// marking idea as the pronunciation trainer.
// ------------------------------------------------------------------
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/favourite/g, "favorite")
    .replace(/[-']/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface WordMark { word: string; ok: boolean }

function markWords(target: string, heard: string): { marks: WordMark[]; matched: number; total: number } {
  const targetWords = normalize(target).split(" ").filter(Boolean);
  const heardWords = normalize(heard).split(" ").filter(Boolean);
  const pool = new Map<string, number>();
  for (const w of heardWords) pool.set(w, (pool.get(w) ?? 0) + 1);
  let matched = 0;
  const marks = targetWords.map((word) => {
    const left = pool.get(word) ?? 0;
    if (left > 0) {
      pool.set(word, left - 1);
      matched += 1;
      return { word, ok: true };
    }
    return { word, ok: false };
  });
  return { marks, matched, total: targetWords.length };
}

interface TurnResult {
  heard: string;
  score: number;
  keyHits: { key: string; hit: boolean }[];
  marks: WordMark[];
  reactionEn: string;
  reactionAr: string;
}

function gradeTurn(turn: ChatTurn, heard: string): TurnResult {
  const norm = ` ${normalize(heard)} `;
  const keyHits = turn.keys.map((key) => ({ key, hit: norm.includes(` ${normalize(key)} `) }));
  const hitCount = keyHits.filter((k) => k.hit).length;
  const keyFrac = turn.keys.length > 0 ? hitCount / turn.keys.length : 0;
  const word = markWords(turn.modelEn, heard);
  const wordFrac = word.total > 0 ? word.matched / word.total : 0;
  const score = Math.round(100 * (0.65 * keyFrac + 0.35 * wordFrac));
  const missed = keyHits.find((k) => !k.hit);
  let reactionEn: string;
  let reactionAr: string;
  if (score >= 80) {
    reactionEn = "Excellent! Your English sounds great. Let us continue!";
    reactionAr = "ممتاز! إنجليزيتك بتتقال بشكل جميل. يلا نكمل!";
  } else if (score >= 50) {
    reactionEn = missed
      ? `Good job! Next time, try to use the word "${missed.key}" too.`
      : "Good job! You are almost there. Let us continue!";
    reactionAr = missed
      ? `شغل جميل! المرة الجاية جرّب تستخدم كلمة «${missed.key}» كمان.`
      : "شغل جميل! قربت توصل. يلا نكمل!";
  } else {
    reactionEn = "Good try! Listen to my model sentence, then try once more — you can do it!";
    reactionAr = "محاولة كويسة! اسمع الجملة النموذجية وجرّب مرة تانية — انت تقدر!";
  }
  return { heard, score, keyHits, marks: word.marks, reactionEn, reactionAr };
}

// ------------------------------------------------------------------
// Device-local progress: best score per scene + finished scenes.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.enchat.v1";
interface ChatProgress { best: Record<string, number>; done: string[] }

function loadProgress(): ChatProgress {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<ChatProgress>;
      return { best: p.best ?? {}, done: p.done ?? [] };
    }
  } catch { /* fresh start */ }
  return { best: {}, done: [] };
}

function saveProgress(p: ChatProgress) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

export function EnglishChatScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");

  const [progress, setProgress] = useState<ChatProgress>(loadProgress);
  const [scene, setScene] = useState<Scene | null>(null);
  const [turnIndex, setTurnIndex] = useState(0);
  const [phase, setPhase] = useState<"compose" | "feedback" | "done">("compose");
  const [results, setResults] = useState<Record<number, TurnResult>>({});
  const [heard, setHeard] = useState("");
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [showModel, setShowModel] = useState(false);
  const [tooShort, setTooShort] = useState(false);

  const supported = speechRecognitionSupported();
  const listenRef = useRef<ListenHandle | null>(null);
  const speakerRef = useRef<SegmentSpeaker | null>(null);
  const spokenKeyRef = useRef("");

  const coachM = useMutation({
    mutationFn: async (args: { target: string; heard: string }) =>
      await api.checkPronunciation({ token, lang, target: args.target, heard: args.heard }),
  });

  const speak = (text: string) => {
    if (!speakerRef.current) {
      speakerRef.current = new SegmentSpeaker((on) => setSpeaking(on));
    }
    const ok = speakerRef.current.speakSegments([text], "en", 0, () => undefined);
    if (!ok) setSpeaking(false);
  };

  const stopAllAudio = () => {
    speakerRef.current?.stop();
    stopBrowserSpeech();
    setSpeaking(false);
  };

  const turn = scene ? scene.turns[turnIndex] : undefined;
  const result = results[turnIndex];

  // The robot says its line out loud whenever a new turn opens, its
  // reaction right after an answer, and its closing line at the end.
  useEffect(() => {
    if (!scene) return;
    const key = `${scene.id}|${turnIndex}|${phase}`;
    if (spokenKeyRef.current === key) return;
    spokenKeyRef.current = key;
    if (phase === "compose" && turn) speak(turn.robotEn);
    else if (phase === "feedback" && result) speak(result.reactionEn);
    else if (phase === "done") speak(scene.closingEn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, turnIndex, phase]);

  // Leaving the screen silences the robot and the microphone.
  useEffect(() => () => {
    listenRef.current?.stop();
    speakerRef.current?.stop();
    stopBrowserSpeech();
  }, []);

  const openScene = (s: Scene) => {
    stopAllAudio();
    listenRef.current?.stop();
    setListening(false);
    setScene(s);
    setTurnIndex(0);
    setPhase("compose");
    setResults({});
    setHeard("");
    setDraft("");
    setShowModel(false);
    setTooShort(false);
    coachM.reset();
    spokenKeyRef.current = "";
  };

  const backToScenes = () => {
    stopAllAudio();
    listenRef.current?.stop();
    setListening(false);
    setScene(null);
  };

  const toggleMic = () => {
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    stopAllAudio();
    setTooShort(false);
    const handle = startListening({
      lang: "en-US",
      onText: (text) => setHeard(text),
      onEnd: () => {
        setListening(false);
        listenRef.current = null;
      },
    });
    if (handle) {
      listenRef.current = handle;
      setListening(true);
    }
  };

  const submit = () => {
    if (!scene || !turn) return;
    const text = (heard.trim() || draft.trim()).replace(/\s+/g, " ");
    if (text.length < 2) {
      setTooShort(true);
      return;
    }
    listenRef.current?.stop();
    setListening(false);
    const graded = gradeTurn(turn, text);
    setResults((r) => ({ ...r, [turnIndex]: graded }));
    setPhase("feedback");
    if (token) coachM.mutate({ target: turn.modelEn, heard: text });
  };

  const retry = () => {
    setResults((r) => {
      const next = { ...r };
      delete next[turnIndex];
      return next;
    });
    coachM.reset();
    setHeard("");
    setDraft("");
    setTooShort(false);
    setPhase("compose");
    spokenKeyRef.current = "";
  };

  const next = () => {
    if (!scene) return;
    coachM.reset();
    setHeard("");
    setDraft("");
    setShowModel(false);
    setTooShort(false);
    if (turnIndex + 1 >= scene.turns.length) {
      const scores = scene.turns.map((_, i) => results[i]?.score ?? 0);
      const total = Math.round(scores.reduce((a, b) => a + b, 0) / scene.turns.length);
      setProgress((p) => {
        const updated: ChatProgress = {
          best: { ...p.best, [scene.id]: Math.max(p.best[scene.id] ?? 0, total) },
          done: p.done.includes(scene.id) ? p.done : [...p.done, scene.id],
        };
        saveProgress(updated);
        return updated;
      });
      setPhase("done");
    } else {
      setTurnIndex(turnIndex + 1);
      setPhase("compose");
    }
  };

  const totalScore = scene
    ? Math.round(scene.turns.reduce((sum, _, i) => sum + (results[i]?.score ?? 0), 0) / scene.turns.length)
    : 0;
  const stars = totalScore >= 85 ? 3 : totalScore >= 65 ? 2 : totalScore >= 40 ? 1 : 0;
  const robotImg = listening ? robotThink : phase === "feedback" && (result?.score ?? 0) >= 50 ? robotHappy : robotWave;
  const robotAnim = listening ? "anim-bot-sway" : speaking ? "anim-bot-bounce" : "anim-bot-float";

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => { stopAllAudio(); listenRef.current?.stop(); onClose(); }} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Speech className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محادثة إنجليزية صوتية مع الروبوت", "English Voice Chat with the Robot")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!scene && (
        <>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <img src={robotWave} alt="" className="anim-bot-float h-24 w-auto shrink-0 object-contain" />
              <p className="text-sm leading-relaxed text-ink">
                {L(lang,
                  "اتكلم إنجليزي بصوتك في مواقف من الحياة الحقيقية! اختر موقفًا، والروبوت هيلعب الشخص اللي قدامك ويتكلم معاك بصوته الطبيعي — رد عليه بصوتك (أو بالكتابة)، وهو هيصحح لك نطقك ويقولك الكلمات المهمة اللي ناقصاك، لحد ما تخلّص المحادثة كلها.",
                  "Speak English with your voice in real-life situations! Pick a scene and the robot plays the person facing you, talking in its natural voice — answer with your voice (or by typing), and it corrects your pronunciation and names the key words you missed, until you finish the whole conversation.")}
              </p>
            </div>
            {progress.done.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
                <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                  <Check className="h-4 w-4" />
                  {L(lang, `محادثات خلّصتها: ${nf.format(progress.done.length)} من ${nf.format(SCENES.length)}`, `Conversations finished: ${progress.done.length} of ${SCENES.length}`)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {SCENES.map((s) => {
              const best = progress.best[s.id];
              const done = progress.done.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => openScene(s)}
                  className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-3.5 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <s.icon className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-display text-base font-bold text-ink">
                      {L(lang, s.titleAr, s.titleEn)}
                      {done && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-dim">
                      {L(lang, `${s.placeAr} · ${s.roleAr} · ${nf.format(s.turns.length)} ردود`, `${s.placeEn} · ${s.roleEn} · ${s.turns.length} replies`)}
                    </span>
                  </span>
                  {best !== undefined && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-goldsoft px-2.5 py-1 text-xs font-black" style={{ color: "var(--gold)" }}>
                      <Trophy className="h-3.5 w-3.5" /> {nf.format(best)}٪
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {scene && turn && phase !== "done" && (
        <>
          <button type="button" onClick={backToScenes}
            className="mb-3 flex items-center gap-1.5 text-sm font-bold text-accent">
            <BackIcon className="h-4 w-4" /> {L(lang, "كل المواقف", "All scenes")}
          </button>

          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accentsoft text-accent">
                <scene.icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold text-ink">{L(lang, scene.titleAr, scene.titleEn)}</p>
                <p className="truncate text-xs text-dim">{L(lang, scene.roleAr, scene.roleEn)}</p>
              </div>
              <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-black text-accent">
                {L(lang, `الرد ${nf.format(turnIndex + 1)} من ${nf.format(scene.turns.length)}`, `Reply ${turnIndex + 1} of ${scene.turns.length}`)}
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={turnIndex + (phase === "feedback" ? 1 : 0)} aria-valuemin={0} aria-valuemax={scene.turns.length}
              aria-label={L(lang, "تقدم المحادثة", "Conversation progress")}>
              <div className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${((turnIndex + (phase === "feedback" ? 1 : 0)) / scene.turns.length) * 100}%` }} />
            </div>
            {turnIndex === 0 && phase === "compose" && (
              <p className="mt-3 text-xs leading-relaxed text-dim">{L(lang, scene.introAr, scene.introEn)}</p>
            )}
          </div>

          {/* The robot's line */}
          <div className="mb-3 flex items-start gap-2.5">
            <img src={robotImg} alt="" className={`${robotAnim} h-20 w-auto shrink-0 object-contain`} />
            <div className="min-w-0 flex-1 rounded-3xl rounded-ts-sm border border-line bg-surface p-3.5 shadow-sm">
              <p dir="ltr" className="text-start font-display text-base font-bold leading-relaxed text-ink">{turn.robotEn}</p>
              <p className="mt-1 text-xs leading-relaxed text-dim">{turn.robotAr}</p>
              <button type="button" onClick={() => speak(turn.robotEn)} disabled={speaking}
                className="mt-2 flex min-h-9 items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-bold text-white disabled:opacity-60">
                {speaking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
                {speaking ? L(lang, "الروبوت بيتكلم…", "The robot is speaking…") : L(lang, "اسمع الروبوت تاني", "Hear the robot again")}
              </button>
            </div>
          </div>

          {phase === "compose" && (
            <>
              <div className="mb-3 flex items-start gap-2 rounded-2xl px-3.5 py-2.5" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="text-sm font-bold leading-relaxed">
                  {L(lang, `مهمتك: ${turn.goalAr}`, `Your mission: ${turn.goalEn}`)}
                </p>
              </div>

              {!supported && (
                <p className="mb-3 rounded-xl px-3 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                  {L(lang, "المتصفح ده مش بيدعم الإدخال الصوتي — اكتب ردك بالإنجليزية في الخانة تحت بدل الصوت.",
                    "This browser has no voice input — type your English reply in the box below instead.")}
                </p>
              )}

              {(heard || listening) && (
                <div className="mb-3 rounded-2xl border border-line bg-bg px-3.5 py-3" aria-live="polite">
                  <p className="text-[11px] font-black text-dim">{L(lang, "ردك", "Your reply")}</p>
                  <p dir="ltr" className="mt-0.5 min-h-6 text-start text-sm font-bold leading-relaxed text-ink">
                    {heard || L(lang, "بسمعك…", "Listening…")}
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                {supported && (
                  <button type="button" onClick={toggleMic}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-black text-white transition active:scale-[0.99]"
                    style={{ background: listening ? "var(--bad)" : "var(--accent)" }}>
                    {listening ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                    {listening
                      ? L(lang, "بسمعك… اتكلم واضغط للإيقاف", "Listening… speak, then tap to stop")
                      : L(lang, "رد بصوتك بالإنجليزية", "Answer with your voice in English")}
                  </button>
                )}
                <div className="flex items-stretch gap-2">
                  <span className="flex items-center ps-1 text-dim"><Keyboard className="h-4 w-4" /></span>
                  <input type="text" dir="ltr" value={draft} onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
                    placeholder={L(lang, "…or type your reply in English", "…or type your reply in English")}
                    aria-label={L(lang, "اكتب ردك بالإنجليزية", "Type your reply in English")}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-start text-sm font-bold text-ink" />
                  <button type="button" onClick={submit}
                    className="flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-bold text-white">
                    <Send className="h-4 w-4" /> {L(lang, "ابعت", "Send")}
                  </button>
                </div>
                {tooShort && (
                  <p className="text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">
                    {L(lang, "قول أو اكتب ردك الأول وبعدين ابعته.", "Say or type your reply first, then send it.")}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => speak(turn.modelEn)}
                    className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink">
                    <Ear className="h-4 w-4 text-accent" /> {L(lang, "اسمع إجابة نموذجية", "Hear a model reply")}
                  </button>
                  <button type="button" onClick={() => setShowModel((v) => !v)} aria-expanded={showModel}
                    className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink">
                    {showModel ? <X className="h-4 w-4" /> : <Lightbulb className="h-4 w-4 text-accent" />}
                    {showModel ? L(lang, "اخفِ الإجابة", "Hide the model reply") : L(lang, "أظهر إجابة نموذجية", "Show a model reply")}
                  </button>
                </div>
                {showModel && (
                  <p dir="ltr" className="rounded-xl bg-accentsoft px-3 py-2.5 text-start text-sm font-bold leading-relaxed text-accent">
                    {turn.modelEn}
                  </p>
                )}
              </div>
            </>
          )}

          {phase === "feedback" && result && (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-line bg-bg px-3.5 py-3" aria-live="polite">
                <p className="text-[11px] font-black text-dim">{L(lang, "قلت", "You said")}</p>
                <p dir="ltr" className="mt-0.5 text-start text-sm font-bold leading-relaxed text-ink">{result.heard}</p>
                <p className="mt-2 flex items-center gap-2 text-base font-black" role="status"
                  style={{ color: result.score >= 80 ? "var(--good)" : result.score >= 50 ? "var(--gold)" : "var(--bad)" }}>
                  {L(lang, `نتيجتك: ${nf.format(result.score)}٪`, `Your score: ${result.score}%`)}
                  {result.score >= 80 ? L(lang, "— ممتاز!", "— excellent!") : result.score >= 50 ? L(lang, "— كويس، كمّل!", "— good, keep going!") : L(lang, "— جرّب تاني!", "— try again!")}
                </p>
                <div className="mt-2.5">
                  <p className="text-[11px] font-black text-dim">{L(lang, "الكلمات المهمة في ردك", "The key words in your reply")}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5" dir="ltr">
                    {result.keyHits.map((k) => (
                      <span key={k.key} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black"
                        style={k.hit
                          ? { background: "var(--good-soft)", color: "var(--good)" }
                          : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                        {k.hit ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} {k.key}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-2.5">
                  <p className="text-[11px] font-black text-dim">{L(lang, "قارن بالإجابة النموذجية", "Compare with the model reply")}</p>
                  <p dir="ltr" className="mt-1 text-start text-sm font-bold leading-relaxed">
                    {result.marks.map((m, i) => (
                      <span key={i} style={{ color: m.ok ? "var(--good)" : "var(--bad)", textDecoration: m.ok ? undefined : "underline dotted" }}>
                        {m.word}{" "}
                      </span>
                    ))}
                  </p>
                </div>
                {coachM.isPending && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim" role="status">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> {L(lang, "الروبوت بيراجع نطقك…", "The robot is reviewing your pronunciation…")}
                  </p>
                )}
                {coachM.data && (
                  <p className="mt-2 text-sm leading-loose text-ink">{coachM.data.feedback}</p>
                )}
              </div>

              <div className="flex items-start gap-2.5">
                <img src={robotImg} alt="" className="anim-bot-float h-16 w-auto shrink-0 object-contain" />
                <div className="min-w-0 flex-1 rounded-3xl rounded-ts-sm border border-line bg-surface p-3 shadow-sm">
                  <p dir="ltr" className="text-start text-sm font-bold leading-relaxed text-ink">{result.reactionEn}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-dim">{result.reactionAr}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={retry}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
                  <RotateCcw className="h-4 w-4" /> {L(lang, "حاول تاني", "Try again")}
                </button>
                <button type="button" onClick={next}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 font-display text-sm font-black text-white">
                  {turnIndex + 1 >= scene.turns.length
                    ? L(lang, "انهِ المحادثة", "Finish the conversation")
                    : L(lang, "اللي بعده", "Next")} <BackIcon className="h-4 w-4 rotate-180" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {scene && phase === "done" && (
        <div className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
          <img src={robotHappy} alt="" className="anim-bot-bounce mx-auto h-32 w-auto object-contain" />
          <p dir="ltr" className="mt-2 font-display text-base font-bold leading-relaxed text-ink">{scene.closingEn}</p>
          <p className="mt-0.5 text-sm text-dim">{scene.closingAr}</p>
          <div className="mt-3 flex items-center justify-center gap-1" aria-label={L(lang, `حصلت على ${nf.format(stars)} من ٣ نجوم`, `You earned ${stars} of 3 stars`)}>
            {[0, 1, 2].map((i) => (
              <Star key={i} className="h-8 w-8"
                style={{ color: i < stars ? "var(--gold)" : "var(--border)", fill: i < stars ? "var(--gold)" : "transparent" }} />
            ))}
          </div>
          <p className="mt-2 font-display text-2xl font-black text-ink">
            {L(lang, `نتيجتك: ${nf.format(totalScore)}٪`, `Your score: ${totalScore}%`)}
          </p>
          <p className="mt-1 text-sm text-dim">
            {L(lang, `أحسن نتيجة لك في الموقف ده: ${nf.format(Math.max(progress.best[scene.id] ?? 0, totalScore))}٪`, `Your best score in this scene: ${Math.max(progress.best[scene.id] ?? 0, totalScore)}%`)}
          </p>
          <div className="mx-auto mt-4 flex max-w-sm flex-col gap-1.5 text-start">
            {scene.turns.map((t, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl bg-bg px-3 py-2 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accentsoft text-[11px] font-black text-accent">{nf.format(i + 1)}</span>
                <span dir="ltr" className="min-w-0 flex-1 truncate text-start text-xs font-bold text-dim">{t.robotEn}</span>
                <span className="shrink-0 text-xs font-black" style={{ color: (results[i]?.score ?? 0) >= 50 ? "var(--good)" : "var(--bad)" }}>
                  {nf.format(results[i]?.score ?? 0)}٪
                </span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => openScene(scene)}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-bg px-3 text-sm font-bold text-ink">
              <RotateCcw className="h-4 w-4" /> {L(lang, "العبها تاني", "Play it again")}
            </button>
            <button type="button" onClick={backToScenes}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 font-display text-sm font-black text-white">
              <MapPin className="h-4 w-4" /> {L(lang, "كل المواقف", "All scenes")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
