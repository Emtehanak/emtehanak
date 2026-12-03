// بناء جمل إنجليزية — English sentence builder.
//
// The student builds correct English sentences by tapping shuffled
// word chips into order: every exercise shows the sentence's meaning
// in Arabic, a bank of shuffled English words, and an empty building
// line. Tapping a chip places it (and speaks that word aloud), tapping
// a placed chip sends it back. "Check" marks each word that sits in
// its right place, so a wrong build shows exactly what to fix instead
// of just failing. A solved sentence is spoken in full, and its
// grammar rule card opens: the rule in plain words, plus the sentence
// broken into its coloured parts (subject / verb / object / …) so the
// student sees WHY the words stand in that order. Listening to the
// whole sentence before solving is allowed as a hint, for points.
// Three packs follow the school grammar path: present simple, past &
// future, then questions & negatives. Best score per pack is kept on
// the device, in the same style as the crossword and the escape room.
// Pronunciation uses the browser's English voice (the same path the
// dictation challenges use); all sentences are built-in curriculum
// content — nothing is fetched.

import { useEffect, useMemo, useRef, useState } from "react";
import {
Blocks, BookOpen, Check, ChevronLeft, ChevronRight, Clock3, Eraser,
HelpCircle, Lightbulb, Moon, RotateCcw, Sparkles, Star, Sun, Trophy,
Volume2, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

// ------------------------------------------------------------------
// Speech — the browser's English voice, as in the dictation games.
// ------------------------------------------------------------------
function speak(text: string): boolean {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.85;
    synth.speak(u);
    return true;
  } catch { return false; }
}

// ------------------------------------------------------------------
// Content — packs, sentences, rules and sentence parts.
// `words` is the correct order (no final punctuation; `end` adds it).
// `parts` breaks the finished sentence into its grammar chunks.
// ------------------------------------------------------------------
interface PartDef { text: string; roleAr: string; roleEn: string; color: string }
interface SentenceDef {
  words: string[];
  end: "." | "?";
  meaningAr: string; meaningEn: string;
  ruleTitleAr: string; ruleTitleEn: string;
  ruleAr: string; ruleEn: string;
  hintAr: string; hintEn: string;
  parts: PartDef[];
}
interface PackDef {
  id: string;
  icon: typeof BookOpen;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
  levelAr: string; levelEn: string;
  sentences: SentenceDef[];
}

const C_SUBJ = "#0e7490";
const C_VERB = "#c2410c";
const C_OBJ = "#15803d";
const C_EXTRA = "#b45309";
const C_AUX = "#a21caf";

