// ألغاز شطرنج تعليمية — educational chess puzzles (mate in 1 / mate in 2).
//
// Seventeen composed positions across three graduated levels: level 1
// is mate in one (the classic mating patterns — back rank, Arabian,
// smothered, kiss of death, promotion, corner knight, epaulette,
// queen & knight corridor, Boden's), level 2 is mate in two with a
// checking or capturing key, and level 3 is mate in two with a
// sacrifice or a quiet key (Philidor's legacy, Pillsbury's quiet rook
// move, the epaulette sacrifice, Lolli's pawn finish). The student
// always plays White.
//
// Every position and every solution line was machine-verified against
// the platform's own chess engine (server/src/boardgames.ts) at build
// time: for mate-in-2 puzzles the verifier proved that no mate in one
// exists, and that after the key move EVERY legal Black reply allows a
// mating move — so the screen can accept any mating move the student
// finds, not only the stored main line. Positions are stored as FEN
// and converted to the engine's ChessState by fenToState below.

import { chessSquareIndex, type ChessState } from "../../server/src/boardgames";

export interface ChessPuzzle {
  id: string;
  /** 1 = mate in 1, 2 = mate in 2, 3 = mate in 2 (sacrifice / quiet key). */
  level: 1 | 2 | 3;
  fen: string;
  /** Main solution line, engine move encoding ("e2e4", promo "e7e8q"). */
  solution: string[];
  titleAr: string;
  titleEn: string;
  hintAr: string;
  hintEn: string;
  explainAr: string;
  explainEn: string;
}

const FEN_PIECES: Record<string, string> = {
  K: "wk", Q: "wq", R: "wr", B: "wb", N: "wn", P: "wp",
  k: "bk", q: "bq", r: "br", b: "bb", n: "bn", p: "bp",
};

/** Converts a FEN string into the shared engine's ChessState. */
export function fenToState(fen: string): ChessState {
  const [placement = "", turn = "w", castling = "-", ep = "-"] = fen.split(" ");
  const board = new Array<string>(64).fill("");
  const rows = placement.split("/");
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r] ?? "") {
      if (/\d/.test(ch)) {
        c += Number(ch);
      } else {
        board[r * 8 + c] = FEN_PIECES[ch] ?? "";
        c += 1;
      }
    }
  }
  return {
    board,
    turn: turn === "b" ? "b" : "w",
    castling: castling === "-" ? "" : castling,
    ep: ep === "-" ? -1 : chessSquareIndex(ep),
    half: 0,
    full: 1,
  };
}

