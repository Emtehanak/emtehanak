// قصص المنهج التفاعلية — Interactive curriculum stories.
//
// The English story prescribed for each secondary grade, chapter by
// chapter, with the main characters, the key vocabulary of every
// chapter and a short comprehension quiz after it. Which story belongs
// to which grade is grounded in the platform's own data, never guessed:
//   • sec1 — "The Old Man and the Sea": the sec1-english bank's own
//     unit labels name it ("textbook adaptation, chapters 1–12").
//   • sec2 — "Around the World in Eighty Days": named as the textbook
//     adaptation inside the sec2-english bank itself.
//   • sec3 — "The Count of Monte Cristo" by Alexandre Dumas, hero
//     Edmond Dantès: the platform's verified curriculum fact (the old
//     "Great Expectations" is NOT the current story and is never
//     presented as such anywhere in this feature).
// Chapter summaries are original study notes written for this feature
// from the novels' plots; no textbook text is reproduced.

export interface StoryVocab {
  word: string;
  meaningEn: string;
  meaningAr: string;
  example: string;
}

export interface StoryQuizQ {
  q: string;
  options: string[];
  answer: number;
  whyEn: string;
  whyAr: string;
}

export interface StoryChapter {
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  vocab: StoryVocab[];
  quiz: StoryQuizQ[];
}

export interface StoryCharacter {
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
}

export interface Story {
  id: string;
  grade: string;
  titleEn: string;
  titleAr: string;
  authorEn: string;
  authorAr: string;
  introEn: string;
  introAr: string;
  moralEn: string;
  moralAr: string;
  characters: StoryCharacter[];
  chapters: StoryChapter[];
}