const PACKS: PackDef[] = [
  {
    id: "present",
    icon: BookOpen,
    titleAr: "المضارع البسيط — عادات وحقائق",
    titleEn: "Present Simple — Habits & Facts",
    descAr: "رتّب الكلمات لتكوين جمل في المضارع البسيط: عادات كل يوم وحقائق ثابتة، واتعلّم إمتى نضيف s أو es للفعل.",
    descEn: "Arrange the words into present-simple sentences: daily habits and fixed facts, and learn when the verb takes s or es.",
    levelAr: "سهلة",
    levelEn: "Easy",
    sentences: [
      {
        words: ["She", "goes", "to", "school", "every", "day"],
        end: ".",
        meaningAr: "هي تذهب إلى المدرسة كل يوم.",
        meaningEn: "She goes to school every day.",
        ruleTitleAr: "مع he / she / it نضيف للفعل s أو es",
        ruleTitleEn: "With he / she / it, the verb takes s or es",
        ruleAr: "في المضارع البسيط، لو الفاعل مفرد غائب (he أو she أو it أو اسم مفرد) بنضيف s للفعل: go → goes وplay → plays. ولو الفعل بينتهي بـ ch أو sh أو s أو x أو o بنضيف es: watch → watches.",
        ruleEn: "In the present simple, a third-person singular subject (he, she, it or one person/thing) adds s to the verb: go → goes, play → plays. Verbs ending in ch, sh, s, x or o add es instead: watch → watches.",
        hintAr: "ابدأ بالفاعل «She»، وافتكر إن الفعل مع she بياخد es.",
        hintEn: "Start with the subject “She”, and remember the verb takes es with she.",
        parts: [
          { text: "She", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "goes", roleAr: "فعل (مضارع بسيط)", roleEn: "Verb (present simple)", color: C_VERB },
          { text: "to school", roleAr: "مكان — إلى أين؟", roleEn: "Place — where to?", color: C_EXTRA },
          { text: "every day", roleAr: "ظرف تكرار — إمتى؟", roleEn: "Frequency — when?", color: C_EXTRA },
        ],
      },
      {
        words: ["They", "play", "football", "in", "the", "garden"],
        end: ".",
        meaningAr: "هم يلعبون كرة القدم في الحديقة.",
        meaningEn: "They play football in the garden.",
        ruleTitleAr: "الفاعل الجمع: الفعل يفضل زي ما هو",
        ruleTitleEn: "Plural subjects: the verb stays bare",
        ruleAr: "مع الفاعل الجمع (they أو we أو you أو اسم جمع) الفعل بييجي في صورته الأصلية من غير أي إضافة: They play — مش plays. الـ s بتتحط بس مع المفرد الغائب.",
        ruleEn: "With a plural subject (they, we, you or a plural noun) the verb stays in its base form with nothing added: They play — not plays. The s belongs only to the third-person singular.",
        hintAr: "«They» جمع، فالفعل بعدها من غير s.",
        hintEn: "“They” is plural, so the verb after it takes no s.",
        parts: [
          { text: "They", roleAr: "فاعل (جمع)", roleEn: "Subject (plural)", color: C_SUBJ },
          { text: "play", roleAr: "فعل (بدون إضافة)", roleEn: "Verb (base form)", color: C_VERB },
          { text: "football", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
          { text: "in the garden", roleAr: "مكان", roleEn: "Place", color: C_EXTRA },
        ],
      },
      {
        words: ["The", "sun", "rises", "in", "the", "east"],
        end: ".",
        meaningAr: "الشمس تشرق في الشرق.",
        meaningEn: "The sun rises in the east.",
        ruleTitleAr: "المضارع البسيط للحقائق الثابتة",
        ruleTitleEn: "Present simple for fixed facts",
        ruleAr: "الحقائق اللي مش بتتغير (الشمس تشرق، الماء يغلي) بتتقال بالمضارع البسيط. و«the sun» فاعل مفرد، فالفعل بياخد s: rises.",
        ruleEn: "Facts that never change (the sun rises, water boils) use the present simple. “The sun” is singular, so the verb takes s: rises.",
        hintAr: "الفاعل هنا اسم مفرد: «The sun»، فدور على الفعل اللي فيه s.",
        hintEn: "The subject is a singular noun: “The sun” — look for the verb with s.",
        parts: [
          { text: "The sun", roleAr: "فاعل (مفرد)", roleEn: "Subject (singular)", color: C_SUBJ },
          { text: "rises", roleAr: "فعل + s", roleEn: "Verb + s", color: C_VERB },
          { text: "in the east", roleAr: "مكان / اتجاه", roleEn: "Place / direction", color: C_EXTRA },
        ],
      },
      {
        words: ["My", "father", "works", "in", "a", "hospital"],
        end: ".",
        meaningAr: "والدي يعمل في مستشفى.",
        meaningEn: "My father works in a hospital.",
        ruleTitleAr: "ترتيب الجملة: فاعل + فعل + مكان",
        ruleTitleEn: "Sentence order: subject + verb + place",
        ruleAr: "الجملة الإنجليزية ترتيبها ثابت: الفاعل الأول، بعده الفعل، وبعده المفعول أو المكان. «My father» فاعل مفرد فالفعل work بياخد s وبتبقى works.",
        ruleEn: "English word order is fixed: subject first, then the verb, then the object or place. “My father” is singular, so work takes s and becomes works.",
        hintAr: "ابدأ بـ «My father» وبعدها على طول الفعل.",
        hintEn: "Start with “My father”, and the verb comes right after it.",
        parts: [
          { text: "My father", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "works", roleAr: "فعل + s", roleEn: "Verb + s", color: C_VERB },
          { text: "in a hospital", roleAr: "مكان العمل", roleEn: "Workplace", color: C_EXTRA },
        ],
      },
      {
        words: ["We", "read", "English", "stories", "every", "week"],
        end: ".",
        meaningAr: "نحن نقرأ قصصًا إنجليزية كل أسبوع.",
        meaningEn: "We read English stories every week.",
        ruleTitleAr: "الصفة قبل الموصوف دائمًا",
        ruleTitleEn: "The adjective comes before its noun",
        ruleAr: "في الإنجليزية الصفة بتسبق الاسم اللي بتوصفه: English stories (قصص إنجليزية) — عكس العربية اللي الصفة فيها بتيجي بعد الاسم. وكلمات التكرار زي every week بتيجي في آخر الجملة.",
        ruleEn: "In English the adjective comes before the noun it describes: English stories — the opposite of Arabic, where the adjective follows. Time words like every week go at the end of the sentence.",
        hintAr: "«English» صفة، فهي بتيجي قبل «stories» مش بعدها.",
        hintEn: "“English” is an adjective, so it stands before “stories”, not after.",
        parts: [
          { text: "We", roleAr: "فاعل (جمع)", roleEn: "Subject (plural)", color: C_SUBJ },
          { text: "read", roleAr: "فعل", roleEn: "Verb", color: C_VERB },
          { text: "English stories", roleAr: "مفعول به (صفة + اسم)", roleEn: "Object (adjective + noun)", color: C_OBJ },
          { text: "every week", roleAr: "ظرف تكرار", roleEn: "Frequency", color: C_EXTRA },
        ],
      },
      {
        words: ["He", "watches", "TV", "after", "dinner"],
        end: ".",
        meaningAr: "هو يشاهد التلفاز بعد العشاء.",
        meaningEn: "He watches TV after dinner.",
        ruleTitleAr: "الفعل المنتهي بـ ch ياخد es",
        ruleTitleEn: "Verbs ending in ch take es",
        ruleAr: "الأفعال اللي بتنتهي بـ ch أو sh أو s أو x أو o بتاخد es مع المفرد الغائب بدل s لوحدها: watch → watches، وwash → washes، وgo → goes.",
        ruleEn: "Verbs ending in ch, sh, s, x or o take es with a third-person singular subject, not just s: watch → watches, wash → washes, go → goes.",
        hintAr: "الفعل هنا بينتهي بـ ch — افتكر قاعدة es.",
        hintEn: "The verb here ends in ch — remember the es rule.",
        parts: [
          { text: "He", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "watches", roleAr: "فعل + es", roleEn: "Verb + es", color: C_VERB },
          { text: "TV", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
          { text: "after dinner", roleAr: "زمن — إمتى؟", roleEn: "Time — when?", color: C_EXTRA },
        ],
      },
      {
        words: ["Birds", "fly", "in", "the", "sky"],
        end: ".",
        meaningAr: "الطيور تطير في السماء.",
        meaningEn: "Birds fly in the sky.",
        ruleTitleAr: "جمع بدون أداة تعريف للكلام العام",
        ruleTitleEn: "Plural nouns with no article for general truths",
        ruleAr: "لما نتكلم عن جمع بشكل عام (الطيور عمومًا) بنستخدم الاسم الجمع من غير the: Birds fly. لكن «the sky» بتاخد the لأنها حاجة واحدة معروفة في الكون.",
        ruleEn: "When we speak of a plural in general (birds in general) we use the bare plural with no the: Birds fly. But “the sky” takes the because it is one known thing in the world.",
        hintAr: "الجملة بتبدأ بالفاعل الجمع «Birds» من غير the.",
        hintEn: "The sentence starts with the plural subject “Birds”, with no the.",
        parts: [
          { text: "Birds", roleAr: "فاعل (جمع)", roleEn: "Subject (plural)", color: C_SUBJ },
          { text: "fly", roleAr: "فعل", roleEn: "Verb", color: C_VERB },
          { text: "in the sky", roleAr: "مكان", roleEn: "Place", color: C_EXTRA },
        ],
      },
      {
        words: ["I", "drink", "water", "every", "morning"],
        end: ".",
        meaningAr: "أنا أشرب الماء كل صباح.",
        meaningEn: "I drink water every morning.",
        ruleTitleAr: "مع I و you الفعل بدون إضافة",
        ruleTitleEn: "With I and you, the verb takes nothing",
        ruleAr: "الضمائر I و you بتاخد الفعل في صورته الأصلية زي الجمع بالضبط: I drink — مش drinks. الـ s للمفرد الغائب بس (he / she / it).",
        ruleEn: "The pronouns I and you take the base verb, exactly like plurals: I drink — not drinks. The s is only for he, she and it.",
        hintAr: "الفاعل «I» بياخد الفعل الأصلي من غير s.",
        hintEn: "The subject “I” takes the base verb with no s.",
        parts: [
          { text: "I", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "drink", roleAr: "فعل (أصلي)", roleEn: "Verb (base form)", color: C_VERB },
          { text: "water", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
          { text: "every morning", roleAr: "ظرف تكرار", roleEn: "Frequency", color: C_EXTRA },
        ],
      },
    ],
  },
  {
    id: "pastfuture",
    icon: Sparkles,
    titleAr: "الماضي والمستقبل",
    titleEn: "Past & Future",
    descAr: "جمل عن اللي حصل امبارح واللي هيحصل بكرة: الماضي البسيط بـ ed وأفعال شاذة، والمستقبل بـ will و going to.",
    descEn: "Sentences about yesterday and tomorrow: the past simple with ed and irregular verbs, and the future with will and going to.",
    levelAr: "متوسطة",
    levelEn: "Medium",
    sentences: [
      {
        words: ["We", "visited", "the", "museum", "yesterday"],
        end: ".",
        meaningAr: "نحن زرنا المتحف أمس.",
        meaningEn: "We visited the museum yesterday.",
        ruleTitleAr: "الماضي البسيط المنتظم: الفعل + ed",
        ruleTitleEn: "Regular past simple: verb + ed",
        ruleAr: "الحدث اللي خلص في الماضي بنعبّر عنه بالماضي البسيط: الفعل المنتظم بياخد ed — visit → visited. وكلمات زي yesterday و last week علامات واضحة على الزمن ده.",
        ruleEn: "A finished past event uses the past simple: a regular verb adds ed — visit → visited. Words like yesterday and last week are clear signs of this tense.",
        hintAr: "كلمة «yesterday» في الآخر، والفعل بصيغة الماضي visited.",
        hintEn: "“Yesterday” goes last, and the verb is the past form visited.",
        parts: [
          { text: "We", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "visited", roleAr: "فعل ماضٍ (visit + ed)", roleEn: "Past verb (visit + ed)", color: C_VERB },
          { text: "the museum", roleAr: "مفعول به / مكان", roleEn: "Object / place", color: C_OBJ },
          { text: "yesterday", roleAr: "زمن — إمتى؟", roleEn: "Time — when?", color: C_EXTRA },
        ],
      },
      {
        words: ["She", "bought", "a", "new", "book", "last", "week"],
        end: ".",
        meaningAr: "هي اشترت كتابًا جديدًا الأسبوع الماضي.",
        meaningEn: "She bought a new book last week.",
        ruleTitleAr: "أفعال شاذة: الماضي شكله مختلف",
        ruleTitleEn: "Irregular verbs: a different past shape",
        ruleAr: "بعض الأفعال شاذة وماضيها مش بـ ed: buy → bought، وgo → went، وsee → saw. دي بتتحفظ زي ما هي. ولاحظ: الصفة new قبل الاسم book زي دايمًا.",
        ruleEn: "Some verbs are irregular and their past is not made with ed: buy → bought, go → went, see → saw. These are learned by heart. And note: the adjective new stands before the noun book, as always.",
        hintAr: "ماضي buy الشاذ هو bought — دور عليه بعد الفاعل.",
        hintEn: "The irregular past of buy is bought — look for it after the subject.",
        parts: [
          { text: "She", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "bought", roleAr: "فعل ماضٍ شاذ (buy)", roleEn: "Irregular past (buy)", color: C_VERB },
          { text: "a new book", roleAr: "مفعول به (أداة + صفة + اسم)", roleEn: "Object (article + adjective + noun)", color: C_OBJ },
          { text: "last week", roleAr: "زمن ماضٍ", roleEn: "Past time", color: C_EXTRA },
        ],
      },
      {
        words: ["They", "will", "travel", "to", "Alexandria", "tomorrow"],
        end: ".",
        meaningAr: "هم سيسافرون إلى الإسكندرية غدًا.",
        meaningEn: "They will travel to Alexandria tomorrow.",
        ruleTitleAr: "المستقبل بـ will + الفعل في المصدر",
        ruleTitleEn: "The future with will + the bare infinitive",
        ruleAr: "للمستقبل بنستخدم will وبعدها الفعل في المصدر من غير أي إضافة — لا s ولا ed: will travel. وكلمة tomorrow علامة المستقبل المشهورة.",
        ruleEn: "For the future we use will followed by the bare infinitive with nothing added — no s, no ed: will travel. The word tomorrow is the famous future sign.",
        hintAr: "بعد «They» على طول بييجي will، وبعدها الفعل الأصلي travel.",
        hintEn: "Right after “They” comes will, then the base verb travel.",
        parts: [
          { text: "They", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "will travel", roleAr: "فعل مساعد + فعل (مستقبل)", roleEn: "Auxiliary + verb (future)", color: C_AUX },
          { text: "to Alexandria", roleAr: "مكان — إلى أين؟", roleEn: "Place — where to?", color: C_EXTRA },
          { text: "tomorrow", roleAr: "زمن مستقبل", roleEn: "Future time", color: C_EXTRA },
        ],
      },
      {
        words: ["He", "is", "going", "to", "study", "hard", "tonight"],
        end: ".",
        meaningAr: "هو سيدرس بجد الليلة. (خطة مقررة)",
        meaningEn: "He is going to study hard tonight.",
        ruleTitleAr: "going to لخطة مستقبلية مقررة",
        ruleTitleEn: "Going to for a decided future plan",
        ruleAr: "لما تكون الخطة مقررة من قبل بنستخدم: فاعل + is/are + going to + الفعل في المصدر. مع he بنستخدم is، ومع they بنستخدم are.",
        ruleEn: "For a plan already decided we use: subject + is/are + going to + the base verb. With he we use is; with they we use are.",
        hintAr: "التركيبة ثابتة: He is going to وبعدها الفعل الأصلي study.",
        hintEn: "The frame is fixed: He is going to, then the base verb study.",
        parts: [
          { text: "He", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "is going to", roleAr: "تركيبة المستقبل (going to)", roleEn: "Future frame (going to)", color: C_AUX },
          { text: "study", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
          { text: "hard tonight", roleAr: "حال + زمن", roleEn: "Manner + time", color: C_EXTRA },
        ],
      },
      {
        words: ["The", "teacher", "gave", "us", "homework", "yesterday"],
        end: ".",
        meaningAr: "المعلم أعطانا واجبًا أمس.",
        meaningEn: "The teacher gave us homework yesterday.",
        ruleTitleAr: "فعل بيتعدى لمفعولين: gave us homework",
        ruleTitleEn: "A verb with two objects: gave us homework",
        ruleAr: "فعل give بياخد مفعولين: الشخص الأول (us — أعطى مين؟) وبعده الحاجة (homework — أعطى إيه؟). وماضي give الشاذ هو gave.",
        ruleEn: "The verb give takes two objects: the person first (us — gave to whom?) then the thing (homework — gave what?). The irregular past of give is gave.",
        hintAr: "بعد gave بييجي الشخص us الأول، وبعدين الحاجة homework.",
        hintEn: "After gave comes the person us first, then the thing homework.",
        parts: [
          { text: "The teacher", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "gave", roleAr: "فعل ماضٍ شاذ (give)", roleEn: "Irregular past (give)", color: C_VERB },
          { text: "us", roleAr: "مفعول به أول (الشخص)", roleEn: "First object (the person)", color: C_OBJ },
          { text: "homework", roleAr: "مفعول به ثانٍ (الحاجة)", roleEn: "Second object (the thing)", color: C_OBJ },
          { text: "yesterday", roleAr: "زمن ماضٍ", roleEn: "Past time", color: C_EXTRA },
        ],
      },
      {
        words: ["I", "will", "help", "you", "with", "your", "lesson"],
        end: ".",
        meaningAr: "أنا سأساعدك في درسك.",
        meaningEn: "I will help you with your lesson.",
        ruleTitleAr: "will للوعد والعرض في نفس اللحظة",
        ruleTitleEn: "Will for promises and offers made on the spot",
        ruleAr: "لما تقرر حاجة أو توعد بيها وانت بتتكلم بنستخدم will: I will help you. وبعد will الفعل دايمًا في المصدر: help مش helps.",
        ruleEn: "When you decide or promise something as you speak, use will: I will help you. After will the verb is always the bare infinitive: help, not helps.",
        hintAr: "الوعد بيبدأ بـ I will وبعدها الفعل الأصلي.",
        hintEn: "The promise starts with I will, then the base verb.",
        parts: [
          { text: "I", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "will help", roleAr: "مساعد + فعل (وعد)", roleEn: "Auxiliary + verb (promise)", color: C_AUX },
          { text: "you", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
          { text: "with your lesson", roleAr: "تفصيل — في إيه؟", roleEn: "Detail — with what?", color: C_EXTRA },
        ],
      },
      {
        words: ["We", "watched", "a", "film", "last", "night"],
        end: ".",
        meaningAr: "نحن شاهدنا فيلمًا الليلة الماضية.",
        meaningEn: "We watched a film last night.",
        ruleTitleAr: "نطق ed: بعد t و d بتتنطق «id»",
        ruleTitleEn: "The ed ending: after t and d it sounds like “id”",
        ruleAr: "نهاية ed بتتنطق بثلاث طرق، وأوضحها: بعد الأفعال اللي بتنتهي بـ t أو d بتتنطق مقطع كامل «id» زي wanted و needed. أما watched فآخرها t فبتتنطق «t» خفيفة.",
        ruleEn: "The ed ending has three sounds; the clearest: after verbs ending in t or d it is a full syllable “id”, like wanted and needed. Watched ends in a t-sound, so its ed is a light “t”.",
        hintAr: "علامة الماضي هنا مزدوجة: watched وكمان last night.",
        hintEn: "The past is marked twice here: watched and last night.",
        parts: [
          { text: "We", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "watched", roleAr: "فعل ماضٍ (watch + ed)", roleEn: "Past verb (watch + ed)", color: C_VERB },
          { text: "a film", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
          { text: "last night", roleAr: "زمن ماضٍ", roleEn: "Past time", color: C_EXTRA },
        ],
      },
      {
        words: ["She", "will", "be", "a", "doctor", "in", "the", "future"],
        end: ".",
        meaningAr: "هي ستكون طبيبة في المستقبل.",
        meaningEn: "She will be a doctor in the future.",
        ruleTitleAr: "will be + مهنة أو صفة",
        ruleTitleEn: "Will be + a job or an adjective",
        ruleAr: "فعل «يكون» في المستقبل هو will be، وبعده بييجي الاسم أو الصفة، والمهنة المفردة بتاخد a قبلها: a doctor.",
        ruleEn: "The verb “to be” in the future is will be, followed by the noun or adjective; a singular job takes a before it: a doctor.",
        hintAr: "بعد will بييجي be، وقبل doctor فيه أداة a.",
        hintEn: "After will comes be, and doctor takes the article a before it.",
        parts: [
          { text: "She", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "will be", roleAr: "فعل «يكون» في المستقبل", roleEn: "“Be” in the future", color: C_AUX },
          { text: "a doctor", roleAr: "خبر — مهنة", roleEn: "Complement — a job", color: C_OBJ },
          { text: "in the future", roleAr: "زمن مستقبل", roleEn: "Future time", color: C_EXTRA },
        ],
      },
    ],
  },
  {
    id: "questions",
    icon: HelpCircle,
    titleAr: "الأسئلة والنفي",
    titleEn: "Questions & Negatives",
    descAr: "ابنِ أسئلة صحيحة بـ Do و Does و Can، وجمل منفية بـ do not و does not — واتعلّم ليه الفعل بيرجع للمصدر بعدهم.",
    descEn: "Build correct questions with Do, Does and Can, and negatives with do not and does not — and learn why the verb returns to its base form after them.",
    levelAr: "متقدمة",
    levelEn: "Advanced",
    sentences: [
      {
        words: ["Do", "you", "like", "English"],
        end: "?",
        meaningAr: "هل تحب اللغة الإنجليزية؟",
        meaningEn: "Do you like English?",
        ruleTitleAr: "سؤال المضارع البسيط: Do + فاعل + مصدر",
        ruleTitleEn: "Present-simple questions: Do + subject + infinitive",
        ruleAr: "سؤال «هل…؟» في المضارع البسيط بيبدأ بـ Do (أو Does للمفرد)، وبعد الفاعل بييجي الفعل في المصدر من غير أي إضافة — لأن Do هي اللي شايلة الزمن.",
        ruleEn: "A yes/no question in the present simple starts with Do (or Does for singular), and after the subject the verb is the bare infinitive — because Do itself carries the tense.",
        hintAr: "السؤال بيبدأ بـ Do، والفعل like في المصدر من غير s.",
        hintEn: "The question starts with Do, and the verb like is bare, with no s.",
        parts: [
          { text: "Do", roleAr: "فعل مساعد (للسؤال)", roleEn: "Auxiliary (question)", color: C_AUX },
          { text: "you", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "like", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
          { text: "English", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
        ],
      },
      {
        words: ["Does", "he", "play", "tennis", "on", "Friday"],
        end: "?",
        meaningAr: "هل يلعب هو التنس يوم الجمعة؟",
        meaningEn: "Does he play tennis on Friday?",
        ruleTitleAr: "Does للمفرد الغائب — والفعل يرجع للمصدر",
        ruleTitleEn: "Does for third-person singular — the verb goes back to base",
        ruleAr: "مع he / she / it بنستخدم Does في أول السؤال، والـ s بتاعة الفعل بتطير ويرجع الفعل للمصدر: Does he play — مش plays، لأن الـ s راحت لـ Does نفسها.",
        ruleEn: "With he / she / it the question starts with Does, and the verb's s disappears back to the base form: Does he play — not plays, because the s moved into Does itself.",
        hintAr: "السؤال عن «he» بيبدأ بـ Does، والفعل play من غير s.",
        hintEn: "A question about “he” starts with Does, and the verb play has no s.",
        parts: [
          { text: "Does", roleAr: "فعل مساعد (للمفرد)", roleEn: "Auxiliary (singular)", color: C_AUX },
          { text: "he", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "play", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
          { text: "tennis", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
          { text: "on Friday", roleAr: "زمن — أيام الأسبوع مع on", roleEn: "Time — days take on", color: C_EXTRA },
        ],
      },
      {
        words: ["She", "does", "not", "like", "coffee"],
        end: ".",
        meaningAr: "هي لا تحب القهوة.",
        meaningEn: "She does not like coffee.",
        ruleTitleAr: "النفي: does not + الفعل في المصدر",
        ruleTitleEn: "Negatives: does not + the base verb",
        ruleAr: "نفي المفرد الغائب: الفاعل + does not + الفعل في المصدر. الغلطة المشهورة هي «does not likes» — الصح like من غير s، لأن does شايلة علامة المفرد خلاص.",
        ruleEn: "To negate a third-person singular: subject + does not + the base verb. The famous mistake is “does not likes” — the correct form is like with no s, because does already carries the singular mark.",
        hintAr: "بعد does not الفعل بيرجع للمصدر: like مش likes.",
        hintEn: "After does not the verb returns to base: like, not likes.",
        parts: [
          { text: "She", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "does not", roleAr: "أداة النفي", roleEn: "Negative auxiliary", color: C_AUX },
          { text: "like", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
          { text: "coffee", roleAr: "مفعول به", roleEn: "Object", color: C_OBJ },
        ],
      },
      {
        words: ["They", "do", "not", "live", "in", "Cairo"],
        end: ".",
        meaningAr: "هم لا يعيشون في القاهرة.",
        meaningEn: "They do not live in Cairo.",
        ruleTitleAr: "النفي مع الجمع: do not",
        ruleTitleEn: "Negatives with plurals: do not",
        ruleAr: "النفي بيختلف حسب الفاعل: الجمع و I و you بياخدوا do not، والمفرد الغائب بياخد does not. وفي الحالتين الفعل اللي بعدهم في المصدر.",
        ruleEn: "The negative changes with the subject: plurals, I and you take do not, while third-person singular takes does not. In both cases the verb after them is the base form.",
        hintAr: "«They» جمع، فالنفي بتاعها do not مش does not.",
        hintEn: "“They” is plural, so its negative is do not, not does not.",
        parts: [
          { text: "They", roleAr: "فاعل (جمع)", roleEn: "Subject (plural)", color: C_SUBJ },
          { text: "do not", roleAr: "أداة النفي", roleEn: "Negative auxiliary", color: C_AUX },
          { text: "live", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
          { text: "in Cairo", roleAr: "مكان", roleEn: "Place", color: C_EXTRA },
        ],
      },
      {
        words: ["What", "do", "you", "do", "after", "school"],
        end: "?",
        meaningAr: "ماذا تفعل بعد المدرسة؟",
        meaningEn: "What do you do after school?",
        ruleTitleAr: "كلمة الاستفهام + do + فاعل + فعل",
        ruleTitleEn: "Question word + do + subject + verb",
        ruleAr: "سؤال «ماذا / أين / متى» بيبدأ بكلمة الاستفهام (What, Where, When)، وبعدها do وفاعل وفعل في المصدر. ولاحظ إن do ظهرت مرتين: الأولى مساعدة للسؤال والتانية فعل معناه «يفعل».",
        ruleEn: "A wh-question starts with the question word (What, Where, When), then do, the subject and the base verb. Notice do appears twice: first as the question auxiliary, then as the main verb meaning “do”.",
        hintAr: "«do» هتظهر مرتين: مرة مساعدة بعد What، ومرة فعل بعد you.",
        hintEn: "“Do” appears twice: once as the auxiliary after What, once as the main verb after you.",
        parts: [
          { text: "What", roleAr: "كلمة استفهام (ماذا)", roleEn: "Question word (what)", color: C_AUX },
          { text: "do", roleAr: "فعل مساعد", roleEn: "Auxiliary", color: C_AUX },
          { text: "you", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "do", roleAr: "فعل أصلي (يفعل)", roleEn: "Main verb (do)", color: C_VERB },
          { text: "after school", roleAr: "زمن", roleEn: "Time", color: C_EXTRA },
        ],
      },
      {
        words: ["Where", "does", "your", "father", "work"],
        end: "?",
        meaningAr: "أين يعمل والدك؟",
        meaningEn: "Where does your father work?",
        ruleTitleAr: "Where + does + فاعل + مصدر",
        ruleTitleEn: "Where + does + subject + infinitive",
        ruleAr: "سؤال المكان عن مفرد غائب (your father) بيتبني: Where + does + الفاعل + الفعل في المصدر — work مش works، لأن does موجودة.",
        ruleEn: "A place question about a third-person singular (your father) is built: Where + does + subject + the base verb — work, not works, because does is there.",
        hintAr: "الفاعل «your father» مفرد، فالمساعد does والفعل work في المصدر.",
        hintEn: "The subject “your father” is singular, so the auxiliary is does and the verb work is bare.",
        parts: [
          { text: "Where", roleAr: "كلمة استفهام (أين)", roleEn: "Question word (where)", color: C_AUX },
          { text: "does", roleAr: "فعل مساعد", roleEn: "Auxiliary", color: C_AUX },
          { text: "your father", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "work", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
        ],
      },
      {
        words: ["Is", "she", "a", "good", "student"],
        end: "?",
        meaningAr: "هل هي طالبة مجتهدة؟",
        meaningEn: "Is she a good student?",
        ruleTitleAr: "أسئلة verb to be: الفعل بييجي الأول",
        ruleTitleEn: "Verb-to-be questions: the verb comes first",
        ruleAr: "جمل is / are مش محتاجة Do خالص: السؤال بيبدأ بـ Is وبعدها الفاعل وبعدها الخبر: Is she a good student? والصفة good قبل الاسم student.",
        ruleEn: "Sentences with is / are need no Do at all: the question starts with Is, then the subject, then the complement: Is she a good student? And the adjective good stands before the noun student.",
        hintAr: "السؤال بيبدأ بـ Is، والصفة good قبل student.",
        hintEn: "The question starts with Is, and the adjective good comes before student.",
        parts: [
          { text: "Is", roleAr: "فعل «يكون» (للسؤال)", roleEn: "Verb “be” (question)", color: C_AUX },
          { text: "she", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "a good student", roleAr: "خبر (أداة + صفة + اسم)", roleEn: "Complement (article + adjective + noun)", color: C_OBJ },
        ],
      },
      {
        words: ["Can", "you", "swim", "very", "well"],
        end: "?",
        meaningAr: "هل تستطيع أن تسبح جيدًا جدًا؟",
        meaningEn: "Can you swim very well?",
        ruleTitleAr: "Can + فاعل + فعل في المصدر",
        ruleTitleEn: "Can + subject + the bare infinitive",
        ruleAr: "أسئلة القدرة بتبدأ بـ Can وبعدها الفاعل والفعل في المصدر من غير to: Can you swim — مش to swim. وكلمة well (بشكل جيد) صفة حال بتيجي بعد الفعل.",
        ruleEn: "Ability questions start with Can, then the subject and the bare infinitive with no to: Can you swim — not to swim. The adverb well comes after the verb.",
        hintAr: "بعد Can و you بييجي swim على طول من غير to.",
        hintEn: "After Can and you comes swim directly, with no to.",
        parts: [
          { text: "Can", roleAr: "فعل مساعد (قدرة)", roleEn: "Modal (ability)", color: C_AUX },
          { text: "you", roleAr: "فاعل", roleEn: "Subject", color: C_SUBJ },
          { text: "swim", roleAr: "فعل في المصدر", roleEn: "Verb (infinitive)", color: C_VERB },
          { text: "very well", roleAr: "حال — إزاي؟", roleEn: "Adverb — how?", color: C_EXTRA },
        ],
      },
    ],
  },
];

// ------------------------------------------------------------------
// Deterministic shuffle — same scramble every render of a sentence,
// never the correct order itself.
// ------------------------------------------------------------------
function shuffledOrder(count: number, seed: number): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  let s = (seed * 2654435761) % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i]!; arr[i] = arr[j]!; arr[j] = tmp;
  }
  if (arr.every((v, i) => v === i)) {
    const tmp = arr[0]!; arr[0] = arr[1]!; arr[1] = tmp;
  }
  return arr;
}

// ------------------------------------------------------------------
// Persistence — best run per pack lives on the device.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.sentencebuilder.v1";
interface PackBest { bestScore: number; completions: number }
type BestMap = Record<string, PackBest>;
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
export function SentenceBuilderScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [phase, setPhase] = useState<"pick" | "play" | "done">("pick");
  const [packId, setPackId] = useState<string>(PACKS[0]!.id);
  const pack = PACKS.find((p) => p.id === packId) ?? PACKS[0]!;
  const [idx, setIdx] = useState(0);
  const sentence = pack.sentences[idx] ?? pack.sentences[0]!;
  const bankOrder = useMemo(
    () => shuffledOrder(sentence.words.length, idx * 31 + packId.length * 7 + 3),
    [sentence, idx, packId],
  );

  const [placed, setPlaced] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState(false);
  const [wrongAt, setWrongAt] = useState<Record<number, boolean>>({});
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [score, setScore] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [listenedHint, setListenedHint] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [voiceNote, setVoiceNote] = useState(false);
  const [best, setBest] = useState<BestMap>(loadBest);
  const [seconds, setSeconds] = useState(0);
  const solvedRef = useRef(false);

  const maxScore = pack.sentences.length * 10;
  const stars = score >= maxScore * 0.85 ? 3 : score >= maxScore * 0.55 ? 2 : 1;
  const builtText = placed.map((wi) => sentence.words[wi] ?? "").join(" ");
  const fullSentence = `${sentence.words.join(" ")}${sentence.end}`;
  const completedPacks = PACKS.filter((p) => (best[p.id]?.completions ?? 0) > 0).length;

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => () => {
    try { window.speechSynthesis?.cancel(); } catch { /* no voice */ }
  }, []);

  const resetSentence = () => {
    setPlaced([]);
    setAttempts(0);
    setSolved(false);
    solvedRef.current = false;
    setWrongAt({});
    setFeedback(null);
    setListenedHint(false);
    setShowHint(false);
    setVoiceNote(false);
  };

  const startPack = (id: string) => {
    setPackId(id);
    setIdx(0);
    setScore(0);
    setSolvedCount(0);
    setTotalAttempts(0);
    setSeconds(0);
    resetSentence();
    setPhase("play");
  };

  const sayWord = (word: string) => {
    if (!speak(word)) setVoiceNote(true);
  };

  const saySentence = () => {
    if (!speak(fullSentence)) setVoiceNote(true);
  };

  const placeWord = (wi: number) => {
    if (solved || placed.includes(wi)) return;
    setPlaced((p) => [...p, wi]);
    setWrongAt({});
    setFeedback(null);
    sayWord(sentence.words[wi] ?? "");
  };

  const removeAt = (pos: number) => {
    if (solved) return;
    setPlaced((p) => p.filter((_, i) => i !== pos));
    setWrongAt({});
    setFeedback(null);
  };

  const clearAll = () => {
    if (solved) return;
    setPlaced([]);
    setWrongAt({});
    setFeedback(null);
  };

  const listenHint = () => {
    if (solved) { saySentence(); return; }
    setListenedHint(true);
    saySentence();
    setFeedback({
      kind: "info",
      text: L(lang,
        "سمعت الجملة كاملة — دلوقتي رتّب الكلمات زي ما سمعتها. السماع ده تلميح وبيخصم ٣ نقاط من جائزة الجملة.",
        "You heard the whole sentence — now arrange the words as you heard them. Listening counts as a hint and takes 3 points off this sentence's prize."),
    });
  };

  const check = () => {
    if (solved) return;
    if (placed.length < sentence.words.length) {
      setFeedback({
        kind: "info",
        text: L(lang,
          `لسه فاضل ${num(sentence.words.length - placed.length, lang)} ${sentence.words.length - placed.length === 1 ? "كلمة" : "كلمات"} — كمّل ترتيب كل الكلمات الأول.`,
          `${sentence.words.length - placed.length} word${sentence.words.length - placed.length === 1 ? "" : "s"} left — place every word first.`),
      });
      return;
    }
    const wrong: Record<number, boolean> = {};
    let rightCount = 0;
    placed.forEach((wi, pos) => {
      if (wi === pos) rightCount++;
      else wrong[pos] = true;
    });
    setTotalAttempts((n) => n + 1);
    if (Object.keys(wrong).length === 0) {
      const base = attempts === 0 ? 10 : attempts === 1 ? 6 : 3;
      const gained = Math.max(1, base - (listenedHint ? 3 : 0));
      const newScore = score + gained;
      setScore(newScore);
      setSolved(true);
      solvedRef.current = true;
      setSolvedCount((n) => n + 1);
      setWrongAt({});
      setFeedback({
        kind: "ok",
        text: L(lang,
          `برافو! الجملة صحيحة وكسبت ${num(gained, lang)} نقاط. اسمعها كاملة واقرأ شرح القاعدة تحت.`,
          `Bravo! The sentence is correct and you earned ${gained} points. Hear it in full and read the rule below.`),
      });
      window.setTimeout(() => { if (solvedRef.current) saySentence(); }, 250);
    } else {
      setAttempts((n) => n + 1);
      setWrongAt(wrong);
      setFeedback({
        kind: "err",
        text: L(lang,
          `${num(rightCount, lang)} من ${num(sentence.words.length, lang)} كلمات في مكانها الصح (بالأخضر). الكلمات الحمرا محتاجة تتبدّل — اضغط على أي كلمة حمرا عشان ترجعها لبنك الكلمات ورتّب من جديد.`,
          `${rightCount} of ${sentence.words.length} words are in the right place (green). The red ones need to move — tap a red word to send it back to the bank and rebuild.`),
      });
    }
  };

  const next = () => {
    if (idx + 1 < pack.sentences.length) {
      setIdx(idx + 1);
      resetSentence();
    } else {
      setBest((prev) => {
        const old = prev[pack.id];
        const entry: PackBest = {
          bestScore: Math.max(old?.bestScore ?? 0, score),
          completions: (old?.completions ?? 0) + 1,
        };
        const map = { ...prev, [pack.id]: entry };
        saveBest(map);
        return map;
      });
      setPhase("done");
    }
  };

  const fmtTime = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return lang === "ar" ? `${num(m, lang)} د ${num(s, lang)} ث` : `${m}m ${s}s`;
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={phase === "play" ? () => setPhase("pick") : onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Blocks className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "بناء جمل إنجليزية", "English Sentence Builder")}</span>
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
                "اتدرّب على ترتيب الجملة الإنجليزية الصحيح: هتلاقي معنى الجملة بالعربي وكلماتها الإنجليزية متلخبطة — اضغط على الكلمات بالترتيب الصح، وكل كلمة هتتنطق وانت بتحطها. لما تخلّص، اسمع الجملة كاملة واقرأ شرح القاعدة وجملة متقطعة لأجزائها (فاعل وفعل ومفعول…) عشان تفهم ليه الترتيب ده هو الصح. والسماع قبل الحل متاح كتلميح مقابل نقاط.",
                "Practise the correct English word order: you get the sentence's meaning in Arabic and its English words shuffled — tap the words in the right order, and every word is spoken as you place it. When you finish, hear the whole sentence and read its grammar rule with the sentence broken into its parts (subject, verb, object…) so you understand why that order is right. Listening before solving is available as a hint, for points.")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <Trophy className="h-4 w-4" />
                {L(lang, `خلّصت ${num(completedPacks, lang)} من ${num(PACKS.length, lang)} مجموعات`, `Finished ${completedPacks} of ${PACKS.length} packs`)}
              </span>
            </p>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={completedPacks} aria-valuemin={0} aria-valuemax={PACKS.length}
              aria-label={L(lang, "تقدم المجموعات", "Pack progress")}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(completedPacks / PACKS.length) * 100}%`, background: "var(--accent)" }} />
            </div>
          </div>

          <div className="flex flex-col gap-3" role="group" aria-label={L(lang, "اختر مجموعة الجمل", "Choose a sentence pack")}>
            {PACKS.map((p) => {
              const b = best[p.id];
              return (
                <button key={p.id} type="button" onClick={() => startPack(p.id)}
                  className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <p.icon className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-ink">{L(lang, p.titleAr, p.titleEn)}</span>
                        <span className="rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold" style={{ color: "var(--gold)" }}>
                          {L(lang, p.levelAr, p.levelEn)}
                        </span>
                        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                          {L(lang, `${num(p.sentences.length, lang)} جمل`, `${p.sentences.length} sentences`)}
                        </span>
                        {b && (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                            <Check className="h-3 w-3" /> {L(lang, "اتلعبت قبل كده", "Played before")}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-dim">{L(lang, p.descAr, p.descEn)}</span>
                      {b && (
                        <span className="mt-1.5 block text-xs font-bold text-dim">
                          {L(lang, `أحسن نتيجة: ${num(b.bestScore, lang)} نقطة · لعبتها ${num(b.completions, lang)} مرة`,
                            `Best score: ${b.bestScore} points · played ${b.completions}×`)}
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

      {phase === "play" && (
        <div>
          {/* ---- run stats ---- */}
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-bold text-ink">{L(lang, pack.titleAr, pack.titleEn)}</span>
              <span className="ms-auto flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1 text-sm font-bold text-ink" role="timer" aria-label={L(lang, "وقت اللعب", "Playing time")}>
                <Clock3 className="h-4 w-4 text-accent" /> {fmtTime(seconds)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1 text-sm font-bold" style={{ color: "var(--gold)" }}>
                <Star className="h-4 w-4" /> {num(score, lang)} {L(lang, "نقطة", "pts")}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={idx} aria-valuemin={0} aria-valuemax={pack.sentences.length}
                aria-label={L(lang, "تقدم المجموعة", "Pack progress")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(idx / pack.sentences.length) * 100}%`, background: "var(--accent)" }} />
              </div>
              <span className="text-xs font-bold text-dim">
                {L(lang, `الجملة ${num(idx + 1, lang)} من ${num(pack.sentences.length, lang)}`, `Sentence ${idx + 1} of ${pack.sentences.length}`)}
              </span>
            </div>
          </div>

          {/* ---- the task: meaning to build ---- */}
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-[11px] font-black text-accent">
              {L(lang, "ابنِ الجملة الإنجليزية اللي معناها:", "Build the English sentence that means:")}
            </p>
            <p className="mt-1.5 font-display text-lg font-bold leading-relaxed text-ink">
              {L(lang, sentence.meaningAr, sentence.meaningEn)}
            </p>
            {lang === "ar" && (
              <p dir="ltr" className="mt-1 text-start text-xs font-bold text-dim">
                {L(lang, "القاعدة المستهدفة:", "Target rule:")} {sentence.ruleTitleEn}
              </p>
            )}

            {/* ---- building line (always LTR: English order) ---- */}
            <div dir="ltr" className="mt-4 rounded-2xl border-2 border-dashed p-3"
              style={{ borderColor: solved ? "var(--good)" : "var(--border)", background: solved ? "var(--good-soft)" : "var(--bg)" }}
              aria-label={L(lang, "سطر بناء الجملة", "Sentence building line")}>
              {placed.length === 0 ? (
                <p className="py-1.5 text-center text-sm font-bold text-dim">
                  {L(lang, "اضغط على الكلمات تحت بالترتيب الصح…", "Tap the words below in the right order…")}
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {placed.map((wi, pos) => {
                    const isWrong = !!wrongAt[pos];
                    const isRight = !solved && Object.keys(wrongAt).length > 0 && !isWrong;
                    return (
                      <button key={`${wi}-${pos}`} type="button" disabled={solved}
                        onClick={() => removeAt(pos)}
                        aria-label={L(lang,
                          `الكلمة ${sentence.words[wi] ?? ""} في المكان ${num(pos + 1, lang)} — اضغط لإرجاعها`,
                          `Word ${sentence.words[wi] ?? ""} at position ${pos + 1} — tap to send it back`)}
                        className="rounded-xl px-3 py-2 font-display text-base font-black text-white transition active:scale-95"
                        style={{
                          background: solved || isRight ? "var(--good)" : isWrong ? "var(--bad)" : "var(--accent)",
                        }}>
                        {sentence.words[wi]}
                      </button>
                    );
                  })}
                  <span className="font-display text-xl font-black text-ink">{placed.length === sentence.words.length ? sentence.end : ""}</span>
                </div>
              )}
            </div>
            {placed.length > 0 && (
              <p dir="ltr" className="mt-2 text-start text-sm font-bold text-dim" aria-live="polite">
                {builtText}{placed.length === sentence.words.length ? sentence.end : " …"}
              </p>
            )}

            {/* ---- word bank ---- */}
            <div dir="ltr" className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "بنك الكلمات", "Word bank")}>
              {bankOrder.map((wi) => {
                const used = placed.includes(wi);
                return (
                  <button key={wi} type="button" disabled={used || solved}
                    onClick={() => placeWord(wi)}
                    aria-label={L(lang, `ضع كلمة ${sentence.words[wi] ?? ""}`, `Place the word ${sentence.words[wi] ?? ""}`)}
                    className="rounded-xl border px-3 py-2 font-display text-base font-bold transition active:scale-95"
                    style={{
                      borderColor: "var(--border)",
                      background: "var(--surface)",
                      color: "var(--text)",
                      opacity: used ? 0.25 : 1,
                      visibility: used ? "hidden" : "visible",
                    }}>
                    {sentence.words[wi]}
                  </button>
                );
              })}
            </div>

            {/* ---- actions ---- */}
            {!solved ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={check}
                  className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm font-bold text-white transition active:scale-[0.98]"
                  style={{ background: "var(--accent)" }}>
                  <Check className="h-4 w-4" /> {L(lang, "تحقّق من الجملة", "Check the sentence")}
                </button>
                <button type="button" onClick={listenHint}
                  className="flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm font-bold text-ink transition active:scale-[0.98]">
                  <Volume2 className="h-4 w-4 text-accent" />
                  {L(lang, "اسمع الجملة (تلميح −٣)", "Hear the sentence (hint −3)")}
                </button>
                <button type="button" onClick={() => setShowHint((v) => !v)} aria-expanded={showHint}
                  className="flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm font-bold text-ink transition active:scale-[0.98]">
                  <Lightbulb className="h-4 w-4 text-accent" />
                  {L(lang, "تلميح", "Hint")}
                </button>
                <button type="button" onClick={clearAll}
                  className="flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm font-bold text-ink transition active:scale-[0.98]">
                  <Eraser className="h-4 w-4 text-accent" />
                  {L(lang, "امسح الكل", "Clear all")}
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={saySentence}
                  className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm font-bold text-white transition active:scale-[0.98]"
                  style={{ background: "var(--good)" }}>
                  <Volume2 className="h-4 w-4" /> {L(lang, "اسمع الجملة كاملة", "Hear the full sentence")}
                </button>
                <button type="button" onClick={next}
                  className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-display text-sm font-bold text-white transition active:scale-[0.98]"
                  style={{ background: "var(--accent)" }}>
                  {idx + 1 < pack.sentences.length
                    ? L(lang, "الجملة اللي بعدها", "Next sentence")
                    : L(lang, "شوف النتيجة", "See the result")}
                  {lang === "ar" ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </button>
              </div>
            )}

            {showHint && !solved && (
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink" role="note">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{L(lang, sentence.hintAr, sentence.hintEn)}</span>
              </p>
            )}

            {voiceNote && (
              <p className="mt-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="note">
                {L(lang, "المتصفح ده مش بيدعم نطق الصوت هنا — الجملة مكتوبة قدامك وتقدر تقرأها بصوت عالٍ بنفسك.", "This browser cannot speak here — the sentence is written in front of you; try reading it aloud yourself.")}
              </p>
            )}

            {feedback && (
              <p role="status" className="mt-3 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed"
                style={{
                  background: feedback.kind === "ok" ? "var(--good-soft)" : feedback.kind === "err" ? "var(--bad-soft)" : "var(--accent-soft)",
                  color: feedback.kind === "ok" ? "var(--good)" : feedback.kind === "err" ? "var(--bad)" : "var(--text)",
                }}>
                {feedback.text}
              </p>
            )}
          </div>

          {/* ---- rule card (opens when the sentence is solved) ---- */}
          {solved && (
            <div className="pop-in mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-black text-ink">
                <Sparkles className="h-5 w-5 text-accent" />
                {L(lang, "شرح القاعدة", "The grammar rule")}
              </h2>
              <p dir="ltr" className="mt-2 text-start font-display text-xl font-black leading-relaxed text-ink">
                {fullSentence}
              </p>
              <p className="mt-1 font-display text-sm font-bold text-accent">
                {L(lang, sentence.ruleTitleAr, sentence.ruleTitleEn)}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {L(lang, sentence.ruleAr, sentence.ruleEn)}
              </p>
              <h3 className="mt-4 text-xs font-black text-dim">
                {L(lang, "الجملة متقطعة لأجزائها:", "The sentence in its parts:")}
              </h3>
              <div dir="ltr" className="mt-2 flex flex-wrap gap-1.5">
                {sentence.parts.map((part, pi) => (
                  <span key={pi} className="rounded-xl px-2.5 py-1.5 text-center"
                    style={{ background: `${part.color}1f`, border: `1.5px solid ${part.color}` }}>
                    <span className="block font-display text-sm font-black" style={{ color: part.color }}>{part.text}</span>
                    <span className="block text-[10px] font-bold" style={{ color: part.color }}>
                      {L(lang, part.roleAr, part.roleEn)}
                    </span>
                  </span>
                ))}
              </div>
              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-dim">
                <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {L(lang,
                  "جرّب تقول الجملة بصوت عالٍ مرتين قبل ما تروح للي بعدها — النطق بيثبّت الترتيب في دماغك.",
                  "Say the sentence aloud twice before moving on — speaking it fixes the order in your memory.")}
              </p>
            </div>
          )}

          {/* ---- attempts note ---- */}
          {!solved && attempts > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-dim">
              <X className="h-3.5 w-3.5" style={{ color: "var(--bad)" }} />
              {L(lang,
                `محاولات الجملة دي: ${num(attempts, lang)} — الجائزة الكاملة ١٠ نقاط من أول محاولة، و٦ من التانية، و٣ بعد كده.`,
                `Attempts on this sentence: ${attempts} — the full prize is 10 points on the first try, 6 on the second, 3 after that.`)}
            </p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <RotateCcw className="h-3.5 w-3.5 text-accent" />
            {L(lang,
              `اتحلّت ${num(solvedCount, lang)} من ${num(pack.sentences.length, lang)} جمل في المجموعة دي.`,
              `${solvedCount} of ${pack.sentences.length} sentences solved in this pack.`)}
          </p>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in rounded-3xl border border-line bg-surface p-6 text-center shadow-sm">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-goldsoft" style={{ color: "var(--gold)" }}>
            <Trophy className="h-8 w-8" />
          </span>
          <h2 className="mt-3 font-display text-2xl font-black text-ink">
            {L(lang, "المجموعة اكتملت!", "Pack complete!")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang, `بنيت كل جمل «${pack.titleAr}» بنفسك وسمعت نطقها واتعلمت قاعدة كل جملة.`, `You built every sentence of “${pack.titleEn}” yourself, heard each one spoken, and learned every rule.`)}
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
              <div className="font-display text-lg font-black text-ink">{fmtTime(seconds)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "الوقت", "time")}</div>
            </div>
            <div className="rounded-2xl bg-surface2 p-3">
              <div className="font-display text-lg font-black text-ink">{num(totalAttempts, lang)}</div>
              <div className="text-[11px] font-bold text-dim">{L(lang, "محاولات تحقق", "checks")}</div>
            </div>
          </div>
          {best[pack.id] && (
            <p className="mt-3 text-xs font-bold text-dim">
              {L(lang, `أحسن نتيجة عندك في المجموعة دي: ${num(best[pack.id]!.bestScore, lang)} نقطة`,
                `Your best score in this pack: ${best[pack.id]!.bestScore} points`)}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={() => startPack(pack.id)}
              className="rounded-2xl px-4 py-3 font-display text-base font-bold text-white transition active:scale-[0.99]"
              style={{ background: "var(--accent)" }}>
              {L(lang, "العب المجموعة دي تاني", "Play this pack again")}
            </button>
            <button type="button" onClick={() => setPhase("pick")}
              className="rounded-2xl border border-line bg-surface px-4 py-3 font-display text-base font-bold text-ink transition active:scale-[0.99]">
              {L(lang, "اختار مجموعة تانية", "Choose another pack")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