export const CHESS_PUZZLES: ChessPuzzle[] = [
  // ---------------- level 1: mate in 1 ----------------
  {
    id: "back-rank-1",
    level: 1,
    fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
    solution: ["a1a8"],
    titleAr: "مات الصف الأخير",
    titleEn: "Back-Rank Mate",
    hintAr: "ملك الأسود محبوس وراء بيادقه… والرخ يحب الصف الأخير!",
    hintEn: "Black's king is trapped behind its own pawns… and the rook loves the back rank!",
    explainAr: "الرخ يصعد إلى a8 فيعطي كش على طول الصف الثامن. الملك الأسود لا يستطيع الهرب إلى f8 أو h8 لأن الرخ يغطيهما، ولا يستطيع النزول لأن بيادقه الثلاثة (f7 وg7 وh7) تحبس طريقه. الدرس: الملك المحبوس وراء بيادقه ضعيف أمام رخ أو ملكة على الصف الأخير.",
    explainEn: "The rook climbs to a8 and checks along the eighth rank. The black king cannot escape to f8 or h8 because the rook covers both, and it cannot step down because its own three pawns (f7, g7, h7) block the way. The lesson: a king trapped behind its own pawns is weak against a rook or queen on the back rank.",
  },
  {
    id: "arabian-1",
    level: 1,
    fen: "7k/8/5N2/8/8/6R1/8/4K3 w - - 0 1",
    solution: ["g3g8"],
    titleAr: "المات العربي",
    titleEn: "Arabian Mate",
    hintAr: "الحصان على f6 يحرس مربع g8… ماذا لو صعد الرخ إليه؟",
    hintEn: "The knight on f6 guards the g8 square… what if the rook climbs to it?",
    explainAr: "الرخ يصعد إلى g8 معطيًا كش للملك في الزاوية. الملك لا يستطيع أكل الرخ لأن الحصان على f6 يحرس g8، ولا يستطيع الهرب إلى h7 لأن الحصان يغطيها أيضًا. هذا هو «المات العربي» الشهير: رخ وحصان يتعاونان في زاوية الرقعة، وهو من أقدم أنماط المات في تاريخ الشطرنج.",
    explainEn: "The rook climbs to g8 and checks the cornered king. The king cannot capture the rook because the knight on f6 guards g8, and it cannot flee to h7 because the knight covers that too. This is the famous Arabian Mate: a rook and knight cooperating in the corner of the board — one of the oldest mating patterns in chess history.",
  },
  {
    id: "smothered-1",
    level: 1,
    fen: "6rk/6pp/8/6N1/8/8/8/2K5 w - - 0 1",
    solution: ["g5f7"],
    titleAr: "المات المخنوق",
    titleEn: "Smothered Mate",
    hintAr: "الملك الأسود محاط بقطعه هو نفسه من كل جهة… قطعة واحدة تستطيع القفز فوق الجميع!",
    hintEn: "Black's king is surrounded by its own pieces on every side… one piece can jump over them all!",
    explainAr: "الحصان يقفز إلى f7 فيعطي كش. الملك الأسود مخنوق تمامًا: الرخ على g8 والبيدقان على g7 وh7 — قطع الأسود نفسه — تسد كل مربعات الهرب، والحصان بعيد لا يمكن أكله. الدرس: الحصان هو القطعة الوحيدة التي تقفز فوق القطع، ولذلك هو بطل المات المخنوق.",
    explainEn: "The knight jumps to f7 and gives check. The black king is completely smothered: the rook on g8 and the pawns on g7 and h7 — Black's own pieces — block every escape square, and the knight is too far away to be captured. The lesson: the knight is the only piece that jumps over others, which makes it the hero of the smothered mate.",
  },
  {
    id: "kiss-1",
    level: 1,
    fen: "4k3/8/4K3/8/8/Q7/8/8 w - - 0 1",
    solution: ["a3e7"],
    titleAr: "قُبلة الموت",
    titleEn: "The Kiss of Death",
    hintAr: "الملكة تستطيع الوقوف بجوار الملك الأسود مباشرة… لأن ملكنا يحميها.",
    hintEn: "The queen can stand right next to the black king… because our king protects her.",
    explainAr: "الملكة تتقدم إلى e7 ملتصقة بالملك الأسود — وتسمى «قُبلة الموت». الملك لا يستطيع أكلها لأن الملك الأبيض على e6 يحميها، ومربعات d8 وf8 وd7 وf7 كلها مغطاة بالملكة أو الملك. الدرس: في نهايات اللعب، الملك والملكة معًا يصنعان شبكة مات لا مهرب منها.",
    explainEn: "The queen steps to e7, right up against the black king — the 'Kiss of Death'. The king cannot capture her because the white king on e6 protects her, and the squares d8, f8, d7 and f7 are all covered by the queen or the king. The lesson: in the endgame, king and queen together weave a mating net with no escape.",
  },
  {
    id: "promotion-1",
    level: 1,
    fen: "7k/5P2/6K1/8/8/8/8/8 w - - 0 1",
    solution: ["f7f8q"],
    titleAr: "مات الترقية",
    titleEn: "Promotion Mate",
    hintAr: "البيدق على بُعد خطوة واحدة من الترقية… اختر القطعة الصحيحة!",
    hintEn: "The pawn is one step away from promoting… choose the right piece!",
    explainAr: "البيدق يتقدم إلى f8 ويترقى إلى ملكة (أو رخ — كلاهما مات هنا). الملكة الجديدة تعطي كش على طول الصف الثامن، والملك الأبيض على g6 يغطي g7 وh7 فلا مهرب للملك الأسود. الدرس: البيدق المارّ القريب من الترقية قوة هائلة، والترقية إلى ملكة أو رخ هنا تنهي اللعبة فورًا.",
    explainEn: "The pawn steps to f8 and promotes to a queen (or a rook — both are mate here). The new queen checks along the eighth rank, and the white king on g6 covers g7 and h7, leaving the black king no escape. The lesson: a passed pawn one step from promotion is a huge force, and promoting to queen or rook ends the game at once.",
  },
  {
    id: "corner-knight-1",
    level: 1,
    fen: "kB6/B7/P7/3N4/8/8/8/7K w - - 0 1",
    solution: ["d5b6"],
    titleAr: "مات الحصان في الزاوية",
    titleEn: "Corner Knight Mate",
    hintAr: "الأسقفان على a7 وb8 يحرس كلٌّ منهما الآخر، وبيدقنا يغطي b7… ينقص فقط كش الحصان!",
    hintEn: "The bishops on a7 and b8 guard each other, and our pawn covers b7… only the knight's check is missing!",
    explainAr: "الحصان يقفز إلى b6 فيعطي كش للملك المحبوس في زاوية a8. الأسقف على b8 يحرس زميله على a7 فلا يستطيع الملك أكله، والأسقف على a7 يحرس b8، وبيدقنا على a6 يغطي b7 — شبكة كاملة بلا ثغرة! الدرس: قبل أن تعطي الكش، اسأل نفسك دائمًا: أين سيهرب الملك؟",
    explainEn: "The knight jumps to b6 and checks the king trapped in the a8 corner. The bishop on b8 guards its partner on a7 so the king cannot capture it, the bishop on a7 guards b8, and our pawn on a6 covers b7 — a complete net with no gap! The lesson: before giving a check, always ask yourself: where will the king run?",
  },
  {
    id: "epaulette-1",
    level: 1,
    fen: "3rkr2/8/8/5N2/7Q/8/8/6K1 w - - 0 1",
    solution: ["h4e7"],
    titleAr: "مات الأكتاف",
    titleEn: "Epaulette Mate",
    hintAr: "رخا الأسود على d8 وf8 واقفان على كتفي الملك كأنهما شارتا ضابط… ويحبسانه!",
    hintEn: "Black's rooks on d8 and f8 stand on the king's shoulders like an officer's epaulettes… and they trap him!",
    explainAr: "الملكة تتقدم إلى e7 في وجه الملك مباشرة. الرخان الأسودان على d8 وf8 — قطع الأسود نفسه — يسدان مربعي الهرب الجانبيين، والملكة تغطي d7 وf7، والملك لا يستطيع أكل الملكة لأن الحصان على f5 يحميها. سمّي «مات الأكتاف» لأن الرخين يشبهان شارات الكتف في الزي العسكري.",
    explainEn: "The queen steps to e7, right in the king's face. Black's own rooks on d8 and f8 block the sideways escape squares, the queen covers d7 and f7, and the king cannot capture the queen because the knight on f5 protects her. It is called the Epaulette Mate because the two rooks look like the shoulder badges of a military uniform.",
  },
  {
    id: "boden-1",
    level: 1,
    fen: "r1k5/Bp1b1N2/4N3/8/8/8/6B1/1R4K1 w - - 0 1",
    solution: ["g2b7"],
    titleAr: "مات بُودن",
    titleEn: "Boden's Mate",
    hintAr: "الأسقفان يعملان كمقصّين متقاطعين: واحد يغطي b8، والحصانان يغطيان c7 وd8، والرخ يحرس عمود b… من يعطي الكش؟",
    hintEn: "The two bishops work like crossing scissors: one covers b8, the knights cover c7 and d8, and the rook guards the b-file… who gives the check?",
    explainAr: "الأسقف يأكل البيدق على b7 معطيًا كش — وهذا «مات بودن» الشهير. الأسقفان يتقاطعان كالمقص: أسقف a7 يغطي b8، والحصان على e6 يغطي c7، والحصان على f7 يغطي d8، وأسقف الأسود على d7 يسد مربعًا، والملك لا يستطيع أكل الأسقف لأن الرخ على b1 يحرس عموده. الدرس: أسقفان على قطرين متقاطعين حول ملك محبوس قوة قاتلة.",
    explainEn: "The bishop captures the pawn on b7 with check — the famous Boden's Mate. The two bishops cross like scissors: the bishop on a7 covers b8, the knight on e6 covers c7, the knight on f7 covers d8, Black's own bishop on d7 blocks a square, and the king cannot capture the bishop because the rook on b1 guards its file. The lesson: two bishops on crossing diagonals around a trapped king are a deadly force.",
  },
  {
    id: "corridor-1",
    level: 1,
    fen: "7k/7p/4N3/8/8/8/8/3QK3 w - - 0 1",
    solution: ["d1d8"],
    titleAr: "مات الملكة والحصان",
    titleEn: "Queen & Knight Mate",
    hintAr: "الحصان على e6 يغطي g7… فماذا يفعل الملك إذا جاءه كش على الصف الأخير؟",
    hintEn: "The knight on e6 covers g7… so what can the king do if a check lands on the back rank?",
    explainAr: "الملكة تصعد إلى d8 معطية كش على طول الصف الثامن. الملك الأسود محبوس: بيدقه على h7 يسد مربعًا، والحصان على e6 يغطي g7، والملكة نفسها تغطي g8. الدرس: الحصان شريك مثالي للملكة لأنه يغطي المربعات التي لا تصل إليها.",
    explainEn: "The queen climbs to d8 and checks along the eighth rank. The black king is trapped: its pawn on h7 blocks one square, the knight on e6 covers g7, and the queen herself covers g8. The lesson: the knight is the queen's perfect partner because it covers the squares she cannot reach.",
  },
  // ---------------- level 2: mate in 2 ----------------
  {
    id: "deflect-2",
    level: 2,
    fen: "r5k1/5ppp/8/8/8/B7/3Q4/3R2K1 w - - 0 1",
    solution: ["d2d8", "a8d8", "d1d8"],
    titleAr: "تضحية الملكة على الصف الأخير",
    titleEn: "Back-Rank Queen Sacrifice",
    hintAr: "الرخ الأسود على a8 هو الحارس الوحيد للصف الأخير… ماذا لو أجبرناه على ترك مكانه أو أكل قطعة ثمينة؟",
    hintEn: "Black's rook on a8 is the only guard of the back rank… what if we force it to move or capture something valuable?",
    explainAr: "الملكة تصعد إلى d8 معطية كش. الرخ الأسود مجبر على أكلها (لا مهرب للملك ولا حاجز ممكن)، وعندها يأكل الرخ الأبيض على d8 فيكمل المات: الملك محبوس ببيادقه والرخ يغطي الصف كله. الدرس: أحيانًا نضحي بالملكة لنجرّ الحارس بعيدًا عن واجبه — وهذا اسمه «إبعاد الحارس».",
    explainEn: "The queen climbs to d8 with check. Black's rook is forced to capture her (the king has no escape and no block is possible), and then the white rook captures on d8 completing the mate: the king is trapped by its own pawns and the rook covers the whole rank. The lesson: sometimes we sacrifice the queen to drag the guard away from its duty — this is called deflection.",
  },
  {
    id: "bishop-block-2",
    level: 2,
    fen: "6k1/3b1ppp/8/8/Q7/8/8/R5K1 w - - 0 1",
    solution: ["a4a8", "d7e8", "a8e8"],
    titleAr: "مات رغم حاجز الأسقف",
    titleEn: "Mate Despite the Bishop Block",
    hintAr: "كش على الصف الأخير… لكن الأسقف الأسود يستطيع الوقوف حاجزًا. فكّر: ماذا بعد أن يقف؟",
    hintEn: "A back-rank check… but Black's bishop can step in as a block. Think: what happens after it does?",
    explainAr: "الملكة تعطي كش من a8 على طول الصف الثامن. الملك لا يستطيع الهرب، لكن الأسقف الأسود يقف حاجزًا على e8 — وعندها تأكله الملكة وتنتهي اللعبة: الملكة على e8 تغطي الصف كله والملك محبوس ببيادقه. الدرس: الحاجز الذي يقف أمام الكش قد يصبح هو نفسه ضحية الكش التالي.",
    explainEn: "The queen checks from a8 along the eighth rank. The king cannot escape, but Black's bishop blocks on e8 — and then the queen simply captures it and the game is over: the queen on e8 covers the whole rank and the king is trapped by its own pawns. The lesson: the piece that blocks a check can itself become the victim of the next check.",
  },
  {
    id: "promotion-trap-2",
    level: 2,
    fen: "r6k/5P1p/7K/8/8/8/8/5R2 w - - 0 1",
    solution: ["f7f8q", "a8f8", "f1f8"],
    titleAr: "فخ الترقية",
    titleEn: "The Promotion Trap",
    hintAr: "رقِّ البيدق أولًا… الرخ الأسود سيأكل الملكة الجديدة جائعًا، لكن رخنا ينتظر على العمود نفسه!",
    hintEn: "Promote the pawn first… Black's rook will greedily eat the new queen, but our rook is waiting on the same file!",
    explainAr: "البيدق يترقى إلى ملكة معطيًا كش. الرخ الأسود مجبر على أكلها لأنه لا مهرب للملك، وعندها يأكل الرخ الأبيض الرخَ الأسود على f8 فيعطي المات: الملك الأبيض على h6 يغطي g7، وبيدق الأسود على h7 يسد مربعًا. الدرس: الترقية قد تكون طُعمًا يجرّ قطعة العدو إلى مربع مميت.",
    explainEn: "The pawn promotes to a queen with check. Black's rook is forced to capture her because the king has no escape, and then the white rook captures that rook on f8 and delivers mate: the white king on h6 covers g7, and Black's pawn on h7 blocks a square. The lesson: a promotion can be bait that drags an enemy piece onto a fatal square.",
  },
  {
    id: "back-rank-army-2",
    level: 2,
    fen: "r6k/7p/4N3/8/7Q/8/8/3RK3 w - - 0 1",
    solution: ["h4d8", "a8d8", "d1d8"],
    titleAr: "هجوم الصف الأخير",
    titleEn: "Back-Rank Attack",
    hintAr: "ثلاث قطع بيضاء تنظر إلى الصف الأخير… الملكة تستطيع الوصول إلى d8 على القطر الطويل!",
    hintEn: "Three white pieces are eyeing the back rank… the queen can reach d8 along the long diagonal!",
    explainAr: "الملكة تنطلق على القطر إلى d8 معطية كش، فيأكلها الرخ الأسود مجبرًا (لا مهرب للملك ولا حاجز ممكن لأن الرخ لا يستطيع تجاوز الملكة)، ثم يأكل الرخ الأبيض على d8 بالمات: الحصان على e6 يغطي g7، وبيدق الأسود على h7 يسد مربعًا، والرخ يغطي الصف الثامن كله. الدرس: عندما تتكاثر قطعك حول ملك العدو، التضحية الأولى تفتح الباب للضربة الأخيرة.",
    explainEn: "The queen darts along the diagonal to d8 with check, Black's rook is forced to capture her (the king has no escape and no block is possible because the rook cannot jump over the queen), and then the white rook captures on d8 with mate: the knight on e6 covers g7, Black's pawn on h7 blocks a square, and the rook covers the whole eighth rank. The lesson: when your pieces crowd around the enemy king, the first sacrifice opens the door for the final blow.",
  },
  // ---------------- level 3: mate in 2, sacrifice / quiet keys ----------------
  {
    id: "philidor-3",
    level: 3,
    fen: "r6k/1b4pp/7N/3Q4/8/8/8/2K5 w - - 0 1",
    solution: ["d5g8", "a8g8", "h6f7"],
    titleAr: "مات فيليدور المخنوق",
    titleEn: "Philidor's Smothered Mate",
    hintAr: "تضحية ملكة صادمة على g8! لا تخف من إعطاء أقوى قطعة لديك إذا كان الحصان ينتظر دوره.",
    hintEn: "A shocking queen sacrifice on g8! Don't fear giving up your strongest piece if the knight is waiting for its turn.",
    explainAr: "هذا هو «تراث فيليدور» الشهير منذ عام 1749: الملكة تضحي بنفسها على g8، والرخ الأسود مجبر على أكلها لأن الحصان على h6 يحميها فلا يستطيع الملك أكلها. ثم يقفز الحصان إلى f7 بالمات المخنوق: الملك محاط برخّه وبيدقه. الدرس: قيمة القطعة ليست ثابتة — ملكة تُضحّى في وقتها تساوي أكثر من ملكة خاملة.",
    explainEn: "This is the famous 'Philidor's Legacy' from 1749: the queen sacrifices herself on g8, and Black's rook is forced to capture because the knight on h6 protects her, so the king cannot take her. Then the knight jumps to f7 with a smothered mate: the king is surrounded by its own rook and pawn. The lesson: a piece's value is not fixed — a queen sacrificed at the right moment is worth more than an idle queen.",
  },
  {
    id: "pillsbury-3",
    level: 3,
    fen: "6k1/3N1p1p/4b3/8/8/B7/1B6/2KR4 w - - 0 1",
    solution: ["d1g1", "e6g4", "g1g4"],
    titleAr: "مات بيلسبري",
    titleEn: "Pillsbury's Mate",
    hintAr: "الرخ يستطيع إعطاء كش على عمود g المفتوح! الأسقف الأسود سيضطر للوقوف حاجزًا في طريق الرخ… وعندها يأكله الرخ.",
    hintEn: "The rook can check up the open g-file! Black's bishop will have to block the rook's path… and then the rook eats it.",
    explainAr: "هذا «مات بيلسبري»: الرخ يعطي كش من g1 على طول عمود g المفتوح. الملك لا يستطيع الهرب (الأسقف على b2 يغطي h8، والأسقف على a3 والحصان على d7 يغطيان f8، والبيادق تحبس الملك)، فيقف الأسقف الأسود حاجزًا على g4 — وعندها يأكله الرخ ويكمل المات على العمود نفسه. الدرس: عندما تكون شبكة المات جاهزة، الكش على العمود المفتوح يجبر العدو على وضع قطعه في طريقك.",
    explainEn: "This is Pillsbury's Mate: the rook checks from g1 up the open g-file. The king cannot escape (the bishop on b2 covers h8, the bishop on a3 and the knight on d7 cover f8, and the pawns trap the king), so Black's bishop blocks on g4 — and then the rook captures it and completes the mate on the same file. The lesson: when the mating net is ready, a check up the open file forces the enemy to put its pieces in your path.",
  },
  {
    id: "epaulette-sac-3",
    level: 3,
    fen: "2rkr3/RQ6/4bN2/8/8/8/8/6K1 w - - 0 1",
    solution: ["b7d7", "e6d7", "a7d7"],
    titleAr: "مات الأكتاف بالتضحية",
    titleEn: "Epaulette Sacrifice",
    hintAr: "الملكة تستطيع الذهاب إلى d7 في وجه الملك… الأسقف الأسود سيأكلها، لكن الرخ على a7 والحصان أكملا الشبكة.",
    hintEn: "The queen can go to d7, in the king's face… Black's bishop will eat her, but the rook on a7 and the knight have completed the net.",
    explainAr: "الملكة تتقدم إلى d7 في وجه الملك الأسود. الملك لا يستطيع أكلها لأن الحصان على f6 يحميها، فيأكلها الأسقف الأسود مجبرًا — وعندها ينطلق الرخ على طول الصف السابع ويأكل على d7 بالمات: الحصان يحرس d7 فلا يستطيع الملك أكله، والرخان الأسودان على c8 وe8 يسدان الهرب الجانبي كأنهما شارتا كتف. الدرس: التضحية الناجحة تُحسب حتى النهاية قبل أن تُلعب.",
    explainEn: "The queen steps to d7, in the black king's face. The king cannot capture her because the knight on f6 protects her, so Black's bishop is forced to take her — and then the rook sweeps along the seventh rank and captures on d7 with mate: the knight guards d7 so the king cannot take it, and Black's rooks on c8 and e8 block the sideways escapes like shoulder badges. The lesson: a successful sacrifice is calculated to the very end before it is played.",
  },
  {
    id: "lolli-3",
    level: 3,
    fen: "7k/r6p/4NNP1/7Q/8/8/8/2K4R w - - 0 1",
    solution: ["h5h7", "a7h7", "g6g7"],
    titleAr: "مات لولي — البيدق ينهيها",
    titleEn: "Lolli's Mate — The Pawn Finishes It",
    hintAr: "الملكة تستطيع أكل بيدق h7 (الحصان على f6 يحميها)… الرخ الأسود سيأكلها على طول الصف، لكن بيدقنا المتقدم ينتظر لحظته والحصان الآخر يحرس مربعه الأخير!",
    hintEn: "The queen can capture the h7 pawn (the knight on f6 protects her)… Black's rook will take her along the rank, but our advanced pawn is waiting for its moment and the other knight guards its final square!",
    explainAr: "هذا «مات لولي»: الملكة تأكل بيدق h7 معطية كش، والملك لا يستطيع أكلها لأن الحصان على f6 يحميها، فيأكلها الرخ الأسود مجبرًا. ثم تأتي المفاجأة: البيدق الأبيض يتقدم من g6 إلى g7 فيعطي كش — البيدق يهاجم h8 ويغطي g8، والحصان على e6 يحرس g7 فلا يستطيع الملك أكله، والرخ الأسود على h7 مثبّت في مكانه برخنا على h1 فلا يستطيع أكل البيدق لأنه سيكشف الكش على ملكه! الدرس: البيدق القريب من ملك العدو قد يكون هو بطل المات، لا الملكة.",
    explainEn: "This is Lolli's Mate: the queen captures the h7 pawn with check, the king cannot take her because the knight on f6 protects her, so Black's rook is forced to take her. Then comes the surprise: the white pawn advances from g6 to g7 and gives check — the pawn attacks h8 and covers g8, the knight on e6 guards g7 so the king cannot capture it, and Black's rook on h7 is pinned in place by our rook on h1, so it cannot capture the pawn without exposing its king! The lesson: a pawn near the enemy king can be the mating hero, not the queen.",
  },
];

export const CHESS_LEVELS: { level: 1 | 2 | 3; titleAr: string; titleEn: string; descAr: string; descEn: string }[] = [
  {
    level: 1,
    titleAr: "المستوى الأول: مات في حركة واحدة",
    titleEn: "Level 1: Mate in One",
    descAr: "تسعة أنماط مات كلاسيكية — حرّك قطعة واحدة صحيحة وتنتهي اللعبة",
    descEn: "Nine classic mating patterns — one correct move ends the game",
  },
  {
    level: 2,
    titleAr: "المستوى الثاني: مات في حركتين",
    titleEn: "Level 2: Mate in Two",
    descAr: "كش أول يجبر الأسود على رد واحد… ثم الضربة الأخيرة",
    descEn: "A first check forces Black's reply… then the final blow",
  },
  {
    level: 3,
    titleAr: "المستوى الثالث: تضحيات وحركات هادئة",
    titleEn: "Level 3: Sacrifices & Quiet Keys",
    descAr: "مات في حركتين بمفاتيح صادمة: تضحية ملكة أو حركة صامتة قاتلة",
    descEn: "Mate in two with shocking keys: a queen sacrifice or a silent killer move",
  },
];