export const STORIES: Story[] = [
  {
    id: "monte-cristo",
    grade: "sec3",
    titleEn: "The Count of Monte Cristo",
    titleAr: "كونت مونت كريستو",
    authorEn: "Alexandre Dumas",
    authorAr: "ألكسندر دوماس",
    introEn:
      "Edmond Dantès, a young sailor about to become a captain and marry the girl he loves, is betrayed by three jealous men and thrown into a island prison for fourteen years. He escapes, finds a huge treasure, and returns under a new name — the Count of Monte Cristo — to reward the kind and punish the men who destroyed his life.",
    introAr:
      "إدمون دانتيس بحّار شاب على وشك أن يصبح قبطانًا ويتزوج الفتاة التي يحبها، لكن ثلاثة رجال غيورين يخونونه فيُرمى في سجن على جزيرة لمدة أربعة عشر عامًا. يهرب، ويعثر على كنز ضخم، ويعود باسم جديد — كونت مونت كريستو — ليكافئ الطيبين ويعاقب الذين دمّروا حياته.",
    moralEn:
      "Revenge can destroy the innocent as well as the guilty; the novel's final wisdom is patience and hope: “Wait and hope.”",
    moralAr:
      "الانتقام قد يدمّر الأبرياء كما يدمّر المذنبين؛ وحكمة الرواية الأخيرة هي الصبر والأمل: «انتظر وتمسّك بالأمل».",
    characters: [
      { nameEn: "Edmond Dantès", nameAr: "إدمون دانتيس", roleEn: "The hero: a young sailor who becomes the Count of Monte Cristo.", roleAr: "البطل: بحّار شاب يصبح كونت مونت كريستو." },
      { nameEn: "Mercédès", nameAr: "مرسيدس", roleEn: "Edmond's fiancée, who later marries Fernand while believing Edmond is lost forever.", roleAr: "خطيبة إدمون، تتزوج فرنان لاحقًا وهي تظن أن إدمون ضاع للأبد." },
      { nameEn: "Fernand Mondego", nameAr: "فرنان مونديجو", roleEn: "A fisherman who loves Mercédès, betrays Edmond, and rises to become Count de Morcerf.", roleAr: "صياد يحب مرسيدس ويخون إدمون، ويصعد حتى يصبح الكونت دي مورسيرف." },
      { nameEn: "Danglars", nameAr: "دانجلار", roleEn: "The ship's accountant, jealous of Edmond's promotion; he plans the betrayal and becomes a rich banker.", roleAr: "محاسب السفينة، يغار من ترقية إدمون ويخطط للخيانة، ويصبح مصرفيًا ثريًا." },
      { nameEn: "Gérard de Villefort", nameAr: "جيرار دي فيلفور", roleEn: "The deputy prosecutor who sends Edmond to prison for life to protect his own career.", roleAr: "وكيل النيابة الذي يرسل إدمون إلى السجن مدى الحياة لحماية مستقبله المهني." },
      { nameEn: "Abbé Faria", nameAr: "الأب فاريا", roleEn: "An Italian priest in the prison who teaches Edmond everything and tells him about the treasure.", roleAr: "قس إيطالي في السجن يعلّم إدمون كل شيء ويخبره عن الكنز." },
      { nameEn: "Monsieur Morrel", nameAr: "السيد موريل", roleEn: "Edmond's kind employer, the owner of the ship Pharaon.", roleAr: "ربّ عمل إدمون الطيب، صاحب السفينة فارعون." },
      { nameEn: "Caderousse", nameAr: "كاديروس", roleEn: "Edmond's neighbour, who was present when the plot was made but stayed silent.", roleAr: "جار إدمون، كان حاضرًا وقت التخطيط للمؤامرة لكنه سكت." },
      { nameEn: "Albert de Morcerf", nameAr: "ألبير دي مورسيرف", roleEn: "The son of Fernand and Mercédès, an honest young man who befriends the Count.", roleAr: "ابن فرنان ومرسيدس، شاب شريف يصادق الكونت." },
      { nameEn: "Haydée", nameAr: "هايدي", roleEn: "A Greek princess protected by the Count; her testimony exposes Fernand's crime.", roleAr: "أميرة يونانية يحميها الكونت؛ شهادتها تفضح جريمة فرنان." },
    ],
    chapters: [
      {
        titleEn: "The Return of the Pharaon",
        titleAr: "عودة السفينة فارعون",
        summaryEn:
          "In February 1815 the ship Pharaon sails safely into Marseille. Its captain died during the voyage, and the young first mate, Edmond Dantès, brought the ship home with great skill. The owner, Monsieur Morrel, is so pleased that he promises Edmond the captain's place. Edmond rushes to his father and to his beloved Mercédès: they will soon be married.\n\nBut happiness makes enemies. Danglars, the ship's accountant, is jealous of Edmond's quick promotion. Fernand, a young fisherman, loves Mercédès himself. And there is a secret: before dying, the captain asked Edmond to carry a letter to the island of Elba and bring one back for a man in Paris. Edmond, loyal and honest, did it without thinking — but that letter will become a trap.",
        summaryAr:
          "في فبراير 1815 تدخل السفينة «فارعون» ميناء مرسيليا بسلام. مات قبطانها أثناء الرحلة، فقادها الضابط الشاب إدمون دانتيس بمهارة كبيرة حتى وصلت. صاحب السفينة، السيد موريل، سعيد جدًا فيعد إدمون بمنصب القبطان. يسرع إدمون إلى أبيه وإلى حبيبته مرسيدس: سيتزوجان قريبًا.\n\nلكن السعادة تصنع الأعداء. دانجلار، محاسب السفينة، يغار من ترقية إدمون السريعة. وفرنان، الصياد الشاب، يحب مرسيدس هو أيضًا. وهناك سرّ: قبل موته، طلب القبطان من إدمون أن يوصل رسالة إلى جزيرة إلبا ويعود برسالة إلى رجل في باريس. نفّذ إدمون الأمر بوفاء ودون تفكير — لكن تلك الرسالة ستتحول إلى فخ.",
        vocab: [
          { word: "first mate", meaningEn: "the officer second in command on a ship", meaningAr: "الضابط الثاني في السفينة بعد القبطان", example: "Edmond was the first mate of the Pharaon." },
          { word: "promotion", meaningEn: "a move to a higher, better job", meaningAr: "ترقية", example: "Danglars was jealous of Edmond's promotion." },
          { word: "beloved", meaningEn: "a person who is loved very much", meaningAr: "الحبيبة / المحبوبة", example: "Edmond hurried to see his beloved Mercédès." },
          { word: "jealous", meaningEn: "feeling unhappy because someone has what you want", meaningAr: "غيور / حاسد", example: "Danglars was jealous of Edmond's success." },
        ],
        quiz: [
          {
            q: "Why does Monsieur Morrel promise Edmond the captain's place?",
            options: ["Because Edmond is his relative", "Because Edmond brought the Pharaon home safely after the captain died", "Because Edmond paid him money", "Because the crew demanded it"],
            answer: 1,
            whyEn: "Morrel rewards Edmond's skill: after Captain Leclère died, Edmond led the ship safely into Marseille.",
            whyAr: "يكافئ موريل مهارة إدمون: بعد موت القبطان ليكلير قاد إدمون السفينة بسلام إلى مرسيليا.",
          },
          {
            q: "Why is Danglars jealous of Edmond?",
            options: ["Edmond is younger and will become captain instead of him", "Edmond owns a bigger house", "Edmond refused to work with him", "Edmond insulted him in public"],
            answer: 0,
            whyEn: "Danglars expected advancement himself and hates seeing the young Edmond promoted to captain.",
            whyAr: "كان دانجلار ينتظر الترقية لنفسه، فكره أن يرى إدمون الشاب يصبح قبطانًا بدلًا منه.",
          },
          {
            q: "What secret task did the dying captain give Edmond?",
            options: ["To hide gold on the ship", "To carry a letter to Elba and bring one back for a man in Paris", "To sell the ship in Marseille", "To marry Mercédès quickly"],
            answer: 1,
            whyEn: "Captain Leclère asked Edmond to deliver a letter to Elba and return with one addressed to a man in Paris — the letter that later traps him.",
            whyAr: "طلب القبطان ليكلير من إدمون توصيل رسالة إلى إلبا والعودة برسالة موجهة إلى رجل في باريس — وهي الرسالة التي ستوقعه في الفخ.",
          },
          {
            q: "Who loves Mercédès besides Edmond?",
            options: ["Danglars", "Caderousse", "Fernand", "Morrel"],
            answer: 2,
            whyEn: "Fernand, the young Catalan fisherman, loves Mercédès and hates Edmond for winning her heart.",
            whyAr: "فرنان، الصياد الشاب، يحب مرسيدس ويكره إدمون لأنه فاز بقلبها.",
          },
        ],
      },
      {
        titleEn: "The Betrothal Feast and the Arrest",
        titleAr: "وليمة الخطوبة والقبض على إدمون",
        summaryEn:
          "Danglars writes an anonymous letter accusing Edmond of being a secret agent of Napoleon. He writes it with his left hand so nobody will know his writing. Fernand posts the letter, while their neighbour Caderousse, who is drunk, understands the plot but says nothing.\n\nThe next day, in the middle of Edmond and Mercédès' happy betrothal feast, officers suddenly arrive. Edmond is arrested in front of his family and friends and taken away for questioning. Mercédès cries, his old father is broken-hearted, and nobody understands what Edmond has done wrong — because he has done nothing wrong at all.",
        summaryAr:
          "يكتب دانجلار رسالة مجهولة تتهم إدمون بأنه عميل سري لنابليون، ويكتبها بيده اليسرى حتى لا يعرف أحد خطّه. يرسل فرنان الرسالة، بينما جارهم كاديروس — وكان سكرانًا — يفهم المؤامرة لكنه لا يقول شيئًا.\n\nفي اليوم التالي، وفي وسط وليمة خطوبة إدمون ومرسيدس السعيدة، يصل الضباط فجأة. يُقبض على إدمون أمام أهله وأصدقائه ويُقتاد للتحقيق. تبكي مرسيدس، وينكسر قلب أبيه العجوز، ولا يفهم أحد ما الذنب الذي ارتكبه إدمون — لأنه لم يرتكب أي ذنب أصلًا.",
        vocab: [
          { word: "anonymous", meaningEn: "without a name; not saying who wrote it", meaningAr: "مجهول / بدون اسم", example: "Danglars wrote an anonymous letter against Edmond." },
          { word: "accuse", meaningEn: "to say that someone did something wrong", meaningAr: "يتهم", example: "The letter accused Edmond of treason." },
          { word: "betrothal", meaningEn: "a formal promise to marry; an engagement", meaningAr: "خطوبة", example: "The officers interrupted the betrothal feast." },
          { word: "treason", meaningEn: "the crime of betraying your own country", meaningAr: "خيانة الوطن", example: "Edmond was accused of treason, but he was innocent." },
        ],
        quiz: [
          {
            q: "How does Danglars hide that he wrote the accusation letter?",
            options: ["He asks Caderousse to write it", "He writes it with his left hand", "He types it on a machine", "He signs it with Edmond's name"],
            answer: 1,
            whyEn: "Danglars writes with his left hand so that his handwriting cannot be recognised.",
            whyAr: "كتب دانجلار الرسالة بيده اليسرى حتى لا يتعرف أحد على خطّه.",
          },
          {
            q: "What does Caderousse do during the plot?",
            options: ["He warns Edmond", "He writes the letter himself", "He understands everything but stays silent", "He arrests Edmond"],
            answer: 2,
            whyEn: "Caderousse is present and realises what is happening, but being drunk and cowardly, he says nothing.",
            whyAr: "كان كاديروس حاضرًا وفهم ما يحدث، لكنه — سكرانًا وجبانًا — لم يقل شيئًا.",
          },
          {
            q: "When is Edmond arrested?",
            options: ["On the Pharaon", "During his betrothal feast with Mercédès", "At his father's house at night", "In the prosecutor's office"],
            answer: 1,
            whyEn: "The officers arrest Edmond in the middle of the betrothal feast, in front of everyone.",
            whyAr: "قبض الضباط على إدمون في وسط وليمة خطوبته وأمام الجميع.",
          },
          {
            q: "The letter accuses Edmond of being…",
            options: ["a thief", "a secret agent of Napoleon", "a murderer", "a smuggler"],
            answer: 1,
            whyEn: "The anonymous letter claims Edmond is carrying secret messages for the exiled Napoleon.",
            whyAr: "تدّعي الرسالة المجهولة أن إدمون ينقل رسائل سرية لصالح نابليون المنفي.",
          },
        ],
      },
      {
        titleEn: "The Prosecutor's Secret",
        titleAr: "سرّ وكيل النيابة",
        summaryEn:
          "Edmond is brought before the deputy prosecutor, Gérard de Villefort. At first Villefort sees that the young man is honest, and he is ready to free him. Then he reads the name on the letter Edmond carried: it is addressed to Noirtier — Villefort's own father, a supporter of Napoleon!\n\nVillefort is about to marry into a powerful royalist family. If people learn that his father is a Bonapartist plotter, his career and marriage will be destroyed. So Villefort burns the letter — and signs the order that sends the innocent Edmond to the Château d'If, a terrible island prison, for life. Edmond begs and protests, but the doors of the prison close behind him.",
        summaryAr:
          "يُقتاد إدمون أمام وكيل النيابة جيرار دي فيلفور. في البداية يرى فيلفور أن الشاب صادق، ويكاد يطلق سراحه. ثم يقرأ الاسم المكتوب على الرسالة التي حملها إدمون: إنها موجهة إلى نوارتييه — والد فيلفور نفسه، أحد أنصار نابليون!\n\nفيلفور على وشك الزواج من عائلة ملكية قوية، ولو عرف الناس أن أباه متآمر بونابرتي لانهارت مسيرته المهنية وزواجه. لذلك يحرق فيلفور الرسالة — ويوقّع الأمر الذي يرسل إدمون البريء إلى قلعة شاتو ديف، السجن الرهيب على الجزيرة، مدى الحياة. يتوسل إدمون ويحتج، لكن أبواب السجن تُغلق خلفه.",
        vocab: [
          { word: "prosecutor", meaningEn: "a lawyer who brings criminal charges against someone", meaningAr: "وكيل النيابة / المدّعي العام", example: "Villefort was the deputy prosecutor of Marseille." },
          { word: "innocent", meaningEn: "not guilty of a crime", meaningAr: "بريء", example: "Edmond was innocent, but nobody listened." },
          { word: "career", meaningEn: "a person's progress in their job over many years", meaningAr: "المسيرة المهنية / المستقبل الوظيفي", example: "Villefort protected his career, not the truth." },
          { word: "destroy", meaningEn: "to damage something so badly it cannot be used or saved", meaningAr: "يدمّر", example: "The scandal would destroy Villefort's marriage plans." },
        ],
        quiz: [
          {
            q: "Why does Villefort change his mind about freeing Edmond?",
            options: ["Edmond insults him", "The letter is addressed to Villefort's own father, Noirtier", "Danglars bribes him", "New orders arrive from Paris"],
            answer: 1,
            whyEn: "The letter Edmond carried is for Noirtier, Villefort's Bonapartist father; freeing Edmond would expose the secret.",
            whyAr: "الرسالة التي حملها إدمون موجهة إلى نوارتييه، والد فيلفور البونابرتي؛ وإطلاق سراح إدمون كان سيفضح السر.",
          },
          {
            q: "What does Villefort do with the letter?",
            options: ["He sends it to the king", "He gives it back to Edmond", "He burns it", "He hides it in a book"],
            answer: 2,
            whyEn: "Villefort burns the letter to erase the evidence that links his father to the plot.",
            whyAr: "أحرق فيلفور الرسالة ليمحو الدليل الذي يربط أباه بالمؤامرة.",
          },
          {
            q: "Where is Edmond sent?",
            options: ["To Elba", "To the Château d'If prison, for life", "To Paris", "To work on another ship"],
            answer: 1,
            whyEn: "Villefort signs the order sending Edmond to the Château d'If, the island fortress prison, for life.",
            whyAr: "وقّع فيلفور الأمر بإرسال إدمون إلى قلعة شاتو ديف، سجن القلعة على الجزيرة، مدى الحياة.",
          },
          {
            q: "What is Villefort most afraid of losing?",
            options: ["His house", "His career and his rich marriage", "His father's love", "His health"],
            answer: 1,
            whyEn: "Villefort sacrifices Edmond to protect his career and his marriage into a powerful royalist family.",
            whyAr: "ضحّى فيلفور بإدمون لحماية مسيرته المهنية وزواجه من عائلة ملكية قوية.",
          },
        ],
      },
      {
        titleEn: "Fourteen Years in the Château d'If",
        titleAr: "أربعة عشر عامًا في شاتو ديف",
        summaryEn:
          "The Château d'If stands on a rocky island in the sea. Edmond is thrown into a dark cell and the years pass in silence. He loses count of time. In despair, he decides to starve himself to death.\n\nThen one evening he hears a scratching sound in the wall. Someone is digging towards his cell! It is another prisoner, the Italian priest Abbé Faria, who has been tunnelling for years hoping to reach the sea — but his calculations were wrong and he arrived in Edmond's cell instead. The two men become friends, and for Edmond, a new life begins inside the prison: he is no longer alone.",
        summaryAr:
          "تقف قلعة شاتو ديف على جزيرة صخرية في البحر. يُرمى إدمون في زنزانة مظلمة وتمرّ السنوات في صمت. يفقد إحساسه بالزمن، وفي يأسه يقرر أن يموت جوعًا.\n\nثم في إحدى الأمسيات يسمع صوت خدش في الجدار. هناك من يحفر باتجاه زنزانته! إنه سجين آخر، القس الإيطالي الأب فاريا، الذي ظل يحفر نفقًا لسنوات آملًا أن يصل إلى البحر — لكن حساباته أخطأت فانتهى به الأمر في زنزانة إدمون. يصبح الرجلان صديقين، وتبدأ لإدمون حياة جديدة داخل السجن: لم يعد وحيدًا.",
        vocab: [
          { word: "cell", meaningEn: "a small room in a prison", meaningAr: "زنزانة", example: "Edmond spent years alone in a dark cell." },
          { word: "despair", meaningEn: "the feeling that there is no hope at all", meaningAr: "يأس", example: "In despair, Edmond stopped eating." },
          { word: "tunnel", meaningEn: "a long hole dug under the ground", meaningAr: "نفق", example: "Faria was digging a tunnel to escape." },
          { word: "starve", meaningEn: "to suffer or die from lack of food", meaningAr: "يموت جوعًا / يتضوّر", example: "Edmond decided to starve himself to death." },
        ],
        quiz: [
          {
            q: "What does Edmond decide to do in his despair?",
            options: ["Dig through the floor", "Starve himself to death", "Attack the guards", "Write to the king"],
            answer: 1,
            whyEn: "After years of darkness and silence, Edmond loses hope and refuses food, planning to starve.",
            whyAr: "بعد سنوات من الظلام والصمت فقد إدمون الأمل ورفض الطعام ليموت جوعًا.",
          },
          {
            q: "What is the scratching sound in the wall?",
            options: ["Rats in the walls", "The sea against the rocks", "Abbé Faria digging his tunnel into the wrong cell", "A guard making repairs"],
            answer: 2,
            whyEn: "Faria has been digging an escape tunnel for years; a mistake in his calculations brings him into Edmond's cell.",
            whyAr: "كان فاريا يحفر نفق هروب منذ سنوات؛ وخطأ في حساباته أوصله إلى زنزانة إدمون.",
          },
          {
            q: "Who is Abbé Faria?",
            options: ["A prison guard", "An Italian priest and fellow prisoner", "A French judge", "Edmond's uncle"],
            answer: 1,
            whyEn: "Faria is an Italian priest imprisoned in the Château d'If, famous among the guards as 'the mad priest'.",
            whyAr: "فاريا قس إيطالي مسجون في شاتو ديف، يعرفه الحراس بلقب «القس المجنون».",
          },
          {
            q: "How does meeting Faria change Edmond's life?",
            options: ["He escapes the same night", "He is no longer alone and begins to learn and hope again", "He becomes a guard", "He is moved to a better prison"],
            answer: 1,
            whyEn: "Friendship ends Edmond's isolation: Faria's company gives him knowledge, purpose and hope.",
            whyAr: "أنهت الصداقة عزلة إدمون: رفقة فاريا منحته العلم والهدف والأمل.",
          },
        ],
      },
      {
        titleEn: "The Abbé's Treasure",
        titleAr: "كنز الأب فاريا",
        summaryEn:
          "Faria becomes Edmond's teacher. He teaches him languages, science, history and philosophy, and trains his mind like a sword. Listening to Edmond's story, Faria reasons step by step and discovers the whole truth: who wrote the letter, who posted it, and why Villefort buried the case. Edmond finally understands that he was betrayed.\n\nFaria also tells him his great secret: on the island of Monte Cristo lies the hidden treasure of the Spada family — gold, jewels and coins beyond imagination. Faria planned to escape and use it, but he is old and suffers sudden attacks of illness. When the worst attack comes, Faria knows he is dying, and he gives Edmond the map and the secret: the treasure will be his.",
        summaryAr:
          "يصبح فاريا معلّمًا لإدمون: يعلّمه اللغات والعلوم والتاريخ والفلسفة، ويشحذ عقله كالسيف. وباستماعه إلى قصة إدمون، يستنتج فاريا الحقيقة كاملة خطوة بخطوة: من كتب الرسالة، ومن أرسلها، ولماذا دفن فيلفور القضية. أخيرًا يفهم إدمون أنه تعرّض للخيانة.\n\nيخبره فاريا أيضًا بسرّه الكبير: في جزيرة مونت كريستو يرقد كنز عائلة سبادا المخفي — ذهب وجواهر وعملات تفوق الخيال. كان فاريا يخطط للهرب واستخدامه، لكنه عجوز ويعاني نوبات مرض مفاجئة. وعندما تأتي النوبة الأشد، يعرف أنه يحتضر، فيعطي إدمون الخريطة والسر: سيكون الكنز له.",
        vocab: [
          { word: "reason", meaningEn: "to think carefully and logically about something", meaningAr: "يستنتج / يفكّر بمنطق", example: "Faria reasoned out the whole plot from Edmond's story." },
          { word: "betray", meaningEn: "to harm someone who trusted you", meaningAr: "يخون", example: "Edmond learned that his friends had betrayed him." },
          { word: "treasure", meaningEn: "gold, jewels and money hidden or kept in a safe place", meaningAr: "كنز", example: "The Spada treasure was hidden on Monte Cristo." },
          { word: "attack (of illness)", meaningEn: "a sudden, strong period of an illness", meaningAr: "نوبة مرض", example: "Faria died after a terrible attack of his illness." },
        ],
        quiz: [
          {
            q: "How does Faria discover who betrayed Edmond?",
            options: ["A guard tells him", "He reasons step by step from Edmond's own story", "He reads it in a newspaper", "Caderousse confesses to him"],
            answer: 1,
            whyEn: "Faria's sharp logic connects the facts of Edmond's story and reveals Danglars, Fernand and Villefort's roles.",
            whyAr: "ربط منطق فاريا الحادّ وقائع قصة إدمون فكشف أدوار دانجلار وفرنان وفيلفور.",
          },
          {
            q: "What does Faria teach Edmond in prison?",
            options: ["Only Italian cooking", "Languages, science, history and philosophy", "How to sail a ship", "Nothing — they only dig"],
            answer: 1,
            whyEn: "Faria gives Edmond a complete education — languages, sciences, history and philosophy — preparing him for his new life.",
            whyAr: "منح فاريا إدمون تعليمًا كاملًا — لغات وعلومًا وتاريخًا وفلسفة — ليهيّئه لحياته الجديدة.",
          },
          {
            q: "Where is the Spada treasure hidden?",
            options: ["Under the Château d'If", "In a church in Rome", "On the island of Monte Cristo", "In Marseille harbour"],
            answer: 2,
            whyEn: "The treasure of the Spada family is hidden in caves on the small island of Monte Cristo.",
            whyAr: "كنز عائلة سبادا مخفي في كهوف جزيرة مونت كريستو الصغيرة.",
          },
          {
            q: "Why does Faria give the secret to Edmond?",
            options: ["He wants to betray him", "He is dying and Edmond is like a son to him", "The guards force him", "He has forgotten the place"],
            answer: 1,
            whyEn: "Dying after his worst attack, Faria passes the map and secret to Edmond, whom he loves as his own son.",
            whyAr: "وهو يحتضر بعد أشد نوباته، سلّم فاريا الخريطة والسر إلى إدمون الذي أحبّه كابنه.",
          },
        ],
      },
      {
        titleEn: "The Escape",
        titleAr: "الهروب",
        summaryEn:
          "When the guards come for Faria's body, they sew it into a heavy sack to throw it into the sea, as is done with dead prisoners. Edmond has an idea as bold as lightning: he takes Faria's place inside the sack, carrying a knife, and the dead priest is hidden in Edmond's cell.\n\nThe guards carry him to the cliff and throw him into the sea. Edmond cuts the sack open, swims with all his strength, and survives the stormy night. In the morning a smugglers' boat picks him up. After fourteen years, Edmond Dantès is free — and his first journey, when he can manage it, is to the island of Monte Cristo, where he finds the treasure exactly as Faria described. It is real, and it is his.",
        summaryAr:
          "عندما يأتي الحراس لأخذ جثمان فاريا، يخيطونه في كيس ثقيل ليرموه في البحر كما يُفعل بالسجناء الموتى. تخطر لإدمون فكرة جريئة كالبرق: يحلّ محل فاريا داخل الكيس حاملًا سكينًا، ويُخفى جثمان القس في زنزانة إدمون.\n\nيحمله الحراس إلى الجرف ويرمونه في البحر. يشقّ إدمون الكيس ويسبح بكل قوته وينجو من ليلة عاصفة. وفي الصباح تلتقطه سفينة مهرّبين. بعد أربعة عشر عامًا، إدمون دانتيس حرّ — وأول رحلة له حين يستطيع هي إلى جزيرة مونت كريستو، حيث يجد الكنز تمامًا كما وصفه فاريا. إنه حقيقي، وهو ملكه.",
        vocab: [
          { word: "sack", meaningEn: "a large strong bag", meaningAr: "كيس / جوال", example: "The guards sewed the body into a sack." },
          { word: "smuggler", meaningEn: "a person who secretly carries goods illegally by sea or land", meaningAr: "مهرّب", example: "A smugglers' boat rescued Edmond from the sea." },
          { word: "bold", meaningEn: "brave and not afraid of danger", meaningAr: "جريء", example: "Edmond's escape plan was bold and dangerous." },
          { word: "survive", meaningEn: "to stay alive after a dangerous event", meaningAr: "ينجو / يبقى حيًا", example: "He survived the night in the stormy sea." },
        ],
        quiz: [
          {
            q: "How does Edmond escape from the Château d'If?",
            options: ["He finishes Faria's tunnel", "He hides in a food cart", "He takes Faria's place in the burial sack thrown into the sea", "A guard helps him for money"],
            answer: 2,
            whyEn: "Edmond sews himself into the sack meant for Faria's body; thrown into the sea, he cuts it open and swims away.",
            whyAr: "خيّط إدمون نفسه داخل الكيس المخصص لجثمان فاريا؛ وبعد رميه في البحر شقّه وسبح هاربًا.",
          },
          {
            q: "Who picks Edmond up from the sea?",
            options: ["The Pharaon", "A smugglers' boat", "A fishing boat of Fernand", "The prison boat"],
            answer: 1,
            whyEn: "A smuggling vessel rescues Edmond; he works with its crew while hiding his identity.",
            whyAr: "أنقذته سفينة تهريب؛ فعمل مع طاقمها وهو يخفي هويته.",
          },
          {
            q: "What does Edmond find on the island of Monte Cristo?",
            options: ["Another prison", "Nothing — Faria was mad", "The Spada treasure, exactly as Faria described", "A letter from Mercédès"],
            answer: 2,
            whyEn: "The treasure is real: caves filled with gold, jewels and coins — the fortune that will make him the Count.",
            whyAr: "الكنز حقيقي: كهوف مليئة بالذهب والجواهر والعملات — الثروة التي ستجعله الكونت.",
          },
          {
            q: "How many years did Edmond spend in prison?",
            options: ["Four years", "Seven years", "Fourteen years", "Twenty years"],
            answer: 2,
            whyEn: "Edmond was arrested in 1815 and escaped after fourteen years in the Château d'If.",
            whyAr: "اعتُقل إدمون سنة 1815 وهرب بعد أربعة عشر عامًا في شاتو ديف.",
          },
        ],
      },
      {
        titleEn: "The Count Appears",
        titleAr: "ظهور الكونت",
        summaryEn:
          "Edmond returns to Marseille in disguise. He learns the sad news: his father died of hunger and grief, and Mercédès has married Fernand. Disguised as a priest, he visits Caderousse, who tells him the whole story of the betrayal — and receives a valuable diamond as a reward for the truth.\n\nThen Edmond performs his first act of justice. His old employer Morrel is ruined: his ships are lost and he is about to shoot himself rather than face dishonour. Secretly, Edmond pays all Morrel's debts, gives his daughter a dowry, and a new ship — a copy of the Pharaon — sails into the harbour. Morrel never learns who saved him. Now the mysterious, fabulously rich Count of Monte Cristo travels to Rome and then Paris, where his three enemies now live in luxury: Fernand is Count de Morcerf, Danglars a baron and banker, Villefort the king's prosecutor. The revenge is about to begin.",
        summaryAr:
          "يعود إدمون إلى مرسيليا متنكّرًا. يعلم الأخبار الحزينة: أبوه مات من الجوع والحزن، ومرسيدس تزوجت فرنان. متنكّرًا في زي قس، يزور كاديروس الذي يروي له قصة الخيانة كاملة — وينال ماسة ثمينة مكافأة على الصدق.\n\nثم يقوم إدمون بأول عمل عدل. ربّ عمله القديم موريل مفلس: ضاعت سفنه وهو على وشك إطلاق النار على نفسه بدلًا من مواجهة العار. سرًّا، يسدد إدمون كل ديون موريل، ويمنح ابنته مهرًا، وتدخل الميناء سفينة جديدة — نسخة من «فارعون». لا يعلم موريل أبدًا من أنقذه. والآن يسافر الكونت الغامض فاحش الثراء، كونت مونت كريستو، إلى روما ثم باريس، حيث يعيش أعداؤه الثلاثة في ترف: فرنان صار الكونت دي مورسيرف، ودانجلار بارونًا ومصرفيًا، وفيلفور وكيلًا عامًا للملك. الانتقام على وشك أن يبدأ.",
        vocab: [
          { word: "disguise", meaningEn: "clothes and changes that hide who you really are", meaningAr: "تنكّر / زي تنكري", example: "Edmond visited Marseille in disguise." },
          { word: "ruined", meaningEn: "having lost all your money and position", meaningAr: "مفلس / مدمَّر ماليًا", example: "Morrel was ruined when his ships were lost." },
          { word: "debt", meaningEn: "money that you owe to someone", meaningAr: "دَين", example: "The Count secretly paid all Morrel's debts." },
          { word: "revenge", meaningEn: "harming someone because they harmed you first", meaningAr: "انتقام", example: "The Count returned to Paris to take his revenge." },
        ],
        quiz: [
          {
            q: "What sad news does Edmond learn in Marseille?",
            options: ["His father died of hunger and grief, and Mercédès married Fernand", "The Pharaon sank with all its crew", "Morrel betrayed him too", "Caderousse is in prison"],
            answer: 0,
            whyEn: "Edmond's father starved in poverty after his arrest, and Mercédès, believing him lost, married Fernand.",
            whyAr: "مات والد إدمون جوعًا في فقر بعد اعتقاله، وتزوجت مرسيدس فرنان ظنًا منها أنه ضاع.",
          },
          {
            q: "How does Edmond reward Caderousse for telling the truth?",
            options: ["With a house", "With a valuable diamond", "With a job on a ship", "With nothing"],
            answer: 1,
            whyEn: "Disguised as a priest, Edmond gives Caderousse a precious diamond after hearing the full story of the plot.",
            whyAr: "متنكّرًا كقس، أعطى إدمون كاديروس ماسة ثمينة بعد سماع قصة المؤامرة كاملة.",
          },
          {
            q: "How does Edmond save Morrel?",
            options: ["He lends him a ship", "He secretly pays his debts, gives his daughter a dowry and sends a new Pharaon", "He speaks to the king", "He arrests Morrel's enemies"],
            answer: 1,
            whyEn: "Unknown to Morrel, the Count settles all his debts, provides a dowry for his daughter, and a rebuilt Pharaon enters the harbour.",
            whyAr: "دون أن يعلم موريل، سدد الكونت كل ديونه، ومنح ابنته مهرًا، ودخلت الميناء سفينة «فارعون» مبنية من جديد.",
          },
          {
            q: "What have the three enemies become?",
            options: ["They are all poor", "Fernand is a count, Danglars a baron-banker, Villefort the king's prosecutor", "They left France", "They are in prison"],
            answer: 1,
            whyEn: "All three traitors have risen high in Paris society — which makes their coming fall part of the Count's plan.",
            whyAr: "صعد الخونة الثلاثة عاليًا في مجتمع باريس — مما يجعل سقوطهم القادم جزءًا من خطة الكونت.",
          },
        ],
      },
      {
        titleEn: "The Fall of Fernand and Danglars",
        titleAr: "سقوط فرنان ودانجلار",
        summaryEn:
          "In Paris the Count studies his enemies' secrets like a general studying a battlefield. Fernand's fortune began in Greece, where he betrayed his master, Ali Pasha of Janina, and sold the Pasha's wife and daughter as slaves. The Count has found that daughter: Haydée, whom he freed and protects. In the trial before the Chamber of Peers, Haydée stands up and tells the truth about Fernand. He is dishonoured before all France; his son Albert wants to fight a duel with the Count, but Mercédès begs for her son's life, Albert learns the truth and apologises — and Fernand, abandoned by his family, shoots himself.\n\nDanglars falls by money, the thing he loves most. False news arranged by the Count ruins his investments one after another until the great banker is poor and fleeing. Captured by bandits in Italy, he is starved in a cave until he truly repents — then the Count forgives him and lets him go.",
        summaryAr:
          "في باريس يدرس الكونت أسرار أعدائه كما يدرس القائد ساحة المعركة. بدأت ثروة فرنان في اليونان، حيث خان سيده علي باشا حاكم يانينا وباع زوجة الباشا وابنته عبيدًا. وجد الكونت تلك الابنة: هايدي، التي حرّرها ويحميها. وفي المحاكمة أمام مجلس النبلاء، تقف هايدي وتقول الحقيقة عن فرنان. يُهان أمام فرنسا كلها؛ ابنه ألبير يريد مبارزة الكونت، لكن مرسيدس تتوسل من أجل حياة ابنها، فيعلم ألبير الحقيقة ويعتذر — وفرنان، وقد هجرته عائلته، يطلق النار على نفسه.\n\nأما دانجلار فيسقط بالمال، الشيء الذي يحبه أكثر من أي شيء. أخبار كاذبة دبّرها الكونت تدمر استثماراته واحدة تلو الأخرى حتى يصبح المصرفي الكبير فقيرًا هاربًا. يأسره قطاع طرق في إيطاليا ويجوّعونه في كهف حتى يتوب حقًا — عندها يعفو عنه الكونت ويطلق سراحه.",
        vocab: [
          { word: "betray (a master)", meaningEn: "to be disloyal to the person you serve", meaningAr: "يخون سيده", example: "Fernand betrayed Ali Pasha and sold his family." },
          { word: "dishonour", meaningEn: "shame and loss of respect", meaningAr: "عار / فضيحة", example: "Fernand's dishonour was complete after Haydée spoke." },
          { word: "duel", meaningEn: "a formal fight between two men with weapons to settle honour", meaningAr: "مبارزة", example: "Albert challenged the Count to a duel." },
          { word: "repent", meaningEn: "to be truly sorry for the wrong you did", meaningAr: "يتوب / يندم حقًا", example: "Danglars repented in the cave, and the Count forgave him." },
        ],
        quiz: [
          {
            q: "What crime made Fernand rich in Greece?",
            options: ["He robbed a bank", "He betrayed Ali Pasha of Janina and sold the Pasha's wife and daughter", "He found a treasure", "He won a war single-handed"],
            answer: 1,
            whyEn: "Fernand betrayed his master Ali Pasha and sold Haydée and her mother as slaves — the foundation of his fortune.",
            whyAr: "خان فرنان سيده علي باشا وباع هايدي وأمها عبيدًا — وهذا أساس ثروته.",
          },
          {
            q: "Who exposes Fernand in the trial?",
            options: ["Mercédès", "Haydée, with her testimony", "Caderousse", "Villefort"],
            answer: 1,
            whyEn: "Haydée appears before the Chamber of Peers and proves Fernand's betrayal of her father.",
            whyAr: "ظهرت هايدي أمام مجلس النبلاء وأثبتت خيانة فرنان لأبيها.",
          },
          {
            q: "Why doesn't Albert fight the duel with the Count?",
            options: ["He is afraid", "Mercédès begs the Count for his life and Albert learns the truth about his father", "The police stop them", "The Count refuses to come"],
            answer: 1,
            whyEn: "Mercédès reveals the Count's identity and her husband's guilt; Albert apologises publicly instead of fighting.",
            whyAr: "كشفت مرسيدس هوية الكونت وذنب زوجها؛ فاعتذر ألبير علنًا بدلًا من المبارزة.",
          },
          {
            q: "How is Danglars punished?",
            options: ["He is sent to the Château d'If", "He loses his fortune through false news, is starved by bandits until he repents, then forgiven", "He is executed", "He becomes a sailor"],
            answer: 1,
            whyEn: "The Count ruins Danglars financially, and the bandits' cave teaches him repentance; the Count then lets him go free.",
            whyAr: "دمّر الكونت دانجلار ماليًا، وعلّمه كهف قطاع الطرق التوبة؛ ثم أطلق الكونت سراحه.",
          },
        ],
      },
      {
        titleEn: "The Fall of Villefort",
        titleAr: "سقوط فيلفور",
        summaryEn:
          "Inside Villefort's own house a darker crime is growing. His wife Héloïse is poisoning the family one by one — the old Marquis and Marquise de Saint-Méran die, and even faithful old Noirtier is targeted — so that her little son Édouard will inherit everything. The Count knows, and quietly gives events their rope.\n\nAt the same time, a young criminal calling himself Andrea Cavalcanti — really Benedetto, a murderer the Count has placed in Paris society — is put on trial. In the courtroom he tears off his mask: he is Villefort's own son, buried alive as a baby by Villefort to hide his shame, and dug up and saved by a servant. Villefort, the great prosecutor, confesses his guilt before the whole court and runs home — to find that Héloïse has poisoned little Édouard and herself. Villefort loses his mind. When the Count reveals himself — “I am Edmond Dantès, whom you condemned to prison fourteen years ago” — he wonders, looking at the dead child, whether his revenge has gone too far.",
        summaryAr:
          "داخل بيت فيلفور نفسه تنمو جريمة أشد ظلمة. زوجته إيلويز تسمّم أفراد العائلة واحدًا تلو الآخر — يموت العجوزان ماركيز وماركيزة دي سانت ميران، بل يُستهدف حتى نوارتييه العجوز الوفي — حتى يرث ابنها الصغير إدوار كل شيء. يعلم الكونت، ويترك الأحداث تأخذ مجراها بهدوء.\n\nوفي الوقت نفسه، يُحاكَم مجرم شاب يسمي نفسه أندريا كافالكانتي — وهو في الحقيقة بينيديتو، قاتل وضعه الكونت في مجتمع باريس. في قاعة المحكمة ينزع قناعه: إنه ابن فيلفور نفسه، دفنه أبوه حيًّا وهو رضيع ليخفي عاره، فأخرجه خادم وأنقذه. فيلفور، وكيل النيابة العظيم، يعترف بذنبه أمام المحكمة كلها ويهرب إلى بيته — ليجد أن إيلويز سمّمت الصغير إدوار وقتلت نفسها. يفقد فيلفور عقله. وحين يكشف الكونت عن نفسه — «أنا إدمون دانتيس، الذي حكمت عليه بالسجن قبل أربعة عشر عامًا» — يتساءل وهو ينظر إلى الطفل الميت: هل ذهب انتقامه أبعد مما يجب؟",
        vocab: [
          { word: "poison", meaningEn: "a substance that can kill a person who eats or drinks it", meaningAr: "سمّ", example: "Héloïse used poison to remove her rivals for the inheritance." },
          { word: "inherit", meaningEn: "to receive money or property after someone dies", meaningAr: "يرث", example: "She wanted her son Édouard to inherit the whole fortune." },
          { word: "confess", meaningEn: "to admit that you did something wrong", meaningAr: "يعترف", example: "Villefort confessed his crime before the court." },
          { word: "guilt", meaningEn: "the feeling or fact of having done wrong", meaningAr: "ذنب / شعور بالذنب", example: "The Count began to feel the weight of guilt himself." },
        ],
        quiz: [
          {
            q: "Why does Héloïse poison members of the family?",
            options: ["She hates cooking for them", "So that her son Édouard will inherit the family fortune", "The Count pays her", "She is following doctor's orders"],
            answer: 1,
            whyEn: "Héloïse removes the Saint-Mérans and targets others so that all the inheritance will pass to her son Édouard.",
            whyAr: "أزالت إيلويز السانت ميران واستهدفت آخرين حتى ينتقل الميراث كله إلى ابنها إدوار.",
          },
          {
            q: "Who is 'Andrea Cavalcanti' really?",
            options: ["A real Italian prince", "Benedetto — Villefort's own son, buried alive as a baby and saved", "Edmond in disguise", "Fernand's nephew"],
            answer: 1,
            whyEn: "Benedetto is Villefort's illegitimate son, whom Villefort buried alive at birth; the servant Bertuccio dug him up and saved him.",
            whyAr: "بينيديتو هو ابن فيلفور غير الشرعي، الذي دفنه أبوه حيًّا عند ولادته؛ فأخرجه الخادم بيرتوتشيو وأنقذه.",
          },
          {
            q: "What happens to Villefort at the end?",
            options: ["He becomes king's minister", "He confesses, finds his son dead, and loses his mind", "He escapes to Italy", "He kills the Count"],
            answer: 1,
            whyEn: "After confessing in court, Villefort finds Édouard poisoned by Héloïse and goes mad with grief and horror.",
            whyAr: "بعد اعترافه في المحكمة، وجد فيلفور إدوار مسمومًا على يد إيلويز ففقد عقله من الحزن والرعب.",
          },
          {
            q: "What doubt troubles the Count after Villefort's fall?",
            options: ["Whether the treasure is finished", "Whether his revenge has gone too far and harmed the innocent", "Whether Mercédès still loves him", "Whether to return to prison"],
            answer: 1,
            whyEn: "The death of the innocent child Édouard shakes the Count: he questions whether he had the right to play the role of God.",
            whyAr: "هزّ موت الطفل البريء إدوار الكونت: تساءل إن كان له الحق في أن يلعب دور القضاء الإلهي.",
          },
        ],
      },
      {
        titleEn: "Wait and Hope",
        titleAr: "انتظر وتمسّك بالأمل",
        summaryEn:
          "The revenge is complete, but the Count's last works are works of mercy. In the Villefort house, young Valentine — whom everyone believes poisoned and dead — is in fact alive: the Count, who loved her innocence, gave her a sleeping medicine instead and carried her away in secret. On the island of Monte Cristo he reunites her with Maximilien Morrel, the son of his old employer, who had wanted to die of grief. Their joy teaches the Count that saving a life is greater than punishing one.\n\nThe Count visits the Château d'If one last time, and Mercédès — who recognised him from the first — accepts his farewell gift and prays for him. Edmond leaves his fortune to Maximilien and Valentine, and sails away with Haydée, who loves him. His final letter holds the wisdom of the whole story: all human wisdom is contained in two words — “Wait and hope.”",
        summaryAr:
          "اكتمل الانتقام، لكن أعمال الكونت الأخيرة أعمال رحمة. في بيت فيلفور، الشابة فالنتين — التي يظن الجميع أنها سُمّمت وماتت — حية في الحقيقة: الكونت، الذي أحبّ براءتها، أعطاها دواءً منوّمًا بدلًا من ذلك وحملها سرًّا. وفي جزيرة مونت كريستو يجمعها بماكسيميليان موريل، ابن ربّ عمله القديم، الذي كان يريد الموت من الحزن. فرحتهما تعلّم الكونت أن إنقاذ حياة أعظم من معاقبة حياة.\n\nيزور الكونت شاتو ديف مرة أخيرة، ومرسيدس — التي عرفته منذ اللحظة الأولى — تقبل هدية وداعه وتدعو له. يترك إدمون ثروته لماكسيميليان وفالنتين، ويبحر بعيدًا مع هايدي التي تحبه. تحمل رسالته الأخيرة حكمة القصة كلها: حكمة الإنسان كلها في كلمتين — «انتظر وتمسّك بالأمل».",
        vocab: [
          { word: "mercy", meaningEn: "kindness and forgiveness shown to someone you could punish", meaningAr: "رحمة", example: "The Count's last acts were acts of mercy." },
          { word: "farewell", meaningEn: "a goodbye when someone leaves", meaningAr: "وداع", example: "Mercédès accepted the Count's farewell gift." },
          { word: "wisdom", meaningEn: "deep knowledge and good judgement gained from life", meaningAr: "حكمة", example: "“Wait and hope” is the wisdom of the whole novel." },
          { word: "grief", meaningEn: "deep sadness, especially after losing someone", meaningAr: "حزن عميق", example: "Maximilien was mad with grief for Valentine." },
        ],
        quiz: [
          {
            q: "What is the truth about Valentine's 'death'?",
            options: ["She really died and returned as a ghost", "The Count gave her a sleeping medicine and hid her; she is alive", "She ran away to Italy alone", "Her grandfather saved her with an antidote"],
            answer: 1,
            whyEn: "The Count protected Valentine with a drug that imitated death, then carried her secretly to Monte Cristo.",
            whyAr: "حمى الكونت فالنتين بدواء يحاكي الموت، ثم حملها سرًّا إلى مونت كريستو.",
          },
          {
            q: "Who is Maximilien Morrel?",
            options: ["Villefort's son", "The son of Edmond's old employer, who loves Valentine", "A bandit chief", "Albert's brother"],
            answer: 1,
            whyEn: "Maximilien is the son of Monsieur Morrel, Edmond's kind employer, and he loves Valentine de Villefort.",
            whyAr: "ماكسيميليان هو ابن السيد موريل، ربّ عمل إدمون الطيب، وهو يحب فالنتين دي فيلفور.",
          },
          {
            q: "What does the Count do with his fortune at the end?",
            options: ["He throws it into the sea", "He leaves it to Maximilien and Valentine", "He gives it to the king", "He buries it again on Monte Cristo"],
            answer: 1,
            whyEn: "The Count leaves his wealth to the young couple whose love has taught him the value of mercy and life.",
            whyAr: "ترك الكونت ثروته للشابين اللذين علّمه حبّهما قيمة الرحمة والحياة.",
          },
          {
            q: "What are the two words that hold the novel's wisdom?",
            options: ["“Revenge and gold”", "“Wait and hope”", "“Love and war”", "“Hide and strike”"],
            answer: 1,
            whyEn: "Edmond's farewell letter says all human wisdom is summed up in 'Wait and hope' (attendre et espérer).",
            whyAr: "تقول رسالة وداع إدمون إن حكمة الإنسان كلها تتلخص في «انتظر وتمسّك بالأمل».",
          },
        ],
      },
    ],
  },
  {
    id: "eighty-days",
    grade: "sec2",
    titleEn: "Around the World in Eighty Days",
    titleAr: "حول العالم في ثمانين يومًا",
    authorEn: "Jules Verne",
    authorAr: "جول فيرن",
    introEn:
      "Phileas Fogg, a calm and exact English gentleman, bets his friends at the Reform Club £20,000 that he can travel around the world in just eighty days. With his new servant Passepartout, a bag of money and a timetable, he sets out the same evening — while a detective who believes Fogg is a bank robber follows him across the world.",
    introAr:
      "فيلياس فوج، رجل إنجليزي هادئ ودقيق، يراهن أصدقاءه في نادي الإصلاح بمبلغ 20,000 جنيه أنه يستطيع السفر حول العالم في ثمانين يومًا فقط. مع خادمه الجديد باسبارتو وحقيبة مال وجدول مواعيد، ينطلق في المساء نفسه — بينما يتبعه حول العالم محقق يظن أن فوج هو سارق البنك.",
    moralEn:
      "Calmness, courage and kindness win what panic loses — and Fogg discovers that the greatest prize of the journey is not money, but love.",
    moralAr:
      "الهدوء والشجاعة والطيبة تكسب ما يخسره الذعر — ويكتشف فوج أن أعظم جائزة في الرحلة ليست المال، بل الحب.",
    characters: [
      { nameEn: "Phileas Fogg", nameAr: "فيلياس فوج", roleEn: "The hero: a calm, punctual English gentleman who bets he can circle the world in eighty days.", roleAr: "البطل: رجل إنجليزي هادئ ودقيق المواعيد يراهن أنه يستطيع الدوران حول العالم في ثمانين يومًا." },
      { nameEn: "Jean Passepartout", nameAr: "جان باسبارتو", roleEn: "Fogg's loyal, clever and funny French servant.", roleAr: "خادم فوج الفرنسي الوفي الذكي المرح." },
      { nameEn: "Detective Fix", nameAr: "المحقق فيكس", roleEn: "A detective who is sure Fogg robbed the Bank of England, and follows him everywhere waiting for an arrest warrant.", roleAr: "محقق متأكد أن فوج سرق بنك إنجلترا، يتبعه في كل مكان منتظرًا أمر القبض." },
      { nameEn: "Aouda", nameAr: "أودا", roleEn: "A young Indian widow whom Fogg rescues from death; she travels with him and later becomes his wife.", roleAr: "أرملة هندية شابة ينقذها فوج من الموت؛ تسافر معه وتصبح زوجته لاحقًا." },
      { nameEn: "Sir Francis Cromarty", nameAr: "السير فرانسيس كرومارتي", roleEn: "A British army officer who travels with Fogg across India.", roleAr: "ضابط في الجيش البريطاني يسافر مع فوج عبر الهند." },
      { nameEn: "Colonel Proctor", nameAr: "الكولونيل بروكتور", roleEn: "A loud American who quarrels with Fogg on the train across America.", roleAr: "أمريكي صاخب يتشاجر مع فوج في القطار عبر أمريكا." },
      { nameEn: "Captain Andrew Speedy", nameAr: "القبطان أندرو سبيدي", roleEn: "The rough captain of the Henrietta, the ship Fogg must use to cross the Atlantic.", roleAr: "القبطان الفظّ للسفينة هنريتا، التي يضطر فوج لاستخدامها لعبور الأطلسي." },
    ],
    chapters: [
      {
        titleEn: "The Bet at the Reform Club",
        titleAr: "الرهان في نادي الإصلاح",
        summaryEn:
          "Phileas Fogg lives by the clock. Every day is the same: he wakes, shaves, walks to the Reform Club, reads the newspapers, plays cards, and walks home at midnight. On 2 October 1872 he hires a new French servant, Passepartout, who is delighted to serve such a regular master.\n\nThat day at the club, Fogg and his friends discuss a great robbery at the Bank of England and an article claiming that, with modern trains and steamers, a man can now travel around the world in eighty days. Fogg calmly bets £20,000 — half his fortune — that he can do it himself. He leaves London that very evening at 8:45, carrying a carpet bag with the other £20,000 in banknotes, and a timetable as his only plan.",
        summaryAr:
          "يعيش فيلياس فوج وفق الساعة. كل يوم متشابه: يستيقظ، يحلق، يمشي إلى نادي الإصلاح، يقرأ الصحف، يلعب الورق، ويعود إلى بيته في منتصف الليل. في 2 أكتوبر 1872 يوظّف خادمًا فرنسيًا جديدًا، باسبارتو، الذي يسعد بخدمة سيد منتظم إلى هذا الحد.\n\nفي ذلك اليوم في النادي، يناقش فوج وأصدقاؤه سرقة كبيرة في بنك إنجلترا ومقالًا يدّعي أنه بالقطارات والبواخر الحديثة يستطيع الإنسان الآن السفر حول العالم في ثمانين يومًا. يراهن فوج بهدوء بمبلغ 20,000 جنيه — نصف ثروته — أنه يستطيع فعل ذلك بنفسه. يغادر لندن في المساء نفسه في الثامنة و45 دقيقة، حاملًا حقيبة فيها الـ20,000 جنيه الأخرى أوراقًا نقدية، وجدول مواعيد هو خطته الوحيدة.",
        vocab: [
          { word: "punctual", meaningEn: "always on time, never late", meaningAr: "دقيق في المواعيد", example: "Fogg was famous for being punctual." },
          { word: "bet / wager", meaningEn: "money risked on the result of something uncertain", meaningAr: "رهان / يراهن", example: "Fogg bet £20,000 that he could circle the world in eighty days." },
          { word: "timetable", meaningEn: "a list of the times when trains, ships, etc. arrive and leave", meaningAr: "جدول مواعيد", example: "Fogg planned the whole journey from a timetable." },
          { word: "servant", meaningEn: "a person who works in someone's house", meaningAr: "خادم", example: "Passepartout became Fogg's servant on the day of the bet." },
        ],
        quiz: [
          {
            q: "How much money does Fogg bet on the journey?",
            options: ["£2,000", "£20,000 — half his fortune", "£55,000", "£200"],
            answer: 1,
            whyEn: "Fogg wagers £20,000 with his club friends and carries another £20,000 for the journey's expenses.",
            whyAr: "راهن فوج بمبلغ 20,000 جنيه مع أصدقاء النادي وحمل 20,000 أخرى لنفقات الرحلة.",
          },
          {
            q: "When must Fogg be back in London?",
            options: ["After exactly one year", "In eighty days, by 8:45 p.m. on 21 December", "Before Christmas morning", "In ninety days"],
            answer: 1,
            whyEn: "The bet requires him to return to the Reform Club within eighty days — at 8:45 p.m. on Saturday 21 December.",
            whyAr: "يشترط الرهان عودته إلى نادي الإصلاح خلال ثمانين يومًا — في الثامنة و45 دقيقة مساء السبت 21 ديسمبر.",
          },
          {
            q: "Who is Passepartout?",
            options: ["A detective", "Fogg's new French servant", "A club member", "A ship captain"],
            answer: 1,
            whyEn: "Passepartout is the French valet Fogg hires on the very morning of the bet.",
            whyAr: "باسبارتو هو الخادم الفرنسي الذي وظّفه فوج في صباح يوم الرهان نفسه.",
          },
          {
            q: "What is Fogg's most famous character trait?",
            options: ["He is always joking", "He is calm and exact, living by the clock", "He loves taking risks for fun", "He talks too much"],
            answer: 1,
            whyEn: "Fogg is legendary for his calm punctuality: his whole life runs like clockwork.",
            whyAr: "يشتهر فوج بهدوئه ودقته: حياته كلها تسير كالساعة.",
          },
        ],
      },
      {
        titleEn: "Detective Fix at Suez",
        titleAr: "المحقق فيكس في السويس",
        summaryEn:
          "Fogg and Passepartout cross France and Italy by train and board the steamer Mongolia at Brindisi, bound for Suez and Bombay. Fogg spends the voyage quietly; he never hurries and never worries — the timetable is his religion.\n\nAt Suez, a man is watching the passengers: Detective Fix. A description of the Bank of England robber — a well-dressed gentleman — matches Fogg exactly, and here is this gentleman rushing around the world with a bag of banknotes! Fix is sure he has found his thief. He befriends Passepartout, learns the strange story of the bet, and telegraphs London asking for an arrest warrant to be sent to Bombay. Then he boards the same steamer, determined not to lose sight of his 'robber'.",
        summaryAr:
          "يعبر فوج وباسبارتو فرنسا وإيطاليا بالقطار ويركبان الباخرة «منغوليا» في برينديزي متجهة إلى السويس وبومباي. يقضي فوج الرحلة بهدوء؛ لا يستعجل أبدًا ولا يقلق — جدول المواعيد دينه.\n\nفي السويس، هناك رجل يراقب الركاب: المحقق فيكس. أوصاف سارق بنك إنجلترا — رجل أنيق — تنطبق على فوج تمامًا، وها هو هذا الرجل يطوف حول العالم مسرعًا وبحقيبة أوراق نقدية! فيكس متأكد أنه وجد لصّه. يصادق باسبارتو ويعرف قصة الرهان الغريبة، ويرسل برقية إلى لندن طالبًا إرسال أمر قبض إلى بومباي. ثم يركب الباخرة نفسها مصممًا ألا يغيب «لصّه» عن نظره.",
        vocab: [
          { word: "steamer", meaningEn: "a ship moved by steam power", meaningAr: "باخرة", example: "The steamer Mongolia carried them to Suez." },
          { word: "detective", meaningEn: "a policeman who investigates crimes in plain clothes", meaningAr: "محقق", example: "Detective Fix followed Fogg around the world." },
          { word: "warrant", meaningEn: "an official paper that allows the police to arrest someone", meaningAr: "أمر قبض", example: "Fix waited for the arrest warrant from London." },
          { word: "suspect", meaningEn: "to think that someone probably did something wrong", meaningAr: "يشتبه في", example: "Fix suspected Fogg of the bank robbery." },
        ],
        quiz: [
          {
            q: "Why does Fix suspect Fogg of the bank robbery?",
            options: ["Fogg confessed to him", "Fogg matches the robber's description and is rushing around the world with banknotes", "Passepartout told him", "Fogg was seen inside the bank"],
            answer: 1,
            whyEn: "Fogg looks like the published description of the robber, and his strange, hurried journey with a bag of money seems like an escape.",
            whyAr: "يشبه فوج الأوصاف المنشورة للسارق، وبدت رحلته الغريبة المتعجلة بحقيبة مال وكأنها هروب.",
          },
          {
            q: "What does Fix ask London to send to Bombay?",
            options: ["More detectives", "An arrest warrant", "A photograph of Fogg", "Money for the journey"],
            answer: 1,
            whyEn: "Fix telegraphs for a warrant so he can arrest Fogg legally when he reaches British India.",
            whyAr: "أبرق فيكس طالبًا أمر قبض حتى يتمكن من اعتقال فوج قانونًا عند وصوله إلى الهند البريطانية.",
          },
          {
            q: "How does Fogg behave during the voyage?",
            options: ["He panics at every delay", "He stays calm and follows his timetable", "He gambles with the passengers", "He tries to hide from everyone"],
            answer: 1,
            whyEn: "Nothing disturbs Fogg: he reads, plays cards and trusts his timetable completely.",
            whyAr: "لا شيء يزعج فوج: يقرأ ويلعب الورق ويثق في جدول مواعيده ثقة كاملة.",
          },
          {
            q: "How does Fix get information about the journey?",
            options: ["He steals Fogg's notebook", "He befriends Passepartout and listens to him", "He reads Fogg's letters", "He asks the captain"],
            answer: 1,
            whyEn: "Fix makes friends with the talkative Passepartout, who proudly tells him all about his master's bet.",
            whyAr: "صادق فيكس باسبارتو الثرثار، الذي حكى له بفخر كل شيء عن رهان سيده.",
          },
        ],
      },
      {
        titleEn: "India: The Unfinished Railway",
        titleAr: "الهند: السكة الحديد غير المكتملة",
        summaryEn:
          "In Bombay, Fogg's plan meets its first shock. The newspapers said the railway across India was finished — but it was not. At the village of Kholby the train stops: the line ends, and fifty miles of jungle separate the travellers from the next station at Allahabad.\n\nFogg does not waste a minute on anger. He buys an elephant named Kiouni for £2,000, hires a young Parsee guide, and the party — Fogg, Passepartout, and Sir Francis Cromarty, a British officer travelling with them — sets off through the jungle on the elephant's back, with Fogg as calm as if elephants were part of the timetable all along.",
        summaryAr:
          "في بومباي، تصطدم خطة فوج بأول صدمة. قالت الصحف إن سكة الحديد عبر الهند اكتملت — لكنها لم تكتمل. عند قرية خولبي يتوقف القطار: ينتهي الخط، وخمسون ميلًا من الغابة تفصل المسافرين عن المحطة التالية في الله آباد.\n\nلا يضيّع فوج دقيقة في الغضب. يشتري فيلًا اسمه كيوني بمبلغ 2,000 جنيه، ويستأجر دليلًا شابًا، وينطلق الركب — فوج وباسبارتو والسير فرانسيس كرومارتي، ضابط بريطاني يسافر معهما — عبر الغابة على ظهر الفيل، وفوج هادئ كأن الأفيال كانت جزءًا من جدول المواعيد منذ البداية.",
        vocab: [
          { word: "railway", meaningEn: "the system of trains and tracks for travelling by train", meaningAr: "سكة حديد", example: "The railway across India was not finished." },
          { word: "jungle", meaningEn: "a thick forest in a hot country", meaningAr: "غابة / أدغال", example: "They crossed fifty miles of jungle on an elephant." },
          { word: "guide", meaningEn: "a person who shows travellers the way", meaningAr: "دليل / مرشد", example: "A young Parsee guide led them through the jungle." },
          { word: "delay", meaningEn: "something that makes you late", meaningAr: "تأخير", example: "Fogg never wasted time complaining about a delay." },
        ],
        quiz: [
          {
            q: "What problem stops the train in India?",
            options: ["The engine breaks down", "The railway is unfinished — the line ends at Kholby", "A flood covers the tracks", "Fix arrests the driver"],
            answer: 1,
            whyEn: "Contrary to the newspapers, the railway had a fifty-mile gap; the train could go no further than Kholby.",
            whyAr: "بخلاف ما قالته الصحف، كان في السكة فجوة خمسين ميلًا؛ فلم يستطع القطار تجاوز خولبي.",
          },
          {
            q: "How does Fogg solve the problem?",
            options: ["He waits for the next train", "He buys an elephant and hires a guide", "He walks the fifty miles", "He returns to Bombay"],
            answer: 1,
            whyEn: "Fogg buys the elephant Kiouni for £2,000 and continues across the jungle without losing a day.",
            whyAr: "اشترى فوج الفيل كيوني بمبلغ 2,000 جنيه وتابع عبر الغابة دون أن يخسر يومًا.",
          },
          {
            q: "Who travels with Fogg and Passepartout in India?",
            options: ["Detective Fix only", "Sir Francis Cromarty, a British officer", "Colonel Proctor", "Captain Speedy"],
            answer: 1,
            whyEn: "Sir Francis Cromarty, a brigadier-general travelling to join his troops, shares the India crossing.",
            whyAr: "شاركهما عبور الهند السير فرانسيس كرومارتي، ضابط بريطاني في طريقه للانضمام إلى قواته.",
          },
          {
            q: "What does this chapter show about Fogg's character?",
            options: ["He gives up easily", "He solves problems calmly and immediately", "He blames others for delays", "He only trusts money"],
            answer: 1,
            whyEn: "Fogg never complains; he instantly finds a practical solution and pays what is needed.",
            whyAr: "لا يشتكي فوج أبدًا؛ يجد فورًا حلًا عمليًا ويدفع ما يلزم.",
          },
        ],
      },
      {
        titleEn: "The Rescue of Aouda",
        titleAr: "إنقاذ أودا",
        summaryEn:
          "In the jungle the travellers hear drums and chanting: a funeral procession is passing. The guide explains the terrible custom: a rich old rajah has died, and at dawn his young widow, Aouda, will be burned alive with his body — the custom called suttee. Aouda is young, educated and beautiful, and she does not want to die.\n\nFogg makes a decision that is not in any timetable: they will rescue her, even though it risks the whole journey. At dawn, just as the fire is about to be lit, the 'dead' rajah suddenly rises from the pile of wood and carries Aouda away in his arms! It is Passepartout, who had hidden himself in the dead man's place. The priests and guards fall back in terror, and the rescuers escape on the elephant. Aouda, free and grateful, joins the travellers on their way around the world.",
        summaryAr:
          "في الغابة يسمع المسافرون طبولًا وترانيم: موكب جنائزي يمرّ. يشرح الدليل العادة الرهيبة: مات راجا عجوز غني، وعند الفجر ستُحرق أرملته الشابة أودا حية مع جثته — وهي العادة المسماة «سوتي». أودا شابة ومتعلمة وجميلة، ولا تريد أن تموت.\n\nيتخذ فوج قرارًا ليس في أي جدول مواعيد: سينقذونها، ولو خاطروا بالرحلة كلها. عند الفجر، وقبل إشعال النار بلحظات، ينهض «الراجا الميت» فجأة من كومة الخشب ويحمل أودا بين ذراعيه! إنه باسبارتو، الذي اختبأ مكان الميت. يتراجع الكهنة والحراس رعبًا، ويهرب المنقذون على الفيل. أودا، حرة وممتنة، تنضم إلى المسافرين في رحلتهم حول العالم.",
        vocab: [
          { word: "widow", meaningEn: "a woman whose husband has died", meaningAr: "أرملة", example: "Aouda was the young widow of the rajah." },
          { word: "procession", meaningEn: "a line of people moving together for a ceremony", meaningAr: "موكب", example: "A funeral procession passed through the jungle." },
          { word: "rescue", meaningEn: "to save someone from danger", meaningAr: "ينقذ / إنقاذ", example: "Fogg decided to rescue Aouda, whatever the risk." },
          { word: "grateful", meaningEn: "feeling thankful for someone's kindness", meaningAr: "ممتنّ / شاكر", example: "Aouda was grateful to the men who saved her life." },
        ],
        quiz: [
          {
            q: "What is going to happen to Aouda at dawn?",
            options: ["She will be married again", "She will be burned alive with her dead husband's body (suttee)", "She will be sent to prison", "She will leave India by ship"],
            answer: 1,
            whyEn: "The custom of suttee demanded that the widow be burned on her husband's funeral pyre.",
            whyAr: "كانت عادة «سوتي» تفرض حرق الأرملة على محرقة جنازة زوجها.",
          },
          {
            q: "Why does Fogg decide to rescue her although it risks his bet?",
            options: ["He wants a reward", "His sense of honour and humanity will not let him pass by", "Passepartout forces him", "Fix asks him to"],
            answer: 1,
            whyEn: "Fogg calmly answers that saving her is a duty; the timetable matters less than a human life.",
            whyAr: "أجاب فوج بهدوء أن إنقاذها واجب؛ فجدول المواعيد أقل أهمية من حياة إنسان.",
          },
          {
            q: "How is Aouda actually rescued?",
            options: ["Fogg fights the priests with a sword", "Passepartout hides in the dead rajah's place and 'rises from the dead' carrying her away", "The elephant attacks the crowd", "Sir Francis orders the guards to stop"],
            answer: 1,
            whyEn: "Passepartout takes the corpse's place on the pyre; when he rises, the crowd flees in superstitious terror.",
            whyAr: "حلّ باسبارتو محل الجثة على المحرقة؛ وحين نهض، فرّ الحشد مرعوبًا من الخرافة.",
          },
          {
            q: "What does Aouda do after the rescue?",
            options: ["She returns to her village", "She joins the travellers on their journey", "She becomes a guide", "She sails to Europe alone"],
            answer: 1,
            whyEn: "With no safe home left in India, Aouda travels on with Fogg's party towards Hong Kong and beyond.",
            whyAr: "إذ لم يبقَ لها بيت آمن في الهند، واصلت أودا السفر مع ركب فوج نحو هونغ كونغ وما بعدها.",
          },
        ],
      },
      {
        titleEn: "Hong Kong: Fix's Trap",
        titleAr: "هونغ كونغ: فخ فيكس",
        summaryEn:
          "In Calcutta, Fix strikes: Passepartout had entered a temple in Bombay wearing his shoes, and Fix has master and servant arrested for it. Fogg simply pays £2,000 bail and catches his ship — the warrant still has not arrived, and Fix is furious.\n\nIn Hong Kong the travellers must change ships for Yokohama. Fix, desperate, takes Passepartout to a tavern, tells him the whole truth — that he is a detective following Fogg — and tries to make him help delay his master. Passepartout refuses to betray Fogg, so Fix drugs him with opium. The unconscious servant is carried aboard the departing steamer Carnatic by mistake, while Fogg and Aouda, who know nothing, miss the ship. Fogg immediately hires a small pilot boat, the Tankadère, and sails through stormy seas towards Shanghai to catch the Yokohama steamer there.",
        summaryAr:
          "في كلكتا، يضرب فيكس: كان باسبارتو قد دخل معبدًا في بومباي بحذائه، فيجعل فيكس السيد والخادم يُعتقلان بسبب ذلك. ببساطة يدفع فوج كفالة 2,000 جنيه ويلحق بسفينته — أمر القبض لم يصل بعد، وفيكس غاضب.\n\nفي هونغ كونغ يتعين على المسافرين تغيير السفينة إلى يوكوهاما. فيكس اليائس يأخذ باسبارتو إلى حانة، ويخبره بالحقيقة كاملة — أنه محقق يتبع فوج — ويحاول جعله يساعد في تأخير سيده. يرفض باسبارتو خيانة فوج، فيخدّره فيكس بالأفيون. يُحمل الخادم فاقد الوعي إلى الباخرة «كارناتيك» المغادرة بالخطأ، بينما يفوّت فوج وأودا — اللذان لا يعلمان شيئًا — السفينة. يستأجر فوج فورًا قارب إرشاد صغيرًا، «تانكادير»، ويبحر عبر بحار عاصفة نحو شنغهاي ليلحق بباخرة يوكوهاما من هناك.",
        vocab: [
          { word: "bail", meaningEn: "money paid so an arrested person can go free until the trial", meaningAr: "كفالة", example: "Fogg paid £2,000 bail in Calcutta and left at once." },
          { word: "betray", meaningEn: "to harm someone who trusts you", meaningAr: "يخون", example: "Passepartout refused to betray his master." },
          { word: "drug (verb)", meaningEn: "to give someone a substance that makes them sleep or lose control", meaningAr: "يخدّر", example: "Fix drugged Passepartout with opium in the tavern." },
          { word: "miss (a ship)", meaningEn: "to arrive too late for a ship or train", meaningAr: "يفوّت (السفينة)", example: "Fogg and Aouda missed the Carnatic to Yokohama." },
        ],
        quiz: [
          {
            q: "Why are Fogg and Passepartout arrested in Calcutta?",
            options: ["For the bank robbery", "Because Passepartout entered a Bombay temple wearing his shoes", "For travelling without passports", "For buying an elephant"],
            answer: 1,
            whyEn: "Fix uses the temple incident in Bombay — entering a pagoda with shoes on — to have them arrested and delayed.",
            whyAr: "استخدم فيكس حادثة معبد بومباي — دخول المعبد بالحذاء — لاعتقالهما وتأخيرهما.",
          },
          {
            q: "What does Passepartout refuse to do in the Hong Kong tavern?",
            options: ["Pay for the drinks", "Help Fix delay his master Fogg", "Tell Fix his name", "Board the Carnatic"],
            answer: 1,
            whyEn: "Even after learning Fix is a detective, Passepartout stays loyal and refuses to act against Fogg.",
            whyAr: "حتى بعد معرفته أن فيكس محقق، بقي باسبارتو وفيًّا ورفض العمل ضد فوج.",
          },
          {
            q: "How do master and servant become separated?",
            options: ["Passepartout runs away", "The drugged Passepartout is carried aboard the Carnatic while Fogg misses it", "Fix arrests Passepartout", "Fogg sends him back to India"],
            answer: 1,
            whyEn: "Unconscious from the opium, Passepartout is put aboard the departing Carnatic; Fogg and Aouda arrive too late.",
            whyAr: "فاقدًا للوعي من الأفيون، حُمل باسبارتو إلى «كارناتيك» المغادرة؛ ووصل فوج وأودا متأخرين.",
          },
          {
            q: "How does Fogg react to missing the ship?",
            options: ["He gives up the bet", "He hires the pilot boat Tankadère to chase the connection at Shanghai", "He waits a week in Hong Kong", "He blames Aouda"],
            answer: 1,
            whyEn: "Fogg charters the Tankadère and sails through a storm to Shanghai, where the Yokohama steamer can still be caught.",
            whyAr: "استأجر فوج «تانكادير» وأبحر عبر عاصفة إلى شنغهاي، حيث ما زال بالإمكان اللحاق بباخرة يوكوهاما.",
          },
        ],
      },
      {
        titleEn: "Japan and Across the Pacific",
        titleAr: "اليابان وعبور المحيط الهادئ",
        summaryEn:
          "Passepartout wakes up on the Carnatic with empty pockets and reaches Yokohama alone. To earn money for food, he joins a troupe of Japanese acrobats — with a long false nose fixed to his face, he performs as a flying clown. In the middle of the performance he suddenly sees two faces in the audience: Fogg and Aouda, who have arrived on the Tankadère's connection! He tears off the nose, leaps from the stage, and master and servant are reunited.\n\nThe great American steamer General Grant carries them across the Pacific to San Francisco. Fix is still with them — he has decided that his best plan now is to help Fogg reach England quickly, where the warrant can finally be used. The Pacific crossing is smooth, and they land in America exactly on the timetable's day.",
        summaryAr:
          "يستيقظ باسبارتو على «كارناتيك» بجيوب فارغة ويصل إلى يوكوهاما وحيدًا. ولكسب مال للطعام، ينضم إلى فرقة بهلوانات يابانية — بأنف مستعار طويل مثبت على وجهه، يؤدي دور مهرج طائر. وفي منتصف العرض يرى فجأة وجهين في الجمهور: فوج وأودا، اللذان وصلا عبر وصلة «تانكادير»! ينزع الأنف ويقفز من المسرح، ويلتقي السيد والخادم من جديد.\n\nتحملهم الباخرة الأمريكية الكبيرة «جنرال غرانت» عبر المحيط الهادئ إلى سان فرانسيسكو. فيكس ما زال معهم — فقد قرر أن أفضل خطة الآن هي مساعدة فوج على الوصول إلى إنجلترا بسرعة، حيث يمكن أخيرًا استخدام أمر القبض. عبور الهادئ سلس، ويصلون إلى أمريكا في اليوم المحدد في الجدول تمامًا.",
        vocab: [
          { word: "troupe", meaningEn: "a group of performers who travel and act together", meaningAr: "فرقة (فنانون جوّالون)", example: "Passepartout joined a troupe of Japanese acrobats." },
          { word: "acrobat", meaningEn: "a performer who does difficult physical tricks", meaningAr: "بهلوان / لاعب أكروبات", example: "With a false nose, Passepartout performed as an acrobat." },
          { word: "reunite", meaningEn: "to bring people together again after separation", meaningAr: "يلتقي مجددًا / يجمع الشمل", example: "Master and servant were reunited in Yokohama." },
          { word: "connection", meaningEn: "a train or ship that continues your journey at the right time", meaningAr: "وصلة / مواصلة سفر", example: "Fogg sailed to Shanghai to catch his connection." },
        ],
        quiz: [
          {
            q: "How does Passepartout earn money in Yokohama?",
            options: ["He works on a ship", "He joins a troupe of Japanese acrobats", "He sells the elephant", "He begs in the street"],
            answer: 1,
            whyEn: "Penniless, Passepartout signs with Batulcar's acrobatic troupe and performs with a long false nose.",
            whyAr: "معدمًا، وقّع باسبارتو مع فرقة باتولكار البهلوانية وأدى العرض بأنف مستعار طويل.",
          },
          {
            q: "How are Fogg and Passepartout reunited?",
            options: ["Fix finds Passepartout", "Passepartout spots Fogg and Aouda in the audience during his performance", "They meet at the harbour by chance", "Aouda sends him a letter"],
            answer: 1,
            whyEn: "Mid-performance, Passepartout recognises his master in the audience, tears off his false nose and runs to him.",
            whyAr: "في منتصف العرض تعرّف باسبارتو على سيده في الجمهور، فنزع أنفه المستعار وركض إليه.",
          },
          {
            q: "Why does Fix now help Fogg travel faster?",
            options: ["He has become Fogg's friend", "The warrant can only be used on British soil, so he wants Fogg back in England quickly", "Fogg pays him", "He has lost the warrant"],
            answer: 1,
            whyEn: "Fix can only arrest Fogg in Britain; helping him home is now the fastest way to use the warrant.",
            whyAr: "لا يستطيع فيكس اعتقال فوج إلا في بريطانيا؛ فمساعدته على العودة هي أسرع طريقة لاستخدام أمر القبض.",
          },
          {
            q: "Which ship carries them across the Pacific?",
            options: ["The Mongolia", "The Carnatic", "The General Grant", "The Henrietta"],
            answer: 2,
            whyEn: "The American steamer General Grant sails from Yokohama to San Francisco.",
            whyAr: "أبحرت الباخرة الأمريكية «جنرال غرانت» من يوكوهاما إلى سان فرانسيسكو.",
          },
        ],
      },
      {
        titleEn: "America: The Burning Ship",
        titleAr: "أمريكا: السفينة المحترقة",
        summaryEn:
          "The train across America is an adventure in itself: a herd of thousands of bison blocks the line for hours; a weak bridge nearly collapses; and Sioux warriors attack the train. Passepartout is captured, and Fogg — risking his precious hours — goes back with soldiers to rescue him, because a master does not abandon his servant.\n\nIn New York, disaster: the steamer for Liverpool has left forty-five minutes earlier. Fogg finds one last ship, the Henrietta, sailing only to Bordeaux. He pays its rough Captain Speedy an enormous sum, the crew is won over, the captain is locked politely in his cabin, and the ship turns towards Liverpool. When the coal runs out in mid-Atlantic, Fogg buys the whole ship and burns its wooden parts to keep the boilers going. The Henrietta limps into Ireland and Liverpool — and on the quay, Detective Fix steps forward at last: “In the name of the Queen, I arrest you!”",
        summaryAr:
          "القطار عبر أمريكا مغامرة في حد ذاته: قطيع من آلاف الجواميس يسدّ الخط لساعات؛ وجسر ضعيف يكاد ينهار؛ ومحاربو السيو يهاجمون القطار. يُأسر باسبارتو، فيعود فوج — مخاطِرًا بساعاته الثمينة — مع الجنود لإنقاذه، لأن السيد لا يتخلى عن خادمه.\n\nفي نيويورك، كارثة: غادرت باخرة ليفربول قبل وصولهم بخمس وأربعين دقيقة. يجد فوج سفينة أخيرة، «هنريتا»، تبحر إلى بوردو فقط. يدفع لقبطانها الفظّ سبيدي مبلغًا ضخمًا، ويُكسب الطاقم إلى صفه، ويُحبس القبطان بأدب في مقصورته، وتتجه السفينة نحو ليفربول. وحين ينفد الفحم في منتصف الأطلسي، يشتري فوج السفينة كلها ويحرق أجزاءها الخشبية لإبقاء الغلايات مشتعلة. تصل «هنريتا» بصعوبة إلى أيرلندا وليفربول — وعلى الرصيف، يتقدم المحقق فيكس أخيرًا: «باسم الملكة، أنت مقبوض عليك!»",
        vocab: [
          { word: "herd", meaningEn: "a large group of animals of the same kind", meaningAr: "قطيع", example: "A herd of bison blocked the railway for hours." },
          { word: "capture", meaningEn: "to take someone as a prisoner", meaningAr: "يأسر / يقبض على", example: "The Sioux captured Passepartout during the attack." },
          { word: "boiler", meaningEn: "the part of a steam engine where water is heated", meaningAr: "غلاية (بخارية)", example: "They burned the ship's wood to keep the boilers going." },
          { word: "arrest", meaningEn: "to take someone to a police station as a prisoner", meaningAr: "يعتقل / يقبض على", example: "Fix arrested Fogg the moment he reached Liverpool." },
        ],
        quiz: [
          {
            q: "What delays the train in America?",
            options: ["Snow only", "A herd of bison, a weak bridge and a Sioux attack", "Fix stops it at every station", "The engine is stolen"],
            answer: 1,
            whyEn: "The crossing faces a bison herd blocking the line, a dangerous bridge, and a Sioux attack in which Passepartout is captured.",
            whyAr: "واجه العبور قطيع جواميس يسدّ الخط، وجسرًا خطيرًا، وهجومًا من السيو أُسر فيه باسبارتو.",
          },
          {
            q: "Why does Fogg go back for Passepartout?",
            options: ["Passepartout carries the money", "A master does not abandon his servant, even at the cost of the bet", "The soldiers order him to", "He wants to fight the Sioux"],
            answer: 1,
            whyEn: "Fogg risks his timetable and his fortune to rescue his servant — duty before money.",
            whyAr: "خاطر فوج بجدوله وثروته لإنقاذ خادمه — الواجب قبل المال.",
          },
          {
            q: "How does Fogg get the Henrietta to Liverpool?",
            options: ["He steals it at night", "He pays Captain Speedy hugely, wins over the crew and has the captain locked in his cabin", "The captain offers to help for free", "Fix orders the captain"],
            answer: 1,
            whyEn: "Fogg bribes the crew and confines Speedy to his cabin, then steers the ship for Liverpool instead of Bordeaux.",
            whyAr: "رشا فوج الطاقم وحبس سبيدي في مقصورته، ثم وجّه السفينة إلى ليفربول بدلًا من بوردو.",
          },
          {
            q: "What happens when the coal runs out?",
            options: ["The ship returns to New York", "Fogg buys the ship and burns its wooden parts as fuel", "They row to Ireland", "The journey ends there"],
            answer: 1,
            whyEn: "Fogg purchases the Henrietta from Speedy and burns everything wooden aboard to keep steam up.",
            whyAr: "اشترى فوج «هنريتا» من سبيدي وأحرق كل ما فيها من خشب لإبقاء البخار.",
          },
        ],
      },
      {
        titleEn: "One Day Gained",
        titleAr: "يومٌ كُسِب",
        summaryEn:
          "Fogg sits in a Liverpool cell while the precious minutes run out. Then the door opens: Fix is pale and apologetic — the real bank robber was arrested three days ago in Edinburgh. Fogg is free! He punches Fix, races to London by special train… and arrives at 8:50 p.m. Five minutes too late. The bet is lost.\n\nThe next evening, Aouda gently proposes marriage, and Fogg — for the first time — shows his heart: he accepts with joy. Passepartout is sent to arrange the wedding with the Reverend Samuel Wilson for the next day, Monday. At the church office he bursts back with astonishing news: today is not Sunday — it is Saturday! Travelling eastward around the world, Fogg gained a full day when he crossed the Pacific date line, but counted one day too many. There are still minutes left! Fogg flies to the Reform Club and walks in at exactly 8:45 p.m. — he has won. And the true prize of the journey, he tells Aouda, is her.",
        summaryAr:
          "يجلس فوج في زنزانة في ليفربول بينما تنفد الدقائق الثمينة. ثم يُفتح الباب: فيكس شاحب ومعتذر — سارق البنك الحقيقي قُبض عليه قبل ثلاثة أيام في إدنبرة. فوج حرّ! يلكم فيكس، ويطير إلى لندن بقطار خاص… ويصل في الثامنة و50 دقيقة مساءً. متأخرًا خمس دقائق. خسر الرهان.\n\nفي المساء التالي، تعرض أودا الزواج بلطف، فيُظهر فوج — لأول مرة — قلبه: يقبل بفرح. يُرسَل باسبارتو لترتيب الزفاف مع القس صموئيل ويلسون في اليوم التالي، الاثنين. في مكتب الكنيسة يعود مهرولًا بخبر مذهل: اليوم ليس الأحد — إنه السبت! بسفره شرقًا حول العالم، كسب فوج يومًا كاملًا حين عبر خط التاريخ في المحيط الهادئ، لكنه عدّ يومًا زائدًا. ما زالت هناك دقائق! يطير فوج إلى نادي الإصلاح ويدخل في الثامنة و45 دقيقة تمامًا — لقد فاز. والجائزة الحقيقية للرحلة، كما يقول لأودا، هي هي.",
        vocab: [
          { word: "apologetic", meaningEn: "showing that you are sorry for something", meaningAr: "معتذر", example: "Fix was pale and apologetic when he freed Fogg." },
          { word: "date line", meaningEn: "the imaginary line in the Pacific where the calendar day changes", meaningAr: "خط التاريخ الدولي", example: "Crossing the date line eastward gained Fogg a day." },
          { word: "eastward", meaningEn: "towards the east", meaningAr: "شرقًا / باتجاه الشرق", example: "Travelling eastward, Fogg gained twenty-four hours." },
          { word: "propose (marriage)", meaningEn: "to ask someone to marry you", meaningAr: "يطلب الزواج / يعرض الزواج", example: "Aouda proposed marriage, and Fogg accepted happily." },
        ],
        quiz: [
          {
            q: "Why is Fogg released from the Liverpool cell?",
            options: ["The warrant expires", "The real bank robber had already been arrested in Edinburgh", "Passepartout pays bail", "Fix feels sorry for him"],
            answer: 1,
            whyEn: "News arrives that the true thief, James Strand, was caught three days earlier — Fogg was innocent all along.",
            whyAr: "وصل خبر أن اللص الحقيقي، جيمس ستراند، قُبض عليه قبل ثلاثة أيام — فوج كان بريئًا طوال الوقت.",
          },
          {
            q: "Why does Fogg believe he has lost the bet?",
            options: ["He arrives in London at 8:50 p.m., five minutes after the deadline", "He lost his ticket", "The club refuses him entry", "He has no money left"],
            answer: 0,
            whyEn: "His special train reaches London at 8:50 — five minutes past 8:45 — so he thinks all is lost.",
            whyAr: "وصل قطاره الخاص إلى لندن في الثامنة و50 دقيقة — بعد الموعد بخمس دقائق — فظن أن كل شيء ضاع.",
          },
          {
            q: "What is Passepartout's astonishing discovery?",
            options: ["The wedding is cancelled", "Today is Saturday, not Sunday — they gained a day travelling eastward", "Fogg still has money hidden", "Fix is waiting at the club"],
            answer: 1,
            whyEn: "By circling the globe eastwards and crossing the date line, Fogg gained 24 hours without realising it.",
            whyAr: "بدورانه حول الأرض شرقًا وعبوره خط التاريخ، كسب فوج 24 ساعة دون أن ينتبه.",
          },
          {
            q: "What does Fogg consider the real prize of his journey?",
            options: ["The £20,000 he won", "Fame in the newspapers", "Aouda's love and their marriage", "Beating Detective Fix"],
            answer: 2,
            whyEn: "Fogg ends the story richer in love than in money: the journey's true gain is Aouda.",
            whyAr: "ينهي فوج القصة أغنى بالحب منه بالمال: مكسب الرحلة الحقيقي هو أودا.",
          },
        ],
      },
    ],
  },
  {
    id: "old-man-sea",
    grade: "sec1",
    titleEn: "The Old Man and the Sea",
    titleAr: "الشيخ والبحر",
    authorEn: "Ernest Hemingway",
    authorAr: "إرنست همنغواي",
    introEn:
      "Santiago, an old Cuban fisherman, has gone eighty-four days without catching a single fish, and everyone calls him salao — the worst kind of unlucky. Only the boy Manolin still believes in him. On the eighty-fifth day Santiago sails far out alone, hooks the greatest marlin of his life, and begins a three-day battle that will test everything he is.",
    introAr:
      "سانتياجو، صياد كوبي عجوز، مرّت به أربعة وثمانون يومًا دون أن يصطاد سمكة واحدة، وصار الجميع يلقّبونه «سالاو» — أسوأ أنواع النحس. وحده الصبي مانولين ما زال يؤمن به. وفي اليوم الخامس والثمانين يبحر سانتياجو بعيدًا وحده، فيعلق بصنّارته أعظم مارلين في حياته، وتبدأ معركة من ثلاثة أيام تختبر كل ما فيه.",
    moralEn:
      "A man can be destroyed but not defeated: dignity, endurance and respect for nature matter more than the prize itself.",
    moralAr:
      "قد يُدمَّر الإنسان لكنه لا يُهزَم: الكرامة والتحمّل واحترام الطبيعة أهم من الجائزة نفسها.",
    characters: [
      { nameEn: "Santiago", nameAr: "سانتياجو", roleEn: "The hero: an old, poor and unlucky fisherman whose courage and skill never grow old.", roleAr: "البطل: صياد عجوز فقير سيئ الحظ، لكن شجاعته ومهارته لا تشيخان أبدًا." },
      { nameEn: "Manolin", nameAr: "مانولين", roleEn: "The boy who fished with Santiago from the age of five and still cares for him like a son.", roleAr: "الصبي الذي صار يصطاد مع سانتياجو منذ سن الخامسة وما زال يعتني به كابن." },
      { nameEn: "The marlin", nameAr: "المارلين", roleEn: "The giant fish Santiago fights for three days; he respects it as a brother, not an enemy.", roleAr: "السمكة العملاقة التي يصارعها سانتياجو ثلاثة أيام؛ يحترمها كأخ لا كعدو." },
      { nameEn: "Joe DiMaggio", nameAr: "جو ديماجيو", roleEn: "The great baseball player Santiago admires; his example gives the old man strength.", roleAr: "لاعب البيسبول العظيم الذي يعجب به سانتياجو؛ مثاله يمنح العجوز القوة." },
    ],
    chapters: [
      {
        titleEn: "Eighty-Four Days Without a Fish",
        titleAr: "أربعة وثمانون يومًا بلا سمكة",
        summaryEn:
          "Santiago is an old fisherman in a small village in Cuba. For eighty-four days he has sailed out alone in his skiff and returned with nothing. The parents of the boy Manolin — who fished with him from the age of five — have ordered the boy to join a luckier boat, calling Santiago salao, the worst form of unlucky.\n\nBut the boy still loves the old man. Every evening he helps him carry his gear, brings him food, sardines for bait, and coffee, and they talk together about baseball — about the great DiMaggio, whose father was a fisherman too. Santiago's eyes are still young and undefeated, and he dreams, as he has dreamed since his youth on ships to Africa, of lions playing on the white beaches. Tomorrow, he decides, on the eighty-fifth day, he will sail far out — farther than all the other boats.",
        summaryAr:
          "سانتياجو صياد عجوز في قرية صغيرة في كوبا. منذ أربعة وثمانين يومًا يبحر وحده في قاربه ويعود بلا شيء. والدا الصبي مانولين — الذي كان يصطاد معه منذ سن الخامسة — أمرا الصبي أن ينضم إلى قارب أوفر حظًا، واصفين سانتياجو بأنه «سالاو»، أسوأ أنواع النحس.\n\nلكن الصبي ما زال يحب العجوز. كل مساء يساعده في حمل عدّته، ويجلب له الطعام والسردين للطُعم والقهوة، ويتحدثان معًا عن البيسبول — عن العظيم ديماجيو، الذي كان أبوه صيادًا أيضًا. عينا سانتياجو ما زالتا شابتين وغير مهزومتين، ويحلم — كما كان يحلم منذ شبابه على السفن المتجهة إلى أفريقيا — بأسود تلعب على الشواطئ البيضاء. غدًا، يقرر، في اليوم الخامس والثمانين، سيبحر بعيدًا — أبعد من كل القوارب الأخرى.",
        vocab: [
          { word: "skiff", meaningEn: "a small, light boat", meaningAr: "قارب صغير", example: "Santiago sailed alone in his skiff every morning." },
          { word: "salao", meaningEn: "the worst kind of unlucky (a Spanish word used in the story)", meaningAr: "سالاو: أسوأ أنواع النحس (كلمة إسبانية في القصة)", example: "The other fishermen called the old man salao." },
          { word: "bait", meaningEn: "food put on a hook to attract fish", meaningAr: "طُعم", example: "Manolin brought sardines for bait." },
          { word: "undefeated", meaningEn: "never beaten; still strong in spirit", meaningAr: "غير مهزوم", example: "His eyes were cheerful and undefeated." },
        ],
        quiz: [
          {
            q: "Why does Manolin no longer fish with Santiago?",
            options: ["He is afraid of the sea", "His parents ordered him to join a luckier boat because Santiago is salao", "Santiago sent him away", "He went to school in Havana"],
            answer: 1,
            whyEn: "After forty days without a fish, the boy's parents made him change boats; Santiago then fished alone.",
            whyAr: "بعد أربعين يومًا بلا سمكة، أجبر والدا الصبي ابنهما على تغيير القارب؛ فصار سانتياجو يصطاد وحده.",
          },
          {
            q: "How does Manolin still help the old man?",
            options: ["He lends him a bigger boat", "He brings him food, bait and coffee and keeps him company", "He fishes for him at night", "He gives him money"],
            answer: 1,
            whyEn: "The boy cares for Santiago daily — carrying gear, bringing sardines and food, and talking baseball with him.",
            whyAr: "يعتني الصبي بسانتياجو يوميًا — يحمل عدّته ويجلب السردين والطعام ويتحدث معه عن البيسبول.",
          },
          {
            q: "What does Santiago dream about?",
            options: ["Gold and treasure", "Lions playing on the beaches of Africa", "A big house in Havana", "Winning a baseball game"],
            answer: 1,
            whyEn: "Since his youth on ships to Africa, Santiago dreams of lions on the white beaches — a symbol of his young, wild strength.",
            whyAr: "منذ شبابه على السفن إلى أفريقيا، يحلم سانتياجو بأسود على الشواطئ البيضاء — رمزًا لقوته الشابة البرية.",
          },
          {
            q: "What is Santiago's plan for the eighty-fifth day?",
            options: ["To stop fishing forever", "To sail far out, beyond the other boats, to find big fish", "To fish near the shore with Manolin", "To sell his skiff"],
            answer: 1,
            whyEn: "Santiago decides to go far out into the Gulf Stream, where the great fish live.",
            whyAr: "قرر سانتياجو الإبحار بعيدًا في تيار الخليج، حيث تعيش الأسماك الكبيرة.",
          },
        ],
      },
      {
        titleEn: "Far Out: The Marlin Takes the Bait",
        titleAr: "بعيدًا في البحر: المارلين يبتلع الطُعم",
        summaryEn:
          "Before dawn Santiago rows far out into the deep blue water, leaving the lights of Havana behind. He sets his lines with great care — better and more exactly than any other fisherman — with fresh sardines on the hooks, at different depths where the big fish feed.\n\nAt noon, a huge marlin finds the bait a hundred fathoms down. Santiago feels the line grow heavy: the fish has taken the hook. He cannot pull such a giant in — instead, the fish begins to tow the skiff slowly and steadily out to sea, and it does not stop. Santiago braces the line across his back and settles down for a long war. He wishes the boy were with him, to help and to see this.",
        summaryAr:
          "قبل الفجر يجدّف سانتياجو بعيدًا في المياه الزرقاء العميقة، تاركًا أنوار هافانا خلفه. ينصب خيوطه بعناية فائقة — أفضل وأدق من أي صياد آخر — بسردين طازج على الخطاطيف، على أعماق مختلفة حيث تتغذى الأسماك الكبيرة.\n\nعند الظهر، يعثر مارلين ضخم على الطُعم على عمق مئة قامة. يشعر سانتياجو بثقل الخيط: لقد ابتلعت السمكة الخطاف. لا يستطيع جذب عملاق كهذا — بدلًا من ذلك، تبدأ السمكة في جرّ القارب ببطء وثبات نحو عرض البحر، ولا تتوقف. يشدّ سانتياجو الخيط على ظهره ويستعد لحرب طويلة. يتمنى لو كان الصبي معه، ليساعده وليشهد هذا.",
        vocab: [
          { word: "fathom", meaningEn: "a unit for measuring the depth of water (about 1.8 metres)", meaningAr: "قامة (وحدة قياس عمق الماء)", example: "The marlin took the bait a hundred fathoms down." },
          { word: "tow", meaningEn: "to pull something behind you", meaningAr: "يجرّ / يسحب خلفه", example: "The great fish began to tow the skiff out to sea." },
          { word: "line", meaningEn: "the strong cord used for fishing", meaningAr: "خيط الصيد", example: "Santiago braced the line across his shoulders." },
          { word: "hook", meaningEn: "a curved piece of metal used to catch fish", meaningAr: "خطّاف / صنّارة", example: "The marlin had swallowed the hook." },
        ],
        quiz: [
          {
            q: "What makes Santiago's fishing different from the others'?",
            options: ["He uses a motor boat", "He sails farther out and sets his lines with unusual care and precision", "He fishes only at night", "He uses nets instead of lines"],
            answer: 1,
            whyEn: "Santiago keeps his baits at exactly the right depths and goes far out where the great fish are.",
            whyAr: "يضع سانتياجو طُعومه على الأعماق الصحيحة تمامًا ويبحر بعيدًا حيث الأسماك الكبيرة.",
          },
          {
            q: "When does the marlin take the bait?",
            options: ["At dawn", "At noon on the eighty-fifth day", "At midnight", "The next morning"],
            answer: 1,
            whyEn: "At noon Santiago feels the tentative bite, then the great weight as the marlin takes the sardine.",
            whyAr: "عند الظهر شعر سانتياجو بالعضّة المترددة، ثم بالثقل العظيم حين أخذ المارلين السردينة.",
          },
          {
            q: "Why doesn't Santiago simply pull the fish in?",
            options: ["He is afraid of it", "The fish is far too strong — instead it tows the skiff", "His line is too short", "He wants to play with it"],
            answer: 1,
            whyEn: "The marlin is enormous; if Santiago resists with full force, the line will break, so he lets the fish tow the boat.",
            whyAr: "المارلين ضخم؛ ولو قاوم سانتياجو بكل قوته لانقطع الخيط، فترك السمكة تجرّ القارب.",
          },
          {
            q: "What does Santiago wish during the struggle?",
            options: ["That he had stayed ashore", "That the boy Manolin were with him", "That another boat would help", "That the fish would die quickly"],
            answer: 1,
            whyEn: "Again and again he thinks: 'I wish I had the boy' — to help him and to witness the great fish.",
            whyAr: "يفكر مرارًا: «ليت الصبي كان معي» — ليساعده وليشهد السمكة العظيمة.",
          },
        ],
      },
      {
        titleEn: "The Long Struggle",
        titleAr: "الصراع الطويل",
        summaryEn:
          "Day and night the marlin tows the skiff. The line cuts Santiago's hands; his left hand cramps into a claw and will not open. He eats a raw tuna he catches, and later a dolphin, to keep his strength. He talks to the fish, to his hands, and to himself, to stay awake and brave.\n\nHe remembers the great arm-wrestling match of his youth in Casablanca, when he defeated the strongest man in the port after a day and a night of struggle — they called him El Campeón, the Champion, after that. And he thinks of DiMaggio, who played with a painful bone spur in his heel. “I must be worthy of the fish,” he says. He loves and respects the marlin — “Fish, I love you and respect you very much. But I will kill you dead before this day ends.”",
        summaryAr:
          "ليلًا ونهارًا يجرّ المارلين القارب. يجرح الخيط يدي سانتياجو؛ وتتشنج يده اليسرى كالمخلب وترفض أن تنفتح. يأكل تونة نيئة يصطادها، ثم دولفينًا لاحقًا، ليحافظ على قوته. يتحدث إلى السمكة وإلى يديه وإلى نفسه، ليبقى يقظًا وشجاعًا.\n\nيتذكر مباراة مصارعة الأذرع العظيمة في شبابه في الدار البيضاء، حين هزم أقوى رجل في الميناء بعد يوم وليلة من الصراع — لقّبوه بعدها «إل كامبيون»، البطل. ويفكر في ديماجيو الذي لعب ونتوء عظمي مؤلم في كعبه. يقول: «يجب أن أكون جديرًا بالسمكة». إنه يحب المارلين ويحترمه — «أيتها السمكة، أحبك وأحترمك كثيرًا. لكنني سأقتلك قبل أن ينتهي هذا اليوم».",
        vocab: [
          { word: "cramp", meaningEn: "a sudden painful tightening of a muscle", meaningAr: "تشنّج / شدّ عضلي", example: "His left hand cramped and would not open." },
          { word: "struggle", meaningEn: "a long, difficult fight or effort", meaningAr: "صراع / كفاح", example: "The struggle with the marlin lasted three days." },
          { word: "worthy", meaningEn: "deserving respect; good enough for something", meaningAr: "جدير / أهل لـ", example: "Santiago wanted to prove himself worthy of the fish." },
          { word: "endure", meaningEn: "to suffer patiently for a long time", meaningAr: "يتحمّل / يصبر على الألم", example: "The old man endured pain, hunger and loneliness." },
        ],
        quiz: [
          {
            q: "How does Santiago keep his strength during the struggle?",
            options: ["He sleeps most of the time", "He eats raw tuna and dolphin that he catches", "Manolin brings him food", "He drinks rum"],
            answer: 1,
            whyEn: "Santiago catches and eats raw fish to keep his strength up through the long fight.",
            whyAr: "يصطاد سانتياجو ويأكل سمكًا نيئًا ليحافظ على قوته خلال القتال الطويل.",
          },
          {
            q: "What memory gives Santiago courage?",
            options: ["His wedding day", "The day-and-night arm-wrestling match he won in Casablanca as a young man", "A storm he survived as a child", "His first big catch"],
            answer: 1,
            whyEn: "He remembers defeating the strongest man in the port after a day and a night — proof he can endure.",
            whyAr: "يتذكر هزيمته لأقوى رجل في الميناء بعد يوم وليلة — دليلًا على قدرته على التحمّل.",
          },
          {
            q: "What is Santiago's attitude towards the marlin?",
            options: ["He hates it as an enemy", "He loves and respects it as a brother, though he must kill it", "He thinks it is stupid", "He is afraid it is a shark"],
            answer: 1,
            whyEn: "Santiago calls the fish his brother; killing it is his duty as a fisherman, not hatred.",
            whyAr: "يسمّي سانتياجو السمكة أخاه؛ قتلها واجبه كصياد، لا كراهية.",
          },
          {
            q: "What happens to Santiago's left hand?",
            options: ["It is bitten by the fish", "It cramps shut like a claw and will not open", "It is cut off by the line", "Nothing — both hands are fine"],
            answer: 1,
            whyEn: "His left hand cramps into a tight claw; he works it against his leg and curses it as a traitor.",
            whyAr: "تشنجت يده اليسرى كالمخلب المحكم؛ فركها بساقه ولعنها كخائنة.",
          },
        ],
      },
      {
        titleEn: "The Kill",
        titleAr: "الصيد والقتل",
        summaryEn:
          "On the third day the marlin begins to circle, slowly coming closer to the skiff. Santiago's head spins, his strength is almost gone, but he pulls with everything left in him each time the fish turns. At last the great fish rises beside the boat — longer than the skiff itself, shining purple and silver in the sun, the biggest marlin Santiago has ever seen.\n\nWith his last strength the old man drives the harpoon into the fish's heart. The sea turns red, and the marlin is still. Santiago lashes the giant along the side of the skiff and turns for home, proud and happy. But he knows the blood in the water is a message every shark in the ocean can read — the fight is not over.",
        summaryAr:
          "في اليوم الثالث يبدأ المارلين في الدوران، مقتربًا ببطء من القارب. يدور رأس سانتياجو، وقوته تكاد تنفد، لكنه يشدّ بكل ما تبقّى فيه كلما دارت السمكة. أخيرًا ترتفع السمكة العظيمة بجانب القارب — أطول من القارب نفسه، تلمع بنفسجية وفضية في الشمس، أكبر مارلين رآه سانتياجو في حياته.\n\nبآخر قوته يغرس العجوز الحربة في قلب السمكة. يحمرّ البحر، ويسكن المارلين. يربط سانتياجو العملاق بجانب قاربه ويتجه نحو الوطن، فخورًا وسعيدًا. لكنه يعلم أن الدم في الماء رسالة يستطيع كل قرش في المحيط قراءتها — فالقتال لم ينتهِ.",
        vocab: [
          { word: "harpoon", meaningEn: "a long spear used to catch big fish and whales", meaningAr: "حربة صيد", example: "Santiago drove the harpoon into the marlin's heart." },
          { word: "circle (verb)", meaningEn: "to move in a circle around something", meaningAr: "يدور / يحوم", example: "On the third day the marlin began to circle the skiff." },
          { word: "lash", meaningEn: "to tie something tightly with rope", meaningAr: "يربط بحبل بإحكام", example: "He lashed the marlin along the side of the boat." },
          { word: "proud", meaningEn: "feeling pleased and satisfied about what you have done", meaningAr: "فخور", example: "The old man sailed home proud of his great fish." },
        ],
        quiz: [
          {
            q: "On which day does Santiago finally kill the marlin?",
            options: ["The first day", "The second day", "The third day", "The fifth day"],
            answer: 2,
            whyEn: "After two days and nights of towing, the fish circles on the third day and Santiago harpoons it.",
            whyAr: "بعد يومين وليلتين من الجرّ، دارت السمكة في اليوم الثالث فطعنها سانتياجو بالحربة.",
          },
          {
            q: "How big is the marlin?",
            options: ["Smaller than the skiff", "About one metre", "Longer than the skiff itself", "Exactly the size of a shark"],
            answer: 2,
            whyEn: "The marlin measures about eighteen feet — bigger than the boat, the greatest fish of Santiago's life.",
            whyAr: "يبلغ طول المارلين نحو ثمانية عشر قدمًا — أكبر من القارب، وأعظم سمكة في حياة سانتياجو.",
          },
          {
            q: "How does Santiago kill the fish?",
            options: ["With a rifle", "He drives his harpoon into its heart when it circles close", "He waits for it to die of tiredness", "He cuts the line"],
            answer: 1,
            whyEn: "Pulling the fish close as it circles, Santiago raises the harpoon and drives it into the marlin's side, at the heart.",
            whyAr: "بجذبه السمكة أثناء دورانها، رفع سانتياجو الحربة وغرسها في جانب المارلين عند القلب.",
          },
          {
            q: "Why is Santiago worried even after his victory?",
            options: ["He has lost his way home", "The blood in the water will attract sharks", "The fish is too heavy to sell", "A storm is coming"],
            answer: 1,
            whyEn: "The marlin's blood spreads a trail in the sea that sharks will follow to the skiff.",
            whyAr: "ينشر دم المارلين أثرًا في البحر ستتبعه القروش إلى القارب.",
          },
        ],
      },
      {
        titleEn: "The Sharks",
        titleAr: "أسماك القرش",
        summaryEn:
          "The first shark is a great mako, fast and beautiful and fearless. Santiago kills it with the harpoon — but the harpoon and the line are lost with it. Two more sharks come, shovel-nosed scavengers; he kills them with his knife lashed to an oar, and they tear away great pieces of the marlin. More follow. He fights with the knife, then with a club, then with the broken tiller, alone in the dark, long past hope of saving the meat.\n\n“I fought them,” he says, “and I will fight them until I die.” But by midnight the last pack has stripped the marlin to a white skeleton. Santiago apologises to the fish: he went out too far, he tells it, and he ruined them both. He sails home through the night with nothing but the great skeleton lashed to his skiff.",
        summaryAr:
          "القرش الأول ماكو عظيم، سريع وجميل ولا يعرف الخوف. يقتله سانتياجو بالحربة — لكن الحربة والخيط يضيعان معه. يأتي قرشان آخران من آكلي الجيف؛ يقتلهما بسكينه المربوطة بمجداف، فينتزعان قطعًا كبيرة من المارلين. ويتبعهما المزيد. يقاتل بالسكين، ثم بهراوة، ثم بذراع الدفة المكسورة، وحده في الظلام، بعد أن ضاع الأمل في إنقاذ اللحم منذ زمن.\n\nيقول: «قاتلتهم، وسأقاتلهم حتى أموت». لكن بحلول منتصف الليل جرّد آخر سرب المارلين حتى صار هيكلًا أبيض. يعتذر سانتياجو للسمكة: لقد ابتعد أكثر مما يجب، كما يقول لها، فدمّرهما معًا. يبحر عائدًا في الليل بلا شيء سوى الهيكل العظيم مربوطًا بقاربه.",
        vocab: [
          { word: "shark", meaningEn: "a large, dangerous sea fish with sharp teeth", meaningAr: "قرش", example: "The sharks followed the trail of blood to the skiff." },
          { word: "scavenger", meaningEn: "an animal that feeds on dead animals it did not kill", meaningAr: "آكل جيف", example: "The shovel-nosed sharks were scavengers." },
          { word: "skeleton", meaningEn: "the frame of bones of a dead animal or person", meaningAr: "هيكل عظمي", example: "Only the marlin's white skeleton reached the shore." },
          { word: "apologise", meaningEn: "to say that you are sorry", meaningAr: "يعتذر", example: "Santiago apologised to the dead marlin." },
        ],
        quiz: [
          {
            q: "What does Santiago lose when he kills the first shark, the mako?",
            options: ["His knife", "His harpoon and its line", "His oar", "The marlin's head"],
            answer: 1,
            whyEn: "The dying mako carries away the harpoon and rope, leaving Santiago with much weaker weapons.",
            whyAr: "حمل الماكو المحتضر الحربة والحبل بعيدًا، تاركًا سانتياجو بأسلحة أضعف بكثير.",
          },
          {
            q: "What weapons does Santiago use as the fight goes on?",
            options: ["A rifle and a net", "A knife lashed to an oar, then a club and the broken tiller", "His bare hands only", "Fire from a lantern"],
            answer: 1,
            whyEn: "After the harpoon is lost, he lashes his knife to an oar, then fights with a club and finally the tiller itself.",
            whyAr: "بعد ضياع الحربة، ربط سكينه بمجداف، ثم قاتل بهراوة وأخيرًا بذراع الدفة نفسها.",
          },
          {
            q: "Why does Santiago apologise to the marlin?",
            options: ["Because he killed it too slowly", "Because he went out too far and so ruined them both", "Because he sold it cheaply", "Because he forgot the boy"],
            answer: 1,
            whyEn: "Santiago feels he violated the fish's dignity by going too far out; the sharks' destruction is, he feels, his fault.",
            whyAr: "شعر سانتياجو أنه انتهك كرامة السمكة بابتعاده أكثر مما يجب؛ فدمار القروش — في إحساسه — خطؤه.",
          },
          {
            q: "What is left of the marlin when Santiago reaches home?",
            options: ["Half of its meat", "Only its white skeleton", "Only its head", "Nothing at all"],
            answer: 1,
            whyEn: "The sharks strip every piece of meat; the great skeleton, lashed to the skiff, is the proof of the fish's size.",
            whyAr: "جرّدت القروش كل اللحم؛ والهيكل العظيم المربوط بالقارب هو الدليل على حجم السمكة.",
          },
        ],
      },
      {
        titleEn: "Home Again: The Boy's Tears",
        titleAr: "العودة: دموع الصبي",
        summaryEn:
          "Santiago reaches the harbour in the night. He shoulders the heavy mast and climbs the hill to his shack, falling five times on the way, and sleeps face down on his bed with his arms out straight, like a man on a cross. In the morning Manolin finds him, sees his wounded, torn hands, and cries. He brings coffee and promises: “Now we will fish together again. I have much to learn.”\n\nDown at the harbour, the fishermen measure the skeleton: eighteen feet from nose to tail — there has never been such a fish. Some tourists, seeing it, ask what it is; the waiter answers “a shark”, and they misunderstand everything, as people do. But the boy understands. And that night, in his shack, the old man is dreaming — of the lions on the African beaches, young and strong and free, as he dreamed when he was a boy himself.",
        summaryAr:
          "يصل سانتياجو إلى الميناء ليلًا. يحمل الصاري الثقيل على كتفه ويصعد التل إلى كوخه، ساقطًا خمس مرات في الطريق، وينام على وجهه في فراشه وذراعاه ممدودتان، كرجل على صليب. في الصباح يجده مانولين، فيرى يديه الجريحتين الممزقتين، ويبكي. يجلب له القهوة ويعده: «الآن سنصطاد معًا من جديد. لديّ الكثير لأتعلمه».\n\nأسفل في الميناء، يقيس الصيادون الهيكل: ثمانية عشر قدمًا من الأنف إلى الذيل — لم توجد سمكة كهذه من قبل. بعض السياح، إذ يرونه، يسألون ما هذا؛ يجيب النادل «قرش»، فيسيئون فهم كل شيء، كما يفعل الناس. لكن الصبي يفهم. وفي تلك الليلة، في كوخه، يحلم العجوز — بالأسود على شواطئ أفريقيا، شابة وقوية وحرة، كما كان يحلم وهو صبي.",
        vocab: [
          { word: "mast", meaningEn: "the tall pole on a boat that holds the sail", meaningAr: "صاري", example: "Santiago carried the heavy mast up the hill on his shoulder." },
          { word: "shack", meaningEn: "a small, simple house", meaningAr: "كوخ", example: "The old man slept in his little shack by the sea." },
          { word: "wounded", meaningEn: "injured; having wounds", meaningAr: "جريح / مجروح", example: "Manolin cried when he saw Santiago's wounded hands." },
          { word: "measure", meaningEn: "to find the size or length of something", meaningAr: "يقيس", example: "The fishermen measured the skeleton: eighteen feet." },
        ],
        quiz: [
          {
            q: "Why does Manolin cry when he finds Santiago?",
            options: ["Because the marlin was eaten", "Because he sees the old man's torn, wounded hands", "Because Santiago is angry with him", "Because he lost the bet"],
            answer: 1,
            whyEn: "The boy cries at the sight of Santiago's hands, cut to pieces by the line during the three-day struggle.",
            whyAr: "بكى الصبي عند رؤية يدي العجوز الممزقتين بالخيط خلال الصراع الذي دام ثلاثة أيام.",
          },
          {
            q: "What does Manolin promise Santiago?",
            options: ["To buy him a new boat", "That they will fish together again, whatever his parents say", "To catch a bigger marlin alone", "To leave the village"],
            answer: 1,
            whyEn: "The boy declares that now they will fish together again — he has luck, and much still to learn from the old man.",
            whyAr: "أعلن الصبي أنهما سيصطادان معًا من جديد — فحظه جيد، ولديه الكثير ليتعلمه من العجوز.",
          },
          {
            q: "What mistake do the tourists make about the skeleton?",
            options: ["They think it is a whale", "The waiter tells them it is a shark, and they believe the marlin was a shark", "They think Santiago stole it", "They think it is made of wood"],
            answer: 1,
            whyEn: "The tourists misunderstand the waiter's word and go away believing the skeleton is a shark's — they miss the whole story.",
            whyAr: "أساء السياح فهم كلمة النادل وغادروا معتقدين أن الهيكل لقرش — ففاتتهم القصة كلها.",
          },
          {
            q: "What is Santiago dreaming of at the very end?",
            options: ["The sharks", "Money and fame", "The lions on the beaches of Africa", "Baseball games"],
            answer: 2,
            whyEn: "The novel closes as it opened: the old man dreams of the lions — his spirit, like theirs, is unbroken.",
            whyAr: "تُختتم الرواية كما بدأت: يحلم العجوز بالأسود — فروحه، كأرواحها، لم تنكسر.",
          },
        ],
      },
    ],
  },
];
