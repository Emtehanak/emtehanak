// حقائق المنهج الحالي — النسخة المحلية (للعمل داخل المتصفح).
//
// The browser-side copy of the platform's current-curriculum facts,
// used by the LOCAL assistant (localAi.ts) and as grounding context for
// Gemini. The server edition keeps the same facts in the
// `curriculum_facts` table (admin-editable; migration 0026 seeds the
// sec3 story row) — this bundled copy is the shipped snapshot of that
// same knowledge, so the GitHub Pages edition (no platform server)
// answers from the same verified facts. The sec3 English-story text is
// the migration's verbatim fact; the sec1/sec2 story facts are composed
// from the platform's own curriculum-stories content (storiesData.ts),
// which is itself grounded in the banks' own labels.

export interface CurriculumFact {
  key: string;
  factAr: string;
  factEn: string;
  /** Comma-separated match keywords (either language), like the server rows. */
  keywords: string;
}

/** localStorage key holding the admin panel's edited facts in the
 *  GitHub Pages edition (the hosted edition keeps them in the
 *  server's curriculum_facts table). Written by the static backend's
 *  admin actions; read by the local assistant on this device. */
export const FACTS_OVERRIDE_KEY = "emtehanak.sb.facts.v1";

/** The facts the assistant must answer from RIGHT NOW on this
 *  device: the admin's edited list when one is stored, otherwise the
 *  bundled snapshot below. Mirrors the hosted edition, where the
 *  assistant loads the (admin-editable) table fresh on every call. */
export function getEffectiveFacts(): CurriculumFact[] {
  try {
    const raw = localStorage.getItem(FACTS_OVERRIDE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CurriculumFact[];
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (f) => f && typeof f.factAr === "string" && typeof f.factEn === "string",
        ).map((f) => ({
          key: typeof f.key === "string" ? f.key : "",
          factAr: f.factAr,
          factEn: f.factEn,
          keywords: typeof f.keywords === "string" ? f.keywords : "",
        }));
      }
    }
  } catch { /* storage unavailable — bundled facts stand */ }
  return CURRICULUM_FACTS;
}

