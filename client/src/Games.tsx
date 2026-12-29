// ركن الترفيه التعليمي — educational games rebuilt for real interaction.
// Six games, all sampled live from the platform's own question banks via the
// same `startExam` action the exams use:
//   speed     — timed MCQ race with combo, hearts and a shrinking timer
//   truefalse — true/false streak challenge with a per-round timer
//   order     — drag items into the right order (numbers / alphabetical)
//   match     — drag answer chips onto their questions
//   classify  — drag question cards into one of two subject bins
//   memory    — 3D flip-card question/answer matching
// Every game has a how-to explainer and a difficulty picker before it starts.
// Results are saved with `recordGameResult` (points, daily-challenge bonus)
// and summarized by `getGameStats` / `getGameLeaderboard`.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
BadgeCheck, Bird, Bomb, Bone, Brain, CircuitBoard, ScanSearch, CalendarCheck, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, CloudSun, Compass, Dna,
Crown, Dices, Droplets, Feather, Flame, Gamepad2, Gauge, Globe, TrafficCone, Gift, Grid3x3, GripVertical, Hand, Heart, HelpCircle, Landmark, Layers, LayoutGrid, Lightbulb, ListOrdered,
Magnet, Medal, Moon, Network, Mountain, Pizza, Play, Puzzle, Rocket, ScrollText, Shapes, ShieldCheck, ShieldPlus, ShoppingBag, Sigma, SpellCheck, Sparkles, Sprout, Star, Sun, Swords, Target, ThermometerSun, Timer, TrainFront, Triangle, Trophy, Type,
Users, Volume2, ClipboardList, Building2, MessagesSquare, PenLine, Headphones, VolumeX, Vote, Wallet, Waves, X, Zap, Hexagon, KeyRound, Languages, Home, TrendingUp, Podcast, ChefHat, FlaskConical, Clapperboard, Volleyball, AudioLines, Ambulance, Camera, Shirt, PawPrint, Orbit, Pyramid, TreePalm, Biohazard, Mic, Car, Map, Plane, Bot, Fish, FerrisWheel, Snowflake, Film, Ship, Dam, Wind,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { DuelHome } from "./Duel";
import { WordRaceHome } from "./WordRace";
import { ArcadeHome, ARCADE_META, ARCADE_ORDER } from "./Arcade";
import { PuzzleHome, type PuzzleKind } from "./PuzzleGames";
import { FlashcardsScreen } from "./Flashcards";
import { FocusScreen } from "./Focus";
import { StoreScreen, WeeklyLeagueSection } from "./Store";
import { profileStyleOf } from "./profileStyles";
import { RankBadge } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import type { BoardGameKind } from "../../server/src/boardgames";
import { UserAvatar } from "./UserAvatar";
import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, stageOfGrade, subjectName,
t, type DictKey, type Lang, type StageId,
} from "./i18n";

export type GameType = "speed" | "truefalse" | "order" | "match" | "classify" | "memory";
export type Difficulty = "easy" | "normal" | "hard";
type Q = ApiResponse<typeof api, "startExam">["questions"][number];
type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type GameStats = ApiResponse<typeof api, "getGameStats">;

export interface GameOutcome {
  correct: number;
  total: number;
  points: number;
  durationSec: number;
}

