// تعلّم البرمجة — a small structured programming course that replaces
// the old block-programming game: eight short lessons in order, each
// with a plain-language explanation (ar/en), a real code example the
// student reads line by line, a "try it yourself" mini task, and one
// quick check question. Answering a lesson's question correctly marks
// the lesson complete (kept on this device). No points — like the
// Explore screen, this corner is for learning.

import { useState } from "react";
import {
BookOpen, Braces, Bug, Calculator, Check, ChevronLeft, ChevronRight, Code2,
Database, FileText, Filter, FolderOpen, Gamepad2, GitBranch, Globe, Layers, List, Moon, Puzzle, Repeat, Search, ShieldCheck, Split, Sun, Tag,
TestTube, Trophy, X, Zap
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

interface Lesson {
  id: string;
  /** 1 = مبتدئ · 2 = متوسط · 3 = متقدم · 4 = محترف (missing = 1, the original eight). */
  level?: 1 | 2 | 3 | 4;
  icon: typeof Code2;
  titleAr: string; titleEn: string;
  bodyAr: string[]; bodyEn: string[];
  code: string;
  codeNoteAr: string; codeNoteEn: string;
  tryAr: string; tryEn: string;
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
}

const LESSONS: Lesson[] = [
  {
    id: "what", icon: Code2,
    titleAr: "ما هي البرمجة؟", titleEn: "What is programming?",
    bodyAr: [
      "البرمجة هي كتابة تعليمات دقيقة ومرتبة للحاسوب عشان ينفذ مهمة. الحاسوب سريع جداً لكنه لا يفهم إلا التعليمات الواضحة خطوة بخطوة — لا يستطيع تخمين ما تقصده.",
      "مجموعة الخطوات المرتبة لحل مشكلة اسمها «خوارزمية». مثال: عمل كوب شاي خوارزمية: اغلِ الماء، ضع الشاي في الكوب، اسكب الماء، انتظر، أضف السكر. أي برنامج في العالم — لعبة أو تطبيق أو موقع — هو في النهاية خوارزمية مكتوبة بلغة برمجة.",
    ],
    bodyEn: [
      "Programming is writing precise, ordered instructions for a computer to carry out a task. A computer is extremely fast, but it only understands clear step-by-step instructions — it cannot guess what you mean.",
      "An ordered set of steps that solves a problem is called an algorithm. Making tea is an algorithm: boil water, put tea in the cup, pour the water, wait, add sugar. Every program in the world — a game, an app, a website — is ultimately an algorithm written in a programming language.",
    ],
    code: `print("أهلاً بالعالم!")
print("أنا أتعلم البرمجة")`,
    codeNoteAr: "أمر print يعرض النص على الشاشة. جرّب أي لغة برمجة وستجد أن أول درس دائماً هو طباعة جملة ترحيب.",
    codeNoteEn: "The print command shows text on the screen. In every programming language, the first lesson is always printing a greeting.",
    tryAr: "اكتب على ورقة خوارزمية «الاستعداد للمدرسة» في 5 خطوات مرتبة — لو بدّلت خطوتين، هل تفسد النتيجة؟",
    tryEn: "On paper, write the algorithm for 'getting ready for school' in 5 ordered steps — if you swap two steps, does it break?",
    qAr: "ما هي الخوارزمية؟", qEn: "What is an algorithm?",
    optionsAr: ["نوع من الحواسيب", "خطوات مرتبة لحل مشكلة", "لغة برمجة صعبة", "لعبة إلكترونية"],
    optionsEn: ["A type of computer", "Ordered steps that solve a problem", "A hard programming language", "A video game"],
    answer: 1,
  },
  {
    id: "vars", icon: Tag,
    titleAr: "المتغيرات: صناديق لها أسماء", titleEn: "Variables: named boxes",
    bodyAr: [
      "المتغير صندوق نخزن فيه قيمة (رقم أو نص) ونعطيه اسماً، عشان نستخدم القيمة ونغيّرها وقت ما نحب. علامة = هنا لا تعني «يساوي» في الحساب، بل تعني «خزّن هذه القيمة في هذا الصندوق».",
      "اختر أسماء واضحة للمتغيرات: age أو student_name أفضل بكثير من x أو a، لأن الكود يُقرأ أكثر مما يُكتب.",
    ],
    bodyEn: [
      "A variable is a box where we store a value (a number or text) under a name, so we can use the value and change it whenever we like. The = sign here doesn't mean 'equals' as in maths — it means 'store this value in this box'.",
      "Choose clear variable names: age or student_name are far better than x or a, because code is read much more than it is written.",
    ],
    code: `name = "محمود"
age = 12
age = age + 1
print(name)
print(age)`,
    codeNoteAr: "السطر الثالث يزيد العمر بواحد: يأخذ القيمة القديمة (12) ويضيف 1 ويخزن الناتج (13) في نفس الصندوق.",
    codeNoteEn: "Line three adds one to the age: it takes the old value (12), adds 1, and stores the result (13) back in the same box.",
    tryAr: "لو كتبنا price = 50 ثم price = 30، ما القيمة الأخيرة في الصندوق؟ ولماذا؟",
    tryEn: "If we write price = 50 then price = 30, what is the final value in the box, and why?",
    qAr: "ماذا سيطبع الكود اللي فوق؟", qEn: "What will the code above print?",
    optionsAr: ["محمود ثم 12", "محمود ثم 13", "12 ثم 13", "خطأ — لا يمكن تغيير المتغير"],
    optionsEn: ["Mahmoud, then 12", "Mahmoud, then 13", "12, then 13", "Error — a variable cannot change"],
    answer: 1,
  },
  {
    id: "ops", icon: Calculator,
    titleAr: "العمليات والحسابات", titleEn: "Operations and calculations",
    bodyAr: [
      "الحاسوب آلة حساب خارقة السرعة. العمليات الأساسية: + للجمع، - للطرح، * للضرب، / للقسمة، و٪ لباقي القسمة، و** للأس (التربيع والتكعيب).",
      "ترتيب العمليات مثل الرياضيات تماماً: الأقواس أولاً، ثم الضرب والقسمة، ثم الجمع والطرح. وباقي القسمة ٪ مفيد جداً: لمعرفة هل الرقم زوجي، يكفي أن يكون باقي قسمته على 2 صفراً.",
    ],
    bodyEn: [
      "A computer is a super-fast calculating machine. The basic operations: + add, - subtract, * multiply, / divide, % remainder, and ** power (squaring, cubing).",
      "The order of operations is exactly like maths: brackets first, then multiply/divide, then add/subtract. The remainder % is very useful: to check whether a number is even, its remainder on division by 2 just has to be zero.",
    ],
    code: `length = 8
width = 5
area = length * width
print("المساحة =", area)
print(17 % 5)`,
    codeNoteAr: "السطر الأخير يطبع باقي قسمة 17 على 5 وهو 2 — لأن 5×3=15 ويتبقى 2.",
    codeNoteEn: "The last line prints the remainder of 17 ÷ 5, which is 2 — because 5×3=15 and 2 is left over.",
    tryAr: "احسب ذهنياً ناتج 23 % 4، ثم فكّر: كيف تستخدم ٪ لمعرفة هل السنة كبيسة؟",
    tryEn: "Work out 23 % 4 in your head, then think: how could % help check for a leap year?",
    qAr: "ماذا يطبع السطر الأخير في الكود؟", qEn: "What does the last line of the code print?",
    optionsAr: ["3", "2", "3.4", "15"],
    optionsEn: ["3", "2", "3.4", "15"],
    answer: 1,
  },
  {
    id: "if", icon: Split,
    titleAr: "الشروط: اتخاذ القرار", titleEn: "Conditions: making decisions",
    bodyAr: [
      "البرامج الذكية تقرر: «لو تحقق الشرط نفّذ هذا، وإلا نفّذ ذاك». كلمة if تعني «لو»، وelse تعني «وإلا». الشرط نفسه سؤال إجابته نعم أو لا، مثل: الدرجة >= 50.",
      "انتبه للمسافة البادئة (indentation) في بايثون: الأسطر المتزاحة لليمين داخل الشرط هي التي تُنفَّذ عند تحققه فقط. ونقارن بـ == (علامتا يساوي) لأن = وحدها للتخزين كما تعلمنا.",
    ],
    bodyEn: [
      "Smart programs decide: 'if the condition is true do this, otherwise do that'. The word if means 'in case', and else means 'otherwise'. A condition is a yes/no question, like: score >= 50.",
      "Mind the indentation in Python: the shifted lines inside the condition are the ones that run only when it is true. And we compare with == (two equals signs), because a single = is for storing, as we learned.",
    ],
    code: `score = 85
if score >= 50:
    print("ناجح 🎉")
else:
    print("حاول مرة أخرى")
if score >= 90:
    print("امتياز!")`,
    codeNoteAr: "الدرجة 85 تحقق الشرط الأول فيطبع «ناجح»، وتتحقق أيضاً من الشرط الثاني (90) فلا يطبع «امتياز».",
    codeNoteEn: "The score 85 passes the first condition, so it prints 'Passed', then fails the second (90), so 'Excellent' is not printed.",
    tryAr: "غيّر الدرجة إلى 95 في ذهنك: ما الأسطر التي ستظهر على الشاشة بالترتيب؟",
    tryEn: "Change the score to 95 in your head: which lines appear on screen, in order?",
    qAr: "لو كانت الدرجة 40، ماذا سيحدث؟", qEn: "If the score were 40, what happens?",
    optionsAr: ["يطبع ناجح", "يطبع حاول مرة أخرى", "يطبع امتياز", "لا يطبع شيئاً"],
    optionsEn: ["Prints 'Passed'", "Prints 'Try again'", "Prints 'Excellent'", "Prints nothing"],
    answer: 1,
  },
  {
    id: "loops", icon: Repeat,
    titleAr: "الحلقات: التكرار بلا تعب", titleEn: "Loops: tireless repetition",
    bodyAr: [
      "الحاسوب لا يملّ من التكرار أبداً. حلقة for تكرر تنفيذ أسطر عدداً محدداً من المرات، وحلقة while تكرر ما دام شرطها صحيحاً.",
      "احذر الحلقة اللانهائية: لو نسيت تغيير قيمة الشرط داخل while ستكرر للأبد! وداخل الحلقات نبني «مجمّعاً» مثل sum نجمع فيه النتائج خطوة بخطوة.",
    ],
    bodyEn: [
      "A computer never gets bored of repetition. A for loop runs lines a fixed number of times; a while loop repeats as long as its condition stays true.",
      "Beware the infinite loop: if you forget to change the condition's value inside a while, it repeats forever! Inside loops we often build an 'accumulator' like sum, adding results up step by step.",
    ],
    code: `total = 0
for i in range(1, 6):
    total = total + i
    print("أضفت", i, "المجموع الآن", total)
print("المجموع النهائي:", total)`,
    codeNoteAr: "range(1, 6) يعني الأرقام 1 إلى 5 (النهاية لا تُحسب). المجموع النهائي 1+2+3+4+5 = 15.",
    codeNoteEn: "range(1, 6) means the numbers 1 to 5 (the end is not included). The final total is 1+2+3+4+5 = 15.",
    tryAr: "لو أردنا جمع الأرقام الزوجية فقط من 1 إلى 10، ما الشرط الذي تضيفه داخل الحلقة؟",
    tryEn: "To add only the even numbers from 1 to 10, what condition would you add inside the loop?",
    qAr: "كم مرة ستعمل الحلقة في الكود؟", qEn: "How many times does the loop run in the code?",
    optionsAr: ["6 مرات", "5 مرات", "4 مرات", "مرة واحدة"],
    optionsEn: ["6 times", "5 times", "4 times", "Once"],
    answer: 1,
  },
  {
    id: "funcs", icon: Puzzle,
    titleAr: "الدوال: وصفة جاهزة باسم", titleEn: "Functions: a named recipe",
    bodyAr: [
      "الدالة مجموعة أسطر لها اسم، نكتبها مرة واحدة ونستدعيها (نناديها باسمها) كلما احتجناها — مثل وصفة طبخ مكتوبة تستخدمها كل مرة بدل اختراعها من جديد.",
      "الدالة تستقبل «مدخلات» (parameters) وتعيد «ناتجاً» بكلمة return. برنامجك الكبير يصبح دوال صغيرة واضحة: واحدة للحساب، وواحدة للعرض، وواحدة للحفظ — أسهل في الفهم والإصلاح.",
    ],
    bodyEn: [
      "A function is a named group of lines, written once and called (invoked by name) whenever needed — like a written recipe you reuse instead of reinventing it each time.",
      "A function receives inputs (parameters) and gives back a result with the word return. Your big program becomes small, clear functions: one to calculate, one to display, one to save — easier to understand and fix.",
    ],
    code: `def square(n):
    return n * n

print(square(4))
print(square(9))`,
    codeNoteAr: "عرّفنا دالة «مربع العدد» مرة واحدة، واستدعيناها مرتين بنتائج مختلفة: 16 و81.",
    codeNoteEn: "We defined a 'square' function once, then called it twice with different results: 16 and 81.",
    tryAr: "اكتب على ورقة دالة اسمها double تعيد ضعف الرقم، ثم احسب double(7) ذهنياً.",
    tryEn: "On paper, write a function called double that returns twice the number, then work out double(7) in your head.",
    qAr: "ما فائدة الدوال الأساسية؟", qEn: "What is the main benefit of functions?",
    optionsAr: ["تجعل الكود أطول", "نكتب الكود مرة ونعيد استخدامه", "تلغي الحاجة للمتغيرات", "تجعل البرنامج أبطأ"],
    optionsEn: ["They make code longer", "Write code once and reuse it", "They remove the need for variables", "They make programs slower"],
    answer: 1,
  },
  {
    id: "lists", icon: List,
    titleAr: "القوائم: رفّ فيه أشياء كثيرة", titleEn: "Lists: a shelf of many things",
    bodyAr: [
      "القائمة متغير واحد يحمل قيماً كثيرة مرتبة: درجات، أسماء، أسعار. نصل لأي عنصر برقمه (فهرسه)، والعدّ يبدأ من صفر: أول عنصر فهرسه 0.",
      "الدالة len تعطينا عدد العناصر، وحلقة for تمر على العناصر واحداً واحداً — قوائم + حلقات = معالجة بيانات حقيقية، مثل حساب متوسط درجات فصل كامل في أسطر معدودة.",
    ],
    bodyEn: [
      "A list is one variable holding many ordered values: scores, names, prices. We reach any item by its number (index), and counting starts at zero: the first item is index 0.",
      "The len function tells us how many items there are, and a for loop walks through the items one by one — lists + loops = real data processing, like averaging a whole class's scores in a few lines.",
    ],
    code: `scores = [70, 85, 90, 60]
print(scores[0])
print(len(scores))
total = 0
for s in scores:
    total = total + s
print("المتوسط:", total / len(scores))`,
    codeNoteAr: "scores[0] هو أول درجة (70). المتوسط = (70+85+90+60) ÷ 4 = 76.25.",
    codeNoteEn: "scores[0] is the first score (70). The average = (70+85+90+60) ÷ 4 = 76.25.",
    tryAr: "ما قيمة scores[3]؟ وماذا يحدث لو طلبنا scores[4]؟ (تلميح: الفهرس الأخير 3).",
    tryEn: "What is scores[3]? And what happens if we ask for scores[4]? (Hint: the last index is 3.)",
    qAr: "ما فهرس أول عنصر في أي قائمة؟", qEn: "What is the index of the first item in any list?",
    optionsAr: ["1", "0", "-1", "حسب طول القائمة"],
    optionsEn: ["1", "0", "-1", "It depends on the list's length"],
    answer: 1,
  },
  {
    id: "project", icon: Gamepad2,
    titleAr: "مشروع: لعبة تخمين الرقم", titleEn: "Project: guess-the-number game",
    bodyAr: [
      "نجمع كل ما تعلمناه في لعبة حقيقية: الكمبيوتر يختار رقماً سرياً من 1 إلى 20، واللاعب يخمّن، والبرنامج يرشده «أكبر» أو «أصغر» حتى يصيب، مع عدّاد للمحاولات.",
      "لاحظ القطع: متغيرات (الرقم السري والمحاولات)، حلقة while (كرر حتى الإصابة)، شرط if (قارن التخمين)، ودالة جاهزة randint لاختيار الرقم عشوائياً. كل لعبة وتطبيق حولك مبني من نفس القطع البسيطة!",
    ],
    bodyEn: [
      "Let's combine everything in a real game: the computer picks a secret number from 1 to 20, the player guesses, and the program hints 'higher' or 'lower' until they hit it, counting the tries.",
      "Notice the pieces: variables (the secret and the tries), a while loop (repeat until correct), an if condition (compare the guess), and a ready-made function randint to pick the number at random. Every game and app around you is built from these same simple pieces!",
    ],
    code: `from random import randint
secret = randint(1, 20)
tries = 0
guess = 0
while guess != secret:
    guess = int(input("خمّن رقماً من 1 إلى 20: "))
    tries = tries + 1
    if guess < secret:
        print("أكبر ⬆")
    elif guess > secret:
        print("أصغر ⬇")
print("أصبت! عدد محاولاتك:", tries)`,
    codeNoteAr: "input تأخذ ما يكتبه اللاعب، وint تحوّله لرقم. الحلقة تتوقف وحدها عندما يساوي التخمين الرقم السري.",
    codeNoteEn: "input takes what the player types, and int turns it into a number. The loop stops by itself when the guess equals the secret.",
    tryAr: "كيف تجعل اللعبة أصعب؟ (تلميح: وسّع المدى إلى 100، أو حدّد 5 محاولات فقط واخسر بعدها).",
    tryEn: "How would you make the game harder? (Hint: widen the range to 100, or allow only 5 tries before losing.)",
    qAr: "لماذا استخدمنا حلقة while وليس for في اللعبة؟", qEn: "Why did we use a while loop, not for, in the game?",
    optionsAr: ["لأن while أسرع", "لأننا لا نعرف عدد المحاولات مسبقاً", "لأن for لا تعمل مع الأرقام", "لا فرق إطلاقاً"],
    optionsEn: ["Because while is faster", "Because we don't know the number of tries in advance", "Because for doesn't work with numbers", "No difference at all"],
    answer: 1,
  },
  // ---------- المستوى الثاني: متوسط ----------
  {
    id: "strings", level: 2, icon: BookOpen,
    titleAr: "النصوص: التعامل مع الكلمات", titleEn: "Strings: working with text",
    bodyAr: [
      "النص (string) سلسلة حروف بين علامتي تنصيص، وله عمليات قوية: len لعدد الحروف، وupper وlower لتغيير الحالة، وreplace للاستبدال، وsplit للتقسيم إلى قائمة كلمات، وin لاختبار وجود كلمة داخل النص.",
      "النصوص ثابتة (immutable): أي عملية «تعديل» تصنع نصاً جديداً ولا تغيّر الأصلي. والفهرسة مثل القوائم: أول حرف فهرسه 0، وs[0:3] يقطع أول ثلاثة حروف (شريحة).",
    ],
    bodyEn: [
      "A string is a sequence of characters in quotes, with powerful operations: len for the character count, upper/lower to change case, replace to substitute, split to break it into a list of words, and in to test whether a word appears inside the text.",
      "Strings are immutable: every 'edit' operation creates a new string and never changes the original. Indexing works like lists: the first character is index 0, and s[0:3] slices out the first three characters.",
    ],
    code: `msg = "أهلا بكم في امتحانك"
print(len(msg))
print(msg.upper())
words = msg.split()
print(words)
print("امتحانك" in msg)`,
    codeNoteAr: "split() قسّم النص عند المسافات إلى قائمة كلمات، وin أعاد True لأن الكلمة موجودة فعلاً في النص.",
    codeNoteEn: "split() broke the text at spaces into a list of words, and in returned True because the word really is in the text.",
    tryAr: "لو كان name = \"sara ahmed\"، ماذا يعيد name.title()؟ جرّب ذهنياً ثم ابحث عن دالة count لعدّ مرات ظهور حرف.",
    tryEn: "If name = \"sara ahmed\", what does name.title() return? Work it out, then look up the count method for counting a character's occurrences.",
    qAr: "ماذا يطبع الكود: print(\"abc\"[0]) ؟", qEn: "What does print(\"abc\"[0]) print?",
    optionsAr: ["abc", "خطأ", "a", "c"],
    optionsEn: ["abc", "Error", "a", "c"],
    answer: 2,
  },
  {
    id: "dicts", level: 2, icon: Braces,
    titleAr: "القواميس: مفتاح وقيمة", titleEn: "Dictionaries: key and value",
    bodyAr: [
      "القاموس يخزن البيانات في أزواج «مفتاح: قيمة» — مثل بطاقة الطالب: الاسم، العمر، الصف. نصل للقيمة بمفتاحها لا برقمها، فيكون الكود أوضح من القوائم عندما للبيانات معنى.",
      "get تصل للقيمة بأمان (تعيد None لو المفتاح غائب بدل الخطأ)، وkeys وvalues وitems تعرض المحتويات، وحلقة for على items تمر على الأزواج كلها.",
    ],
    bodyEn: [
      "A dictionary stores data as key: value pairs — like a student card: name, age, grade. We reach a value by its key, not a number, which makes code clearer when the data has meaning.",
      "get reaches a value safely (returning None if the key is missing instead of an error), keys/values/items expose the contents, and a for loop over items walks through every pair.",
    ],
    code: `student = {"name": "ليان", "age": 13, "grade": "الثاني الإعدادي"}
print(student["name"])
student["score"] = 95
print(student.get("phone", "لا يوجد"))
for k, v in student.items():
    print(k, ":", v)`,
    codeNoteAr: "أضفنا مفتاحاً جديداً (score) بمجرد الإسناد، وget بقيمة افتراضية منعت الخطأ عند غياب رقم الهاتف.",
    codeNoteEn: "We added a new key (score) with a plain assignment, and get with a default value prevented an error for the missing phone number.",
    tryAr: "ابنِ قاموساً لمنتج فيه name وprice وcount، ثم اكتب سطراً يحسب القيمة الكلية للمخزون (السعر × العدد).",
    tryEn: "Build a dictionary for a product with name, price and count, then write a line computing the total stock value (price × count).",
    qAr: "ماذا يحدث لو طلبنا student[\"phone\"] والمفتاح غير موجود؟", qEn: "What happens if we ask for student[\"phone\"] and the key doesn't exist?",
    optionsAr: ["يعيد None", "يعيد نصاً فارغاً", "يضيف المفتاح تلقائياً", "يحدث خطأ KeyError ويتوقف البرنامج"],
    optionsEn: ["Returns None", "Returns an empty string", "Adds the key automatically", "Raises a KeyError and the program stops"],
    answer: 3,
  },
  {
    id: "sets", level: 2, icon: Filter,
    titleAr: "المجموعات: بلا تكرار", titleEn: "Sets: no duplicates",
    bodyAr: [
      "المجموعة (set) تجمع عناصر فريدة فقط: أي تكرار يختفي تلقائياً، وترتيب العناصر غير مضمون. مثالية لإزالة المكرر من قائمة، ولمعرفة العناصر المشتركة أو المختلفة بين مجموعتين.",
      "عملياتها من الرياضيات مباشرة: & للتقاطع (المشترك)، و| للاتحاد (الكل)، و- للفرق (ما في الأولى وليس في الثانية). واختبار العضوية in فيها سريع جداً حتى مع ملايين العناصر.",
    ],
    bodyEn: [
      "A set holds unique elements only: any duplicate disappears automatically, and element order is not guaranteed. Perfect for removing duplicates from a list, and for finding what two groups share or how they differ.",
      "Its operations come straight from maths: & for intersection (shared), | for union (everything), and - for difference (in the first but not the second). Membership testing with in is extremely fast, even with millions of elements.",
    ],
    code: `class_a = {"علي", "منى", "سارة", "علي"}
class_b = {"منى", "خالد", "سارة"}
print(class_a)
print("مشترك:", class_a & class_b)
print("في أ فقط:", class_a - class_b)`,
    codeNoteAr: "لاحظ اختفاء «علي» المكررة من الطباعة الأولى — المجموعة لا تحتفظ بالتكرار أبداً.",
    codeNoteEn: "Notice the duplicated name vanished from the first print — a set never keeps duplicates.",
    tryAr: "عندك قائمة أرقام فيها تكرار كثير. حوّلها لمجموعة ثم لقائمة من جديد، وقارن الطولين قبل وبعد.",
    tryEn: "You have a list of numbers with many duplicates. Convert it to a set and back to a list, and compare the lengths before and after.",
    qAr: "ماذا يعيد len({1, 2, 2, 3}) ؟", qEn: "What does len({1, 2, 2, 3}) return?",
    optionsAr: ["4", "3", "2", "خطأ"],
    optionsEn: ["4", "3", "2", "Error"],
    answer: 1,
  },
  {
    id: "comprehension", level: 2, icon: Zap,
    titleAr: "اختصارات القوائم (Comprehensions)", titleEn: "List comprehensions",
    bodyAr: [
      "اختصار القائمة يبني قائمة جديدة من قائمة قديمة في سطر واحد: [عملية for عنصر in قائمة]، ويمكن إضافة شرط if للتصفية. هي طريقة بايثون الأنيقة بدل حلقة كاملة من 4 أسطر.",
      "نفس الفكرة تعمل مع القواميس والمجموعات. لكن لا تبالغ: لو صار السطر طويلاً ومعقداً، الحلقة العادية أوضح وأفضل — الأناقة لا تعني الغموض.",
    ],
    bodyEn: [
      "A list comprehension builds a new list from an old one in a single line: [expression for item in list], with an optional if condition for filtering. It is Python's elegant replacement for a whole four-line loop.",
      "The same idea works for dictionaries and sets. But don't overdo it: if the line grows long and tangled, a plain loop is clearer and better — elegance never means obscurity.",
    ],
    code: `nums = [1, 2, 3, 4, 5, 6]
squares = [n * n for n in nums]
evens = [n for n in nums if n % 2 == 0]
print(squares)
print(evens)`,
    codeNoteAr: "السطر الأول أنشأ مربعات الأرقام كلها، والثاني صفّى الزوجية فقط — بلا أي حلقة for ظاهرة.",
    codeNoteEn: "The first line built all the squares, the second kept only the evens — with no visible for loop at all.",
    tryAr: "اكتب اختصاراً يحوّل قائمة درجات [55, 80, 92, 40] إلى قائمة فيها «ناجح» أو «راسب» حسب الدرجة.",
    tryEn: "Write a comprehension that turns a scores list [55, 80, 92, 40] into a list of 'pass'/'fail' labels by score.",
    qAr: "ماذا تحتوي قائمة [x + 1 for x in [10, 20]] ؟", qEn: "What does [x + 1 for x in [10, 20]] contain?",
    optionsAr: ["[10, 20]", "[11, 21]", "[1, 1]", "[30]"],
    optionsEn: ["[10, 20]", "[11, 21]", "[1, 1]", "[30]"],
    answer: 1,
  },
  {
    id: "errors", level: 2, icon: Bug,
    titleAr: "الأخطاء والاستثناءات", titleEn: "Errors and exceptions",
    bodyAr: [
      "الأخطاء جزء طبيعي من البرمجة: قسمة على صفر، مفتاح غائب، ملف غير موجود. بدون معالجة، يتوقف البرنامج كله عند أول خطأ. كتلة try تجرّب الكود، وexcept تلتقط الخطأ وتتصرف بهدوء بدل الانهيار.",
      "القاعدة الذهبية: التقط أخطاء محددة (ValueError، ZeroDivisionError) ولا تستخدم except عارية تخفي كل شيء — إخفاء الأخطاء يجعل اكتشافها لاحقاً كابوساً. وكتلة finally تعمل دائماً، للتنظيف وإغلاق الموارد.",
    ],
    bodyEn: [
      "Errors are a normal part of programming: division by zero, a missing key, a file that doesn't exist. Without handling, the whole program stops at the first error. A try block attempts the code, and except catches the error and responds calmly instead of crashing.",
      "The golden rule: catch specific errors (ValueError, ZeroDivisionError) and never use a bare except that hides everything — hidden errors become a nightmare to find later. A finally block always runs, for cleanup and closing resources.",
    ],
    code: `try:
    age = int(input("عمرك؟ "))
    print("سنة ميلادك تقريباً:", 2026 - age)
except ValueError:
    print("من فضلك اكتب رقماً صحيحاً")
finally:
    print("شكراً لاستخدامك البرنامج")`,
    codeNoteAr: "لو كتب المستخدم «خمسة» بالحروف، int تفشل، فيلتقطها except ويعرض رسالة لطيفة بدل توقف البرنامج.",
    codeNoteEn: "If the user types their age in words, int fails, except catches it, and a friendly message appears instead of a crash.",
    tryAr: "أضف except ثانية لـ ZeroDivisionError في برنامج قسمة، وفكّر: أي أخطاء أخرى ممكنة عند قراءة رقمين من المستخدم؟",
    tryEn: "Add a second except for ZeroDivisionError in a division program, and think: what other errors are possible when reading two numbers from a user?",
    qAr: "ما فائدة كتلة finally؟", qEn: "What is the finally block for?",
    optionsAr: ["تعمل فقط عند حدوث خطأ", "تعمل فقط عند عدم حدوث خطأ", "تعمل دائماً سواء حدث خطأ أم لا", "تلغي الأخطاء نهائياً"],
    optionsEn: ["It runs only when an error occurs", "It runs only when no error occurs", "It always runs, error or not", "It deletes errors permanently"],
    answer: 2,
  },
  {
    id: "files", level: 2, icon: FileText,
    titleAr: "التعامل مع الملفات", titleEn: "Working with files",
    bodyAr: [
      "البيانات في المتغيرات تختفي عند إغلاق البرنامج؛ الملفات تحفظها على القرص لتبقى. الدالة open تفتح ملفاً بوضعية: \"r\" للقراءة، و\"w\" للكتابة (تمسح القديم!)، و\"a\" للإضافة في النهاية.",
      "استخدم with دائماً: تغلق الملف تلقائياً حتى لو حدث خطأ. وللبيانات المنظمة، مكتبة json تحفظ القواميس والقوائم في ملف نصي وتقرأها كما هي — هكذا تحفظ الألعاب تقدم اللاعب.",
    ],
    bodyEn: [
      "Data in variables vanishes when the program closes; files keep it on disk. The open function opens a file in a mode: \"r\" to read, \"w\" to write (erases the old content!), and \"a\" to append at the end.",
      "Always use with: it closes the file automatically even if an error occurs. For structured data, the json library saves dictionaries and lists into a text file and reads them back as-is — that is how games save player progress.",
    ],
    code: `import json
save = {"player": "نور", "level": 5, "points": 340}
with open("save.json", "w", encoding="utf-8") as f:
    json.dump(save, f, ensure_ascii=False)
with open("save.json", encoding="utf-8") as f:
    loaded = json.load(f)
print(loaded["level"])`,
    codeNoteAr: "حفظنا قاموس التقدم في ملف save.json ثم قرأناه من جديد — وencoding=\"utf-8\" ضروري لسلامة الحروف العربية.",
    codeNoteEn: "We saved the progress dictionary into save.json and read it back — encoding=\"utf-8\" is essential to keep Arabic letters intact.",
    tryAr: "ما الفرق العملي بين الوضعيتين \"w\" و\"a\" لو كان الملف فيه بيانات قديمة تهمك؟ أيّهما أخطر؟",
    tryEn: "In practice, what is the difference between modes \"w\" and \"a\" if the file holds old data you care about? Which is more dangerous?",
    qAr: "لماذا نفضّل with open(...) على open(...) وحدها؟", qEn: "Why do we prefer with open(...) over a bare open(...)?",
    optionsAr: ["لأنها أسرع", "لأنها تغلق الملف تلقائياً حتى عند حدوث خطأ", "لأنها تترجم الملف", "لا فرق"],
    optionsEn: ["Because it is faster", "Because it closes the file automatically, even on error", "Because it translates the file", "No difference"],
    answer: 1,
  },
  {
    id: "modules", level: 2, icon: FolderOpen,
    titleAr: "الوحدات والمكتبات", titleEn: "Modules and libraries",
    bodyAr: [
      "لا أحد يكتب كل شيء من الصفر: الوحدة (module) ملف كود جاهز نستورده بـ import ونستخدم دواله. بايثون تأتي بمكتبة قياسية ضخمة: math للرياضيات، random للعشوائية، datetime للتواريخ، وos للتعامل مع نظام التشغيل.",
      "ويمكنك كتابة وحداتك أنت: أي ملف .py فيه دوال يصبح وحدة تستوردها برامجك الأخرى. ولمكتبات خارجية كتبها مبرمجون حول العالم نستخدم أداة pip للتثبيت — لكن ثبّت فقط من المصادر الموثوقة.",
    ],
    bodyEn: [
      "Nobody writes everything from scratch: a module is a ready-made code file we import and use. Python ships with a huge standard library: math for mathematics, random for randomness, datetime for dates, and os for the operating system.",
      "You can write your own modules too: any .py file with functions becomes a module your other programs can import. For external libraries written by programmers worldwide we use the pip tool to install — but only from trusted sources.",
    ],
    code: `import math
from random import choice, randint
print(math.sqrt(144))
print(math.pi)
print(randint(1, 6))
print(choice(["تفاح", "موز", "برتقال"]))`,
    codeNoteAr: "import math يستورد المكتبة كلها (ننادي دوالها بـ math.)، بينما from random import يستورد دوال بعينها نناديها باسمها مباشرة.",
    codeNoteEn: "import math brings in the whole library (we call its functions as math.), while from random import brings in specific functions we call by name directly.",
    tryAr: "ابحث في ذهنك/الوثائق: أي مكتبة قياسية تقيس الوقت الحالي؟ وأي دالة فيها تعطي تاريخ اليوم؟",
    tryEn: "Think or check the docs: which standard library measures the current time, and which function in it gives today's date?",
    qAr: "ماذا تفعل أداة pip؟", qEn: "What does the pip tool do?",
    optionsAr: ["تترجم الكود للعربية", "تثبّت مكتبات خارجية جاهزة", "تمسح الأخطاء", "ترسم الواجهات"],
    optionsEn: ["Translates code to Arabic", "Installs ready-made external libraries", "Deletes errors", "Draws interfaces"],
    answer: 1,
  },
  {
    id: "classes", level: 2, icon: Layers,
    titleAr: "الفئات والكائنات (OOP)", titleEn: "Classes and objects (OOP)",
    bodyAr: [
      "البرمجة كائنية التوجه (OOP) تجمع البيانات والدوال التي تعمل عليها في قالب واحد اسمه «فئة» (class) — مثل قالب السيارة: منه نصنع كائنات (objects) كثيرة، كل سيارة لها لونها وسرعتها لكنها تشترك في نفس القدرات.",
      "داخل الفئة: __init__ هي البانية التي تجهز الكائن عند إنشائه، وself تشير للكائن نفسه، والدوال داخل الفئة اسمها «طرق» (methods). هذا الأسلوب هو عماد البرامج الكبيرة والألعاب.",
    ],
    bodyEn: [
      "Object-oriented programming (OOP) bundles data and the functions that work on it into one template called a class — like a car blueprint: from it we build many objects, each car with its own colour and speed but sharing the same abilities.",
      "Inside a class: __init__ is the constructor that sets up the object when created, self refers to the object itself, and functions inside a class are called methods. This style is the backbone of large programs and games.",
    ],
    code: `class Student:
    def __init__(self, name):
        self.name = name
        self.points = 0
    def earn(self, n):
        self.points = self.points + n

s1 = Student("عمر")
s1.earn(50)
s1.earn(30)
print(s1.name, s1.points)`,
    codeNoteAr: "أنشأنا طالباً من قالب Student، وكل استدعاء لـ earn يزيد نقاط هذا الطالب وحده — طالب آخر من نفس القالب له نقاطه المستقلة.",
    codeNoteEn: "We created a student from the Student blueprint; each earn call raises this student's points only — another student from the same class has independent points.",
    tryAr: "أضف طريقة اسمها level تعيد «ذهبي» لو النقاط 100 فأكثر وإلا «فضي». متى تُستدعى __init__ بالضبط؟",
    tryEn: "Add a method called level that returns 'gold' if points are 100+ and 'silver' otherwise. Exactly when is __init__ called?",
    qAr: "ما العلاقة بين الفئة والكائن؟", qEn: "What is the relationship between a class and an object?",
    optionsAr: ["هما نفس الشيء", "الفئة قالب والكائن نسخة مصنوعة منه", "الكائن قالب والفئة نسخة منه", "لا علاقة بينهما"],
    optionsEn: ["They are the same thing", "The class is the blueprint and the object is an instance built from it", "The object is the blueprint and the class is an instance", "They are unrelated"],
    answer: 1,
  },
  // ---------- المستوى الثالث: متقدم ----------
  {
    id: "inheritance", level: 3, icon: Layers,
    titleAr: "الوراثة وتعدد الأشكال", titleEn: "Inheritance and polymorphism",
    bodyAr: [
      "الوراثة: فئة جديدة «ترث» خصائص وطرق فئة موجودة وتضيف أو تعدّل ما يخصها — فئة «طائر» عامة، ومنها «نسر» و«بطريق»: الكل يرث الطيران كقدرة عامة، لكن البطريق يعدّلها لأنه لا يطير!",
      "تعدد الأشكال (polymorphism) يعني أن نفس اسم الطريقة يتصرف بطرق مختلفة حسب الكائن: sound() عند الكلب نباح وعند القطة مواء. مع super() تستدعي الفئة الابنة طريقة الأب وتوسّعها بدل نسخها.",
    ],
    bodyEn: [
      "Inheritance: a new class inherits the attributes and methods of an existing class and adds or changes what is special to it — a general 'Bird' class, and from it 'Eagle' and 'Penguin': all inherit flying as a general ability, but the penguin overrides it because it cannot fly!",
      "Polymorphism means the same method name behaves differently per object: sound() barks for a dog and meows for a cat. With super() a child class calls the parent's method and extends it instead of copying it.",
    ],
    code: `class Animal:
    def sound(self):
        return "..."
class Dog(Animal):
    def sound(self):
        return "هاو هاو"
class Cat(Animal):
    def sound(self):
        return "مياو"
for a in [Dog(), Cat(), Animal()]:
    print(a.sound())`,
    codeNoteAr: "نفس الاستدعاء a.sound() أعطى ثلاث نتائج مختلفة حسب نوع الكائن — هذا هو تعدد الأشكال عملياً.",
    codeNoteEn: "The same call a.sound() gave three different results depending on the object's type — that is polymorphism in action.",
    tryAr: "صمّم فئة Vehicle فيها طريقة move، وورّثها Car وBoat كلٌّ بحركته. ما الذي وفّرته الوراثة هنا؟",
    tryEn: "Design a Vehicle class with a move method, and inherit it into Car and Boat, each with its own movement. What did inheritance save you here?",
    qAr: "ماذا تفعل super() داخل الفئة الابنة؟", qEn: "What does super() do inside a child class?",
    optionsAr: ["تحذف الفئة الأب", "تستدعي طرق وخصائص الفئة الأب", "تجعل الكود أسرع دائماً", "تمنع الوراثة"],
    optionsEn: ["Deletes the parent class", "Calls the parent class's methods and attributes", "Always makes code faster", "Prevents inheritance"],
    answer: 1,
  },
  {
    id: "lambda", level: 3, icon: Zap,
    titleAr: "الدوال المختصرة وmap وfilter", titleEn: "Lambda, map and filter",
    bodyAr: [
      "lambda دالة صغيرة بلا اسم في سطر واحد: lambda x: x * 2. وحدها لا فائدة كبيرة منها، لكنها تتألق مع دوال جاهزة: map تطبق دالة على كل عنصر، وfilter تبقي العناصر التي تحقق شرطاً، وsorted بمفتاح key ترتب بأي منطق تريده.",
      "هذا الأسلوب اسمه البرمجة الدالية: تحويل البيانات عبر سلاسل عمليات بدل تعديلها خطوة بخطوة. تذكّر أن list() مطلوبة لرؤية نتيجة map وfilter لأنها تعيد مولدات كسولة.",
    ],
    bodyEn: [
      "A lambda is a tiny unnamed function in one line: lambda x: x * 2. Alone it is not very useful, but it shines with ready-made functions: map applies a function to every element, filter keeps elements that satisfy a condition, and sorted with a key sorts by any logic you want.",
      "This style is called functional programming: transforming data through chains of operations instead of mutating it step by step. Remember that list() is needed to see map/filter results because they return lazy iterators.",
    ],
    code: `words = ["قلم", "كتاب", "مسطرة", "حقيبة"]
lengths = list(map(len, words))
long_words = list(filter(lambda w: len(w) > 3, words))
by_len = sorted(words, key=len)
print(lengths)
print(long_words)
print(by_len)`,
    codeNoteAr: "map حسب طول كل كلمة، وfilter أبقى الكلمات الأطول من 3 حروف فقط، وsorted رتّب الكلمات حسب طولها لا أبجدياً.",
    codeNoteEn: "map computed each word's length, filter kept only words longer than 3 letters, and sorted ordered the words by length, not alphabetically.",
    tryAr: "اكتب سطراً واحداً يرتب قائمة طلاب (قواميس فيها name وscore) من الأعلى درجة للأقل باستخدام sorted وlambda.",
    tryEn: "Write one line that sorts a list of students (dictionaries with name and score) from highest to lowest score using sorted and a lambda.",
    qAr: "ماذا تعيد list(map(str, [1, 2, 3])) ؟", qEn: "What does list(map(str, [1, 2, 3])) return?",
    optionsAr: ["[1, 2, 3]", "['1', '2', '3']", "['123']", "خطأ"],
    optionsEn: ["[1, 2, 3]", "['1', '2', '3']", "['123']", "Error"],
    answer: 1,
  },
  {
    id: "generators", level: 3, icon: Repeat,
    titleAr: "المولدات وyield", titleEn: "Generators and yield",
    bodyAr: [
      "المولد دالة تستخدم yield بدل return: تنتج قيمة ثم «تتوقف مؤقتاً» وتكمل من مكانها عند الطلب التالي. بهذا نعالج ملايين العناصر واحداً واحداً دون تحميلها كلها في الذاكرة.",
      "نفس الكسل موجود في range وفي map وfilter وفي قراءة الملفات سطراً سطراً. القاعدة: لو البيانات ضخمة أو لا نهائية (كبثّ مباشر)، فالمولد هو الحل؛ لو صغيرة وتحتاجها مراراً، القائمة أبسط.",
    ],
    bodyEn: [
      "A generator is a function that uses yield instead of return: it produces a value, then 'pauses' and resumes from the same spot on the next request. This lets us process millions of items one by one without loading them all into memory.",
      "The same laziness exists in range, in map and filter, and in reading files line by line. The rule: if data is huge or endless (like a live stream), a generator is the answer; if it is small and reused often, a list is simpler.",
    ],
    code: `def count_up(n):
    i = 1
    while i <= n:
        yield i
        i = i + 1

for x in count_up(3):
    print(x)
print(sum(count_up(100)))`,
    codeNoteAr: "الدالة لم تُنشئ قائمة من 100 رقم أبداً؛ كل رقم وُلد عند الحاجة فقط، فظلت الذاكرة خفيفة مهما كبر العدد.",
    codeNoteEn: "The function never built a list of 100 numbers; each number was born only when needed, so memory stayed light however large the count.",
    tryAr: "اكتب مولداً يعطي مربعات الأعداد الزوجية إلى ما لا نهاية، ثم خذ منه أول 5 قيم فقط بحلقة فيها break.",
    tryEn: "Write a generator that yields squares of even numbers forever, then take only its first 5 values with a loop containing break.",
    qAr: "ما الفرق الجوهري بين yield وreturn؟", qEn: "What is the essential difference between yield and return?",
    optionsAr: ["لا فرق", "return تنهي الدالة وyield توقفها مؤقتاً وتكمل لاحقاً من نفس النقطة", "yield أسرع دائماً", "return تعمل مع النصوص فقط"],
    optionsEn: ["No difference", "return ends the function; yield pauses it and resumes later from the same point", "yield is always faster", "return works only with strings"],
    answer: 1,
  },
  {
    id: "decorators", level: 3, icon: Puzzle,
    titleAr: "المزخرفات (Decorators)", titleEn: "Decorators",
    bodyAr: [
      "المزخرف دالة «تغلّف» دالة أخرى لتضيف سلوكاً قبلها أو بعدها دون تعديل كودها: قياس وقت التنفيذ، التحقق من تسجيل الدخول، تسجيل الأخطاء. نضعها بسطر @اسم_المزخرف فوق الدالة.",
      "سرّها أن الدوال في بايثون كائنات: يمكن تمريرها كوسيط وإعادتها كناتج. أطر العمل الشهيرة مثل Flask تستخدم المزخرفات لتعريف صفحات الويب: @app.route هي مزخرف!",
    ],
    bodyEn: [
      "A decorator is a function that 'wraps' another function to add behaviour before or after it without editing its code: timing execution, checking login, logging errors. We apply it with an @decorator_name line above the function.",
      "Its secret: functions in Python are objects — they can be passed as arguments and returned as results. Famous frameworks like Flask use decorators to define web pages: @app.route is a decorator!",
    ],
    code: `import time
def timer(func):
    def wrapper():
        start = time.time()
        func()
        print("الوقت:", round(time.time() - start, 3), "ثانية")
    return wrapper

@timer
def heavy():
    total = sum(range(1000000))
    print("المجموع:", total)
heavy()`,
    codeNoteAr: "الدالة heavy لم تتغير أبداً، لكن المزخرف أضاف قياس الوقت حولها — ونفس المزخرف يصلح لأي دالة أخرى.",
    codeNoteEn: "The heavy function never changed, yet the decorator added timing around it — and the same decorator works for any other function.",
    tryAr: "اكتب مزخرفاً يطبع «بدأ» قبل الدالة و«انتهى» بعدها، وجرّبه على دالتين مختلفتين.",
    tryEn: "Write a decorator that prints 'started' before the function and 'done' after it, and try it on two different functions.",
    qAr: "سطر @timer فوق دالة يعني عملياً…", qEn: "The line @timer above a function practically means…",
    optionsAr: ["تعليق لا أثر له", "استبدال الدالة بناتج تمريرها للمزخرف timer", "حذف الدالة", "تشغيل الدالة مرتين"],
    optionsEn: ["A comment with no effect", "Replacing the function with the result of passing it to the timer decorator", "Deleting the function", "Running the function twice"],
    answer: 1,
  },
  {
    id: "recursion", level: 3, icon: Repeat,
    titleAr: "العودية (Recursion)", titleEn: "Recursion",
    bodyAr: [
      "العودية أن تستدعي الدالة نفسها بنسخة أصغر من المشكلة، حتى تصل لـ«حالة أساس» بسيطة تتوقف عندها. مضروب العدد 5 هو 5 × مضروب 4، ومضروب 4 هو 4 × مضروب 3… حتى مضروب 1 = 1.",
      "بدون حالة أساس صحيحة تنفجر العودية بخطأ RecursionError. العودية تتألق مع الهياكل المتفرعة (مجلدات داخل مجلدات، أشجار القرارات) لكن الحلقات أبسط وأرخص ذاكرة للمهام الخطية البسيطة.",
    ],
    bodyEn: [
      "Recursion is when a function calls itself with a smaller version of the problem, until it reaches a simple 'base case' where it stops. 5 factorial is 5 × 4 factorial, and 4 factorial is 4 × 3 factorial… down to 1 factorial = 1.",
      "Without a correct base case, recursion explodes with a RecursionError. Recursion shines with branching structures (folders inside folders, decision trees), but loops are simpler and cheaper in memory for simple linear tasks.",
    ],
    code: `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

print(factorial(5))
print(factorial(0))`,
    codeNoteAr: "factorial(5) فتحت سلسلة استدعاءات تنكمش حتى وصلت للحالة الأساس n=1، ثم تجمعت النتائج راجعة: 1×2×3×4×5 = 120.",
    codeNoteEn: "factorial(5) opened a chain of shrinking calls until it reached the base case n=1, then the results combined on the way back: 1×2×3×4×5 = 120.",
    tryAr: "اكتب دالة عودية fib(n) تعيد العدد رقم n في متتالية فيبوناتشي (1، 1، 2، 3، 5، 8…). لماذا تصبح بطيئة جداً عند n=40؟",
    tryEn: "Write a recursive fib(n) returning the nth Fibonacci number (1, 1, 2, 3, 5, 8…). Why does it become very slow at n=40?",
    qAr: "ما «حالة الأساس» في الدالة العودية؟", qEn: "What is the 'base case' in a recursive function?",
    optionsAr: ["أول سطر في الدالة", "الحالة البسيطة التي تتوقف عندها العودية ولا تستدعي نفسها", "اسم الدالة", "آخر قيمة تُطبع"],
    optionsEn: ["The first line of the function", "The simple case where recursion stops and doesn't call itself", "The function's name", "The last printed value"],
    answer: 1,
  },
  {
    id: "bigo", level: 3, icon: Zap,
    titleAr: "كفاءة الخوارزميات وBig O", titleEn: "Algorithm efficiency and Big O",
    bodyAr: [
      "نفس المشكلة قد تُحل في ثانية أو في سنة حسب الخوارزمية! رمز Big O يصف كيف ينمو وقت التنفيذ مع نمو حجم البيانات: O(1) ثابت، O(n) خطي، O(n²) تربيعي، O(log n) لوغاريتمي سريع جداً.",
      "مثال عملي: البحث عن اسم في قائمة غير مرتبة O(n) — نفحص كل عنصر. أما في قائمة مرتبة فالبحث الثنائي O(log n): مليون عنصر يحتاج 20 خطوة فقط بدل مليون. اختيار الخوارزمية الصحيحة أهم من سرعة الجهاز.",
    ],
    bodyEn: [
      "The same problem can be solved in a second or in a year depending on the algorithm! Big O notation describes how runtime grows as data grows: O(1) constant, O(n) linear, O(n²) quadratic, O(log n) logarithmic — extremely fast.",
      "A practical example: searching for a name in an unsorted list is O(n) — we check every element. In a sorted list, binary search is O(log n): a million elements need only 20 steps instead of a million. Choosing the right algorithm matters more than machine speed.",
    ],
    code: `def has_number(nums, target):
    for n in nums:
        if n == target:
            return True
    return False

big = list(range(1000000))
print(has_number(big, 999999))`,
    codeNoteAr: "في أسوأ حالة تفحص الدالة مليون عنصر — كفاءتها O(n). قارنها ذهنياً بالبحث الثنائي في الدرس القادم على نفس القائمة المرتبة.",
    codeNoteEn: "In the worst case this function checks a million elements — its efficiency is O(n). Compare it mentally with binary search in the next lesson on the same sorted list.",
    tryAr: "حلقة داخل حلقة على قائمة طولها n: ما كفاءتها بـ Big O؟ ولو ضاعفنا البيانات، كم مرة يزيد وقتها؟",
    tryEn: "A loop inside a loop over a list of length n: what is its Big O? And if the data doubles, how many times slower does it get?",
    qAr: "أي كفاءة هي الأسرع مع بيانات ضخمة؟", qEn: "Which efficiency is fastest with huge data?",
    optionsAr: ["O(n²)", "O(n)", "O(log n)", "كلها متساوية"],
    optionsEn: ["O(n²)", "O(n)", "O(log n)", "All equal"],
    answer: 2,
  },
  {
    id: "regex", level: 3, icon: Search,
    titleAr: "التعبيرات النمطية (Regex)", titleEn: "Regular expressions (Regex)",
    bodyAr: [
      "التعبير النمطي نمط نصي يصف شكلاً نبحث عنه: \\d تعني رقماً، + تعني «واحد أو أكثر»، و^ و$ لبداية النص ونهايته. بها نتحقق من صيغة الإيميل ورقم الهاتف، ونستخرج كل الأرقام من نص طويل بسطر واحد.",
      "القوة تأتي مع خطر الغموض: نمط مكتوب بعجلة قد يطابق ما لا تريد. اختبر نمطك دائماً على أمثلة صحيحة وخاطئة، وابدأ بأبسط نمط يؤدي المهمة.",
    ],
    bodyEn: [
      "A regular expression is a text pattern describing a shape we search for: \\d means a digit, + means 'one or more', and ^ and $ mark the start and end of the text. With them we validate email and phone formats, and extract every number from a long text in one line.",
      "Power comes with the risk of ambiguity: a hastily written pattern may match what you don't want. Always test your pattern on valid and invalid examples, and start with the simplest pattern that does the job.",
    ],
    code: `import re
text = "درجاتي: 90 في الرياضيات و85 في العلوم و77 في العربي"
print(re.findall(r"\\d+", text))
phone = "01012345678"
print(bool(re.fullmatch(r"01\\d{9}", phone)))`,
    codeNoteAr: "findall استخرجت كل الأرقام من النص دفعة واحدة، وfullmatch تأكد أن الرقم كله يطابق صيغة الهاتف المصري (يبدأ بـ01 وطوله 11 رقماً).",
    codeNoteEn: "findall extracted every number from the text at once, and fullmatch verified the whole number matches the Egyptian phone format (starts with 01, 11 digits long).",
    tryAr: "اكتب نمطاً يتحقق أن كلمة المرور 8 أحرف على الأقل وتحتوي رقماً واحداً على الأقل. (تلميح: ابحث عن lookahead أو افحص بشرطين منفصلين أولاً).",
    tryEn: "Write a pattern that checks a password is at least 8 characters and contains at least one digit. (Hint: look up lookahead, or check with two separate conditions first.)",
    qAr: "في التعبيرات النمطية، ماذا يعني الرمز \\d ؟", qEn: "In regular expressions, what does \\d mean?",
    optionsAr: ["حرف كبير", "أي رقم من 0 إلى 9", "مسافة", "نهاية السطر"],
    optionsEn: ["An uppercase letter", "Any digit from 0 to 9", "A space", "End of line"],
    answer: 1,
  },
  {
    id: "jsonapi", level: 3, icon: Globe,
    titleAr: "JSON وتبادل البيانات والواجهات (API)", titleEn: "JSON, data exchange and APIs",
    bodyAr: [
      "JSON صيغة نصية خفيفة لتبادل البيانات بين البرامج — قواميس وقوائم وقيم بسيطة بشكل يقرأه أي نظام. كل تطبيق طقس أو خرائط أو درجات يتبادل بياناته بـ JSON.",
      "وAPI هي «نافذة خدمة» منظمة: برنامجك يرسل طلباً (request) بعنوان محدد، والخادم يرد (response) ببيانات JSON. مكتبة requests في بايثون تفعل ذلك في أسطر: get لجلب البيانات وpost لإرسالها — مع احترام حدود الاستخدام ومفاتيح الوصول.",
    ],
    bodyEn: [
      "JSON is a light text format for exchanging data between programs — dictionaries, lists and simple values in a shape any system can read. Every weather, maps or grades app exchanges its data as JSON.",
      "An API is an organised 'service window': your program sends a request to a specific address, and the server replies with a response containing JSON data. Python's requests library does this in a few lines: get to fetch data and post to send it — while respecting usage limits and access keys.",
    ],
    code: `import json
data = '{"name": "مريم", "scores": [95, 88, 91]}'
student = json.loads(data)
print(student["name"])
print(sum(student["scores"]) / len(student["scores"]))
text = json.dumps(student, ensure_ascii=False)
print(text)`,
    codeNoteAr: "loads حوّل النص إلى قاموس بايثون حقيقي حسبنا منه المتوسط، وdumps أعاد تحويل القاموس إلى نص JSON — ذهاباً وإياباً بلا فقدان.",
    codeNoteEn: "loads turned the text into a real Python dictionary from which we computed the average, and dumps converted the dictionary back into JSON text — a lossless round trip.",
    tryAr: "تخيل API لطقس مدينتك: ما البيانات التي تتوقعها في الرد JSON؟ صمّم شكل الرد كقاموس على ورقة.",
    tryEn: "Imagine a weather API for your city: what data do you expect in the JSON response? Design the response shape as a dictionary on paper.",
    qAr: "ما وظيفة واجهة API باختصار؟", qEn: "What does an API do, in short?",
    optionsAr: ["ترسم واجهات الألعاب", "تتيح للبرامج طلب بيانات وخدمات من برامج أخرى بشكل منظم", "تترجم الكود", "تخزن الصور"],
    optionsEn: ["Draws game interfaces", "Lets programs request data and services from other programs in an organised way", "Translates code", "Stores images"],
    answer: 1,
  },
  // ---------- المستوى الرابع: محترف ----------
  {
    id: "datastructures", level: 4, icon: Database,
    titleAr: "هياكل البيانات: المكدس والطابور", titleEn: "Data structures: stack and queue",
    bodyAr: [
      "المكدس (stack) يعمل بمبدأ «الأخير يدخل، الأول يخرج» (LIFO): مثل رصة أطباق — وزر التراجع (Undo) في كل برنامج مكدس فعلياً. الطابور (queue) عكسه: «الأول يدخل، الأول يخرج» (FIFO) مثل طابور الخبز، وتستخدمه الطابعات وأنظمة الحجوزات.",
      "اختيار الهيكل الصحيح يختصر الكود ويمنع أخطاء منطقية: في بايثون، قائمة بـ append وpop مكدس جاهز، وللطابور الفعّال نستخدم deque من مكتبة collections لأن حذف أول عنصر من القائمة بطيء.",
    ],
    bodyEn: [
      "A stack works on 'last in, first out' (LIFO): like a pile of plates — and the Undo button in every program is literally a stack. A queue is the opposite: 'first in, first out' (FIFO) like a bakery line, used by printers and booking systems.",
      "Choosing the right structure shortens code and prevents logic errors: in Python, a list with append and pop is a ready stack, and for an efficient queue we use deque from the collections library, because removing a list's first element is slow.",
    ],
    code: `from collections import deque
history = []
history.append("فتح الدرس")
history.append("حل السؤال")
print("تراجع عن:", history.pop())

line = deque(["أحمد", "سارة"])
line.append("خالد")
print("الدور على:", line.popleft())`,
    codeNoteAr: "pop أزال آخر إجراء أضفناه (سلوك التراجع)، وpopleft خدم أول واقف في الطابور — هيكلان مختلفان لموقفين مختلفين.",
    codeNoteEn: "pop removed the last action we added (undo behaviour), and popleft served the first person in line — two different structures for two different situations.",
    tryAr: "أزرار «الأمام» و«الخلف» في المتصفح: أيّ الهيكلين يفسّر سلوك زر الخلف؟ وكيف تفسّر سير خدمة العملاء بالترتيب؟",
    tryEn: "The browser's back and forward buttons: which structure explains the back button's behaviour? And how do you explain serving customers in order?",
    qAr: "مبدأ عمل الطابور (queue) هو…", qEn: "A queue works on the principle of…",
    optionsAr: ["الأخير يدخل، الأول يخرج", "الأول يدخل، الأول يخرج", "الأكبر يخرج أولاً", "خروج عشوائي"],
    optionsEn: ["Last in, first out", "First in, first out", "Largest exits first", "Random exit"],
    answer: 1,
  },
  {
    id: "searchsort", level: 4, icon: Search,
    titleAr: "البحث الثنائي والفرز", titleEn: "Binary search and sorting",
    bodyAr: [
      "البحث الثنائي: في قائمة مرتبة، افحص المنتصف — لو الهدف أكبر اذهب للنصف الأيمن، لو أصغر فللأيسر، وكرر. كل خطوة ترمي نصف البيانات، فمليون عنصر يُبحث في 20 خطوة فقط (O(log n)). شرطه الوحيد: البيانات مرتبة مسبقاً.",
      "الفرز نفسه له خوارزميات: فرز الفقاعات بسيط وبطيء O(n²)، بينما الفرز المدمج (merge sort) يقسّم ويدمج بـ O(n log n). عملياً ستستخدم sorted الجاهزة، لكن فهم ما تحتها يجعلك تختار صح عند ضخامة البيانات.",
    ],
    bodyEn: [
      "Binary search: in a sorted list, check the middle — if the target is larger go to the right half, if smaller go left, and repeat. Each step discards half the data, so a million elements are searched in just 20 steps (O(log n)). Its only condition: the data must be sorted first.",
      "Sorting itself has algorithms: bubble sort is simple and slow at O(n²), while merge sort divides and merges at O(n log n). In practice you'll use the built-in sorted, but understanding what's underneath makes you choose correctly at large scales.",
    ],
    code: `def binary_search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

print(binary_search([3, 7, 12, 19, 25, 31], 19))`,
    codeNoteAr: "الدالة أعادت 3 (فهرس العدد 19) بعد خطوتين فقط: فحصت المنتصف 12، ثم انتقلت للنصف الأيمن فوجدته.",
    codeNoteEn: "The function returned 3 (the index of 19) after just two steps: it checked the middle 12, then moved to the right half and found it.",
    tryAr: "لماذا يفشل البحث الثنائي على قائمة غير مرتبة رغم أن الكود نفسه «يعمل» بلا خطأ؟ جرّب ذهنياً على [25, 3, 19, 7] بهدف 7.",
    tryEn: "Why does binary search fail on an unsorted list even though the same code 'runs' without error? Trace it mentally on [25, 3, 19, 7] with target 7.",
    qAr: "ما الشرط الأساسي لاستخدام البحث الثنائي؟", qEn: "What is the essential condition for using binary search?",
    optionsAr: ["القائمة قصيرة", "البيانات مرتبة مسبقاً", "الأرقام زوجية", "وجود مكتبة خارجية"],
    optionsEn: ["The list is short", "The data is already sorted", "The numbers are even", "An external library exists"],
    answer: 1,
  },
  {
    id: "testing", level: 4, icon: TestTube,
    titleAr: "اختبار الكود كالمحترفين", titleEn: "Testing code like a professional",
    bodyAr: [
      "الاختبار الآلي كود صغير يتحقق أن كودك يعمل كما تتوقع — ويعيد التحقق بعد كل تعديل، فلا ينهار ما كان يعمل. مكتبة unittest تأتي مع بايثون، وassertEqual تقارن الناتج الفعلي بالمتوقع.",
      "فكّر كمحترف: اختبر الحالات العادية، وحالات الحواف (صفر، قائمة فارغة، أكبر قيمة)، والحالات الخاطئة (مدخلات فاسدة). قاعدة عملية: كل خطأ اكتشفته يدوياً مرة، اكتب له اختباراً حتى لا يعود أبداً.",
    ],
    bodyEn: [
      "Automated testing is small code that verifies your code works as expected — and re-verifies after every change, so what worked never silently breaks. The unittest library ships with Python, and assertEqual compares the actual result with the expected one.",
      "Think like a professional: test normal cases, edge cases (zero, an empty list, the maximum value), and wrong cases (corrupt input). A practical rule: every bug you once found manually gets a test, so it never returns.",
    ],
    code: `import unittest
def average(nums):
    return sum(nums) / len(nums)

class TestAverage(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(average([10, 20, 30]), 20)
    def test_one(self):
        self.assertEqual(average([7]), 7)

unittest.main(argv=[""], exit=False)`,
    codeNoteAr: "اختباران يتحققان من المتوسط تلقائياً في كل تشغيل. لاحظ أن average([]) سيفشل بقسمة على صفر — حالة حافة تستحق اختباراً وقراراً: هل نعيد 0 أم نرفع خطأ واضحاً؟",
    codeNoteEn: "Two tests verify the average automatically on every run. Note that average([]) would fail with division by zero — an edge case that deserves a test and a decision: return 0, or raise a clear error?",
    tryAr: "اكتب ثلاثة اختبارات لدالة is_even: رقم زوجي، رقم فردي، وصفر. ما النتيجة الصحيحة المتوقعة لكل حالة؟",
    tryEn: "Write three tests for an is_even function: an even number, an odd number, and zero. What is the correct expected result for each?",
    qAr: "ما أهم فائدة للاختبارات الآلية عند تعديل الكود لاحقاً؟", qEn: "What is the biggest benefit of automated tests when changing code later?",
    optionsAr: ["تجعل الكود أطول", "تكشف فوراً أي سلوك كان يعمل وانكسر بالتعديل", "تلغي الحاجة لقراءة الكود", "تسرّع تشغيل البرنامج"],
    optionsEn: ["They make code longer", "They immediately reveal any behaviour that worked and broke with the change", "They remove the need to read code", "They speed up the program"],
    answer: 1,
  },
  {
    id: "git", level: 4, icon: GitBranch,
    titleAr: "Git: التحكم في الإصدارات", titleEn: "Git: version control",
    bodyAr: [
      "Git يسجل تاريخ مشروعك كاملاً: كل تعديل محفوظ بلقطة (commit) لها رسالة تشرحها، فتستطيع الرجوع لأي نقطة، ومعرفة من غيّر ماذا ولماذا، والعمل مع فريق دون أن يمسح أحدكم عمل الآخر.",
      "التدفق اليومي: git add لتجهيز التعديلات، git commit لحفظها، git push لرفعها إلى GitHub. والفروع (branches) نسخ موازية آمنة لتجربة ميزة جديدة دون لمس النسخة المستقرة، ثم تدمجها (merge) عند نجاحها.",
    ],
    bodyEn: [
      "Git records your project's entire history: every change is saved as a snapshot (commit) with a message explaining it, so you can return to any point, know who changed what and why, and work with a team without anyone erasing another's work.",
      "The daily flow: git add to stage changes, git commit to save them, git push to upload them to GitHub. Branches are safe parallel copies for trying a new feature without touching the stable version, then you merge them when they succeed.",
    ],
    code: `git init
git add .
git commit -m "النسخة الأولى من المشروع"
git branch feature-quiz
git switch feature-quiz
git add .
git commit -m "إضافة اختبار جديد"
git switch main
git merge feature-quiz
git push`,
    codeNoteAr: "بنينا فرعاً للميزة الجديدة، عملنا عليه بأمان، ثم دمجناه في الفرع الرئيسي ورفعنا النتيجة — هذا هو إيقاع العمل الاحترافي اليومي.",
    codeNoteEn: "We built a branch for the new feature, worked on it safely, then merged it into the main branch and pushed the result — this is the daily rhythm of professional work.",
    tryAr: "اكتب رسائل commit جيدة لثلاثة تعديلات: إصلاح خطأ في تسجيل الدخول، إضافة الوضع الليلي، تحسين سرعة التحميل. ما الفرق بينها وبين رسالة «تعديلات»؟",
    tryEn: "Write good commit messages for three changes: fixing a login bug, adding dark mode, and improving load speed. How do they differ from a message like 'changes'?",
    qAr: "ما فائدة الفروع (branches) في Git؟", qEn: "What are Git branches for?",
    optionsAr: ["تكبير حجم المشروع", "تجربة وتطوير ميزات بأمان بمعزل عن النسخة المستقرة ثم دمجها", "حذف التاريخ القديم", "ترجمة الكود"],
    optionsEn: ["Enlarging the project", "Trying and developing features safely away from the stable version, then merging them", "Deleting old history", "Translating code"],
    answer: 1,
  },
  {
    id: "sql", level: 4, icon: Database,
    titleAr: "قواعد البيانات ولغة SQL", titleEn: "Databases and SQL",
    bodyAr: [
      "عندما تكبر البيانات (آلاف الطلاب ودرجاتهم) تصبح الملفات النصية بطيئة وفوضوية. قاعدة البيانات تخزنها في جداول منظمة بصفوف وأعمدة، وتجيب عن أسئلة معقدة في أجزاء من الثانية بلغة SQL.",
      "الأوامر الأساسية: SELECT للقراءة مع WHERE للتصفية وORDER BY للترتيب، وINSERT للإضافة، وUPDATE للتعديل، وDELETE للحذف. وكل جدول له مفتاح أساسي (id) يميز كل صف — وبايثون تتكلم مع قواعد البيانات بمكتبة sqlite3 المدمجة.",
    ],
    bodyEn: [
      "When data grows (thousands of students and their scores), text files become slow and messy. A database stores it in organised tables of rows and columns, and answers complex questions in fractions of a second using the SQL language.",
      "The core commands: SELECT to read, with WHERE to filter and ORDER BY to sort; INSERT to add; UPDATE to modify; DELETE to remove. Every table has a primary key (id) distinguishing each row — and Python talks to databases through the built-in sqlite3 library.",
    ],
    code: `-- جلب الطلاب المتفوقين مرتبين من الأعلى
SELECT name, score
FROM students
WHERE score >= 90
ORDER BY score DESC;

-- إضافة طالب جديد
INSERT INTO students (name, score)
VALUES ('حبيبة', 97);`,
    codeNoteAr: "استعلام واحد جلب المتفوقين فقط ومرتبين — تخيّل كتابة هذا بقراءة ملف نصي سطراً سطراً! (الكود SQL وليس بايثون هذه المرة).",
    codeNoteEn: "One query fetched only the top students, sorted — imagine writing that by reading a text file line by line! (This code is SQL, not Python, this time.)",
    tryAr: "اكتب استعلاماً يجلب أسماء الطلاب الذين درجتهم بين 50 و75 مرتبين أبجدياً بالاسم.",
    tryEn: "Write a query that fetches the names of students scoring between 50 and 75, ordered alphabetically by name.",
    qAr: "ما دور عبارة WHERE في استعلام SELECT؟", qEn: "What does the WHERE clause do in a SELECT query?",
    optionsAr: ["ترتب النتائج", "تصفّي الصفوف بشرط محدد", "تحذف الجدول", "تنشئ جدولاً جديداً"],
    optionsEn: ["Sorts the results", "Filters rows by a given condition", "Deletes the table", "Creates a new table"],
    answer: 1,
  },
  {
    id: "web", level: 4, icon: Globe,
    titleAr: "كيف تعمل المواقع؟ HTML وCSS وJavaScript", titleEn: "How websites work: HTML, CSS, JavaScript",
    bodyAr: [
      "كل موقع تزوره مبني من ثلاث طبقات: HTML الهيكل (عناوين وفقرات وأزرار)، وCSS المظهر (ألوان وخطوط وترتيب)، وJavaScript السلوك (ما يحدث عند الضغط والكتابة). المتصفح يحمّل الملفات من خادم ويعرضها لك.",
      "بايثون التي تعلمتها تعمل في الخادم (الواجهة الخلفية): تستقبل الطلبات، تقرأ قواعد البيانات، وترسل الصفحات والبيانات. فهم الطبقات الثلاث + لغة خادم = صورة المطور الشامل (Full-Stack) كاملة.",
    ],
    bodyEn: [
      "Every website you visit is built from three layers: HTML is the structure (headings, paragraphs, buttons), CSS is the appearance (colours, fonts, layout), and JavaScript is the behaviour (what happens on clicks and typing). The browser loads the files from a server and renders them for you.",
      "The Python you learned runs on the server (the back end): it receives requests, reads databases, and sends pages and data. Understanding the three layers plus a server language completes the full-stack developer picture.",
    ],
    code: `<!-- HTML: الهيكل -->
<h1>نتيجتي</h1>
<p id="msg">اضغط الزر لعرض الدرجة</p>
<button onclick="show()">عرض</button>

<!-- JavaScript: السلوك -->
function show() {
  document.getElementById("msg").textContent = "درجتك: 95 من 100 🎉";
}`,
    codeNoteAr: "زر HTML، وعند ضغطه تعمل دالة JavaScript فتغيّر نص الفقرة — سلوك حقيقي في المتصفح بلا أي خادم. جرّبه في أي محرر ويب.",
    codeNoteEn: "An HTML button; when clicked, a JavaScript function runs and changes the paragraph's text — real browser behaviour with no server at all. Try it in any web editor.",
    tryAr: "صف أي موقع تستخدمه يومياً بالطبقات الثلاث: ما هيكله (HTML)؟ ما مظهره (CSS)؟ ما سلوكياته (JavaScript)؟",
    tryEn: "Describe a website you use daily in the three layers: what is its structure (HTML)? Its appearance (CSS)? Its behaviours (JavaScript)?",
    qAr: "أي طبقة مسؤولة عن ألوان الموقع وخطوطه؟", qEn: "Which layer is responsible for a website's colours and fonts?",
    optionsAr: ["HTML", "CSS", "JavaScript", "SQL"],
    optionsEn: ["HTML", "CSS", "JavaScript", "SQL"],
    answer: 1,
  },
  {
    id: "cleancode", level: 4, icon: ShieldCheck,
    titleAr: "الكود النظيف وعادات المحترفين", titleEn: "Clean code and professional habits",
    bodyAr: [
      "الكود يُقرأ عشرات المرات أكثر مما يُكتب، فاكتبه لقارئ بشري: أسماء معبرة (total_price لا tp)، دوال قصيرة تفعل شيئاً واحداً، تعليقات تشرح «لماذا» لا «ماذا»، وتنسيق ثابت. قاعدة ذهبية: اترك الكود أنظف مما وجدته.",
      "عادات المحترف: قسّم المشكلة قبل الكتابة، اختبر مبكراً وباستمرار، راجع كودك وكود غيرك بعين ناقدة محترمة، ولا تنسخ حلاً لا تفهمه — فالنسخ الأعمى دينٌ تقني ستدفعه لاحقاً بفوائد.",
    ],
    bodyEn: [
      "Code is read dozens of times more than it is written, so write it for a human reader: expressive names (total_price, not tp), short functions that do one thing, comments explaining 'why' not 'what', and consistent formatting. A golden rule: leave the code cleaner than you found it.",
      "Professional habits: break the problem down before writing, test early and often, review your code and others' with a critical but respectful eye, and never copy a solution you don't understand — blind copying is technical debt you'll repay with interest.",
    ],
    code: `# كود مربك
def f(a, b):
    return a - a * b / 100

# كود نظيف
def price_after_discount(price, discount_percent):
    discount = price * discount_percent / 100
    return price - discount

print(price_after_discount(200, 25))`,
    codeNoteAr: "الدالتان تعطيان نفس الناتج (150)، لكن الثانية يفهمها أي قارئ في ثوانٍ دون شرح — هذا هو الفرق بين كود «يعمل» وكود احترافي.",
    codeNoteEn: "Both functions give the same result (150), but the second is understood by any reader in seconds without explanation — that is the difference between code that 'works' and professional code.",
    tryAr: "أعد تسمية هذه المتغيرات بأسماء معبرة: d، tmp2، flag، data_list — في سياق برنامج إدارة مكتبة.",
    tryEn: "Rename these variables expressively — d, tmp2, flag, data_list — in the context of a library management program.",
    qAr: "التعليق الجيد في الكود يشرح غالباً…", qEn: "A good code comment usually explains…",
    optionsAr: ["ما يفعله السطر حرفياً", "لماذا كُتب الكود بهذه الطريقة", "اسم المبرمج فقط", "تاريخ كتابة كل سطر"],
    optionsEn: ["What the line literally does", "Why the code was written this way", "Only the programmer's name", "The date of every line"],
    answer: 1,
  },
  {
    id: "finalproject", level: 4, icon: Trophy,
    titleAr: "مشروع التخرج: مدير مهام ذكي", titleEn: "Capstone project: a smart task manager",
    bodyAr: [
      "وقت التجميع الكامل: مدير مهام يضيف المهام ويعرضها ويعلّم المنتهية ويحفظها في ملف JSON. لاحظ القطع من كل المستويات: فئة Task، قاموس وقوائم، حلقات وشروط، ملفات، معالجة أخطاء، ودوال قصيرة نظيفة — مشروع واحد يلخص رحلتك كلها.",
      "بعد بنائه، تحدَّ نفسك كمحترف: أضف اختبارات آلية لأهم دواله، وارفعه على Git برسائل commit واضحة، واكتب ملف README يشرح التشغيل. هذه الثلاثية (مشروع + اختبارات + Git) هي نواة ملف أعمال أي مبرمج.",
    ],
    bodyEn: [
      "Time for the full assembly: a task manager that adds tasks, lists them, marks them done, and saves them to a JSON file. Notice the pieces from every level: a Task class, dictionaries and lists, loops and conditions, files, error handling, and short clean functions — one project summarising your whole journey.",
      "After building it, challenge yourself like a professional: add automated tests for its key functions, push it to Git with clear commit messages, and write a README explaining how to run it. This trio (project + tests + Git) is the core of any programmer's portfolio.",
    ],
    code: `import json
class Task:
    def __init__(self, title):
        self.title = title
        self.done = False
    def to_dict(self):
        return {"title": self.title, "done": self.done}

tasks = [Task("مراجعة درس الكسور"), Task("حل 10 مسائل")]
tasks[0].done = True
data = [t.to_dict() for t in tasks]
with open("tasks.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
for t in tasks:
    print("✓" if t.done else "○", t.title)`,
    codeNoteAr: "فئة للمهام، اختصار قائمة لتحويلها لقواميس، وحفظ JSON — ثلاث مهارات من ثلاثة مستويات في برنامج واحد يعمل فعلاً.",
    codeNoteEn: "A class for tasks, a comprehension to convert them to dictionaries, and JSON saving — three skills from three levels in one program that actually works.",
    tryAr: "خطط على ورقة لميزة «أولويات المهام» (عالية/متوسطة/منخفضة): ما الحقول الجديدة؟ وأي الدوال تتغير؟ وكيف تُرتب القائمة؟",
    tryEn: "Plan a 'task priorities' feature on paper (high/medium/low): what new fields? Which functions change? How is the list sorted?",
    qAr: "ما الثلاثية التي تكوّن نواة ملف أعمال المبرمج؟", qEn: "What trio forms the core of a programmer's portfolio?",
    optionsAr: ["صور وشهادات وشعارات", "مشروع حقيقي + اختبارات آلية + Git وREADME واضح", "عدد اللغات المحفوظة", "سرعة الكتابة على لوحة المفاتيح"],
    optionsEn: ["Photos, certificates and logos", "A real project + automated tests + Git with a clear README", "The number of memorised languages", "Typing speed"],
    answer: 1,
  },
];

const LEVELS: { id: 1 | 2 | 3 | 4; ar: string; en: string }[] = [
  { id: 1, ar: "المبتدئ", en: "Beginner" },
  { id: 2, ar: "المتوسط", en: "Intermediate" },
  { id: 3, ar: "المتقدم", en: "Advanced" },
  { id: 4, ar: "المحترف", en: "Professional" },
];
const lessonLevel = (l: Lesson): 1 | 2 | 3 | 4 => l.level ?? 1;

const DONE_KEY = "emtehanak.coding.done";
function loadDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

export function CodingScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState<string[]>(loadDone);
  const [levelFilter, setLevelFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const cur = lesson;

  const pick = (i: number) => {
    setPicked(i);
    if (cur && i === cur.answer && !done.includes(cur.id)) {
      const next = [...done, cur.id];
      setDone(next);
      try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    }
  };
  const open = (l: Lesson) => { setLesson(l); setPicked(null); };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => (cur ? setLesson(null) : onClose())}
          aria-label={cur ? L(lang, "كل الدروس", "All lessons") : t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Code2 className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{cur ? L(lang, cur.titleAr, cur.titleEn) : L(lang, "تعلّم البرمجة", "Learn Programming")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!cur && (
        <>
          <p className="mb-3 text-sm leading-relaxed text-dim">
            {L(lang, `مسار برمجة كامل من ${LESSONS.length} درساً مرتباً في أربعة مستويات: المبتدئ، المتوسط، المتقدم، والمحترف — بكود فعلي تقرأه وتفهمه، وتمرين وسؤال سريع في نهاية كل درس. امشِ بالترتيب مستوى بعد مستوى، أو صفِّ الدروس بمستوى معين من الأزرار تحت.`,
              `A complete programming track of ${LESSONS.length} ordered lessons across four levels — Beginner, Intermediate, Advanced and Professional — with real code you read and understand, plus an exercise and a quick question at the end of each lesson. Go in order, level by level, or filter by a level using the buttons below.`)}
          </p>
          <p className="mb-4 flex items-center gap-2 rounded-2xl bg-accentsoft px-4 py-3 text-sm font-bold text-ink" role="status">
            <Trophy className="h-4.5 w-4.5 shrink-0 text-accent" />
            {L(lang, `أكملت ${done.length} من ${LESSONS.length} دروس`, `You finished ${done.length} of ${LESSONS.length} lessons`)}
          </p>
          <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={L(lang, "تصفية الدروس حسب المستوى", "Filter lessons by level")}>
            <button type="button" onClick={() => setLevelFilter(0)} aria-pressed={levelFilter === 0}
              className="rounded-full border px-3.5 py-1.5 text-xs font-bold"
              style={levelFilter === 0
                ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              {L(lang, "كل المستويات", "All levels")}
            </button>
            {LEVELS.map((lv) => {
              const count = LESSONS.filter((x) => lessonLevel(x) === lv.id).length;
              const doneCount = LESSONS.filter((x) => lessonLevel(x) === lv.id && done.includes(x.id)).length;
              const active = levelFilter === lv.id;
              return (
                <button key={lv.id} type="button" onClick={() => setLevelFilter(lv.id)} aria-pressed={active}
                  className="rounded-full border px-3.5 py-1.5 text-xs font-bold"
                  style={active
                    ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                    : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                  {L(lang, lv.ar, lv.en)} · {doneCount}/{count}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2.5">
            {LESSONS.filter((l) => levelFilter === 0 || lessonLevel(l) === levelFilter).map((l) => {
              const i = LESSONS.indexOf(l);
              const isDone = done.includes(l.id);
              const lv = LEVELS[lessonLevel(l) - 1];
              return (
                <button key={l.id} type="button" onClick={() => open(l)}
                  className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <l.icon className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-bold text-ink">
                      {L(lang, `الدرس ${i + 1}: ${l.titleAr}`, `Lesson ${i + 1}: ${l.titleEn}`)}
                    </span>
                    <span className="block truncate text-xs text-dim">{L(lang, l.bodyAr[0] ?? "", l.bodyEn[0] ?? "")}</span>
                    {lv && (
                      <span className="mt-1 inline-block rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold text-ink">
                        {L(lang, `المستوى ${lv.id}: ${lv.ar}`, `Level ${lv.id}: ${lv.en}`)}
                      </span>
                    )}
                  </span>
                  {isDone
                    ? <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--good)", color: "#fff" }}><Check className="h-4 w-4" /></span>
                    : <span className="shrink-0 text-xs font-bold text-dim">{L(lang, "ابدأ", "Start")}</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {cur && (
        <article className="pop-in">
          {(lang === "ar" ? cur.bodyAr : cur.bodyEn).map((para) => (
            <p key={para.slice(0, 24)} className="mb-3 text-[15px] leading-relaxed text-ink">{para}</p>
          ))}
          <div className="overflow-hidden rounded-2xl border border-line" style={{ background: "#101c17" }}>
            <p className="border-b border-white/10 px-3.5 py-2 text-[11px] font-bold tracking-wide text-white/60">
              {L(lang, "مثال بكود حقيقي (بايثون)", "A real code example (Python)")}
            </p>
            <pre dir="ltr" className="overflow-x-auto px-3.5 py-3 text-left font-mono text-[13px] leading-relaxed text-emerald-100">{cur.code}</pre>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-dim">{L(lang, cur.codeNoteAr, cur.codeNoteEn)}</p>
          <p className="mt-3 rounded-2xl bg-goldsoft px-4 py-3 text-sm leading-relaxed text-ink">
            <span className="font-display font-bold">{L(lang, "جرّب بنفسك: ", "Try it yourself: ")}</span>
            {L(lang, cur.tryAr, cur.tryEn)}
          </p>

          <h2 className="mb-2 mt-5 font-display text-base font-bold text-ink">{L(lang, "سؤال سريع", "Quick check")}</h2>
          <p className="mb-2 text-[15px] font-bold text-ink">{L(lang, cur.qAr, cur.qEn)}</p>
          <div className="grid grid-cols-1 gap-2">
            {(lang === "ar" ? cur.optionsAr : cur.optionsEn).map((opt, i) => {
              const isRight = picked !== null && i === cur.answer;
              const isWrong = picked === i && i !== cur.answer;
              return (
                <button key={opt} type="button" onClick={() => pick(i)}
                  className="flex min-h-11 items-center gap-2 rounded-xl border-2 px-3.5 text-start text-sm font-bold"
                  style={isRight
                    ? { borderColor: "var(--good)", background: "var(--good-soft)", color: "var(--good)" }
                    : isWrong
                      ? { borderColor: "var(--bad)", background: "var(--bad-soft)", color: "var(--bad)" }
                      : { borderColor: "var(--border)", color: "var(--ink)" }}>
                  <span className="flex-1">{opt}</span>
                  {isRight ? <Check className="h-4.5 w-4.5 shrink-0" /> : isWrong ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <p className="mt-2 text-sm font-bold" role="status" style={{ color: picked === cur.answer ? "var(--good)" : "var(--bad)" }}>
              {picked === cur.answer
                ? L(lang, "صح! أكملت هذا الدرس ✓ — ارجع وافتح الدرس اللي بعده", "Correct! Lesson complete ✓ — go back and open the next lesson")
                : L(lang, "مش صح — راجع الشرح وحاول تاني", "Not quite — re-read the explanation and try again")}
            </p>
          )}
        </article>
      )}
    </main>
  );
}