export const CURRICULUM_FACTS: CurriculumFact[] = [
  {
    key: "sec3-english-story",
    factAr:
      "قصة اللغة الإنجليزية المقررة حاليًا على الصف الثالث الثانوي هي «The Count of Monte Cristo» (كونت مونت كريستو) للكاتب ألكسندر دوماس (Alexandre Dumas)، وبطلها إدمون دانتيس (Edmond Dantès)، البحّار الذي يُسجن ظلمًا في قلعة شاتو ديف ثم يهرب ويعود ثريًا باسم «الكونت» لينتقم ممن ظلموه. قصة «Great Expectations» لتشارلز ديكنز (وشخصية Pip) كانت القصة القديمة ولم تعد مقررة؛ لا تقدّمها أبدًا على أنها قصة الصف الثالث الثانوي الحالية، وإن سأل عنها الطالب وضّح أنها كانت مقررة قديمًا وأن المقررة الآن هي The Count of Monte Cristo.",
    factEn:
      "The English story currently prescribed for the 3rd secondary grade is \"The Count of Monte Cristo\" by Alexandre Dumas, whose hero is Edmond Dantès, the sailor unjustly imprisoned in the Château d'If who escapes and returns wealthy as \"the Count\" to take revenge on those who wronged him. \"Great Expectations\" by Charles Dickens (with Pip) was the OLD story and is no longer prescribed; never present it as the current 3rd-secondary story, and if a student asks about it, clarify it was the previous one and the current story is The Count of Monte Cristo.",
    keywords:
      "قصة الإنجليزية,قصة الانجليزية,قصة الإنجليزي,قصة الانجليزي,english story,monte cristo,great expectations,قصة الصف الثالث الثانوي,قصة ثالثة ثانوي,قصة تالتة ثانوي",
  },
  {
    key: "sec2-english-story",
    factAr:
      "قصة اللغة الإنجليزية المقررة على الصف الثاني الثانوي هي «Around the World in Eighty Days» (حول العالم في ثمانين يومًا) للكاتب جول فيرن (Jules Verne)، وبطلها فيلياس فوج (Phileas Fogg)، الرجل الإنجليزي الهادئ الدقيق الذي يراهن أصدقاءه في نادي الإصلاح بمبلغ 20,000 جنيه أنه يستطيع السفر حول العالم في ثمانين يومًا فقط، ويسافر مع خادمه الفرنسي باسبارتو (Passepartout) بينما يتبعه المحقق فيكس (Fix) ظنًّا منه أنه سارق بنك إنجلترا.",
    factEn:
      "The English story prescribed for the 2nd secondary grade is \"Around the World in Eighty Days\" by Jules Verne, whose hero is Phileas Fogg, the calm, exact English gentleman who bets his friends at the Reform Club £20,000 that he can travel around the world in just eighty days. He travels with his French servant Passepartout while Detective Fix follows him, believing he robbed the Bank of England.",
    keywords:
      "قصة الإنجليزية,قصة الانجليزية,english story,around the world,eighty days,phileas fogg,جول فيرن,قصة الصف الثاني الثانوي,قصة ثانية ثانوي,قصة تانية ثانوي",
  },
  {
    key: "sec1-english-story",
    factAr:
      "قصة اللغة الإنجليزية المقررة على الصف الأول الثانوي هي «The Old Man and the Sea» (الشيخ والبحر) للكاتب إرنست همنغواي (Ernest Hemingway)، وبطلها سانتياجو (Santiago)، الصياد الكوبي العجوز الذي مرّت به 84 يومًا دون أن يصطاد سمكة واحدة، وفي اليوم الخامس والثمانين يبحر وحده ويصارع سمكة مارلين عملاقة ثلاثة أيام، ويساعده ويؤمن به الصبي مانولين (Manolin). رسالة القصة: قد يُدمَّر الإنسان لكنه لا يُهزَم.",
    factEn:
      "The English story prescribed for the 1st secondary grade is \"The Old Man and the Sea\" by Ernest Hemingway, whose hero is Santiago, the old Cuban fisherman who went eighty-four days without catching a fish, then sailed out alone on the eighty-fifth day and fought a giant marlin for three days; the boy Manolin believes in him and cares for him. Its message: a man can be destroyed but not defeated.",
    keywords:
      "قصة الإنجليزية,قصة الانجليزية,english story,old man and the sea,santiago,hemingway,الشيخ والبحر,قصة الصف الأول الثانوي,قصة أولى ثانوي,قصة اولى ثانوي",
  },
  {
    key: "national-education-grades",
    factAr:
      "مادة التربية الوطنية مقررة حاليًا على الصفين الثاني والثالث الثانوي فقط (عام)، وهي مادة نجاح ورسوب لا تُضاف درجاتها للمجموع الكلي. كتاب الصف الثاني الثانوي هو «المواطنة وحقوق الإنسان» وفصوله الأربعة: المواطنة (واجبات وحقوق)، حقوق الإنسان، المرأة المصرية (رحلة عمل وكفاح)، العمل التطوعي ومنظمات المجتمع المدني. وكتاب الصف الثالث الثانوي هو «المشاركة السياسية في المجتمع المصري» وفصوله الأربعة: القانون والدستور، الديمقراطية، الأحزاب السياسية، المشاركة السياسية؛ وامتحانها في الثانوية العامة من 25 درجة ودرجة النجاح 12.5 (50%). أما الصف الأول الثانوي (عام وبكالوريا) فلم تعد التربية الوطنية مقررة عليه من العام الدراسي 2025/2026 بقرار وزاري 234 لسنة 2025، وحلّت محلها مادة البرمجة والذكاء الاصطناعي ضمن مواد النجاح والرسوب؛ فلا تقل أبدًا إن التربية الوطنية مقررة على أولى ثانوي حاليًا، وإن سأل طالب عن كتاب «أنا المصري» وضّح أنه كان كتاب أولى ثانوي قديمًا قبل 2025/2026.",
    factEn:
      "National Education (التربية الوطنية) is currently prescribed for the 2nd and 3rd secondary grades only (general), as a pass/fail subject whose marks are NOT added to the total. The 2nd-secondary book is 'Citizenship and Human Rights' with four chapters: Citizenship (Duties and Rights), Human Rights, The Egyptian Woman (A Journey of Work and Struggle), and Voluntary Work and Civil Society Organisations. The 3rd-secondary book is 'Political Participation in Egyptian Society' with four chapters: Law and the Constitution, Democracy, Political Parties, and Political Participation; its Thanaweya Amma exam is out of 25 marks with a pass mark of 12.5 (50%). For the 1st secondary grade (general and baccalaureate) National Education is no longer prescribed from the 2025/2026 school year under ministerial decision 234 of 2025, replaced there by Programming & AI as a pass/fail subject; never say National Education is currently prescribed for 1st secondary, and if a student asks about the book 'I am Egyptian' (أنا المصري), clarify it was the old 1st-secondary book before 2025/2026.",
    keywords:
      "التربية الوطنية,تربية وطنية,المواطنة وحقوق الإنسان,المشاركة السياسية في المجتمع المصري,أنا المصري,national education,وطنية تانية ثانوي,وطنية تالتة ثانوي,وطنية أولى ثانوي",
  },
];