export function localToday(): string {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

// Order matters: the daily-challenge hash must mirror the server's GAME_TYPES.
const GAME_ORDER: GameType[] = ["speed", "truefalse", "order", "match", "classify", "memory"];

/** Deterministic daily-challenge game for a local date. Mirrors the server formula. */
export function dailyGameFor(dateStr: string): GameType {
  let sum = 0;
  for (let i = 0; i < dateStr.length; i++) sum += dateStr.charCodeAt(i) * (i + 1);
  return GAME_ORDER[sum % GAME_ORDER.length]!;
}

export const GAME_META: Record<GameType, { icon: typeof Zap; nameKey: DictKey; descKey: DictKey; howKey: DictKey }> = {
  speed: { icon: Zap, nameKey: "gameSpeed", descKey: "gameSpeedDesc", howKey: "howSpeed" },
  truefalse: { icon: Check, nameKey: "gameTrueFalse", descKey: "gameTrueFalseDesc", howKey: "howTrueFalse" },
  order: { icon: ListOrdered, nameKey: "gameOrder", descKey: "gameOrderDesc", howKey: "howOrder" },
  match: { icon: Puzzle, nameKey: "gameMatch", descKey: "gameMatchDesc", howKey: "howMatch" },
  classify: { icon: Shapes, nameKey: "gameClassify", descKey: "gameClassifyDesc", howKey: "howClassify" },
  memory: { icon: Brain, nameKey: "gameMemory", descKey: "gameMemoryDesc", howKey: "howMemory" },
};

type RecentGameRow = GameStats["recent"][number];

/** Icon / title / subtitle for one recent-results row, shared by the
 * games hub and the Progress tab. Match rows (board games, live duels)
 * share the points pool with the question games and render with their
 * own labels instead of a subject/grade line. */
export function recentGameDisplay(lang: Lang, r: RecentGameRow): { Icon: typeof Zap; title: string; sub: string } {
  switch (r.gameType) {
    case "chess":
    case "connect4":
    case "tictactoe":
    case "checkers":
    case "othello":
    case "gomoku":
    case "mancala":
    case "dots":
    case "breakthrough":
    case "ultimate":
    case "quoridor":
    case "snakes": {
      const Meta = ARCADE_META[r.gameType];
      return { Icon: Meta.icon, title: t(lang, Meta.nameKey), sub: r.localDate };
    }
    case "duel":
      return {
        Icon: Swords,
        title: `${t(lang, "duelTitle")} · ${subjectName(r.subject, lang)}`,
        sub: `${gradeName(r.grade, lang)} · ${r.localDate}`,
      };
    case "wordrace":
      return { Icon: Zap, title: t(lang, "wordRaceTitle"), sub: r.localDate };
    case "focus":
      return { Icon: Timer, title: t(lang, "focusTitle"), sub: r.localDate };
    case "community":
      return {
        Icon: BadgeCheck,
        title: t(lang, "recentCommunity"),
        sub: `${subjectName(r.subject, lang)} · ${r.localDate}`,
      };
    case "admin":
      return {
        Icon: ShieldCheck,
        title: t(lang, "recentAdmin"),
        sub: r.localDate,
      };
    case "quest":
      return { Icon: ScrollText, title: t(lang, "recentQuest"), sub: r.localDate };
    case "rewardbox":
      return { Icon: Gift, title: t(lang, "recentRewardBox"), sub: r.localDate };
    case "tournament":
      return { Icon: Trophy, title: t(lang, "recentTournament"), sub: r.localDate };
    case "friend":
      return { Icon: Users, title: t(lang, "recentFriend"), sub: r.localDate };
    case "sudoku":
      return { Icon: Grid3x3, title: t(lang, "puzzleSudoku"), sub: r.localDate };
    case "g2048":
      return { Icon: LayoutGrid, title: t(lang, "puzzle2048"), sub: r.localDate };
    case "minesweeper":
      return { Icon: Bomb, title: t(lang, "puzzleMines"), sub: r.localDate };
    case "season":
      return { Icon: Sparkles, title: t(lang, "recentSeason"), sub: r.localDate };
    case "contest":
      return { Icon: Trophy, title: t(lang, "recentContest"), sub: r.localDate };
    case "teambattle":
      return { Icon: Users, title: t(lang, "recentTeamBattle"), sub: r.localDate };
    case "mental":
      return { Icon: Zap, title: lang === "ar" ? "تحدي الحساب الذهني" : "Mental math challenge", sub: r.localDate };
    case "dictation":
      return { Icon: ScrollText, title: lang === "ar" ? "تحدي الإملاء" : "Dictation challenge", sub: r.localDate };
    case "speedread":
      return { Icon: Timer, title: lang === "ar" ? "تدريب القراءة السريعة" : "Speed-reading training", sub: r.localDate };
    case "wordbuild":
      return { Icon: Type, title: lang === "ar" ? "لعبة بناء الكلمات العربية" : "Arabic word builder", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "chesspuzzle":
      return { Icon: Crown, title: lang === "ar" ? "ألغاز شطرنج تعليمية" : "Educational chess puzzles", sub: r.localDate };
    case "multirace":
      return { Icon: Rocket, title: lang === "ar" ? "سباق جداول الضرب" : "Multiplication tables race", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "cyber":
      return { Icon: ShieldCheck, title: lang === "ar" ? "اختبار الأمن السيبراني للأطفال" : "Cyber safety for kids quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "rhetoric":
      return { Icon: Feather, title: lang === "ar" ? "اختبار ورشة البلاغة العربية" : "Arabic rhetoric workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "projectile":
      return { Icon: Target, title: lang === "ar" ? "اختبار محاكاة حركة المقذوفات" : "Projectile motion simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "magnet":
      return { Icon: Magnet, title: lang === "ar" ? "اختبار مختبر المغناطيس والبوصلة" : "Magnet & compass lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "bridge":
      return { Icon: Landmark, title: lang === "ar" ? "اختبار بناء الجسور" : "Bridge building quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "photosynthesis":
      return { Icon: Sprout, title: lang === "ar" ? "اختبار محاكاة البناء الضوئي" : "Photosynthesis simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fractions":
      return { Icon: Pizza, title: lang === "ar" ? "اختبار لعبة الكسور البصرية" : "Visual fractions game quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "starmap":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار خريطة النجوم والكوكبات" : "Star map & constellations quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "poetry":
      return { Icon: Feather, title: lang === "ar" ? "اختبار ورشة الشعر والقافية" : "Poetry & rhyme workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "volcano":
      return { Icon: Mountain, title: lang === "ar" ? "اختبار محاكاة البراكين والزلازل المتقدمة" : "Advanced volcano & earthquake simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "soundwaves":
      return { Icon: Volume2, title: lang === "ar" ? "اختبار مختبر الصوت والموجات المتقدم" : "Advanced sound & waves lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "energycity":
      return { Icon: Zap, title: lang === "ar" ? "اختبار مدينة الطاقة" : "Energy city quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "celljourney":
      return { Icon: Dna, title: lang === "ar" ? "اختبار رحلة داخل الخلية الحية" : "Journey inside the living cell quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "weathersim":
      return { Icon: CloudSun, title: lang === "ar" ? "اختبار محاكاة الطقس المتقدمة" : "Advanced weather simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "calligraphy":
      return { Icon: Feather, title: lang === "ar" ? "اختبار ورشة الخط العربي" : "Arabic calligraphy workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "primes":
      return { Icon: Sigma, title: lang === "ar" ? "مغامرة الأعداد الأولية" : "Prime numbers adventure", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "genetics":
      return { Icon: Dna, title: lang === "ar" ? "اختبار مختبر الوراثة والجينات" : "Genetics & heredity lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fossils":
      return { Icon: Bone, title: lang === "ar" ? "اختبار رحلة الحفريات والديناصورات" : "Fossils & dinosaurs dig quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "oceandepths":
      return { Icon: Waves, title: lang === "ar" ? "اختبار رحلة أعماق المحيط" : "Ocean depths journey quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "pendulum":
      return { Icon: Timer, title: lang === "ar" ? "اختبار مختبر البندول" : "Pendulum lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "greenhouse":
      return { Icon: ThermometerSun, title: lang === "ar" ? "اختبار محاكاة الاحتباس الحراري" : "Greenhouse effect simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "mapscoords":
      return { Icon: Compass, title: lang === "ar" ? "اختبار ورشة الخرائط وخطوط الطول والعرض" : "Maps & coordinates workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "population":
      return { Icon: Users, title: lang === "ar" ? "اختبار محاكاة نمو السكان" : "Population growth simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "friction":
      return { Icon: Triangle, title: lang === "ar" ? "اختبار مختبر الاحتكاك والمنحدرات" : "Friction & inclines lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "egypttrain":
      return { Icon: TrainFront, title: lang === "ar" ? "اختبار رحلة قطار مصر التاريخي" : "Historic Egypt train journey quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "tides":
      return { Icon: Waves, title: lang === "ar" ? "اختبار محاكاة المد والجزر" : "Tides simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "hamza":
      return { Icon: SpellCheck, title: lang === "ar" ? "اختبار ورشة الهمزات والإملاء" : "Hamza & spelling workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "traffic":
      return { Icon: TrafficCone, title: lang === "ar" ? "اختبار مدينة المرور" : "Traffic city quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "rockcycle":
      return { Icon: Layers, title: lang === "ar" ? "اختبار محاكاة دورة الصخور" : "Rock cycle simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "immune":
      return { Icon: ShieldPlus, title: lang === "ar" ? "اختبار محاكاة جهاز المناعة" : "Immune system simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "probability":
      return { Icon: Dices, title: lang === "ar" ? "اختبار مختبر الاحتمالات" : "Probability lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "logicgates":
      return { Icon: CircuitBoard, title: lang === "ar" ? "اختبار ورشة البوابات المنطقية" : "Logic gates workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "earthlayers":
      return { Icon: Globe, title: lang === "ar" ? "اختبار رحلة طبقات الأرض" : "Earth layers journey quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "forensic":
      return { Icon: ScanSearch, title: lang === "ar" ? "اختبار مختبر الطب الشرعي" : "Forensic science lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "hieroglyphs":
      return { Icon: ScrollText, title: lang === "ar" ? "اختبار ورشة الهيروغليفية" : "Hieroglyphs workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "internet":
      return { Icon: Network, title: lang === "ar" ? "اختبار محاكاة شبكة الإنترنت" : "Internet network simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "naturalselection":
      return { Icon: Bird, title: lang === "ar" ? "اختبار محاكاة الانتخاب الطبيعي" : "Natural selection simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "osmosis":
      return { Icon: Droplets, title: lang === "ar" ? "اختبار مختبر الانتشار والتناضح" : "Diffusion & osmosis lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "beecolony":
      return { Icon: Hexagon, title: lang === "ar" ? "اختبار خلية النحل والتلقيح" : "Bee colony & pollination quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "cryptography":
      return { Icon: KeyRound, title: lang === "ar" ? "اختبار ورشة الشفرات والتشفير" : "Codes & cryptography workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "desalination":
      return { Icon: Droplets, title: lang === "ar" ? "اختبار محطة تحلية المياه" : "Water desalination station quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "soil":
      return { Icon: Sprout, title: lang === "ar" ? "اختبار مختبر التربة والزراعة" : "Soil & agriculture lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "voting":
      return { Icon: Vote, title: lang === "ar" ? "اختبار محاكاة التصويت والانتخابات" : "Voting & elections simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "budget":
      return { Icon: Wallet, title: lang === "ar" ? "اختبار محاكاة الميزانية والبنك" : "Budget & bank simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "homedesign":
      return { Icon: Home, title: lang === "ar" ? "اختبار ورشة تصميم منزل" : "Home design workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "stockmarket":
      return { Icon: TrendingUp, title: lang === "ar" ? "اختبار محاكاة سوق الأسهم" : "Stock market simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "podcast":
      return { Icon: Podcast, title: lang === "ar" ? "اختبار ورشة إنتاج بودكاست" : "Podcast production workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "restaurant":
      return { Icon: ChefHat, title: lang === "ar" ? "اختبار محاكاة إدارة مطعم" : "Restaurant management simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "perfume":
      return { Icon: FlaskConical, title: lang === "ar" ? "اختبار مختبر تركيب العطور" : "Perfume blending lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "shortfilm":
      return { Icon: Clapperboard, title: lang === "ar" ? "اختبار ورشة صناعة فيلم قصير" : "Short film workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "football":
      return { Icon: Volleyball, title: lang === "ar" ? "اختبار محاكاة إدارة فريق كرة قدم" : "Football manager simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "musicstudio":
      return { Icon: AudioLines, title: lang === "ar" ? "اختبار أستوديو تأليف موسيقى" : "Music composition studio quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "gamemaker":
      return { Icon: Gamepad2, title: lang === "ar" ? "اختبار ورشة صناعة ألعاب فيديو" : "Video game maker workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "emergency":
      return { Icon: Ambulance, title: lang === "ar" ? "اختبار محاكاة غرفة الطوارئ" : "Emergency room simulation quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "photography":
      return { Icon: Camera, title: lang === "ar" ? "اختبار ورشة التصوير الفوتوغرافي" : "Photography workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fashion":
      return { Icon: Shirt, title: lang === "ar" ? "اختبار ورشة تصميم الأزياء" : "Fashion design workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "reserve":
      return { Icon: PawPrint, title: lang === "ar" ? "اختبار إدارة المحمية الطبيعية" : "Nature reserve management quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "mars":
      return { Icon: Orbit, title: lang === "ar" ? "اختبار بناء مستعمرة على المريخ" : "Mars colony quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "pyramid":
      return { Icon: Pyramid, title: lang === "ar" ? "اختبار بناء الهرم الأكبر" : "Great Pyramid builder quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "island":
      return { Icon: TreePalm, title: lang === "ar" ? "اختبار النجاة على جزيرة مهجورة" : "Desert-island survival quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "epidemic":
      return { Icon: Biohazard, title: lang === "ar" ? "اختبار مكافحة وباء في مدينة" : "Epidemic control quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "dubbing":
      return { Icon: Mic, title: lang === "ar" ? "اختبار أستوديو دبلجة الكرتون" : "Cartoon dubbing studio quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "racecar":
      return { Icon: Car, title: lang === "ar" ? "اختبار هندسة سيارة سباق" : "Race-car engineering quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fantasyworld":
      return { Icon: Map, title: lang === "ar" ? "اختبار بناء عالم خيالي وخرائطه" : "Fantasy world builder quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "cairometro":
      return { Icon: TrainFront, title: lang === "ar" ? "اختبار قيادة مترو القاهرة" : "Cairo metro driving quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "restoration":
      return { Icon: Landmark, title: lang === "ar" ? "اختبار ترميم الآثار الفرعونية" : "Pharaonic restoration quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "atc":
      return { Icon: Plane, title: lang === "ar" ? "اختبار برج المراقبة الجوية" : "Air traffic control quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "robotrace":
      return { Icon: Bot, title: lang === "ar" ? "اختبار سباق الروبوتات" : "Robot race quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "redsea":
      return { Icon: Fish, title: lang === "ar" ? "اختبار غواصة البحر الأحمر" : "Red Sea submarine quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "amusement":
      return { Icon: FerrisWheel, title: lang === "ar" ? "اختبار إدارة مدينة الملاهي" : "Amusement park management quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "antarctic":
      return { Icon: Snowflake, title: lang === "ar" ? "اختبار البعثة القطبية الجنوبية" : "Antarctic expedition quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "animationstudio":
      return { Icon: Film, title: lang === "ar" ? "اختبار أستوديو الرسوم المتحركة" : "Frame animation studio quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "suez":
      return { Icon: Ship, title: lang === "ar" ? "اختبار عبور قناة السويس" : "Suez Canal transit quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "dam":
      return { Icon: Dam, title: lang === "ar" ? "اختبار إدارة سد ومياه النيل" : "Nile dam management quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "weatherballoon":
      return { Icon: Wind, title: lang === "ar" ? "اختبار إطلاق بالون الطقس" : "Weather balloon launch quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "glassblowing":
      return { Icon: Flame, title: lang === "ar" ? "اختبار ورشة نفخ الزجاج" : "Glassblowing workshop quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fishfarm":
      return { Icon: Fish, title: lang === "ar" ? "اختبار المزرعة السمكية" : "Fish farm quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "hotairballoon":
      return { Icon: Compass, title: lang === "ar" ? "اختبار رحلة منطاد حول مصر" : "Hot-air balloon over Egypt quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "voicetutor":
      return { Icon: Mic, title: lang === "ar" ? "اختبار المدرس الصوتي التفاعلي" : "Interactive voice tutor quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "examhall":
      return { Icon: ClipboardList, title: lang === "ar" ? "اختبار لجنة الامتحان الحقيقية" : "Real exam hall quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "digitaltwin":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار توأمك الرقمي" : "Digital twin quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "city3d":
      return { Icon: Building2, title: lang === "ar" ? "اختبار مدينة امتحانك ثلاثية الأبعاد" : "Emtehanak 3D city quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "bodyjourney":
      return { Icon: Heart, title: lang === "ar" ? "اختبار رحلة جوه جسم الإنسان" : "Inside the human body quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "magiccamera":
      return { Icon: Camera, title: lang === "ar" ? "اختبار الكاميرا السحرية" : "Magic camera quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "debateai":
      return { Icon: MessagesSquare, title: lang === "ar" ? "اختبار المناظرة مع الذكاء الاصطناعي" : "AI debate quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "examstudio":
      return { Icon: PenLine, title: lang === "ar" ? "اختبار استوديو صناعة الامتحانات" : "Exam studio quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "audiolibrary":
      return { Icon: Headphones, title: lang === "ar" ? "اختبار المكتبة الصوتية" : "Audio library quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "signcamera":
      return { Icon: Hand, title: lang === "ar" ? "اختبار مترجم لغة الإشارة بالكاميرا" : "Sign-language camera quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "spacevoyage":
      return { Icon: Mic, title: lang === "ar" ? "اختبار الرحلة الفضائية للمريخ" : "Mars space voyage quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "inventionlab":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار مختبر الاختراعات" : "Invention lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "egyptages":
      return { Icon: Landmark, title: lang === "ar" ? "اختبار مصر عبر العصور" : "Egypt through the ages quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "lessonfilm":
      return { Icon: Film, title: lang === "ar" ? "اختبار استوديو فيلم الدرس" : "Lesson film studio quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "voicetranslate":
      return { Icon: Languages, title: lang === "ar" ? "اختبار المترجم الفوري الصوتي" : "Voice translator quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fitnesscam":
      return { Icon: Heart, title: lang === "ar" ? "اختبار المدرب الرياضي بالكاميرا" : "Camera fitness coach quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "historytrial":
      return { Icon: Landmark, title: lang === "ar" ? "اختبار المحاكمة التاريخية" : "Historical trial quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "realstock":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار البورصة الحقيقية الافتراضية" : "Real-price virtual stock quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "deepdive":
      return { Icon: Fish, title: lang === "ar" ? "اختبار الغوص تحت البحر" : "Deep-sea dive quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "universeatlas":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار أطلس الكون" : "Universe atlas quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "virtualdoctor":
      return { Icon: Heart, title: lang === "ar" ? "اختبار الطبيب الافتراضي التعليمي" : "Virtual doctor quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "futurecity":
      return { Icon: Building2, title: lang === "ar" ? "اختبار مهندس مدن ٢٠٥٠" : "Future cities 2050 quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "sciencedetective":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار محقق الجرائم العلمية" : "Science detective quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "orchestracam":
      return { Icon: Mic, title: lang === "ar" ? "اختبار قائد الأوركسترا بالكاميرا" : "Camera orchestra conductor quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "smartfarmer":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار المزارع الذكي" : "Smart farmer quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "fighterpilot":
      return { Icon: Compass, title: lang === "ar" ? "اختبار الطيار المقاتل التعليمي" : "Fighter pilot physics quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "archaeodig":
      return { Icon: Landmark, title: lang === "ar" ? "اختبار عالم الآثار" : "Archaeologist dig quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "theatredirector":
      return { Icon: Film, title: lang === "ar" ? "اختبار المخرج المسرحي" : "Theatre director quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "entrepreneur":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار رائد الأعمال" : "Entrepreneur quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "natureguardian":
      return { Icon: Fish, title: lang === "ar" ? "اختبار حارس الطبيعة" : "Nature guardian quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "liveteacher":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار مدرس يعيش معاك" : "Live teacher quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "virtualschool":
      return { Icon: Users, title: lang === "ar" ? "اختبار المدرسة الافتراضية" : "Virtual school quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "voiceexam":
      return { Icon: Mic, title: lang === "ar" ? "اختبار امتحان بصوتك" : "Voice exam quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "talkingbook":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار الكتاب المتكلم" : "Talking book quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "timetravel":
      return { Icon: Compass, title: lang === "ar" ? "اختبار سفر عبر الزمن" : "Time travel quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "limitlesslab":
      return { Icon: Sparkles, title: lang === "ar" ? "اختبار معمل بلا حدود" : "Limitless lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "thanaweyacoach":
      return { Icon: Trophy, title: lang === "ar" ? "اختبار مدرب ثانوية عامة" : "Thanaweya coach quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "globaldebate":
      return { Icon: Globe, title: lang === "ar" ? "اختبار مناظرات عالمية" : "Global debates quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "drawlesson":
      return { Icon: Film, title: lang === "ar" ? "اختبار ذكاء يرسم الدرس" : "AI draws the lesson quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "platformhero":
      return { Icon: Crown, title: lang === "ar" ? "اختبار بطل المنصة" : "Platform hero quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "languages":
      return { Icon: Languages, title: lang === "ar" ? "امتحان تعليم اللغات" : "Languages exam", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "airpressure":
      return { Icon: Gauge, title: lang === "ar" ? "اختبار مختبر ضغط الهواء والبالون" : "Air pressure & balloon lab quiz", sub: `${r.localDate} · ${r.correct}/${r.total}` };
    case "blocks":
      return { Icon: Puzzle, title: lang === "ar" ? "برمجة بالبلوكات" : "Block programming", sub: r.localDate };
    case "studyroom":
      return {
        Icon: Users,
        title: `${t(lang, "srTitle")} · ${subjectName(r.subject, lang)}`,
        sub: `${gradeName(r.grade, lang)} · ${r.localDate}`,
      };
    default: {
      const Meta = GAME_META[r.gameType];
      return {
        Icon: Meta.icon,
        title: `${t(lang, Meta.nameKey)} · ${subjectName(r.subject, lang)}`,
        sub: `${gradeName(r.grade, lang)} · ${r.localDate} · ${r.correct}/${r.total}`,
      };
    }
  }
}

export const BADGE_DEFS: { id: string; icon: typeof Star; nameKey: DictKey }[] = [
  { id: "first", icon: Sparkles, nameKey: "bFirst" },
  { id: "points100", icon: Star, nameKey: "bPoints100" },
  { id: "points500", icon: Star, nameKey: "bPoints500" },
  { id: "points2000", icon: Trophy, nameKey: "bPoints2000" },
  { id: "streak3", icon: Flame, nameKey: "bStreak3" },
  { id: "streak7", icon: Flame, nameKey: "bStreak7" },
  { id: "speedstar", icon: Zap, nameKey: "bSpeed" },
  { id: "dragstar", icon: Hand, nameKey: "bDrag" },
  { id: "perfect", icon: Target, nameKey: "bPerfect" },
  { id: "explorer", icon: Compass, nameKey: "bExplorer" },
  { id: "daily3", icon: CalendarCheck, nameKey: "bDaily3" },
];

/** Point thresholds for player levels 1..100 (index 0 = level 1). The
 * first ten levels keep their original thresholds; from level 11 on,
 * each level costs 4,000 points plus a slowly growing surcharge, so the
 * climb to level 100 stays a long-term goal. Mirrors LEVEL_THRESHOLDS
 * in server/src/actions.ts exactly. */
export const LEVEL_THRESHOLDS: number[] = (() => {
  const arr = [0, 150, 400, 800, 1400, 2200, 3500, 5500, 8000, 12000];
  for (let lvl = 11; lvl <= 100; lvl++) {
    const k = lvl - 10;
    arr.push(12000 + 4000 * k + 125 * k * (k - 1));
  }
  return arr;
})();

export function levelOf(points: number): { level: number; into: number; span: number | null } {
  let idx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (points >= LEVEL_THRESHOLDS[i]!) idx = i;
  }
  const next = LEVEL_THRESHOLDS[idx + 1];
  return {
    level: idx + 1,
    into: points - LEVEL_THRESHOLDS[idx]!,
    span: next !== undefined ? next - LEVEL_THRESHOLDS[idx]! : null,
  };
}

const DIFF_MULT: Record<Difficulty, number> = { easy: 1, normal: 1.5, hard: 2 };

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

// ================= optional sound effects (WebAudio, no assets) =================

let soundOn = true;
try {
  soundOn = localStorage.getItem("emtehanak.gameSound") !== "off";
} catch { /* storage unavailable */ }

function tone(freq: number, dur: number, type: OscillatorType = "sine", delay = 0, vol = 0.1): void {
  if (!soundOn) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    toneCtx ??= new AC();
    const ctx = toneCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* audio unavailable */ }
}
let toneCtx: AudioContext | null = null;

const sfx = {
  tap() { tone(520, 0.05, "triangle", 0, 0.05); },
  good() { tone(660, 0.09); tone(880, 0.13, "sine", 0.07); },
  bad() { tone(170, 0.2, "sawtooth", 0, 0.06); },
  flip() { tone(440, 0.06, "triangle", 0, 0.06); },
  drop() { tone(740, 0.08); tone(990, 0.1, "sine", 0.05); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, "sine", i * 0.09)); },
  lose() { tone(300, 0.15); tone(210, 0.24, "sine", 0.13); },
};

// ================= shared HUD pieces =================

function Hearts({ lives, max = 3, lostKey }: { lives: number; max?: number; lostKey: number }) {
  return (
    <span className="flex items-center gap-1 rounded-full px-3 py-1.5" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
      {Array.from({ length: max }, (_, i) => (
        <Heart key={i} className={`h-4 w-4 ${i === lives && lostKey > 0 ? "anim-heart-lost" : ""}`}
          fill={i < lives ? "currentColor" : "none"} opacity={i < lives ? 1 : 0.35} />
      ))}
    </span>
  );
}

function PointsChip({ points, pop }: { points: number; pop: { key: number; value: number } | null }) {
  return (
    <span className="relative flex items-center gap-1 rounded-full bg-goldsoft px-3 py-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
      <Star className="h-4 w-4" /> {points}
      {pop && (
        <span key={pop.key} className="anim-float-up pointer-events-none absolute -top-1 end-2 font-display text-base font-black" style={{ color: "var(--good)" }}>
          +{pop.value}
        </span>
      )}
    </span>
  );
}

function ComboChip({ combo, lang }: { combo: number; lang: Lang }) {
  if (combo < 2) return null;
  return (
    <span key={combo} className="anim-combo flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-black text-white" style={{ background: "var(--gold)" }}>
      <Flame className="h-4 w-4" /> {t(lang, "comboNow", { n: Math.min(combo, 9) })}
    </span>
  );
}

function ProgressBar({ done, total, accent = true }: { done: number; total: number; accent?: boolean }) {
  return (
    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={done} aria-valuemax={total}>
      <div className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${total > 0 ? Math.min(100, (done / total) * 100) : 0}%`, background: accent ? "var(--accent)" : "var(--gold)" }} />
    </div>
  );
}

function TimerBar({ frac, danger }: { frac: number; danger: boolean }) {
  return (
    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, frac * 100))}%`, background: danger ? "var(--bad)" : "var(--accent)", transition: "width 100ms linear" }} />
    </div>
  );
}

// ================= 1) speed race =================

function SpeedGame({ questions, lang, difficulty, onFinish }: { questions: Q[]; lang: Lang; difficulty: Difficulty; onFinish: (r: GameOutcome) => void }) {
  const total = Math.min(questions.length, difficulty === "easy" ? 10 : difficulty === "normal" ? 12 : 15);
  const baseTime = difficulty === "easy" ? 12 : difficulty === "normal" ? 9 : 7;
  const mult = DIFF_MULT[difficulty];
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(baseTime);
  const [lives, setLives] = useState(3);
  const [lostKey, setLostKey] = useState(0);
  const [combo, setCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [pop, setPop] = useState<{ key: number; value: number } | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const startRef = useRef(Date.now());
  const totalsRef = useRef({ correct: 0, points: 0, answered: 0 });
  const q = questions[idx];
  const limitFor = (i: number) => Math.max(4, baseTime - i * 0.25);

  const advance = (livesLeft: number) => {
    const tt = totalsRef.current;
    if (livesLeft <= 0 || idx + 1 >= total) {
      if (tt.correct > 0 && livesLeft > 0) sfx.win(); else if (livesLeft <= 0) sfx.lose();
      onFinish({ correct: tt.correct, total: tt.answered, points: tt.points, durationSec: Math.round((Date.now() - startRef.current) / 1000) });
    } else {
      setIdx(idx + 1);
      setPicked(null);
      setTimeLeft(limitFor(idx + 1));
    }
  };

  useEffect(() => {
    if (!q || picked !== null) return;
    const iv = window.setInterval(() => {
      setTimeLeft((v) => Math.max(0, Math.round((v - 0.1) * 10) / 10));
    }, 100);
    return () => window.clearInterval(iv);
  }, [idx, picked, q]);

  useEffect(() => {
    if (!q || picked !== null || timeLeft > 0) return;
    // Timeout: costs a heart, counts as answered-wrong.
    totalsRef.current = { ...totalsRef.current, answered: totalsRef.current.answered + 1 };
    setPicked(-1);
    setCombo(0);
    setShakeKey((k) => k + 1);
    sfx.bad();
    const lv = lives - 1;
    setLives(lv);
    setLostKey((k) => k + 1);
    const to = window.setTimeout(() => advance(lv), 900);
    return () => window.clearTimeout(to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, picked, q]);

  if (!q) return null;
  const pick = (choice: number) => {
    if (picked !== null) return;
    const isRight = choice === q.answer;
    const tt = totalsRef.current;
    let pts = tt.points;
    if (isRight) {
      const gained = Math.round((10 + Math.ceil(timeLeft) + Math.min(combo, 5) * 2) * mult);
      pts += gained;
      setPop({ key: Date.now(), value: gained });
      sfx.good();
    } else {
      sfx.bad();
      setShakeKey((k) => k + 1);
    }
    const nc = tt.correct + (isRight ? 1 : 0);
    totalsRef.current = { correct: nc, points: pts, answered: tt.answered + 1 };
    setPoints(pts);
    setCombo(isRight ? combo + 1 : 0);
    const lv = isRight ? lives : lives - 1;
    if (!isRight) { setLives(lv); setLostKey((k) => k + 1); }
    setPicked(choice);
    window.setTimeout(() => advance(lv), 850);
  };

  const limit = limitFor(idx);
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Hearts lives={lives} lostKey={lostKey} />
        <ComboChip combo={combo} lang={lang} />
        <span className="ms-auto"><PointsChip points={points} pop={pop} /></span>
      </div>
      <div className="mb-3 flex items-center gap-3">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
          <Timer className="h-4 w-4" /> {timeLeft.toFixed(0)}{lang === "ar" ? " ث" : "s"}
        </span>
        <TimerBar frac={timeLeft / limit} danger={timeLeft <= 3} />
        <span className="shrink-0 text-sm font-bold text-dim">{t(lang, "questionOf", { a: idx + 1, b: total })}</span>
      </div>
      <div className="mb-3"><ProgressBar done={totalsRef.current.answered} total={total} /></div>
      <article className={`pop-in rounded-3xl border border-line bg-surface p-5 shadow-sm ${shakeKey > 0 && picked !== null && picked !== q.answer ? "anim-shake" : ""}`} key={`${idx}-${shakeKey}`}>
        <h2 className="font-display text-lg font-bold leading-relaxed">{q.q}</h2>
        <div className="mt-4 flex flex-col gap-2.5">
          {q.options.map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = i === q.answer;
            let style: CSSProperties | undefined;
            let cls = "border-line bg-bg text-ink";
            if (picked !== null && isAnswer) { style = { background: "var(--good-soft)", borderColor: "var(--good)", color: "var(--good)" }; cls = ""; }
            else if (isPicked) { style = { background: "var(--bad-soft)", borderColor: "var(--bad)", color: "var(--bad)" }; cls = ""; }
            return (
              <button key={i} type="button" disabled={picked !== null} onClick={() => pick(i)}
                className={`min-h-12 rounded-2xl border-2 px-4 py-3 text-start font-bold transition active:scale-[0.99] ${cls}`} style={style}>
                {opt}
              </button>
            );
          })}
        </div>
        {picked === -1 && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "timeUp")}</p>}
      </article>
    </div>
  );
}

// ================= 2) true / false streak =================

function TrueFalseGame({ questions, lang, difficulty, onFinish }: { questions: Q[]; lang: Lang; difficulty: Difficulty; onFinish: (r: GameOutcome) => void }) {
  const totalRounds = Math.min(questions.length, difficulty === "easy" ? 12 : difficulty === "normal" ? 16 : 20);
  const roundTime = difficulty === "easy" ? 10 : difficulty === "normal" ? 8 : 6;
  const mult = DIFF_MULT[difficulty];
  const rounds = useMemo(
    () =>
      questions.slice(0, totalRounds).map((q) => {
        const correctText = q.options[q.answer] ?? "";
        const wrongs = q.options.filter((_, i) => i !== q.answer);
        const useCorrect = Math.random() < 0.5 || wrongs.length === 0;
        const candidate = useCorrect ? correctText : wrongs[Math.floor(Math.random() * wrongs.length)] ?? correctText;
        return { q, candidate, isTrue: candidate === correctText };
      }),
    [questions, totalRounds],
  );
  const [idx, setIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [lostKey, setLostKey] = useState(0);
  const [combo, setCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [pop, setPop] = useState<{ key: number; value: number } | null>(null);
  const [feedback, setFeedback] = useState<"good" | "bad" | null>(null);
  const [timeLeft, setTimeLeft] = useState(roundTime);
  const startRef = useRef(Date.now());
  const totalsRef = useRef({ correct: 0, points: 0 });
  const round = rounds[idx];

  useEffect(() => {
    if (!round || feedback !== null) return;
    const iv = window.setInterval(() => {
      setTimeLeft((v) => Math.max(0, Math.round((v - 0.1) * 10) / 10));
    }, 100);
    return () => window.clearInterval(iv);
  }, [idx, feedback, round]);

  useEffect(() => {
    if (!round || feedback !== null || timeLeft > 0) return;
    answer(null); // timeout counts as a wrong answer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, feedback, round]);

  if (!round) return null;
  const answer = (saysTrue: boolean | null) => {
    if (feedback !== null) return;
    const right = saysTrue !== null && saysTrue === round.isTrue;
    const tt = totalsRef.current;
    const nc = tt.correct + (right ? 1 : 0);
    let pts = tt.points;
    if (right) {
      const gained = Math.round((10 + Math.min(combo, 5) * 2 + Math.ceil(timeLeft / 2)) * mult);
      pts += gained;
      setPop({ key: Date.now(), value: gained });
      sfx.good();
    } else {
      sfx.bad();
    }
    totalsRef.current = { correct: nc, points: pts };
    setPoints(pts);
    setCombo(right ? combo + 1 : 0);
    const lv = right ? lives : lives - 1;
    if (!right) { setLives(lv); setLostKey((k) => k + 1); }
    setFeedback(right ? "good" : "bad");
    window.setTimeout(() => {
      if (lv <= 0 || idx + 1 >= rounds.length) {
        if (lv > 0) sfx.win(); else sfx.lose();
        onFinish({ correct: nc, total: idx + 1, points: pts, durationSec: Math.round((Date.now() - startRef.current) / 1000) });
      } else {
        setIdx(idx + 1);
        setFeedback(null);
        setTimeLeft(roundTime);
      }
    }, 780);
  };

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Hearts lives={lives} lostKey={lostKey} />
        <ComboChip combo={combo} lang={lang} />
        <span className="ms-auto"><PointsChip points={points} pop={pop} /></span>
      </div>
      <div className="mb-3 flex items-center gap-3">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
          <Timer className="h-4 w-4" /> {timeLeft.toFixed(0)}{lang === "ar" ? " ث" : "s"}
        </span>
        <TimerBar frac={timeLeft / roundTime} danger={timeLeft <= 2.5} />
        <span className="shrink-0 text-sm font-bold text-dim">{t(lang, "questionOf", { a: idx + 1, b: rounds.length })}</span>
      </div>
      <div className="mb-3"><ProgressBar done={idx} total={rounds.length} /></div>
      <article className={`pop-in rounded-3xl border border-line bg-surface p-5 shadow-sm ${feedback === "bad" ? "anim-shake" : ""}`} key={idx}>
        <h2 className="font-display text-lg font-bold leading-relaxed">{round.q.q}</h2>
        <div className="mt-4 rounded-2xl bg-surface2 px-4 py-3.5 text-center">
          <p className="text-xs font-bold text-dim">{t(lang, "correctAnswerIs")}</p>
          <p className="mt-1 font-display text-lg font-black text-ink">{round.candidate}</p>
        </div>
        {feedback && (
          <p className="mt-3 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" role="status"
            style={feedback === "good" ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
            {feedback === "good" ? t(lang, "correct") : t(lang, "wrong")}
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button type="button" disabled={feedback !== null} onClick={() => answer(true)}
            className="flex min-h-13 items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg font-black text-white transition active:scale-[0.98] disabled:opacity-60" style={{ background: "var(--good)" }}>
            <Check className="h-6 w-6" /> {t(lang, "trueWord")}
          </button>
          <button type="button" disabled={feedback !== null} onClick={() => answer(false)}
            className="flex min-h-13 items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg font-black text-white transition active:scale-[0.98] disabled:opacity-60" style={{ background: "var(--bad)" }}>
            <X className="h-6 w-6" /> {t(lang, "falseWord")}
          </button>
        </div>
      </article>
    </div>
  );
}

// ================= 3) drag to order =================

type OrderRound = { kind: "numbers" | "alpha"; items: string[]; sorted: string[] };

function parseNum(raw: string): number | null {
  const norm = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/,/g, "")
    .trim();
  if (!/^-?\d+(\.\d+)?$/.test(norm)) return null;
  return Number.parseFloat(norm);
}

function buildOrderRounds(questions: Q[], lang: Lang): OrderRound[] {
  const rounds: OrderRound[] = [];
  // Numeric rounds: a question whose 4 options are all distinct numbers.
  for (const q of questions) {
    if (rounds.filter((r) => r.kind === "numbers").length >= 3) break;
    const vals = q.options.map(parseNum);
    if (vals.some((v) => v === null)) continue;
    const nums = vals as number[];
    if (new Set(nums).size !== nums.length) continue;
    const order = nums.map((_, i) => i).sort((a, b) => nums[a]! - nums[b]!);
    const sorted = order.map((i) => q.options[i]!);
    let items = shuffle(sorted);
    if (items.join("|") === sorted.join("|")) items = [...items.slice(1), items[0]!];
    rounds.push({ kind: "numbers", items, sorted });
  }
  // Alphabetical rounds: groups of 4 short, distinct correct answers.
  const short = shuffle(
    questions.filter((q) => {
      const a = (q.options[q.answer] ?? "").trim();
      return a.length >= 2 && a.length <= 40;
    }),
  );
  const seenAnswers = new Set<string>();
  for (let i = 0; i + 4 <= short.length && rounds.length < 5; i += 4) {
    const group = short.slice(i, i + 4);
    const answers = group.map((q) => (q.options[q.answer] ?? "").trim());
    if (answers.some((a) => seenAnswers.has(a))) continue;
    answers.forEach((a) => seenAnswers.add(a));
    const sorted = [...answers].sort((a, b) => a.localeCompare(b, lang === "ar" ? "ar" : "en"));
    let items = shuffle(sorted);
    if (items.join("|") === sorted.join("|")) items = [...items.slice(1), items[0]!];
    rounds.push({ kind: "alpha", items, sorted });
  }
  return rounds.slice(0, 5);
}

function OrderGame({ questions, lang, difficulty, onFinish }: { questions: Q[]; lang: Lang; difficulty: Difficulty; onFinish: (r: GameOutcome) => void }) {
  const mult = DIFF_MULT[difficulty];
  const rounds = useMemo(() => buildOrderRounds(questions, lang), [questions, lang]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [items, setItems] = useState<string[]>(() => rounds[0]?.items ?? []);
  const [checked, setChecked] = useState<boolean[] | null>(null);
  const [points, setPoints] = useState(0);
  const [pop, setPop] = useState<{ key: number; value: number } | null>(null);
  const [perfectStreak, setPerfectStreak] = useState(0);
  const startRef = useRef(Date.now());
  const totalsRef = useRef({ correct: 0, points: 0 });
  // Drag state for reorder: the row's origin index stays fixed for the whole
  // gesture; the target slot is origin + whole-row steps from the start point.
  const dragRef = useRef<{ origin: number; cur: number; startY: number; rowH: number } | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragDy, setDragDy] = useState(0);
  const round = rounds[roundIdx];

  useEffect(() => {
    if (rounds.length === 0) {
      onFinish({ correct: 0, total: 1, points: 0, durationSec: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rounds.length]);

  if (!round) return null;

  const onRowPointerDown = (e: ReactPointerEvent<HTMLDivElement>, idx: number) => {
    if (checked) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const rowH = el.offsetHeight + 10;
    dragRef.current = { origin: idx, cur: idx, startY: e.clientY, rowH };
    setDragIdx(idx);
    setDragDy(0);
    sfx.tap();
  };
  const onRowPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    const steps = Math.round(dy / d.rowH);
    const target = Math.max(0, Math.min(items.length - 1, d.origin + steps));
    if (target !== d.cur) {
      const from = d.cur;
      setItems((prev) => {
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        if (moved === undefined) return prev;
        next.splice(target, 0, moved);
        return next;
      });
      dragRef.current = { ...d, cur: target };
      setDragIdx(target);
    }
    // Residual offset: finger movement beyond the last whole-row step.
    setDragDy(dy - (target - d.origin) * d.rowH);
  };
  const endDrag = () => {
    dragRef.current = null;
    setDragIdx(null);
    setDragDy(0);
  };
  const moveBy = (idx: number, dir: -1 | 1) => {
    if (checked) return;
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target]!, next[idx]!];
      return next;
    });
    sfx.tap();
  };

  const check = () => {
    if (checked) return;
    const marks = items.map((it, i) => it === round.sorted[i]);
    const c = marks.filter(Boolean).length;
    const perfect = c === items.length;
    const gained = Math.round((c * 8 + (perfect ? 12 + Math.min(perfectStreak, 3) * 4 : 0)) * mult);
    totalsRef.current = { correct: totalsRef.current.correct + c, points: totalsRef.current.points + gained };
    setPoints(totalsRef.current.points);
    if (gained > 0) setPop({ key: Date.now(), value: gained });
    setPerfectStreak(perfect ? perfectStreak + 1 : 0);
    setChecked(marks);
    if (perfect) sfx.drop(); else if (c > 0) sfx.good(); else sfx.bad();
    window.setTimeout(() => {
      if (roundIdx + 1 >= rounds.length) {
        sfx.win();
        onFinish({ correct: totalsRef.current.correct, total: rounds.length * items.length, points: totalsRef.current.points, durationSec: Math.round((Date.now() - startRef.current) / 1000) });
      } else {
        setRoundIdx(roundIdx + 1);
        setItems(rounds[roundIdx + 1]!.items);
        setChecked(null);
      }
    }, 1400);
  };

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
          {t(lang, "roundOf", { a: roundIdx + 1, b: rounds.length })}
        </span>
        <ComboChip combo={perfectStreak} lang={lang} />
        <span className="ms-auto"><PointsChip points={points} pop={pop} /></span>
      </div>
      <div className="mb-3"><ProgressBar done={roundIdx} total={rounds.length} /></div>
      <h2 className="mb-1 font-display text-lg font-bold">{round.kind === "numbers" ? t(lang, "orderAscTitle") : t(lang, "orderAlphaTitle")}</h2>
      <p className="mb-3 flex items-center gap-1.5 text-sm text-dim">
        <GripVertical className="h-4 w-4 shrink-0" /> {t(lang, "dragHint")}
      </p>
      <div className="flex flex-col gap-2.5" key={roundIdx}>
        {items.map((item, i) => {
          const isDragging = dragIdx === i;
          const mark = checked?.[i];
          let style: CSSProperties = isDragging
            ? { transform: `translateY(${dragDy}px) scale(1.02)`, zIndex: 10, borderColor: "var(--accent)", background: "var(--accent-soft)" }
            : { borderColor: "var(--border)", background: "var(--surface)" };
          if (checked) {
            style = mark
              ? { background: "var(--good-soft)", borderColor: "var(--good)", color: "var(--good)" }
              : { background: "var(--bad-soft)", borderColor: "var(--bad)", color: "var(--bad)" };
          }
          return (
            <div key={`${roundIdx}-${item}`}
              className={`relative flex min-h-13 select-none items-center gap-2 rounded-2xl border-2 px-3 py-3 shadow-sm ${checked && mark === false ? "anim-shake" : ""}`}
              style={style}
              onPointerDown={(e) => onRowPointerDown(e, i)}
              onPointerMove={onRowPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}>
              <GripVertical className="h-5 w-5 shrink-0 text-dim [touch-action:none]" />
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface2 font-display text-sm font-black text-ink">{i + 1}</span>
              <span className="min-w-0 flex-1 font-bold leading-snug [touch-action:none]">{item}</span>
              {!checked && (
                <span className="flex shrink-0 flex-col">
                  <button type="button" aria-label={t(lang, "moveUp")} disabled={i === 0}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => moveBy(i, -1)}
                    className="flex h-7 w-8 items-center justify-center rounded-lg text-dim disabled:opacity-30">
                    <ChevronUp className="h-4.5 w-4.5" />
                  </button>
                  <button type="button" aria-label={t(lang, "moveDown")} disabled={i === items.length - 1}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => moveBy(i, 1)}
                    className="flex h-7 w-8 items-center justify-center rounded-lg text-dim disabled:opacity-30">
                    <ChevronDown className="h-4.5 w-4.5" />
                  </button>
                </span>
              )}
              {checked && (mark ? <Check className="h-5 w-5 shrink-0" /> : <X className="h-5 w-5 shrink-0" />)}
            </div>
          );
        })}
      </div>
      {checked ? (
        <p className="mt-3 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" role="status"
          style={checked.every(Boolean) ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--gold-soft)", color: "var(--gold)" }}>
          {checked.every(Boolean) ? t(lang, "correct") : t(lang, "itemsCorrect", { n: checked.filter(Boolean).length })}
        </p>
      ) : (
        <button type="button" onClick={check}
          className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm transition active:scale-[0.99]">
          <Check className="h-5 w-5" /> {t(lang, "checkOrder")}
        </button>
      )}
    </div>
  );
}

// ================= 4) drag to match =================

function MatchGame({ questions, lang, difficulty, onFinish }: { questions: Q[]; lang: Lang; difficulty: Difficulty; onFinish: (r: GameOutcome) => void }) {
  const pairCount = difficulty === "easy" ? 4 : difficulty === "normal" ? 5 : 6;
  const mult = DIFF_MULT[difficulty];
  const pairs = useMemo(() => {
    const seen = new Set<string>();
    const out: { q: string; a: string }[] = [];
    for (const q of shuffle(questions)) {
      const a = (q.options[q.answer] ?? "").trim();
      if (!a || seen.has(a)) continue;
      seen.add(a);
      out.push({ q: q.q, a });
      if (out.length >= pairCount) break;
    }
    return out;
  }, [questions, pairCount]);
  const chips = useMemo(() => shuffle(pairs.map((p, i) => ({ id: i, text: p.a }))), [pairs]);
  const [matched, setMatched] = useState<Record<number, number>>({}); // targetIdx -> chipId
  const [selected, setSelected] = useState<number | null>(null); // chipId (tap mode)
  const [drag, setDrag] = useState<{ chipId: number; x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [hoverTarget, setHoverTarget] = useState<number | null>(null);
  const [lives, setLives] = useState(3);
  const [lostKey, setLostKey] = useState(0);
  const [combo, setCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [pop, setPop] = useState<{ key: number; value: number } | null>(null);
  const [shakeTarget, setShakeTarget] = useState<number | null>(null);
  const [glowTarget, setGlowTarget] = useState<number | null>(null);
  const startRef = useRef(Date.now());
  const totalsRef = useRef({ points: 0 });
  const matchedCount = Object.keys(matched).length;

  useEffect(() => {
    if (pairs.length === 0) onFinish({ correct: 0, total: 1, points: 0, durationSec: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairs.length]);

  const finish = (matchedMap: Record<number, number>, pts: number) => {
    const c = Object.keys(matchedMap).length;
    window.setTimeout(() => {
      onFinish({ correct: c, total: pairs.length, points: pts, durationSec: Math.round((Date.now() - startRef.current) / 1000) });
    }, 500);
  };

  const resolveDrop = (chipId: number, targetIdx: number | null) => {
    if (targetIdx === null || matched[targetIdx] !== undefined) return;
    if (chipId === targetIdx) {
      // chip ids equal their pair's target index by construction
      const next = { ...matched, [targetIdx]: chipId };
      const gained = Math.round((15 + Math.min(combo, 5) * 2) * mult);
      const pts = totalsRef.current.points + gained;
      totalsRef.current = { points: pts };
      setMatched(next);
      setPoints(pts);
      setPop({ key: Date.now(), value: gained });
      setCombo(combo + 1);
      setGlowTarget(targetIdx);
      sfx.drop();
      window.setTimeout(() => setGlowTarget(null), 480);
      if (Object.keys(next).length >= pairs.length) {
        const bonus = lives * 10;
        totalsRef.current = { points: pts + bonus };
        setPoints(pts + bonus);
        sfx.win();
        finish(next, pts + bonus);
      }
    } else {
      sfx.bad();
      setCombo(0);
      setShakeTarget(targetIdx);
      window.setTimeout(() => setShakeTarget(null), 360);
      const lv = lives - 1;
      setLives(lv);
      setLostKey((k) => k + 1);
      if (lv <= 0) {
        sfx.lose();
        finish(matched, totalsRef.current.points);
      }
    }
  };

  const chipPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, chipId: number) => {
    if (Object.values(matched).includes(chipId)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setDrag({ chipId, x: e.clientX, y: e.clientY });
  };
  const chipPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const st = dragStartRef.current;
    if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 9) st.moved = true;
    setDrag({ chipId: drag.chipId, x: e.clientX, y: e.clientY });
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-match-target]");
    const id = el ? Number(el.getAttribute("data-match-target")) : null;
    setHoverTarget(Number.isNaN(id) ? null : id);
  };
  const chipPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const chipId = drag.chipId;
    const wasDrag = dragStartRef.current?.moved ?? false;
    setDrag(null);
    setHoverTarget(null);
    dragStartRef.current = null;
    if (wasDrag) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-match-target]");
      const id = el ? Number(el.getAttribute("data-match-target")) : null;
      resolveDrop(chipId, Number.isNaN(id) ? null : id);
      setSelected(null);
    } else {
      // Treat as a tap: select / deselect the chip.
      sfx.tap();
      setSelected((prev) => (prev === chipId ? null : chipId));
    }
  };

  const targetTap = (targetIdx: number) => {
    if (selected === null || matched[targetIdx] !== undefined) return;
    resolveDrop(selected, targetIdx);
    setSelected(null);
  };

  const usedChips = new Set(Object.values(matched));

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Hearts lives={lives} lostKey={lostKey} />
        <ComboChip combo={combo} lang={lang} />
        <span className="ms-auto"><PointsChip points={points} pop={pop} /></span>
      </div>
      <p className="mb-3 text-sm font-bold text-dim">{t(lang, "pairsDone", { a: matchedCount, b: pairs.length })}</p>
      <div className="mb-3"><ProgressBar done={matchedCount} total={pairs.length} /></div>
      <h2 className="mb-3 font-display text-base font-bold">{t(lang, "matchPrompt")}</h2>
      <div className="flex flex-col gap-2.5">
        {pairs.map((p, i) => {
          const chipId = matched[i];
          const isHover = hoverTarget === i && chipId === undefined;
          return (
            <div key={i} data-match-target={i} role="button" aria-label={p.q}
              onClick={() => targetTap(i)}
              className={`rounded-2xl border-2 p-3.5 transition ${shakeTarget === i ? "anim-shake" : ""} ${glowTarget === i ? "anim-drop-glow" : ""}`}
              style={chipId !== undefined
                ? { background: "var(--good-soft)", borderColor: "var(--good)" }
                : isHover
                  ? { background: "var(--accent-soft)", borderColor: "var(--accent)", borderStyle: "dashed" }
                  : { background: "var(--surface)", borderColor: "var(--border)", borderStyle: "dashed" }}>
              <p className="text-sm font-bold leading-relaxed text-ink">{p.q}</p>
              {chipId !== undefined ? (
                <p className="mt-2 flex items-center gap-1.5 font-display text-sm font-black" style={{ color: "var(--good)" }}>
                  <Check className="h-4 w-4" /> {pairs[chipId]?.a}
                </p>
              ) : (
                <p className="mt-2 text-xs font-bold text-dim">·····</p>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {chips.map((chip) => {
          const used = usedChips.has(chip.id);
          if (used) return null;
          const isSelected = selected === chip.id;
          const isDragging = drag?.chipId === chip.id;
          return (
            <button key={chip.id} type="button"
              aria-pressed={isSelected}
              onPointerDown={(e) => chipPointerDown(e, chip.id)}
              onPointerMove={chipPointerMove}
              onPointerUp={chipPointerUp}
              onPointerCancel={() => { setDrag(null); setHoverTarget(null); }}
              className="min-h-11 max-w-full select-none rounded-full border-2 px-4 py-2.5 font-bold shadow-sm transition [touch-action:none]"
              style={isSelected || isDragging
                ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff", opacity: isDragging ? 0.45 : 1 }
                : { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }}>
              {chip.text}
            </button>
          );
        })}
      </div>
      {drag && (
        <div className="pointer-events-none fixed z-50 max-w-55 -translate-x-1/2 rounded-full border-2 px-4 py-2.5 text-center font-bold shadow-xl"
          style={{ left: drag.x, top: drag.y - 46, borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }}>
          {chips.find((c) => c.id === drag.chipId)?.text}
        </div>
      )}
    </div>
  );
}

// ================= 5) drag to classify =================

function ClassifyGame({ items, subjectA, subjectB, lang, difficulty, onFinish }: {
  items: { text: string; subj: "A" | "B" }[];
  subjectA: string;
  subjectB: string;
  lang: Lang;
  difficulty: Difficulty;
  onFinish: (r: GameOutcome) => void;
}) {
  const mult = DIFF_MULT[difficulty];
  const total = Math.min(items.length, difficulty === "easy" ? 10 : difficulty === "normal" ? 12 : 16);
  const rounds = useMemo(() => items.slice(0, total), [items, total]);
  const [idx, setIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [pop, setPop] = useState<{ key: number; value: number } | null>(null);
  const [lives, setLives] = useState(3);
  const [lostKey, setLostKey] = useState(0);
  const [feedback, setFeedback] = useState<"good" | "bad" | null>(null);
  const [binFlash, setBinFlash] = useState<{ bin: "A" | "B"; good: boolean } | null>(null);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const startRef = useRef(Date.now());
  const totalsRef = useRef({ correct: 0, points: 0, answered: 0 });
  const item = rounds[idx];

  if (!item) return null;

  const choose = (bin: "A" | "B") => {
    if (feedback !== null) return;
    const right = bin === item.subj;
    const tt = totalsRef.current;
    const nc = tt.correct + (right ? 1 : 0);
    let pts = tt.points;
    if (right) {
      const gained = Math.round((10 + Math.min(combo, 5) * 2) * mult);
      pts += gained;
      setPop({ key: Date.now(), value: gained });
      sfx.drop();
    } else {
      sfx.bad();
    }
    totalsRef.current = { correct: nc, points: pts, answered: tt.answered + 1 };
    setPoints(pts);
    setCombo(right ? combo + 1 : 0);
    const lv = right ? lives : lives - 1;
    if (!right) { setLives(lv); setLostKey((k) => k + 1); }
    setFeedback(right ? "good" : "bad");
    setBinFlash({ bin, good: right });
    window.setTimeout(() => {
      setBinFlash(null);
      setFeedback(null);
      if (lv <= 0 || idx + 1 >= rounds.length) {
        if (lv > 0) sfx.win(); else sfx.lose();
        onFinish({ correct: nc, total: totalsRef.current.answered, points: pts, durationSec: Math.round((Date.now() - startRef.current) / 1000) });
      } else {
        setIdx(idx + 1);
      }
    }, 700);
  };

  const cardPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (feedback !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setDrag({ dx: 0, dy: 0 });
  };
  const cardPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const st = dragStartRef.current;
    if (!st || !drag) return;
    setDrag({ dx: e.clientX - st.x, dy: e.clientY - st.y });
  };
  const cardPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (!drag) return;
    // Hide the card for a moment so elementFromPoint sees the bin beneath it.
    const card = cardRef.current;
    if (card) card.style.visibility = "hidden";
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-bin]");
    if (card) card.style.visibility = "";
    setDrag(null);
    dragStartRef.current = null;
    const bin = el?.getAttribute("data-bin");
    if (bin === "A" || bin === "B") choose(bin);
  };

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Hearts lives={lives} lostKey={lostKey} />
        <ComboChip combo={combo} lang={lang} />
        <span className="ms-auto"><PointsChip points={points} pop={pop} /></span>
      </div>
      <div className="mb-3 flex items-center gap-3">
        <ProgressBar done={idx} total={rounds.length} />
        <span className="shrink-0 text-sm font-bold text-dim">{t(lang, "questionOf", { a: idx + 1, b: rounds.length })}</span>
      </div>
      <p className="mb-2 font-display text-base font-bold">{t(lang, "classifyPrompt")}</p>
      <article ref={cardRef}
        className={`pop-in rounded-3xl border border-line bg-surface p-5 shadow-sm ${feedback === "bad" && !drag ? "anim-shake" : ""}`}
        key={idx}
        style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.02)`, zIndex: 20, position: "relative", borderColor: "var(--accent)", touchAction: "none", cursor: "grabbing" } : { touchAction: "none", cursor: "grab" }}
        onPointerDown={cardPointerDown}
        onPointerMove={cardPointerMove}
        onPointerUp={cardPointerUp}
        onPointerCancel={() => { setDrag(null); dragStartRef.current = null; }}>
        <h2 className="font-display text-lg font-bold leading-relaxed">{item.text}</h2>
        {feedback && (
          <p className="mt-3 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" role="status"
            style={feedback === "good" ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
            {feedback === "good" ? t(lang, "correct") : `${t(lang, "wrong")} — ${item.subj === "A" ? subjectA : subjectB}`}
          </p>
        )}
      </article>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {([{ bin: "A" as const, name: subjectA }, { bin: "B" as const, name: subjectB }]).map((b) => {
          const flash = binFlash?.bin === b.bin ? binFlash : null;
          return (
            <button key={b.bin} type="button" data-bin={b.bin} disabled={feedback !== null} onClick={() => choose(b.bin)}
              className="flex min-h-16 items-center justify-center gap-2 rounded-3xl border-2 border-dashed px-3 py-4 text-center font-display font-bold disabled:opacity-60"
              style={flash
                ? flash.good
                  ? { background: "var(--good-soft)", borderColor: "var(--good)", color: "var(--good)" }
                  : { background: "var(--bad-soft)", borderColor: "var(--bad)", color: "var(--bad)" }
                : { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }}>
              {b.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ================= 6) memory flip =================

function MemoryGame({ questions, lang, difficulty, onFinish }: { questions: Q[]; lang: Lang; difficulty: Difficulty; onFinish: (r: GameOutcome) => void }) {
  const pairCount = Math.min(questions.length, difficulty === "easy" ? 4 : difficulty === "normal" ? 6 : 8);
  const mult = DIFF_MULT[difficulty];
  const cards = useMemo(
    () =>
      shuffle(
        questions.slice(0, pairCount).flatMap((q, i) => [
          { pairId: i, kind: "q" as const, text: q.q },
          { pairId: i, kind: "a" as const, text: q.options[q.answer] ?? "" },
        ]),
      ),
    [questions, pairCount],
  );
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [lock, setLock] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(Date.now());
  const finishedRef = useRef(false);

  useEffect(() => {
    const iv = window.setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 500);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    if (finishedRef.current || pairCount === 0 || matched.length < pairCount) return;
    finishedRef.current = true;
    const secs = Math.round((Date.now() - startRef.current) / 1000);
    const pts = Math.max(20, Math.round((pairCount * 30 - Math.max(0, moves - pairCount) * 4 - Math.floor(secs / 8)) * mult));
    sfx.win();
    const to = window.setTimeout(() => {
      onFinish({ correct: pairCount, total: pairCount, points: pts, durationSec: secs });
    }, 750);
    return () => window.clearTimeout(to);
  }, [matched, moves, pairCount, mult, onFinish]);

  const flip = (i: number) => {
    const card = cards[i];
    if (!card || lock || open.includes(i) || matched.includes(card.pairId)) return;
    sfx.flip();
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const a = cards[next[0]!];
      const b = cards[next[1]!];
      if (a && b && a.pairId === b.pairId) {
        sfx.drop();
        setMatched((m) => [...m, a.pairId]);
        setOpen([]);
      } else {
        setLock(true);
        window.setTimeout(() => {
          setOpen([]);
          setLock(false);
        }, 950);
      }
    }
  };

  const cols = pairCount <= 4 ? "grid-cols-2" : pairCount <= 6 ? "grid-cols-3" : "grid-cols-4";
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
          {t(lang, "moves")}: {moves}
        </span>
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
          {matched.length}/{pairCount}
        </span>
        <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
          <Timer className="h-4 w-4" /> {elapsed}{lang === "ar" ? " ث" : "s"}
        </span>
      </div>
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "memoryPrompt")}</p>
      <div className={`grid ${cols} gap-2.5`}>
        {cards.map((card, i) => {
          const isOpen = open.includes(i) || matched.includes(card.pairId);
          const isMatched = matched.includes(card.pairId);
          return (
            <button key={i} type="button" onClick={() => flip(i)} disabled={isOpen}
              aria-label={isOpen ? card.text : t(lang, "gameMemory")}
              className="flip-scene h-28 rounded-2xl disabled:cursor-default">
              <span className={`flip-inner block h-full w-full ${isOpen ? "flipped" : ""}`}>
                <span className="flip-face flex items-center justify-center rounded-2xl border-2"
                  style={{ background: "var(--accent-soft)", borderColor: "var(--border)" }}>
                  <Sparkles className="h-6 w-6 text-accent" />
                </span>
                <span className="flip-face back flex flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border-2 p-2 text-center"
                  style={isMatched
                    ? { background: "var(--good-soft)", borderColor: "var(--good)" }
                    : { background: "var(--surface)", borderColor: "var(--accent)" }}>
                  {card.kind === "q"
                    ? <HelpCircle className="h-4 w-4 shrink-0 text-accent" />
                    : <Lightbulb className="h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />}
                  <span className="line-clamp-4 text-[11px] font-bold leading-snug text-ink">{card.text}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ================= play loader =================

function PlayView({ game, grade, subject, difficulty, round, lang, token, onFinish, onQuit }: {
  game: GameType;
  stage: StageId;
  grade: string;
  subject: string;
  difficulty: Difficulty;
  round: number;
  lang: Lang;
  token: string | null;
  onFinish: (r: GameOutcome) => void;
  onQuit: () => void;
}) {
  const subjects = GRADE_SUBJECTS[grade] ?? [subject];
  const secondSubject = subjects[(subjects.indexOf(subject) + 1) % subjects.length] ?? subject;
  const seed = useMemo(() => Math.floor(Math.random() * 1_000_000_000), [round, game, grade, subject]);
  const count = game === "speed" ? 15 : game === "truefalse" ? 20 : game === "order" ? 40 : game === "match" ? 10 : game === "classify" ? 16 : 8;

  const q = useQuery({
    queryKey: ["gameQuestions", game, grade, subject, secondSubject, seed],
    queryFn: async () => {
      const main = await api.startExam({ bankId: `${grade}-${subject}`, count, seed, token: token ?? undefined });
      if (game !== "classify") return { main: main.questions, second: [] as Q[] };
      const other = await api.startExam({ bankId: `${grade}-${secondSubject}`, count, seed: seed + 7, token: token ?? undefined });
      return { main: main.questions, second: other.questions };
    },
  });

  const classifyItems = useMemo(() => {
    if (!q.data) return [];
    return shuffle([
      ...q.data.main.map((x) => ({ text: x.q, subj: "A" as const })),
      ...q.data.second.map((x) => ({ text: x.q, subj: "B" as const })),
    ]);
  }, [q.data]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 font-display text-base font-bold">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent">
            {(() => { const Icon = GAME_META[game].icon; return <Icon className="h-5 w-5" />; })()}
          </span>
          <span className="truncate">{t(lang, GAME_META[game].nameKey)}</span>
        </p>
        <button type="button" onClick={onQuit} aria-label={t(lang, "quitGame")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-dim">
          <X className="h-5 w-5" />
        </button>
      </div>
      <p className="mb-3 text-sm text-dim">{subjectName(subject, lang)} · {gradeName(grade, lang)}</p>
      {q.isPending && <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
      {q.error && (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          <button type="button" onClick={() => void q.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
            {t(lang, "retry")}
          </button>
        </div>
      )}
      {q.data && game === "speed" && <SpeedGame questions={q.data.main} lang={lang} difficulty={difficulty} onFinish={onFinish} />}
      {q.data && game === "truefalse" && <TrueFalseGame questions={q.data.main} lang={lang} difficulty={difficulty} onFinish={onFinish} />}
      {q.data && game === "order" && <OrderGame questions={q.data.main} lang={lang} difficulty={difficulty} onFinish={onFinish} />}
      {q.data && game === "match" && <MatchGame questions={q.data.main} lang={lang} difficulty={difficulty} onFinish={onFinish} />}
      {q.data && game === "classify" && (
        <ClassifyGame items={classifyItems} subjectA={subjectName(subject, lang)} subjectB={subjectName(secondSubject, lang)} lang={lang} difficulty={difficulty} onFinish={onFinish} />
      )}
      {q.data && game === "memory" && <MemoryGame questions={q.data.main} lang={lang} difficulty={difficulty} onFinish={onFinish} />}
    </div>
  );
}

// ================= setup (explainer + pickers + difficulty) =================

function SetupView({ game, lang, defaultStage, defaultGrade, onStart, onBack }: {
  game: GameType;
  lang: Lang;
  defaultStage: StageId;
  defaultGrade: string;
  onStart: (stage: StageId, grade: string, subject: string, difficulty: Difficulty) => void;
  onBack: () => void;
}) {
  const [stage, setStage] = useState<StageId>(defaultStage);
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<string>(() => (GRADE_SUBJECTS[defaultGrade] ?? ["arabic"])[0] ?? "arabic");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const Meta = GAME_META[game];
  const grades = STAGES.find((s) => s.id === stage)?.grades ?? [];
  const subjects = GRADE_SUBJECTS[grade] ?? [];

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Meta.icon className="h-5 w-5 text-accent" /> {t(lang, Meta.nameKey)}
        </h2>
      </div>
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">{t(lang, Meta.descKey)}</p>
        <p className="mt-2 flex items-start gap-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
          <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
          {t(lang, Meta.howKey)}
        </p>
        <span className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "difficulty")}</span>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t(lang, "difficulty")}>
          {([
            { id: "easy" as Difficulty, label: t(lang, "diffEasy") },
            { id: "normal" as Difficulty, label: t(lang, "diffNormal") },
            { id: "hard" as Difficulty, label: t(lang, "diffHard") },
          ]).map((d) => (
            <button key={d.id} type="button" role="radio" aria-checked={difficulty === d.id}
              onClick={() => setDifficulty(d.id)}
              className="min-h-11 rounded-xl border-2 px-2 font-bold"
              style={difficulty === d.id
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--ink)" }}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-4 font-display text-base font-bold">{t(lang, "gamesSetupTitle")}</p>

      <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourStage")}>
        {STAGES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={stage === s.id}
            onClick={() => {
              setStage(s.id);
              const g = s.grades[0] ?? grade;
              setGrade(g);
              setSubject((GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic");
            }}
            className="min-h-11 rounded-full border-2 px-4 font-bold"
            style={stage === s.id
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {stageName(s.id, lang)}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourGrade")}>
        {grades.map((g) => (
          <button key={g} type="button" role="radio" aria-checked={grade === g}
            onClick={() => { setGrade(g); setSubject((GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic"); }}
            className="min-h-11 rounded-full border-2 px-3.5 text-sm font-bold"
            style={grade === g
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {gradeName(g, lang)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "pickSubject")}>
        {subjects.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={subject === s}
            onClick={() => setSubject(s)}
            className="min-h-12 rounded-2xl border-2 px-3 font-bold"
            style={subject === s
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            {subjectName(s, lang)}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => onStart(stage, grade, subject, difficulty)}
        className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm">
        <Play className="h-5 w-5" /> {t(lang, "startGame")}
      </button>
    </div>
  );
}

// ================= leaderboard (لوحة الشرف) =================
// Three boards from the platform's real data, via `getLeaderboards`:
// game points, top exam/practice success rates, and site usage time.
// Every row also shows the student's total usage time as its own column.

type BoardKind = "games" | "scores" | "usage";
type Leaderboards = ApiResponse<typeof api, "getLeaderboards">;
type BoardEntry = Leaderboards["games"][number];

export function formatUsage(minutes: number, lang: Lang, nf: Intl.NumberFormat): string {
  if (minutes <= 0) return t(lang, "usageLessThanMinute");
  if (minutes < 60) return t(lang, "usageMinutesValue", { n: nf.format(minutes) });
  const hours = Math.round(minutes / 6) / 10;
  return t(lang, "usageHoursValue", { n: nf.format(hours) });
}

function BoardRow({ e, board, lang, nf }: { e: BoardEntry; board: BoardKind; lang: Lang; nf: Intl.NumberFormat }) {
  return (
    <div
      className="flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 shadow-sm"
      style={e.isMe
        ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
        : { background: "var(--surface)", borderColor: "var(--border)" }}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-black"
        style={e.rank === 1
          ? { background: "var(--gold)", color: "#fff" }
          : e.rank === 2
            ? { background: "var(--gold-soft)", color: "var(--gold)" }
            : { background: "var(--surface-2)", color: "var(--ink)" }}>
        {e.rank}
      </span>
      <UserAvatar source={e} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-ink">
          <span className="truncate">{e.name}</span>
          {e.isAdmin && <AdminBadge lang={lang} />}
          <RankBadge tier={e.rankTier} lang={lang} />
          {profileStyleOf(e.profileStyle) && (
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: profileStyleOf(e.profileStyle)!.gradient }} aria-hidden="true" />
          )}
          {e.isMe && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{t(lang, "youTag")}</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-dim">
          {board === "games" && <span>{nf.format(e.gamesPlayed)} {t(lang, "gamesPlayed")}</span>}
          {board === "scores" && (
            <span>{nf.format(e.exams)} {t(lang, "examsShort")} · {nf.format(e.questionsAnswered)} {t(lang, "questionsShort")}</span>
          )}
          {board === "usage" && <span>{nf.format(e.points)} {t(lang, "pointsUnit")} · {nf.format(e.gamesPlayed)} {t(lang, "gamesPlayed")}</span>}
          {board !== "usage" && (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {formatUsage(e.usageMinutes, lang, nf)}
            </span>
          )}
        </p>
      </div>
      {board === "games" && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-goldsoft px-2.5 py-1 text-sm font-black" style={{ color: "var(--gold)" }}>
          <Star className="h-3.5 w-3.5" /> {nf.format(e.points)}
        </span>
      )}
      {board === "scores" && (
        <span className="shrink-0 font-display text-lg font-black" style={{ color: e.successPct !== null && e.successPct >= 85 ? "var(--good)" : "var(--accent)" }}>
          {e.successPct !== null ? `${nf.format(e.successPct)}%` : "—"}
        </span>
      )}
      {board === "usage" && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-accentsoft px-2.5 py-1 text-sm font-black text-accent">
          <Clock className="h-3.5 w-3.5" /> {formatUsage(e.usageMinutes, lang, nf)}
        </span>
      )}
    </div>
  );
}

export function LeaderboardSection({ lang, token }: { lang: Lang; token: string | null }) {
  const [board, setBoard] = useState<BoardKind>("games");
  const nf = numFmt(lang);
  const q = useQuery({
    queryKey: ["leaderboards", token],
    queryFn: () => api.getLeaderboards({ token: token ?? undefined }),
  });
  const data = q.data;
  const entries: BoardEntry[] = data ? data[board] : [];
  const tabs: { id: BoardKind; label: string; icon: typeof Star }[] = [
    { id: "games", label: t(lang, "lbTabGames"), icon: Star },
    { id: "scores", label: t(lang, "lbTabScores"), icon: Target },
    { id: "usage", label: t(lang, "lbTabUsage"), icon: Clock },
  ];
  return (
    <section aria-label={t(lang, "leaderboard")}>
      <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
        <Crown className="h-5 w-5" style={{ color: "var(--gold)" }} /> {t(lang, "leaderboard")}
      </h2>
      <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface p-1.5" role="tablist" aria-label={t(lang, "leaderboard")}>
        {tabs.map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={board === tb.id}
            onClick={() => setBoard(tb.id)}
            className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold transition"
            style={board === tb.id
              ? { background: "var(--accent)", color: "#fff" }
              : { color: "var(--dim)" }}>
            <tb.icon className="h-4 w-4 shrink-0" /> <span className="truncate">{tb.label}</span>
          </button>
        ))}
      </div>

      {data?.me && (
        <div className="mb-3 grid grid-cols-3 gap-2.5">
          {[
            { label: t(lang, "lbTabGames"), value: data.me.gamesRank ? `#${nf.format(data.me.gamesRank)}` : "—" },
            { label: t(lang, "successRate"), value: data.me.successPct !== null ? `${nf.format(data.me.successPct)}%` : "—" },
            { label: t(lang, "lbYourUsage"), value: formatUsage(data.me.usageMinutes, lang, nf) },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border px-2 py-2.5 text-center shadow-sm" style={{ background: "var(--accent-soft)", borderColor: "var(--accent)" }}>
              <p className="font-display text-base font-black text-ink">{s.value}</p>
              <p className="text-[11px] leading-tight text-dim">{s.label}</p>
            </div>
          ))}
        </div>
      )}
      {!token && (
        <p className="mb-3 rounded-2xl bg-surface2 px-3.5 py-2.5 text-center text-xs leading-relaxed text-dim">{t(lang, "lbSignInHint")}</p>
      )}

      {q.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
      {data && entries.length === 0 && (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {board === "games" ? t(lang, "leaderboardEmpty") : board === "scores" ? t(lang, "lbEmptyScores") : t(lang, "lbEmptyUsage")}
        </p>
      )}
      <div className="flex flex-col gap-2">
        {entries.map((e) => <BoardRow key={`${board}-${e.rank}-${e.name}`} e={e} board={board} lang={lang} nf={nf} />)}
      </div>
      {board === "scores" && data && entries.length > 0 && (
        <p className="mt-2.5 text-xs leading-relaxed text-dim">{t(lang, "lbScoresRule")}</p>
      )}
      {data?.me && board === "games" && data.me.gamesRank && data.me.gamesRank > 10 && (
        <p className="mt-2 text-center text-sm font-bold text-accent">{t(lang, "yourRank", { n: data.me.gamesRank })}</p>
      )}
    </section>
  );
}

// ================= games screen (hub + flow) =================

type View =
  | { kind: "hub" }
  | { kind: "duel" }
  | { kind: "wordrace" }
  | { kind: "flashcards" }
  | { kind: "focus" }
  | { kind: "store" }
  | { kind: "puzzle"; game?: PuzzleKind }
  | { kind: "arcade"; game?: BoardGameKind }
  | { kind: "setup"; game: GameType }
  | { kind: "play"; game: GameType; stage: StageId; grade: string; subject: string; difficulty: Difficulty; round: number }
  | { kind: "done"; game: GameType; stage: StageId; grade: string; subject: string; difficulty: Difficulty; outcome: GameOutcome; awarded: number; bonus: number; boosted: boolean };

export function GamesScreen({ lang, theme, onToggleTheme, token, user, onClose, initialDuelId, initialRaceId, initialMatchId, initialMatchGame, initialArcadeGame, onOpenSocial }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  /** Friend-challenge deep links: open straight into a duel / match room. */
  initialDuelId?: number;
  initialRaceId?: number;
  initialMatchId?: number;
  initialMatchGame?: BoardGameKind;
  /** Board-games deep link (feature search / folders): open straight into that game's lobby. */
  initialArcadeGame?: BoardGameKind;
  /** Opens the quests/friends/tournament/teams hub (owned by App). */
  onOpenSocial?: () => void;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>(
    initialDuelId
      ? { kind: "duel" }
      : initialRaceId
        ? { kind: "wordrace" }
        : initialMatchId
        ? { kind: "arcade", game: initialMatchGame }
        : initialArcadeGame
          ? { kind: "arcade", game: initialArcadeGame }
          : { kind: "hub" },
  );
  const [sound, setSound] = useState(soundOn);
  const today = localToday();
  const nf = numFmt(lang);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const statsQ = useQuery({
    queryKey: ["gameStats", token, today],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today }),
  });
  const stats: GameStats | undefined = statsQ.data;

  const defaultGrade = user?.role === "student" && user.grade ? user.grade : "prim1";
  const defaultStage: StageId = user?.role === "student" && user.grade ? stageOfGrade(user.grade) : "prim";

  const handleFinish = (play: Extract<View, { kind: "play" }>, outcome: GameOutcome) => {
    void (async () => {
      let awarded = outcome.points;
      let bonus = 0;
      let boosted = false;
      try {
        const res = await api.recordGameResult({
          token: token ?? undefined,
          gameType: play.game,
          bankId: `${play.grade}-${play.subject}`,
          stage: play.stage,
          grade: play.grade,
          subject: play.subject,
          points: outcome.points,
          correct: outcome.correct,
          total: outcome.total,
          durationSec: outcome.durationSec,
          localDate: today,
        });
        awarded = res.pointsAwarded;
        bonus = res.bonus;
        boosted = res.boosted;
      } catch {
        // Keep the locally computed score on screen; the round simply isn't saved.
      }
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void queryClient.invalidateQueries({ queryKey: ["store"] });
      setView({ kind: "done", game: play.game, stage: play.stage, grade: play.grade, subject: play.subject, difficulty: play.difficulty, outcome, awarded, bonus, boosted });
    })();
  };

  const toggleSound = () => {
    const next = !sound;
    soundOn = next;
    setSound(next);
    try {
      localStorage.setItem("emtehanak.gameSound", next ? "on" : "off");
    } catch { /* storage unavailable */ }
    if (next) sfx.tap();
  };

  const daily = stats?.dailyGame ?? dailyGameFor(today);
  const DailyIcon = GAME_META[daily].icon;
  const lvlPoints = stats ? levelOf(stats.totalPoints) : null;
  // An admin-granted level override replaces the points-derived level:
  // the badge shows the granted level with a full bar and a granted note
  // instead of a points countdown.
  const levelOverride = stats?.levelOverride ?? null;
  const lvl = lvlPoints
    ? (levelOverride != null
        ? { level: levelOverride, into: 1, span: 1 as number | null }
        : lvlPoints)
    : null;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button"
          onClick={() => (view.kind === "hub" ? onClose() : setView({ kind: "hub" }))}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Gamepad2 className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "gamesCorner")}</span>
        </h1>
        <button type="button" onClick={toggleSound}
          aria-label={sound ? t(lang, "soundOn") : t(lang, "soundOff")}
          title={sound ? t(lang, "soundOn") : t(lang, "soundOff")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          title={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {view.kind === "hub" && (
        <div>
          <section className="interior-hero world-hero mb-4 min-h-56">
            <div className="hero-aurora absolute inset-0" aria-hidden="true" />
            <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(255,150,190,.35)" }} aria-hidden="true" />
            {[18, 50, 82].map((x, i) => (
              <span key={x} className="hero-sparkle" style={{ width: 5, height: 5, top: `${18 + i * 28}%`, insetInlineStart: `${x}%`, animationDelay: `${i * 0.5}s` }} aria-hidden="true" />
            ))}
            <div className="relative flex items-center gap-3 p-5">
              <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><Gamepad2 className="h-7 w-7" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-black leading-tight">{t(lang, "gamesCorner")}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/85">{lang === "ar" ? "ألعاب لوحية حقيقية تحت على طول: شطرنج وإكس أو والسلم والتعبان — والعب واتعلم واكسب نقاط وشارات على حسابك." : "Real board games right below: chess, tic-tac-toe, snakes & ladders — play, learn, and earn points and badges on your account."}</p>
              </div>
            </div>
          </section>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { icon: Star, label: t(lang, "totalPoints"), value: stats ? nf.format(stats.totalPoints) : "—", gold: true },
              { icon: Flame, label: t(lang, "dayStreak"), value: stats ? nf.format(stats.streakDays) : "—", gold: false },
              { icon: Gamepad2, label: t(lang, "gamesPlayed"), value: stats ? nf.format(stats.gamesPlayed) : "—", gold: false },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-surface p-3 text-center shadow-sm">
                <s.icon className="mx-auto mb-1 h-5 w-5" style={{ color: s.gold ? "var(--gold)" : "var(--accent)" }} />
                <p className="font-display text-xl font-black">{s.value}</p>
                <p className="text-[11px] text-dim">{s.label}</p>
              </div>
            ))}
          </div>

          {lvl && stats && (
            <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "playerLevel")}>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-lg font-black text-white" style={{ background: "var(--accent)" }}>
                  {lvl.level}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-ink">{t(lang, "levelN", { n: lvl.level })}</p>
                  <p className="text-xs text-dim">
                    {levelOverride != null
                      ? t(lang, "levelGrantedByAdmin")
                      : lvl.span !== null
                        ? t(lang, "nextLevelIn", { n: nf.format(lvl.span - lvl.into) })
                        : t(lang, "maxLevel")}
                  </p>
                </div>
              </div>
              <div className="mt-2.5"><ProgressBar done={lvl.into} total={lvl.span ?? lvl.into} /></div>
            </section>
          )}

          <section className="mt-4 rounded-3xl p-4" style={{ background: "var(--gold-soft)", border: "1px solid var(--gold)" }} aria-label={t(lang, "dailyChallenge")}>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface" style={{ color: "var(--gold)" }}>
                <DailyIcon className="h-5.5 w-5.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-ink">{t(lang, "dailyChallenge")}: {t(lang, GAME_META[daily].nameKey)}</p>
                <p className="text-sm leading-relaxed text-dim">
                  {stats?.dailyDone
                    ? t(lang, "dailyDone")
                    : t(lang, "dailyChallengeDesc", { game: t(lang, GAME_META[daily].nameKey), n: stats?.dailyBonusPoints ?? 25 })}
                </p>
              </div>
              {!stats?.dailyDone && (
                <button type="button" onClick={() => setView({ kind: "setup", game: daily })}
                  className="shrink-0 rounded-xl bg-accent px-3.5 py-2.5 font-bold text-white">
                  {t(lang, "playNow")}
                </button>
              )}
              {stats?.dailyDone && (stats?.dailyExtraAvailable ?? 0) > 0 && (
                <button type="button" onClick={() => setView({ kind: "setup", game: daily })}
                  className="shrink-0 rounded-xl bg-accent px-3.5 py-2.5 font-bold text-white">
                  {t(lang, "playNow")}
                </button>
              )}
              {stats?.dailyDone && (stats?.dailyExtraAvailable ?? 0) === 0 && <Check className="h-6 w-6 shrink-0" style={{ color: "var(--good)" }} />}
            </div>
            {stats?.dailyDone && (stats?.dailyExtraAvailable ?? 0) > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--good)" }}>
                <ShoppingBag className="h-4 w-4" /> {t(lang, "dailyExtraReady")}
              </p>
            )}
          </section>

          <section className="mt-5" aria-label={t(lang, "arcadeTitle")}>
            <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
              <Crown className="h-5 w-5 text-accent" /> {t(lang, "arcadeTitle")}
              <span className="rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-black text-accent">{nf.format(ARCADE_ORDER.length)} {lang === "ar" ? "لعبة" : "games"}</span>
            </h2>
            <p className="mb-2.5 text-sm leading-relaxed text-dim">{t(lang, "arcadeDesc")}</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ARCADE_ORDER.map((g) => {
                const Meta = ARCADE_META[g];
                return (
                  <button key={g} type="button" onClick={() => setView({ kind: "arcade", game: g })}
                    className="flex items-start gap-3 rounded-3xl border-2 p-4 text-start shadow-sm transition active:scale-[0.99]"
                    style={{ borderColor: "var(--accent)", background: "var(--surface)" }}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: "var(--accent)" }}>
                      <Meta.icon className="h-5.5 w-5.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display font-bold text-ink">{t(lang, Meta.nameKey)}</span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, Meta.descKey)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <button type="button" onClick={() => setView({ kind: "duel" })}
            className="mt-4 flex w-full items-start gap-3 rounded-3xl border-2 p-4 text-start shadow-sm transition active:scale-[0.99]"
            style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--gold)" }}>
              <Swords className="h-5.5 w-5.5" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 font-display font-bold text-ink">
                {t(lang, "duelTitle")}
                <span className="flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--bad)" }}>
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {t(lang, "duelLiveBadge")}
                </span>
              </span>
              <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, "duelDesc")}</span>
            </span>
          </button>

          <button type="button" onClick={() => setView({ kind: "wordrace" })}
            className="mt-4 flex w-full items-start gap-3 rounded-3xl border-2 p-4 text-start shadow-sm transition active:scale-[0.99]"
            style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-accent">
              <Zap className="h-5.5 w-5.5" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 font-display font-bold text-ink">
                {t(lang, "wordRaceTitle")}
                <span className="flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--bad)" }}>
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {t(lang, "duelLiveBadge")}
                </span>
              </span>
              <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, "wordRaceDesc")}</span>
            </span>
          </button>

          {onOpenSocial && (
            <button type="button" onClick={onOpenSocial}
              className="mt-4 flex w-full items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                <ScrollText className="h-5.5 w-5.5" />
              </span>
              <span className="min-w-0">
                <span className="block font-display font-bold text-ink">{t(lang, "socialTitle")}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, "socialDesc")}</span>
              </span>
            </button>
          )}

          <section className="mt-5" aria-label={t(lang, "studyTools")}>
            <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
              <Lightbulb className="h-5 w-5 text-accent" /> {t(lang, "studyTools")}
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                { kind: "flashcards" as const, icon: Layers, title: t(lang, "flashTitle"), desc: t(lang, "flashDesc") },
                { kind: "focus" as const, icon: Timer, title: t(lang, "focusTitle"), desc: t(lang, "focusDesc") },
                { kind: "store" as const, icon: ShoppingBag, title: t(lang, "storeTitle"), desc: t(lang, "storeDesc") },
              ].map((c) => (
                <button key={c.kind} type="button" onClick={() => setView({ kind: c.kind })}
                  className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <c.icon className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display font-bold text-ink">{c.title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-dim">{c.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="mt-5" aria-label={t(lang, "puzzlesTitle")}>
            <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
              <Brain className="h-5 w-5 text-accent" /> {t(lang, "puzzlesTitle")}
            </h2>
            <p className="mb-2.5 text-sm leading-relaxed text-dim">{t(lang, "puzzlesDesc")}</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {([
                { kind: "sudoku" as PuzzleKind, icon: Grid3x3, title: t(lang, "puzzleSudoku"), desc: t(lang, "puzzleSudokuDesc") },
                { kind: "g2048" as PuzzleKind, icon: LayoutGrid, title: t(lang, "puzzle2048"), desc: t(lang, "puzzle2048Desc") },
                { kind: "minesweeper" as PuzzleKind, icon: Bomb, title: t(lang, "puzzleMines"), desc: t(lang, "puzzleMinesDesc") },
              ]).map((c) => (
                <button key={c.kind} type="button" onClick={() => setView({ kind: "puzzle", game: c.kind })}
                  className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <c.icon className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display font-bold text-ink">{c.title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-dim">{c.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {GAME_ORDER.map((g) => {
              const Meta = GAME_META[g];
              return (
                <button key={g} type="button" onClick={() => setView({ kind: "setup", game: g })}
                  className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    <Meta.icon className="h-5.5 w-5.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display font-bold text-ink">{t(lang, Meta.nameKey)}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, Meta.descKey)}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <LeaderboardSection lang={lang} token={token} />
          </div>

          <div className="mt-6">
            <WeeklyLeagueSection lang={lang} token={token} />
          </div>

          <section className="mt-5" aria-label={t(lang, "badges")}>
            <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
              <Medal className="h-5 w-5 text-accent" /> {t(lang, "badges")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {BADGE_DEFS.map((b) => {
                const earned = stats?.badges.includes(b.id) ?? false;
                return (
                  <span key={b.id}
                    className="flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-bold"
                    style={earned
                      ? { background: "var(--gold-soft)", borderColor: "var(--gold)", color: "var(--ink)" }
                      : { borderColor: "var(--border)", color: "var(--dim)", opacity: 0.55 }}>
                    <b.icon className="h-4 w-4" style={{ color: earned ? "var(--gold)" : "var(--dim)" }} />
                    {t(lang, b.nameKey)}
                  </span>
                );
              })}
            </div>
          </section>

          <section className="mt-5" aria-label={t(lang, "recentGames")}>
            <h2 className="mb-2.5 font-display text-lg font-bold">{t(lang, "recentGames")}</h2>
            {statsQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
            {stats && stats.recent.length === 0 && (
              <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
                {t(lang, "noGamesYet")}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {stats?.recent.map((r) => {
                const d = recentGameDisplay(lang, r);
                return (
                  <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-sm">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent">
                      <d.Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{d.title}</p>
                      <p className="text-xs text-dim">{d.sub}</p>
                    </div>
                    {r.dailyBonus && <CalendarCheck className="h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />}
                    <span className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-black"
                      style={r.points < 0
                        ? { background: "var(--bad-soft)", color: "var(--bad)" }
                        : { background: "var(--gold-soft)", color: "var(--gold)" }}>
                      <Star className="h-3.5 w-3.5" /> {nf.format(r.points)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {view.kind === "duel" && (
        <DuelHome lang={lang} token={token} user={user} defaultStage={defaultStage} defaultGrade={defaultGrade}
          initialDuelId={initialDuelId}
          onBack={() => setView({ kind: "hub" })} />
      )}

      {view.kind === "wordrace" && (
        <WordRaceHome lang={lang} token={token} user={user}
          initialRaceId={initialRaceId}
          onBack={() => setView({ kind: "hub" })} />
      )}

      {view.kind === "puzzle" && (
        <PuzzleHome lang={lang} token={token} user={user} initialGame={view.game}
          onBack={() => setView({ kind: "hub" })} />
      )}

      {view.kind === "flashcards" && (
        <FlashcardsScreen lang={lang} token={token} user={user} />
      )}

      {view.kind === "focus" && (
        <FocusScreen lang={lang} token={token} />
      )}

      {view.kind === "store" && (
        <StoreScreen lang={lang} token={token} userName={user?.name ?? ""} />
      )}

      {view.kind === "arcade" && (
        <ArcadeHome lang={lang} token={token} user={user} initialGame={view.game} initialMatchId={initialMatchId}
          onBack={() => setView({ kind: "hub" })} />
      )}

      {view.kind === "setup" && (
        <SetupView key={view.game} game={view.game} lang={lang} defaultStage={defaultStage} defaultGrade={defaultGrade}
          onBack={() => setView({ kind: "hub" })}
          onStart={(stage, grade, subject, difficulty) => setView({ kind: "play", game: view.game, stage, grade, subject, difficulty, round: 0 })} />
      )}

      {view.kind === "play" && (
        <PlayView key={`${view.game}-${view.round}`} game={view.game} stage={view.stage} grade={view.grade} subject={view.subject}
          difficulty={view.difficulty} round={view.round} lang={lang} token={token}
          onQuit={() => setView({ kind: "hub" })}
          onFinish={(outcome) => handleFinish(view, outcome)} />
      )}

      {view.kind === "done" && (
        <div className="pop-in flex flex-col items-center pt-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold">{t(lang, "gameDone")}</h2>
          <p className="mt-1 text-sm text-dim">
            {t(lang, GAME_META[view.game].nameKey)} · {subjectName(view.subject, lang)} · {gradeName(view.grade, lang)}
          </p>
          <p className="mt-4 font-display text-lg font-bold">{t(lang, "earnedPoints", { n: nf.format(view.awarded) })}</p>
          <p className="mt-1 text-sm text-dim">
            {t(lang, "correct")}: {view.outcome.correct}/{view.outcome.total}
          </p>
          {view.bonus > 0 && (
            <p className="mt-2 rounded-full px-3 py-1 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              {t(lang, "bonusPoints", { n: view.bonus })}
            </p>
          )}
          {view.boosted && (
            <p className="mt-2 rounded-full px-3 py-1 text-sm font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              {t(lang, "boostApplied")}
            </p>
          )}
          <div className="mt-6 flex w-full flex-col gap-2.5">
            <button type="button"
              onClick={() => setView({ kind: "play", game: view.game, stage: view.stage, grade: view.grade, subject: view.subject, difficulty: view.difficulty, round: Date.now() })}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Play className="h-5 w-5" /> {t(lang, "playAgain")}
            </button>
            <button type="button" onClick={() => setView({ kind: "hub" })}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
              <Gamepad2 className="h-5 w-5" /> {t(lang, "backToGames")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
