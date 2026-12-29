// منصة امتحانك — Emtehanak exam platform.
//
// Mobile-first flow: Home → Stage → Grade → Subject → Setup → Exam →
// Result → Review, with a fixed bottom navigation (Home / Exams / Progress /
// Settings). Bilingual AR/EN with full RTL/LTR switching, light/dark themes,
// instant-feedback practice mode, timed exam mode, and server-saved progress.

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  ArrowDown, ArrowUp, Atom, AudioLines, CalendarClock, Command, EyeOff, GripVertical, LayoutDashboard, Pin, Target, Wand2, Ban, BarChart3, Bell, Binoculars, Bird, Blocks, Bone, BookMarked, BookOpen, Bot, Brain, Building2, Calculator, Camera, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircuitBoard, Clapperboard, ClipboardList, Clock, CloudSun, Code2, Compass, Cpu, Crown, Dna, Download, Dices, DraftingCompass, Droplets, Ear, Eye, Feather, FileDown, FileText, Flame, FlaskConical, Gamepad2, Gem, Gift, Globe, GraduationCap, Home, ChefHat,
  Gauge, Hand, Headphones, Heart, Hexagon, History, IdCard, ImagePlus, KeyRound, Landmark, Languages, Layers, LayoutGrid, Leaf, LifeBuoy, Lightbulb, Link2, ListChecks, Loader2, LogIn, LogOut,
  Mail, Magnet, Map as MapIcon, Medal, Megaphone, MessagesSquare, Mic, Microscope, Pizza, Plane, Podcast, Sigma, Sprout,
  Moon, MoonStar, Mountain, Network, NotebookPen, Palette, PenLine, Pencil, Play, Plus, Rocket, RotateCcw, Ruler, ScanSearch, Search, ScrollText, Settings as SettingsIcon, Share2, ShieldAlert, ShieldCheck, ShieldPlus, Sparkles, Speech, SpellCheck, Star, Sun, Timer,
  ThermometerSun, TrafficCone, TrainFront, Fish, FerrisWheel, Flag, Snowflake, Ship, Dam, Wind, Trash2, TrendingUp, Triangle, Trophy, Type, Upload, UserRound, Users, Volume2, Vote, Wallet, Waves, X, Zap, Volleyball, Ambulance, Shirt, PawPrint, Orbit, Pyramid, TreePalm, Biohazard, Drama, Car, Briefcase, Gavel, Music, Stethoscope, Tractor,
} from "lucide-react";
import { BADGE_DEFS, GamesScreen, LeaderboardSection, levelOf, localToday, recentGameDisplay } from "./Games";
import { ARCADE_META } from "./Arcade";
import { QuestsScreen, SocialScreen, TournamentScreen } from "./Social";
import { NotificationsScreen } from "./Notifications";
import { PUBLISH_AVATAR_SQL, PUBLISH_DAILY_SQL, PUBLISH_GUIDE_MD, PUBLISH_RLS_SQL } from "./publishKit";
import { CompanionCard, CompanionStudio } from "./Companion";
import { ExploreScreen } from "./Explore";
import { CodingScreen } from "./Coding";
import { SpeedScreen } from "./Speed";
import { MultiplicationRaceScreen } from "./MultiplicationRace";
import { CityScreen } from "./City";
import type { BoardGameKind } from "../../server/src/boardgames";
import { AVATAR_PRESETS, UserAvatar } from "./UserAvatar";
import { fileToAvatarJpegBase64 } from "./avatarImage";
import { CertificatesSection } from "./Certificates";
import { CurriculaSection } from "./Curricula";
import { PlacementScreen } from "./Placement";
import { AssistantScreen, type AssistantSeed } from "./Assistant";
import { AssistantWidget } from "./AssistantWidget";
import { LearningPathScreen } from "./LearningPath";
import { ExamNightScreen } from "./ExamNight";
import { LessonSummaryScreen } from "./LessonSummary";
import { MindMapScreen } from "./MindMap";
import { StoriesScreen } from "./Stories";
import { StudyRoomsScreen } from "./StudyRooms";
import { ExamChallengeScreen } from "./ExamChallenge";
import { HomeworkHelperScreen } from "./HomeworkHelper";
import { EssayCorrectionScreen } from "./EssayCorrection";
import { IrabScreen } from "./IrabHelper";
import { WordProblemScreen } from "./WordProblem";
import { HandwritingScreen } from "./Handwriting";
import { PhotoTranslateScreen } from "./PhotoTranslate";
import { VirtualTripsScreen } from "./VirtualTrips";
import { TermsBankScreen } from "./TermsBank";
import { LawsBankScreen } from "./LawsBank";
import { ChemLabScreen } from "./ChemLab";
import { CircuitBuilderScreen } from "./CircuitBuilder";
import { HistoryTimelineScreen } from "./Timeline";
import { GeometryDrawingScreen } from "./GeometryDrawing";
import { EscapeRoomScreen } from "./EscapeRoom";
import { PlantSimScreen } from "./PlantSim";
import { WaterCycleScreen } from "./WaterCycle";
import { SoundLabScreen } from "./SoundLab";
import { EnergyCityScreen } from "./EnergyCity";
import { OpticsLabScreen } from "./OpticsLab";
import { FuncGraphScreen } from "./FuncGraph";
import { SeasonsScreen } from "./SeasonsSim";
import { MoonPhasesScreen } from "./MoonPhases";
import { MarketSimScreen } from "./MarketSim";
import { MeasureLabScreen } from "./MeasureLab";
import { CellJourneyScreen } from "./CellJourney";
import { ComputerJourneyScreen } from "./ComputerJourney";
import { HeartPulseScreen } from "./HeartPulse";
import { EngineeringCityScreen } from "./EngineeringCity";
import { RobotLabScreen } from "./RobotLab";
import { FlightSimScreen } from "./FlightSim";
import { KitchenChemistryScreen } from "./KitchenChemistry";
import { SpaceAdventureScreen } from "./SpaceAdventure";
import { TreasureMapScreen } from "./TreasureMap";
import { NileJourneyScreen } from "./NileJourney";
import { PharaohsMuseumScreen } from "./PharaohsMuseum";
import { EnglishChatScreen } from "./EnglishChat";
import { BuoyancyLabScreen } from "./BuoyancyLab";
import { ProjectileLabScreen } from "./ProjectileLab";
import { MagnetLabScreen } from "./MagnetLab";
import { BridgeLabScreen } from "./BridgeLab";
import { PhotosynthesisLabScreen } from "./PhotosynthesisLab";
import { FractionsGameScreen } from "./FractionsGame";
import { StarMapScreen } from "./StarMap";
import { CyberSafetyScreen } from "./CyberSafety";
import { RhetoricWorkshopScreen } from "./RhetoricWorkshop";
import { PoetryWorkshopScreen } from "./PoetryWorkshop";
import { WeatherStationScreen } from "./WeatherStation";
import { CalligraphyWorkshopScreen } from "./CalligraphyWorkshop";
import { PrimeNumbersScreen } from "./PrimeNumbers";
import { GeneticsLabScreen } from "./GeneticsLab";
import { FossilDigScreen } from "./FossilDig";
import { OceanDepthsScreen } from "./OceanDepths";
import { PendulumLabScreen } from "./PendulumLab";
import { GreenhouseSimScreen } from "./GreenhouseSim";
import { MapsWorkshopScreen } from "./MapsWorkshop";
import { PopulationSimScreen } from "./PopulationSim";
import { FrictionLabScreen } from "./FrictionLab";
import { EgyptTrainScreen } from "./EgyptTrain";
import { TidesSimScreen } from "./TidesSim";
import { HamzaWorkshopScreen } from "./HamzaWorkshop";
import { AirPressureLabScreen } from "./AirPressureLab";
import { TrafficCityScreen } from "./TrafficCity";
import { RockCycleScreen } from "./RockCycle";
import { ImmuneSystemScreen } from "./ImmuneSystem";
import { ProbabilityLabScreen } from "./ProbabilityLab";
import { LogicGatesScreen } from "./LogicGates";
import { EarthLayersScreen } from "./EarthLayers";
import { ForensicLabScreen } from "./ForensicLab";
import { HieroglyphsScreen } from "./Hieroglyphs";
import { InternetNetworkScreen } from "./InternetNetwork";
import { NaturalSelectionScreen } from "./NaturalSelection";
import { DiffusionOsmosisScreen } from "./DiffusionOsmosis";
import { BeeColonyScreen } from "./BeeColony";
import { CryptographyScreen } from "./Cryptography";
import { WaterDesalinationScreen } from "./WaterDesalination";
import { SoilLabScreen } from "./SoilLab";
import { VotingElectionsScreen } from "./VotingElections";
import { BudgetBankScreen } from "./BudgetBank";
import { HomeDesignScreen } from "./HomeDesign";
import { StockMarketScreen } from "./StockMarket";
import { PodcastWorkshopScreen } from "./PodcastWorkshop";
import { RestaurantScreen } from "./Restaurant";
import { PerfumeLabScreen } from "./PerfumeLab";
import { ShortFilmWorkshopScreen } from "./ShortFilmWorkshop";
import { FootballManagerScreen } from "./FootballManager";
import { MusicStudioScreen } from "./MusicStudio";
import { GameMakerScreen } from "./GameMaker";
import { EmergencyRoomScreen } from "./EmergencyRoom";
import { PhotographyScreen } from "./Photography";
import { FashionDesignScreen } from "./FashionDesign";
import { NatureReserveScreen } from "./NatureReserve";
import { MarsColonyScreen } from "./MarsColony";
import { PyramidBuilderScreen } from "./PyramidBuilder";
import { IslandSurvivalScreen } from "./IslandSurvival";
import { EpidemicControlScreen } from "./EpidemicControl";
import { DubbingStudioScreen } from "./DubbingStudio";
import { RaceCarScreen } from "./RaceCar";
import { FantasyWorldScreen } from "./FantasyWorld";
import { CairoMetroScreen } from "./CairoMetro";
import { RestorationScreen } from "./Restoration";
import { AirTrafficScreen } from "./AirTraffic";
import { RobotRaceScreen } from "./RobotRace";
import { RedSeaSubScreen } from "./RedSeaSub";
import { AmusementParkScreen } from "./AmusementPark";
import { AntarcticScreen } from "./Antarctic";
import { AnimationStudioScreen } from "./AnimationStudio";
import { SuezCanalScreen } from "./SuezCanal";
import { NileDamScreen } from "./NileDam";
import { WeatherBalloonScreen } from "./WeatherBalloon";
import { GlassblowingScreen } from "./Glassblowing";
import { FishFarmScreen } from "./FishFarm";
import { HotAirBalloonScreen } from "./HotAirBalloon";
import { LogicPuzzlesScreen } from "./LogicPuzzles";
import { StoryWorkshopScreen } from "./StoryWorkshop";
import { ColorMixLabScreen } from "./ColorMixLab";
import { SpeedReadingScreen } from "./SpeedReading";
import { SignLanguageScreen } from "./SignLanguage";
import { CrosswordScreen } from "./Crossword";
import { VolcanoQuakeScreen } from "./VolcanoQuake";
import { SentenceBuilderScreen } from "./SentenceBuilder";
import { CountryGuessScreen } from "./CountryGuess";
import { WordBuilderScreen } from "./WordBuilder";
import { ChessPuzzlesScreen } from "./ChessPuzzles";
import { EgyptAtlasScreen } from "./EgyptAtlas";
import { VoiceSearchScreen, type VoiceQuestionHit } from "./VoiceSearch";
import { OralExamScreen } from "./OralExam";
import { SmartNotesScreen } from "./SmartNotes";
import { RecitationScreen } from "./Recitation";
import { LessonDialogueScreen } from "./LessonDialogue";
import { AnnouncementCard, AnnouncementsScreen } from "./Announcements";
import { CommunityScreen } from "./Community";
import { AnalyticsSection } from "./Analytics";
import { RankBadge, type RankTier } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import { PlusRuntime } from "./SettingsAdminPlus";
import { PlusRuntime2 } from "./SettingsAdminPlus2";
import { AdvancedAdminHub, AdvancedSettingsHub } from "./AdvancedHub";
import { AudioExplainButton } from "./AudioExplain";
import { InteractiveExamScreen, type IxResult } from "./InteractiveExam";
import { ReadQuestionButton } from "./ReadQuestion";
import { useAntiCheatGuard, type CheatKind } from "./antiCheat";
import { LabScreen } from "./Lab";
import { ShareCardModal } from "./ShareCard";
import { AchievementProfileScreen } from "./AchievementProfile";
import { ProgressReportScreen } from "./ProgressReport";
import { CertificateVerifyBox } from "./CertQr";
import { profileStyleOf } from "./profileStyles";
import { api, type ApiRequest, type ApiResponse } from "./api";
import { isStaticEdition } from "./edition";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
  GRADE_SUBJECTS, STAGES, bankSizeOf, gradeName, stageName, stageQuestionCount,
  subjectName, t, type Lang, type StageId,
} from "./i18n";
import worldMapImg from "./assets/world-map.webp";
import logoImg from "./assets/logo.webp";
import robotWaveImg from "./assets/robot-wave.webp";
import primImg from "./assets/prim.jpg";
import prepImg from "./assets/prep.jpg";
import secImg from "./assets/sec.jpg";
import illusShapes from "./assets/illus/illus-shapes.webp";
import illusAnimals from "./assets/illus/illus-animals.webp";
import illusPlant from "./assets/illus/illus-plant.webp";
import illusSolar from "./assets/illus/illus-solar.webp";
import illusCounting from "./assets/illus/illus-counting.webp";
import illusWater from "./assets/illus/illus-water.webp";
// Advanced-feature screens are lazy-loaded (30 screens): first
// paint never pays for tools the student has not opened yet.
const AudioLibraryScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.AudioLibraryScreen })));
const BodyJourneyScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.BodyJourneyScreen })));
const City3DScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.City3DScreen })));
const DebateScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.DebateScreen })));
const DigitalTwinScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.DigitalTwinScreen })));
const ExamHallScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.ExamHallScreen })));
const ExamStudioScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.ExamStudioScreen })));
const MagicCameraScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.MagicCameraScreen })));
const SignCameraScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.SignCameraScreen })));
const VoiceTutorScreen = lazy(() => import("./Legendary").then((m) => ({ default: m.VoiceTutorScreen })));
const DeepDiveScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.DeepDiveScreen })));
const EgyptAgesScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.EgyptAgesScreen })));
const FitnessCamScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.FitnessCamScreen })));
const HistoryTrialScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.HistoryTrialScreen })));
const InventionLabScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.InventionLabScreen })));
const LessonFilmScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.LessonFilmScreen })));
const RealStockScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.RealStockScreen })));
const SpaceVoyageScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.SpaceVoyageScreen })));
const UniverseAtlasScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.UniverseAtlasScreen })));
const VoiceTranslateScreen = lazy(() => import("./Legendary2").then((m) => ({ default: m.VoiceTranslateScreen })));
const ArchaeodigScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.ArchaeodigScreen })));
const EntrepreneurScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.EntrepreneurScreen })));
const FighterPilotScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.FighterPilotScreen })));
const FutureCityScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.FutureCityScreen })));
const NatureGuardianScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.NatureGuardianScreen })));
const OrchestraCamScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.OrchestraCamScreen })));
const ScienceDetectiveScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.ScienceDetectiveScreen })));
const SmartFarmerScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.SmartFarmerScreen })));
const TheatreDirectorScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.TheatreDirectorScreen })));
const VirtualDoctorScreen = lazy(() => import("./Legendary3").then((m) => ({ default: m.VirtualDoctorScreen })));
const LiveTeacherScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.LiveTeacherScreen })));
const VirtualSchoolScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.VirtualSchoolScreen })));
const VoiceExamScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.VoiceExamScreen })));
const TalkingBookScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.TalkingBookScreen })));
const TimeTravelScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.TimeTravelScreen })));
const LimitlessLabScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.LimitlessLabScreen })));
const ThanaweyaCoachScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.ThanaweyaCoachScreen })));
const GlobalDebateScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.GlobalDebateScreen })));
const DrawLessonScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.DrawLessonScreen })));
const PlatformHeroScreen = lazy(() => import("./Legendary4").then((m) => ({ default: m.PlatformHeroScreen })));
// Languages section is lazy-loaded: its dictionary data (11 languages,
// 74098 words each, Hindi 63739) is several MB and must not weigh down first load.
const LanguagesScreen = lazy(() =>
  import("./Languages").then((m) => ({ default: m.LanguagesScreen })),
);
const VideosScreen = lazy(() =>
  import("./Videos").then((m) => ({ default: m.VideosScreen })),
);

const FIELDS = actionFields<typeof Actions>();

type Question = ApiResponse<typeof api, "startExam">["questions"][number];
type AttemptSummary = ApiResponse<typeof api, "listAttempts">["attempts"][number];
type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type Role = MeUser["role"];
/** Roles offered at registration — "admin" is granted later, never self-selected. */
type RegisterRole = Exclude<Role, "admin">;
type DetailItem = Question & { chosen: number | null };
type Theme = "light" | "dark";
type AccentId = "emerald" | "violet" | "blue" | "rose" | "amber";
type Density = "cozy" | "compact";
type HomeWidgetId = "pinned" | "continue" | "mission" | "recommend" | "sections" | "achieve" | "extra";
const HOME_WIDGET_DEFAULT: HomeWidgetId[] = ["pinned", "continue", "mission", "recommend", "sections", "achieve", "extra"];
type Mode = "exam" | "practice";
type Tab = "home" | "exams" | "curricula" | "progress" | "settings" | "admin";

interface Session {
  bankId: string;
  stage: StageId;
  grade: string;
  subject: string;
  // Topic the exam is scoped to (null = comprehensive, whole subject).
  topic: string | null;
  mode: Mode;
  // The sampling seed startExam used, kept so the read-aloud button can
  // ask the server to re-derive (and voice) the exact current question.
  // -1 for sittings saved before seeds were stored: no read-aloud there,
  // since a wrong guess would read a different question aloud.
  seed: number;
  questions: Question[];
  answers: (number | null)[];
  idx: number;
  startedAt: number;
  deadline: number | null;
  timeLimitSec: number;
}

interface ResultData {
  bankId: string;
  stage: StageId;
  grade: string;
  subject: string;
  topic: string | null;
  mode: Mode;
  detail: DetailItem[];
  correct: number;
  durationSec: number;
  timedOut: boolean;
  // Anti-cheat episodes recorded during this exam sitting (0 in practice
  // mode, which is never guarded).
  cheatCount: number;
}

type Flow =
  | { step: "stages" }
  | { step: "grades"; stage: StageId }
  | { step: "subjects"; stage: StageId; grade: string }
  | { step: "setup"; stage: StageId; grade: string; subject: string };

const STAGE_IMAGES: Record<StageId, string> = { prim: primImg, prep: prepImg, sec: secImg };

const SUBJECT_ICONS: Record<string, typeof BookOpen> = {
  arabic: BookOpen, english: Languages, math: Calculator, religion: MoonStar,
  science: Microscope, social: MapIcon, biology: Dna, chemistry: FlaskConical,
  physics: Atom, history: Landmark, geography: Globe, philosophy: Lightbulb,
  psychology: Brain, lang2: Languages, stats: BarChart3, national: Flag,
};

const SESSION_KEY = "emtehanak.session.v1";

function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
function lsDel(key: string): void {
  try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
}

const TOKEN_KEY = "emtehanak.token.v1";
function storedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
  } catch { return null; }
}
function storeToken(token: string, remember: boolean): void {
  // The token always lives in localStorage: a page refresh — or closing
  // and reopening the platform — must never drop a signed-in session.
  // "Remember me" still controls the server-side session length (30 days
  // vs 1 day); it no longer decides whether the token survives a refresh.
  void remember;
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.setItem(TOKEN_KEY, token);
  } catch { /* storage unavailable */ }
}
function clearStoredToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  } catch { /* storage unavailable */ }
}

function authErrText(lang: Lang, code: string | null | undefined): string {
  switch (code) {
    case "invalid_identifier": return t(lang, "authErrInvalidIdentifier");
    case "identifier_taken": return t(lang, "authErrIdentifierTaken");
    case "invalid_credentials": return t(lang, "authErrInvalidCredentials");
    case "missing_grade": return t(lang, "authErrMissingGrade");
    case "wrong_current_password": return t(lang, "authErrWrongCurrent");
    case "weak_password": return t(lang, "authErrWeakPassword");
    case "invalid_code": return t(lang, "authErrInvalidCode");
    case "recovery_not_pending": return t(lang, "recoveryLinkInvalid");
    case "recovery_link_expired": return t(lang, "recoveryLinkInvalid");
    case "account_banned": return t(lang, "authErrBanned");
    case "supabase_unreachable": return t(lang, "authErrUnreachable");
    case "email_send_failed": return t(lang, "registerSendFailed");
    case "student_not_found": return t(lang, "authErrStudentNotFound");
    case "not_guardian": return t(lang, "authErrNotGuardian");
    default: return t(lang, "authErrGeneric");
  }
}

function roleLabel(lang: Lang, role: Role): string {
  return role === "student" ? t(lang, "roleStudent")
    : role === "parent" ? t(lang, "roleParent")
    : role === "teacher" ? t(lang, "roleTeacher")
    : t(lang, "roleAdmin");
}

// Client mirror of the server password policy (the server also rejects a
// small list of well-known weak passwords): 8+ characters, letters and
// digits together, and not a single repeated character like 00000000.
function passwordChecks(pw: string): { len: boolean; mix: boolean; varied: boolean } {
  return {
    len: pw.length >= 8,
    mix: /\p{L}/u.test(pw) && /[0-9]/.test(pw),
    varied: pw.length > 0 && new Set(pw).size > 1,
  };
}

/** Races a promise against a hard timeout so an auth button can never spin forever. */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => {
      window.setTimeout(() => reject(new Error(message)), ms);
    }),
  ]);
}

function passwordIsWeakClient(pw: string): boolean {
  const c = passwordChecks(pw);
  return !(c.len && c.mix && c.varied);
}

/** Live checklist of the password rules, ticking green as each is met. */
function PasswordRules({ lang, password }: { lang: Lang; password: string }) {
  const c = passwordChecks(password);
  const items: Array<{ ok: boolean; label: string }> = [
    { ok: c.len, label: t(lang, "pwReqLen") },
    { ok: c.mix, label: t(lang, "pwReqMix") },
    { ok: c.varied, label: t(lang, "pwReqVaried") },
  ];
  return (
    <ul className="mt-2 space-y-1" aria-label={t(lang, "password")}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5 text-xs font-bold"
          style={{ color: item.ok ? "var(--good)" : "var(--dim)" }}>
          {item.ok
            ? <Check className="h-3.5 w-3.5 shrink-0" />
            : <span aria-hidden className="h-3.5 w-3.5 shrink-0 text-center leading-none">•</span>}
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US");
}

function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function fmtDuration(totalSec: number, lang: Lang): string {
  if (totalSec < 60) return `${totalSec} ${lang === "ar" ? "ثانية" : "sec"}`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return s ? `${m}:${String(s).padStart(2, "0")} ${t(lang, "minutes")}` : `${m} ${t(lang, "minutes")}`;
}

/** Usage time for the admin panel: minutes under an hour, else hours (+ minutes). */
function fmtUsage(minutes: number, lang: Lang): string {
  if (minutes < 60) return `${minutes} ${t(lang, "minutes")}`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} ${t(lang, "hoursUnit")} · ${m} ${t(lang, "minutes")}` : `${h} ${t(lang, "hoursUnit")}`;
}

function fmtDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(iso));
}

function gradeMessage(pct: number, lang: Lang): string {
  if (pct >= 90) return t(lang, "gradeExcellent");
  if (pct >= 75) return t(lang, "gradeVeryGood");
  if (pct >= 60) return t(lang, "gradeGood");
  if (pct >= 50) return t(lang, "gradeFair");
  return t(lang, "gradeWeak");
}

function pctColor(pct: number): string {
  if (pct >= 75) return "var(--good)";
  if (pct >= 50) return "var(--gold)";
  return "var(--bad)";
}

/** Pick a concept illustration for primary-grade questions whose text names it. */
function illusFor(q: Question, grade: string, lang: Lang): { src: string; alt: string } | null {
  if (!grade.startsWith("prim")) return null;
  const s = q.q;
  if (/شمس|قمر|كوكب|نجم|فضاء|المجموعة الشمسية|\bsun\b|\bmoon\b|planet|star/i.test(s))
    return { src: illusSolar, alt: t(lang, "illusSolar") };
  if (/مثلث|مربع|دائرة|مستطيل|مكعب|هرم|شكل هندسي|triangle|circle|square|rectangle/i.test(s))
    return { src: illusShapes, alt: t(lang, "illusShapes") };
  if (/حيوان|أسد|أرنب|قطة|كلب|طائر|سمكة|فيل|بقرة|حصان|animal|lion|rabbit|\bcat\b|\bdog\b|bird|fish|elephant/i.test(s))
    return { src: illusAnimals, alt: t(lang, "illusAnimals") };
  if (/نبات|شجرة|زهرة|ورقة|جذر|بذرة|plant|flower|leaf|tree|seed/i.test(s))
    return { src: illusPlant, alt: t(lang, "illusPlant") };
  // Counting art only for concept questions — never when the question names a
  // specific quantity or refers to its own picture (a generic cluster would mislead).
  if (/تفاح|بالون|برتقال|موز|فراولة|عنب|apple|balloon|orange|banana/i.test(s) && !/\d|صورة/.test(s))
    return { src: illusCounting, alt: t(lang, "illusCounting") };
  if (/ماء|مطر|بحر|نهر|سحاب|غيوم|water|rain|\bsea\b|river|cloud/i.test(s))
    return { src: illusWater, alt: t(lang, "illusWater") };
  return null;
}

function ScoreRing({ pct, size = 120, label }: { pct: number; size?: number; label?: string }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label ?? `${pct}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={pctColor(pct)} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${filled} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold text-ink">{pct}%</span>
      </div>
    </div>
  );
}

function ThemeToggleButton({ theme, lang, onToggle }: { theme: Theme; lang: Lang; onToggle: () => void }) {
  const isDark = theme === "dark";
  const label = isDark ? t(lang, "switchToLight") : t(lang, "switchToDark");
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-sm transition active:scale-95"
    >
      {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

function StageCard({ stage, lang, onPick }: { stage: StageId; lang: Lang; onPick: () => void }) {
  const grades = STAGES.find((s) => s.id === stage)?.grades ?? [];
  const subjectTotal = grades.reduce((n, g) => n + (GRADE_SUBJECTS[g]?.length ?? 0), 0);
  const nf = numFmt(lang);
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={stageName(stage, lang)}
      className="world-tile pressable group block w-full overflow-hidden rounded-[2.2rem] border border-white/40 bg-surface text-start shadow-2xl"
    >
      <div className="relative h-52 w-full overflow-hidden sm:h-60">
        <img src={STAGE_IMAGES[stage]} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        <div className="absolute bottom-2 start-4 end-4 flex items-end justify-between">
          <span className="font-display text-2xl font-black text-white drop-shadow">{stageName(stage, lang)}</span>
          <span className="flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-xs font-bold text-white">
            <GraduationCap className="h-3.5 w-3.5" />
            {t(lang, "gradesCount", { n: grades.length })}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm text-dim">
          {t(lang, "subjectsCount", { n: subjectTotal })} · {t(lang, "questionsCount", { n: nf.format(stageQuestionCount(stage)) })}
        </span>
        {lang === "ar" ? <ChevronLeft className="h-5 w-5 text-accent" /> : <ChevronRight className="h-5 w-5 text-accent" />}
      </div>
    </button>
  );
}

function AttemptRow({ attempt, lang, onOpen }: { attempt: AttemptSummary; lang: Lang; onOpen: () => void }) {
  const pct = Math.round(attempt.scorePct);
  // Summary-only rows (exam sat on another device; per-question
  // detail lives there) render as a plain row — tapping them used
  // to open a review that could only fail to load.
  const inner = (
    <>
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold"
        style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
      >
        {pct}%
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-ink">{subjectName(attempt.subject, lang)}</span>
        <span className="block truncate text-xs text-dim">
          {gradeName(attempt.grade, lang)} · {attempt.mode === "exam" ? t(lang, "modeExam") : t(lang, "modePractice")} · {attempt.topic ?? t(lang, "scopeComprehensive")} · {fmtDate(attempt.createdAt, lang)}
        </span>
      </span>
      <span className="shrink-0 text-sm font-bold" style={{ color: pctColor(attempt.scorePct) }}>
        {attempt.correct}/{attempt.total}
      </span>
    </>
  );
  const rowClass = "flex w-full min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start shadow-sm";
  if (!attempt.hasDetail) {
    return <div className={rowClass}>{inner}</div>;
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${subjectName(attempt.subject, lang)} — ${pct}%`}
      className={`${rowClass} transition active:scale-[0.99]`}
    >
      {inner}
    </button>
  );
}

function ReviewList({ items, grade, lang, onAskAssistant }: {
  items: DetailItem[];
  grade: string;
  lang: Lang;
  onAskAssistant?: (item: DetailItem) => void;
}) {
  const letters = lang === "ar" ? ["أ", "ب", "ج", "د", "هـ", "و"] : ["A", "B", "C", "D", "E", "F"];
  return (
    <div className="flex flex-col gap-4">
      {items.map((item, i) => {
        const isRight = item.chosen === item.answer;
        const illus = illusFor(item, grade, lang);
        return (
          <article key={i} className="exam-arena question-stage rounded-[2rem] p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-dim">{t(lang, "questionOf", { a: i + 1, b: items.length })}</span>
              <span
                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
                style={isRight
                  ? { background: "var(--good-soft)", color: "var(--good)" }
                  : { background: "var(--bad-soft)", color: "var(--bad)" }}
              >
                {isRight ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                {isRight ? t(lang, "correct") : t(lang, "wrong")}
              </span>
            </div>
            {item.unit && (
              <p className="mb-2 inline-block rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                {t(lang, "unit")}: {item.unit}
              </p>
            )}
            {illus && <img src={illus.src} alt={illus.alt} className="mb-3 h-36 w-full rounded-xl object-cover" loading="lazy" />}
            <h3 className="mb-3 text-base font-bold leading-relaxed text-ink">{item.q}</h3>
            <ul className="flex flex-col gap-2">
              {item.options.map((opt, oi) => {
                const isAnswer = oi === item.answer;
                const isChosen = oi === item.chosen;
                return (
                  <li
                    key={oi}
                    className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm"
                    style={{
                      borderColor: isAnswer ? "var(--good)" : isChosen ? "var(--bad)" : "var(--border)",
                      background: isAnswer ? "var(--good-soft)" : isChosen ? "var(--bad-soft)" : "transparent",
                      fontWeight: isAnswer || isChosen ? 700 : 400,
                    }}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface2 text-xs font-bold">
                      {letters[oi] ?? oi + 1}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                    {isChosen && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  </li>
                );
              })}
            </ul>
            {item.chosen === null && (
              <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "noAnswer")}</p>
            )}
            <div className="mt-3 rounded-xl bg-surface2 px-3 py-2.5">
              <p className="text-xs font-bold text-accent">{t(lang, "explanation")}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{item.why}</p>
              {item.ref && <p className="mt-1.5 text-xs text-dim">{t(lang, "reference")}: {item.ref}</p>}
            </div>
            {onAskAssistant && (
              <button type="button" onClick={() => onAskAssistant(item)}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-surface px-3 text-sm font-bold text-accent transition active:scale-[0.99]">
                <Bot className="h-4.5 w-4.5" /> {t(lang, "askAssistantBtn")}
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}

function ExamScreen({
  session, lang, theme, token, onToggleTheme, onAnswer, onNavigate, onFinish, onQuit, onCheatAttempt,
}: {
  session: Session;
  lang: Lang;
  theme: Theme;
  token: string | null;
  onToggleTheme: () => void;
  onAnswer: (choice: number) => void;
  onNavigate: (idx: number) => void;
  onFinish: (timedOut: boolean) => void;
  onQuit: () => void;
  // Anti-cheat: called once per episode of leaving the exam screen
  // (guarded exams only); the parent reports it to the server at once.
  onCheatAttempt: (kind: CheatKind) => void;
}) {
  const [confirm, setConfirm] = useState<null | "finish" | "quit">(null);
  const [now, setNow] = useState(() => Date.now());
  const finishedRef = useRef(false);
  // Anti-cheat guard: active only in real exam mode, never in practice.
  const guard = useAntiCheatGuard(session.mode === "exam", onCheatAttempt);
  const { questions, answers, idx } = session;
  const current = questions[idx];
  const answeredCount = answers.filter((a) => a !== null).length;
  const locked = session.mode === "practice" && current ? answers[idx] !== null : false;

  useEffect(() => {
    if (!session.deadline) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [session.deadline]);

  const remaining = session.deadline ? Math.max(0, Math.round((session.deadline - now) / 1000)) : null;

  useEffect(() => {
    if (remaining === 0 && !finishedRef.current) {
      finishedRef.current = true;
      onFinish(true);
    }
  }, [remaining, onFinish]);

  if (!current) return null;
  const illus = illusFor(current, session.grade, lang);
  const letters = lang === "ar" ? ["أ", "ب", "ج", "د", "هـ", "و"] : ["A", "B", "C", "D", "E", "F"];
  const chosen = answers[idx] ?? null;
  const isLast = idx === questions.length - 1;

  return (
    <div className="screen-in mx-auto flex min-h-dvh w-full max-w-4xl flex-col px-4 pb-6 pt-safe">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 py-3">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold text-ink">{subjectName(session.subject, lang)}</p>
          <p className="truncate text-xs text-dim">
            {gradeName(session.grade, lang)} · {session.mode === "exam" ? t(lang, "modeExam") : t(lang, "modePractice")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {remaining !== null && (() => {
            const timerStyle = (() => { try { return localStorage.getItem("emtehanak.plus.timerStyle") ?? "pill"; } catch { return "pill"; } })();
            const urgent = remaining <= 60;
            const totalSec = session.timeLimitSec && session.timeLimitSec > 0 ? session.timeLimitSec : Math.max(remaining, 1);
            const frac = Math.max(0, Math.min(1, remaining / totalSec));
            if (timerStyle === "ring") {
              return (
                <span className="relative flex h-12 w-12 items-center justify-center rounded-full font-display text-[11px] font-black"
                  style={{ background: `conic-gradient(${urgent ? "var(--bad)" : "var(--gold)"} ${frac * 360}deg, var(--surface2) 0deg)` }}
                  aria-label={t(lang, "timeLeft")}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface">{fmtClock(remaining)}</span>
                </span>
              );
            }
            if (timerStyle === "digits") {
              return (
                <span className="font-display text-2xl font-black tabular-nums"
                  style={{ color: urgent ? "var(--bad)" : "var(--gold)" }} aria-label={t(lang, "timeLeft")}>
                  {fmtClock(remaining)}
                </span>
              );
            }
            return (
              <span className="flex flex-col gap-1" aria-label={t(lang, "timeLeft")}>
                <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display text-sm font-bold"
                  style={urgent ? { background: "var(--bad-soft)", color: "var(--bad)" } : { background: "var(--gold-soft)", color: "var(--gold)" }}>
                  <Timer className="h-4 w-4" />
                  {fmtClock(remaining)}
                </span>
                {timerStyle === "bar" && (
                  <span className="block h-1.5 w-full overflow-hidden rounded-full bg-surface2">
                    <span className="block h-full rounded-full transition-all duration-500"
                      style={{ width: `${frac * 100}%`, background: urgent ? "var(--bad)" : "var(--gold)" }} />
                  </span>
                )}
              </span>
            );
          })()}
          <ThemeToggleButton theme={theme} lang={lang} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={() => setConfirm("quit")}
            aria-label={t(lang, "quitExam")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-dim"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-dim">
        <span>{t(lang, "questionOf", { a: idx + 1, b: questions.length })}</span>
        <span>{t(lang, "answered", { n: answeredCount })}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={idx + 1} aria-valuemax={questions.length}>
        <div
          className="progress-shine h-full rounded-full transition-all duration-300"
          style={{ width: `${((idx + 1) / questions.length) * 100}%`, background: "linear-gradient(90deg, var(--accent), var(--gold))" }}
        />
      </div>

      {/* Anti-cheat status (exam mode only): a quiet notice while the
          record is clean, turning into a red count once an episode of
          leaving the screen has been recorded. */}
      {session.mode === "exam" && (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold"
          style={{ color: guard.count > 0 ? "var(--bad)" : "var(--dim)" }} role="status">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {guard.count > 0
            ? t(lang, "cheatCountChip", { n: guard.count })
            : t(lang, "antiCheatActive")}
        </p>
      )}

      {/* Question number chips */}
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" aria-label={t(lang, "reviewTitle")}>
        {questions.map((_, i) => {
          const a = answers[i];
          const state =
            session.mode === "practice" && a !== null
              ? a === questions[i]?.answer
                ? { background: "var(--good)", color: "#fff", borderColor: "var(--good)" }
                : { background: "var(--bad)", color: "#fff", borderColor: "var(--bad)" }
              : a !== null
                ? { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)" }
                : { background: "var(--surface)", color: "var(--dim)", borderColor: "var(--border)" };
          return (
            <button
              key={i}
              type="button"
              onClick={() => onNavigate(i)}
              aria-label={t(lang, "questionOf", { a: i + 1, b: questions.length })}
              aria-current={i === idx}
              className="h-9 w-9 shrink-0 rounded-full border text-sm font-bold"
              style={i === idx ? { ...state, outline: "2px solid var(--gold)", outlineOffset: 1 } : state}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {/* Question card */}
      <article key={idx} className="exam-arena question-stage mt-4 rounded-[2.4rem] p-5 sm:p-7">
        {current.unit && (
          <p className="mb-2 inline-block rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
            {t(lang, "unit")}: {current.unit}
          </p>
        )}
        {illus && <img src={illus.src} alt={illus.alt} className="mb-4 h-44 w-full rounded-2xl object-cover" />}
        <h2 className="font-display text-2xl font-black leading-relaxed text-ink sm:text-3xl">{current.q}</h2>
        {/* Read-aloud: the platform reads this question and its choices
            in its natural voice — a lifeline for young readers. Shown
            only when the sitting's seed is known (server re-derives the
            exact question from it) and the student is signed in. */}
        {token && session.seed >= 0 && (
          <div className="mt-4">
            <ReadQuestionButton
              token={token}
              bankId={session.bankId}
              seed={session.seed}
              count={questions.length}
              topic={session.topic}
              index={idx}
              lang={lang}
            />
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2.5">
          {current.options.map((opt, oi) => {
            const isChosen = chosen === oi;
            const isAnswer = oi === current.answer;
            let style: CSSProperties = { borderColor: "var(--border)", background: "var(--surface)" };
            if (locked) {
              if (isAnswer) style = { borderColor: "var(--good)", background: "var(--good-soft)" };
              else if (isChosen) style = { borderColor: "var(--bad)", background: "var(--bad-soft)" };
            } else if (isChosen) {
              style = { borderColor: "var(--accent)", background: "var(--accent-soft)" };
            }
            return (
              <button
                key={oi}
                type="button"
                disabled={locked}
                onClick={() => onAnswer(oi)}
                aria-pressed={isChosen}
                className="level-node flex min-h-16 items-center gap-3 rounded-[1.6rem] border-2 px-4 py-3.5 text-start text-base font-bold shadow-lg transition active:scale-[0.98]"
                style={style}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold"
                  style={isChosen || (locked && isAnswer)
                    ? { background: "var(--accent)", color: "#fff" }
                    : { background: "var(--surface-2)", color: "var(--dim)" }}
                >
                  {letters[oi] ?? oi + 1}
                </span>
                <span className="flex-1 font-medium leading-relaxed">{opt}</span>
                {locked && isAnswer && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                {locked && isChosen && !isAnswer && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
              </button>
            );
          })}
        </div>

        {/* Practice instant feedback */}
        {locked && (
          <div className="pop-in mt-4 rounded-2xl bg-surface2 p-4">
            <p className="flex items-center gap-2 font-display text-base font-bold" style={{ color: chosen === current.answer ? "var(--good)" : "var(--bad)" }}>
              {chosen === current.answer ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
              {chosen === current.answer ? t(lang, "correct") : t(lang, "wrong")}
            </p>
            {chosen !== current.answer && (
              <p className="mt-1.5 text-sm text-ink">
                {t(lang, "correctAnswerIs")} <strong>{current.options[current.answer]}</strong>
              </p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-ink">
              <span className="font-bold text-accent">{t(lang, "explanation")}: </span>
              {current.why}
            </p>
            {current.ref && <p className="mt-1.5 text-xs text-dim">{t(lang, "reference")}: {current.ref}</p>}
          </div>
        )}
      </article>

      {/* Footer navigation */}
      <div className="mt-5 flex items-center gap-3 pb-safe">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => onNavigate(idx - 1)}
          className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-4 font-bold text-ink disabled:opacity-40"
        >
          {lang === "ar" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          {t(lang, "previous")}
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={() => setConfirm("finish")}
            className="flex min-h-12 flex-[2] items-center justify-center gap-1.5 rounded-2xl bg-accent px-4 font-display font-bold text-white shadow-sm"
          >
            <ListChecks className="h-5 w-5" />
            {t(lang, "finish")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate(idx + 1)}
            className="flex min-h-12 flex-[2] items-center justify-center gap-1.5 rounded-2xl bg-accent px-4 font-display font-bold text-white shadow-sm"
          >
            {t(lang, "next")}
            {lang === "ar" ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </button>
        )}
      </div>

      {/* Confirm dialogs */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="pop-in w-full max-w-sm rounded-3xl bg-surface p-5 shadow-xl">
            <p className="text-base font-bold leading-relaxed text-ink">
              {confirm === "finish" ? t(lang, "finishConfirm") : t(lang, "quitConfirm")}
            </p>
            <p className="mt-1 text-sm text-dim">{t(lang, "answered", { n: answeredCount })} / {questions.length}</p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="min-h-12 flex-1 rounded-2xl border border-line bg-surface font-bold text-ink"
              >
                {confirm === "finish" ? t(lang, "cancel") : t(lang, "stay")}
              </button>
              <button
                type="button"
                onClick={() => { if (confirm === "finish") onFinish(false); else onQuit(); }}
                className="min-h-12 flex-1 rounded-2xl font-display font-bold text-white"
                style={{ background: confirm === "finish" ? "var(--accent)" : "var(--bad)" }}
              >
                {confirm === "finish" ? t(lang, "submit") : t(lang, "quit")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Anti-cheat warning: shown when the student returns to the exam
          after a recorded episode of leaving the screen; the exam stays
          paused behind it until they acknowledge it. */}
      {guard.warning && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-label={t(lang, "cheatWarningTitle")}>
          <div className="pop-in w-full max-w-sm rounded-3xl bg-surface p-5 shadow-xl">
            <p className="flex items-center gap-2 font-display text-base font-bold" style={{ color: "var(--bad)" }}>
              <ShieldAlert className="h-5 w-5 shrink-0" /> {t(lang, "cheatWarningTitle")}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink">{t(lang, "cheatWarningBody", { n: guard.count })}</p>
            <button
              type="button"
              onClick={guard.dismissWarning}
              className="mt-4 min-h-12 w-full rounded-2xl font-display font-bold text-white"
              style={{ background: "var(--bad)" }}
            >
              {t(lang, "cheatWarningBtn")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls =
  "min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-ink outline-none focus:border-accent";

function StageGradeFields({
  lang, stage, grade, onStage, onGrade,
}: {
  lang: Lang;
  stage: StageId | null;
  grade: string | null;
  onStage: (s: StageId) => void;
  onGrade: (g: string) => void;
}) {
  return (
    <>
      <span className="mb-1.5 block text-sm font-bold text-ink">{t(lang, "yourStage")}</span>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t(lang, "yourStage")}>
        {STAGES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={stage === s.id}
            onClick={() => { onStage(s.id); onGrade(s.grades[0] ?? ""); }}
            className="min-h-11 rounded-xl border-2 px-2 text-sm font-bold"
            style={stage === s.id
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {stageName(s.id, lang)}
          </button>
        ))}
      </div>
      {stage && (
        <>
          <span className="mb-1.5 mt-4 block text-sm font-bold text-ink">{t(lang, "yourGrade")}</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourGrade")}>
            {(STAGES.find((s) => s.id === stage)?.grades ?? []).map((g) => (
              <button key={g} type="button" role="radio" aria-checked={grade === g}
                onClick={() => onGrade(g)}
                className="min-h-11 rounded-full border-2 px-4 text-sm font-bold"
                style={grade === g
                  ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
                  : { borderColor: "var(--border)", color: "var(--ink)" }}>
                {gradeName(g, lang)}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function AuthScreen({
  lang, theme, onToggleTheme, onDone, onClose, gate = false,
}: {
  lang: Lang;
  theme: Theme;
  onToggleTheme: () => void;
  onDone: (token: string, user: MeUser, claimed: number, remember: boolean) => void;
  onClose: () => void;
  // Gate mode: this screen IS the platform's entry page (the platform is
  // not open to guests), so there is no back button and no guest entry.
  gate?: boolean;
}) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [name, setNameLocal] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("student");
  const [stage, setStage] = useState<StageId | null>("prim");
  const [grade, setGrade] = useState<string | null>("prim1");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [resetNoAccount, setResetNoAccount] = useState(false);
  // GitHub Pages edition only: the reset code is emailed by Supabase
  // (no on-screen code exists), so a successful request shows the
  // code-entry form with an "check your email" note instead.
  const [resetSent, setResetSent] = useState(false);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetDone, setResetDone] = useState(false);
  // Password is the default sign-in method: an account is created with a
  // password, so signing in asks for that password first; the emailed code
  // stays available as the alternative tab.
  const [loginMethod, setLoginMethod] = useState<"code" | "password">("password");
  // Set when a registration attempt hits an already-registered identifier:
  // the screen then offers a one-tap switch to password sign-in instead of
  // leaving the student on a dead-end error.
  const [taken, setTaken] = useState(false);
  const [otpCode, setOtpCode] = useState<string | null>(null);
  const [otpChannel, setOtpChannel] = useState<"supabase" | "local" | null>(null);
  const [otpNoAccount, setOtpNoAccount] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  // Seconds until Supabase allows another code email (its ~60s resend
  // cooldown), and whether the current supabase state came from a code
  // that was already emailed moments ago rather than this tap.
  const [otpWait, setOtpWait] = useState(0);
  const [otpAlreadySent, setOtpAlreadySent] = useState(false);
  // Local 6-digit backup code issued alongside every emailed Supabase code.
  // The emailed message is rendered by the Supabase dashboard's email
  // template, which may deliver a sign-in link instead of the code — the
  // backup is revealed only when the student says that's what arrived.
  const [otpBackupCode, setOtpBackupCode] = useState<string | null>(null);
  const [otpShowBackup, setOtpShowBackup] = useState(false);
  // Confirmation step after ACCOUNT CREATION: a new account has no
  // session until its one-time code is verified. (Password sign-in
  // never lands here any more — it returns the session directly.)
  const [pendingVerify, setPendingVerify] = useState<null | {
    channel: "supabase" | "local";
    code: string | null;
    backupCode: string | null;
    source: "login" | "register";
  }>(null);
  const [pendingInput, setPendingInput] = useState("");
  const [pendingShowBackup, setPendingShowBackup] = useState(false);
  const [pendingWait, setPendingWait] = useState(0);
  const [pendingAlreadySent, setPendingAlreadySent] = useState(false);
  // GitHub Pages edition only: this page load may have arrived from a
  // Supabase password-recovery email link. The static backend captures
  // the link's recovery session and holds it; while a recovery is
  // pending, this screen shows ONLY the "set a new password" form, and
  // completing it sets the password on Supabase and signs in. (Hosted
  // edition: the query stays disabled and nothing changes.)
  //
  // The check must NEVER block the sign-in form: it runs in the
  // background (no retries, an 8s ceiling — a slow or hung check is
  // treated as "no recovery pending"), the normal sign-in form renders
  // immediately, and only if the check actually answers
  // pending=true does the set-new-password form replace it. (Before
  // this, the form waited on `isPending` and the published Pages site
  // could sit on «جارٍ استعادة جلستك…» forever without ever showing
  // the sign-in form.)
  const staticEdition = isStaticEdition();
  const recoveryQ = useQuery({
    queryKey: ["passwordRecovery"],
    queryFn: async () => {
      try {
        return await withTimeout(api.getPasswordRecovery({}), 8000, "recovery_check_timeout");
      } catch {
        return { pending: false, email: null, error: null };
      }
    },
    enabled: staticEdition,
    retry: false,
  });
  const recoveryPending = staticEdition && recoveryQ.data?.pending === true;
  const [recoveryPw, setRecoveryPw] = useState("");
  useEffect(() => {
    if (staticEdition && recoveryQ.data?.error) setError(t(lang, "recoveryLinkInvalid"));
  }, [staticEdition, recoveryQ.data?.error, lang]);

  useEffect(() => {
    if (otpWait <= 0) return;
    const id = setInterval(() => setOtpWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, [otpWait > 0]);

  useEffect(() => {
    if (pendingWait <= 0) return;
    const id = setInterval(() => setPendingWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, [pendingWait > 0]);

  type AuthRes = ApiResponse<typeof api, "login">;
  const finish = (res: AuthRes) => {
    if (res.requiresVerification) {
      setPendingVerify({
        channel: res.verificationChannel === "supabase" ? "supabase" : "local",
        code: res.verificationCode,
        backupCode: res.verificationBackupCode,
        source: mode === "register" ? "register" : "login",
      });
      setPendingInput("");
      setPendingShowBackup(false);
      setPendingAlreadySent(res.verificationRetryAfterSeconds !== null);
      setPendingWait(res.verificationChannel === "supabase" ? (res.verificationRetryAfterSeconds ?? 60) : 0);
      setError(null);
      return;
    }
    if (res.ok && res.token && res.user) onDone(res.token, res.user, res.claimed, remember);
    else setError(authErrText(lang, res.error));
  };

  const loginM = useMutation({
    // Hosted edition: 120s — password sign-in is ONE step there now
    // (a correct password returns the session directly; the emailed
    // code step that used to be chained after it was removed on
    // 2026-12-04, the same wall the owner hit on the site), so the
    // only possible wait left is the one-time best-effort Supabase
    // link attempt for an email account that is not linked yet
    // (bounded server-side, and skipped entirely once linked); the
    // generous ceiling simply guarantees the button outlasts it
    // instead of failing a sign-in that would have succeeded.
    // GitHub Pages edition: a STRICT 60s ceiling over the whole
    // sign-in (owner's fix, 2026-12-04 — a hung connection once spun
    // this button for minutes because the static backend allowed
    // 60s × 2 attempts per Auth request; the ceiling was first set
    // to 30s, then raised to 60s the same day after a direct
    // measurement showed a real password grant returning 200 only
    // after 27s, which an 18s request budget was cutting off). The
    // static backend enforces the same 60s cap internally (45s for
    // the password request itself) and completes the sign-in in ONE
    // step on the proven password (no emailed-code wait in this
    // edition — that second network step was the wall between the
    // owner's correct password and the menus); this timeout is the
    // UI's own guarantee that the button frees and shows the clear
    // unreachable-server error within 60 seconds no matter what.
    // While the wait runs past a few seconds, a note under the
    // button explains the server is slow (see `loginSlow` below).
    mutationFn: async () => await withTimeout(api.login({ identifier, password, remember }), staticEdition ? 60000 : 120000, "auth_timeout"),
    onSuccess: finish,
    onError: (e) => setError(e instanceof Error && e.message === "auth_timeout" ? t(lang, "authErrUnreachable") : t(lang, "authErrGeneric")),
  });
  // Slow-server note: once a password sign-in has been waiting more
  // than a few seconds, tell the student plainly that the server is
  // slow and the attempt is still running, instead of leaving a bare
  // spinner that reads as another hang.
  const [loginSlow, setLoginSlow] = useState(false);
  useEffect(() => {
    if (!loginM.isPending) {
      setLoginSlow(false);
      return;
    }
    const id = setTimeout(() => setLoginSlow(true), 6000);
    return () => clearTimeout(id);
  }, [loginM.isPending]);
  const registerM = useMutation({
    mutationFn: async () => await withTimeout(api.register({
      name: name.trim(), identifier, password, role,
      stage: role === "student" ? stage : null,
      grade: role === "student" ? grade : null,
      remember,
    }), 120000, "auth_timeout"),
    onSuccess: (res) => {
      if (!res.ok && res.error === "identifier_taken") {
        // Not a dead end: the account exists, so offer to sign in with
        // the password that was just typed (see the notice box below).
        setTaken(true);
        setError(null);
        return;
      }
      setTaken(false);
      finish(res);
    },
    onError: (e) => setError(e instanceof Error && e.message === "auth_timeout" ? t(lang, "authErrUnreachable") : t(lang, "authErrGeneric")),
  });
  const requestResetM = useMutation({
    mutationFn: async () => await withTimeout(api.requestPasswordReset({ identifier }), 70000, "reset_send_timeout"),
    onSuccess: (res) => {
      if (res.error === "email_send_failed") {
        // The recovery email could not be sent at all (Supabase's
        // email/SMTP step failed, timed out, or is unreachable): say
        // so plainly instead of opening a code form for an email that
        // never left, or spinning forever.
        setResetSent(false);
        setResetCode(null);
        setResetNoAccount(false);
        setError(t(lang, "resetSendFailed"));
        return;
      }
      if (isStaticEdition()) {
        // Static edition: the recovery email went out via Supabase —
        // open the entry form, never claim the account does not exist
        // (this edition cannot check that without trying the code, by
        // design). The email's link also lands back here on the
        // set-new-password form (recovery-link handling above).
        setResetCode(null);
        setResetNoAccount(false);
        setResetSent(true);
        return;
      }
      setResetCode(res.code);
      setResetNoAccount(res.code === null);
    },
    onError: (e) => setError(e instanceof Error && e.message === "reset_send_timeout" ? t(lang, "resetSendFailed") : t(lang, "authErrGeneric")),
  });
  const completeRecoveryM = useMutation({
    mutationFn: async () => await withTimeout(api.completePasswordRecovery({ newPassword: recoveryPw }), 90000, "auth_timeout"),
    onSuccess: finish,
    onError: (e) => setError(e instanceof Error && e.message === "auth_timeout" ? t(lang, "authErrUnreachable") : t(lang, "authErrGeneric")),
  });
  const resetM = useMutation({
    mutationFn: async () => await api.resetPassword({ identifier, code: code.trim(), newPassword }),
    onSuccess: (res) => {
      if (res.ok) { setResetDone(true); setError(null); }
      else setError(authErrText(lang, res.error));
    },
    onError: () => setError(t(lang, "authErrGeneric")),
  });
  const requestOtpM = useMutation({
    mutationFn: async () => await withTimeout(api.requestLoginCode({ identifier }), 70000, "otp_send_timeout"),
    onSuccess: (res) => {
      if (res.error === "email_send_failed") {
        // The email could not be sent at all (Supabase's email/SMTP
        // step failed or is unreachable): say so plainly and point to
        // password sign-in, which does not depend on email delivery.
        setOtpCode(null);
        setOtpChannel(null);
        setOtpNoAccount(false);
        setError(t(lang, "otpSendFailed"));
        return;
      }
      if (res.error === "account_banned") {
        // Banned account: no code is issued on any channel — say so
        // plainly instead of showing a code box that can never succeed.
        setOtpCode(null);
        setOtpChannel(null);
        setOtpNoAccount(false);
        setError(t(lang, "authErrBanned"));
        return;
      }
      setOtpCode(res.code);
      setOtpBackupCode(res.backupCode);
      setOtpShowBackup(false);
      setOtpChannel(res.channel === "supabase" ? "supabase" : res.code ? "local" : null);
      setOtpNoAccount(res.channel === "none");
      setOtpInput("");
      if (res.channel === "supabase") {
        // A code was just emailed (or one is already on its way): lock
        // the resend button for the cooldown Supabase enforces, so a
        // second tap can't be mistaken for a delivery failure.
        setOtpAlreadySent(res.retryAfterSeconds !== null);
        setOtpWait(res.retryAfterSeconds ?? 60);
      } else {
        setOtpAlreadySent(false);
        setOtpWait(0);
      }
    },
    onError: (e) => setError(e instanceof Error && e.message === "otp_send_timeout" ? t(lang, "otpSendFailed") : t(lang, "authErrGeneric")),
  });
  const verifyOtpM = useMutation({
    // Bounded like every other auth button: the code check used to
    // run with NO ceiling at all, so a stalled connection could spin
    // it indefinitely — the same hang as the sign-in button, one step
    // later. 60s covers the static backend's strictly-bounded verify
    // chain (20s per step) with room to spare.
    mutationFn: async () => await withTimeout(api.verifyLoginCode({ identifier, code: otpInput.trim(), remember }), 60000, "auth_timeout"),
    onSuccess: finish,
    onError: (e) => setError(e instanceof Error && e.message === "auth_timeout" ? t(lang, "authErrUnreachable") : t(lang, "authErrGeneric")),
  });
  const verifyPendingM = useMutation({
    mutationFn: async () => await withTimeout(api.verifyLoginCode({ identifier, code: pendingInput.trim(), remember }), 60000, "auth_timeout"),
    onSuccess: finish,
    onError: (e) => setError(e instanceof Error && e.message === "auth_timeout" ? t(lang, "authErrUnreachable") : t(lang, "authErrGeneric")),
  });
  const resendPendingM = useMutation({
    mutationFn: async () => await withTimeout(api.requestLoginCode({ identifier }), 70000, "otp_send_timeout"),
    onSuccess: (res) => {
      if (res.error === "account_banned") { setError(t(lang, "authErrBanned")); return; }
      if (res.error === "email_send_failed") { setError(t(lang, "otpSendFailed")); return; }
      if (res.channel === "none") { setError(t(lang, "otpNoAccount")); return; }
      setPendingVerify((prev) => prev ? {
        ...prev,
        channel: res.channel === "supabase" ? "supabase" : "local",
        code: res.code,
        backupCode: res.backupCode,
      } : prev);
      setPendingShowBackup(false);
      setPendingInput("");
      setError(null);
      if (res.channel === "supabase") {
        setPendingAlreadySent(res.retryAfterSeconds !== null);
        setPendingWait(res.retryAfterSeconds ?? 60);
      } else {
        setPendingAlreadySent(false);
        setPendingWait(0);
      }
    },
    onError: (e) => setError(e instanceof Error && e.message === "otp_send_timeout" ? t(lang, "otpSendFailed") : t(lang, "authErrGeneric")),
  });

  const submitAuth = () => {
    setError(null);
    if (mode === "register") {
      if (name.trim().length < 2) { setError(t(lang, "authErrShortName")); return; }
      if (passwordIsWeakClient(password)) { setError(t(lang, "authErrWeakPassword")); return; }
      if (role === "student" && (!stage || !grade)) { setError(t(lang, "authErrMissingGrade")); return; }
      registerM.mutate();
    } else {
      loginM.mutate();
    }
  };

  const busy = loginM.isPending || registerM.isPending;

  return (
    <div className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        {!gate && (
          <button type="button" onClick={onClose} aria-label={t(lang, "back")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
            {lang === "ar" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
        )}
        <img src={logoImg} alt="" className="h-9 w-9 rounded-[24%] ring-1 ring-black/10" />
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">{t(lang, "authWelcome")}</h1>
        <ThemeToggleButton theme={theme} lang={lang} onToggle={onToggleTheme} />
      </header>
      <section className="world-hero relative mb-5 min-h-[25rem] overflow-hidden rounded-[2.4rem] text-white">
        <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050b2b]/95 via-[#071331]/28 to-transparent" aria-hidden="true" />
        <div className="relative flex min-h-[25rem] flex-col justify-end p-5">
          <span className="glass-chip mb-3 w-fit rounded-full px-3 py-1.5 text-xs font-black">{lang === "ar" ? "٨ عوالم · ٢٠٥ أداة · رحلة واحدة" : "8 worlds · 205 tools · one journey"}</span>
          <p className="font-display text-4xl font-black leading-[1.15]" style={{textShadow:"0 4px 24px rgba(0,0,0,.55)"}}>{lang === "ar" ? "ادخل عالم امتحانك" : "Enter the Emtehanak World"}</p>
          <p className="mt-2 flex max-w-md items-start gap-1.5 text-base font-bold leading-relaxed text-white/92">
            <ShieldCheck className="mt-1 h-5 w-5 shrink-0" />{t(lang, "authWelcomeDesc")}
          </p>
          <div className="mt-4 flex items-center gap-2" aria-hidden="true">
            {["#2fe0bd","#a78bfa","#38bdf8","#4ade80","#818cf8","#fbbf24","#22d3ee","#fb7185"].map((c,i)=><span key={c} className="island-orb flex h-9 w-9 items-center justify-center rounded-full border border-white/50 font-display text-xs font-black shadow-lg" style={{background:`linear-gradient(145deg,${c},#071331)`,transform:`translateY(${i%2?5:-3}px)`}}>{i+1}</span>)}
          </div>
        </div>
      </section>

      {!pendingVerify && mode !== "reset" && !recoveryPending && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-1.5" role="tablist" aria-label={t(lang, "account")}>
          {([
            { id: "login" as const, label: t(lang, "signIn") },
            { id: "register" as const, label: t(lang, "signUp") },
          ]).map((m) => (
            <button key={m.id} type="button" role="tab" aria-selected={mode === m.id}
              onClick={() => { setMode(m.id); setError(null); setTaken(false); }}
              className="min-h-11 rounded-xl font-display font-bold"
              style={mode === m.id ? { background: "var(--accent)", color: "#fff" } : { color: "var(--dim)" }}>
              {m.label}
            </button>
          ))}
        </div>
      )}

      {recoveryPending ? (
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <KeyRound className="h-5 w-5 text-accent" /> {t(lang, "recoveryTitle")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "recoveryDesc")}</p>
          {recoveryQ.data?.email && (
            <p className="mt-2 truncate text-sm font-bold text-ink" dir="ltr">{recoveryQ.data.email}</p>
          )}
          <label htmlFor="recovery-newpw" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "newPassword")}</label>
          <input {...FIELDS.completePasswordRecovery.newPassword} id="recovery-newpw" type="password" value={recoveryPw} onChange={(e) => setRecoveryPw(e.target.value)}
            placeholder={t(lang, "passwordPh")} className={inputCls} autoComplete="new-password" />
          {recoveryPw.length > 0 && (
            <PasswordRules lang={lang} password={recoveryPw} />
          )}
          {error && (
            <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>{error}</p>
          )}
          <button type="button" disabled={completeRecoveryM.isPending || passwordIsWeakClient(recoveryPw)}
            onClick={() => { setError(null); completeRecoveryM.mutate(); }}
            className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display text-base font-bold text-white shadow-sm disabled:opacity-50">
            {completeRecoveryM.isPending ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "verifying")}</>
            ) : (
              <><KeyRound className="h-5 w-5" /> {t(lang, "resetSubmit")}</>
            )}
          </button>
        </div>
      ) : pendingVerify ? (
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <ShieldCheck className="h-5 w-5 text-accent" /> {t(lang, "verifyTitle")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {pendingVerify.source === "register" ? t(lang, "verifyAfterRegister") : t(lang, "verifyAfterPassword")}
          </p>
          <p className="mt-2 truncate text-sm font-bold text-ink" dir="ltr">{identifier}</p>
          {pendingVerify.channel === "local" && pendingVerify.code && (
            <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
              <p className="text-sm text-ink">{t(lang, "loginCodeShown")}</p>
              <p className="mt-1 text-center font-display text-3xl font-black tracking-[0.3em] text-ink" dir="ltr">{pendingVerify.code}</p>
              <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "loginCodeNote")}</p>
            </div>
          )}
          {pendingVerify.channel === "supabase" && (
            <div className="pop-in mt-3 rounded-2xl bg-accentsoft p-3.5">
              {pendingAlreadySent ? (
                <p className="text-sm leading-relaxed text-ink">{t(lang, "otpAlreadySent", { n: Math.max(pendingWait, 1) })}</p>
              ) : (
                <>
                  <p className="text-sm leading-relaxed text-ink">{t(lang, "otpSentSupabase")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "otpSentSupabaseNote")}</p>
                </>
              )}
              {pendingVerify.backupCode && !pendingShowBackup && (
                <button type="button" aria-expanded={false}
                  onClick={() => { setPendingShowBackup(true); setPendingInput(""); }}
                  className="mt-2 min-h-11 w-full rounded-xl font-bold text-accent underline decoration-dotted underline-offset-4">
                  {t(lang, "otpLinkInstead")}
                </button>
              )}
              {pendingVerify.backupCode && pendingShowBackup && (
                <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
                  <p className="text-sm text-ink">{t(lang, "loginCodeShown")}</p>
                  <p className="mt-1 text-center font-display text-3xl font-black tracking-[0.3em] text-ink" dir="ltr">{pendingVerify.backupCode}</p>
                  <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "otpBackupNote")}</p>
                </div>
              )}
            </div>
          )}
          <label htmlFor="pending-code" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "loginCodeLabel")}</label>
          <input {...FIELDS.verifyLoginCode.code} id="pending-code" type="text" inputMode="numeric" dir="ltr" value={pendingInput}
            onChange={(e) => setPendingInput(e.target.value.replace(/[^0-9]/g, ""))} className={inputCls}
            placeholder={pendingVerify.channel === "supabase" && !pendingShowBackup ? "••••••••" : "••••••"} />
          {error && (
            <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>{error}</p>
          )}
          <button type="button" disabled={verifyPendingM.isPending || pendingInput.length !== (pendingVerify.code || pendingShowBackup ? 6 : 8)}
            onClick={() => { setError(null); verifyPendingM.mutate(); }}
            className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display text-base font-bold text-white shadow-sm disabled:opacity-50">
            {verifyPendingM.isPending ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "verifying")}</>
            ) : (
              <><LogIn className="h-5 w-5" /> {t(lang, "verifySubmit")}</>
            )}
          </button>
          <button type="button" disabled={resendPendingM.isPending || pendingWait > 0}
            onClick={() => { setError(null); resendPendingM.mutate(); }}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent font-display font-bold text-accent disabled:opacity-50">
            {resendPendingM.isPending ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "sendingCode")}</>
            ) : (
              <><Mail className="h-5 w-5" /> {pendingWait > 0 ? t(lang, "resendCodeIn", { n: pendingWait }) : t(lang, "resendCode")}</>
            )}
          </button>
          <button type="button" onClick={() => { setPendingVerify(null); setPendingInput(""); setError(null); }}
            className="mt-1 min-h-11 w-full rounded-xl font-bold text-dim">
            {t(lang, "verifyBack")}
          </button>
          {!gate && (
            <button type="button" onClick={onClose}
              className="min-h-11 w-full rounded-xl font-bold text-dim">
              {t(lang, "continueAsGuest")}
            </button>
          )}
        </div>
      ) : mode === "reset" ? (
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="font-display text-base font-bold">{t(lang, "resetTitle")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "resetDesc")}</p>
          {resetDone ? (
            <>
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                {t(lang, "resetDone")}
              </p>
              <button type="button" onClick={() => { setMode("login"); setResetDone(false); setResetCode(null); setCode(""); setNewPassword(""); }}
                className="mt-3 min-h-12 w-full rounded-2xl bg-accent font-display font-bold text-white">
                {t(lang, "backToSignIn")}
              </button>
            </>
          ) : (
            <>
              <label htmlFor="reset-identifier" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "identifier")}</label>
              <input {...FIELDS.requestPasswordReset.identifier} id="reset-identifier" type="text" dir="ltr" value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t(lang, "identifierPh")} className={inputCls} autoComplete="username" />
              <button type="button" disabled={requestResetM.isPending || identifier.trim().length < 3}
                onClick={() => { setError(null); setResetNoAccount(false); setResetSent(false); requestResetM.mutate(); }}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent font-display font-bold text-accent disabled:opacity-50">
                {requestResetM.isPending ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "sendingCode")}</>
                ) : (
                  <><KeyRound className="h-5 w-5" /> {t(lang, "resetSendCode")}</>
                )}
              </button>
              {error && !resetCode && !resetSent && (
                <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>{error}</p>
              )}
              {resetNoAccount && (
                <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                  {t(lang, "resetNoAccount")}
                </p>
              )}
              {resetCode && (
                <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
                  <p className="text-sm text-ink">{t(lang, "resetCodeShown")}</p>
                  <p className="mt-1 text-center font-display text-3xl font-black tracking-[0.3em] text-ink" dir="ltr">{resetCode}</p>
                  <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "resetCodeNote")}</p>
                </div>
              )}
              {resetSent && !resetCode && (
                <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
                  <p className="text-sm text-ink">{t(lang, "resetLinkSent")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "resetLinkSentNote")}</p>
                </div>
              )}
              {(resetCode || resetSent) && (
                <>
                  <label htmlFor="reset-code" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "resetCodeLabel")}</label>
                  <input {...FIELDS.resetPassword.code} id="reset-code" type="text" inputMode="numeric" dir="ltr" value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))} className={inputCls} placeholder="••••••" />
                  <label htmlFor="reset-newpw" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "newPassword")}</label>
                  <input {...FIELDS.resetPassword.newPassword} id="reset-newpw" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t(lang, "passwordPh")} className={inputCls} autoComplete="new-password" />
                  {newPassword.length > 0 && (
                    <PasswordRules lang={lang} password={newPassword} />
                  )}
                  {error && (
                    <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>{error}</p>
                  )}
                  <button type="button" disabled={resetM.isPending || (isStaticEdition() ? code.length !== 8 : code.length !== 6) || passwordIsWeakClient(newPassword)}
                    onClick={() => { setError(null); resetM.mutate(); }}
                    className="mt-3 min-h-12 w-full rounded-2xl bg-accent font-display font-bold text-white disabled:opacity-50">
                    {t(lang, "resetSubmit")}
                  </button>
                </>
              )}
              <button type="button" onClick={() => { setMode("login"); setError(null); }}
                className="mt-3 min-h-11 w-full rounded-xl font-bold text-accent">
                {t(lang, "backToSignIn")}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          {mode === "register" && (
            <>
              <label htmlFor="auth-name" className="mb-1.5 block text-sm font-bold">{t(lang, "fullName")}</label>
              <input {...FIELDS.register.name} id="auth-name" type="text" value={name} onChange={(e) => setNameLocal(e.target.value)}
                placeholder={t(lang, "fullNamePh")} className={inputCls} autoComplete="name" />
              <span className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "accountType")}</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t(lang, "accountType")}>
                {([
                  { id: "student" as RegisterRole, label: t(lang, "roleStudent"), desc: t(lang, "roleStudentDesc") },
                  { id: "parent" as RegisterRole, label: t(lang, "roleParent"), desc: t(lang, "roleParentDesc") },
                  { id: "teacher" as RegisterRole, label: t(lang, "roleTeacher"), desc: t(lang, "roleTeacherDesc") },
                ]).map((r) => (
                  <button key={r.id} type="button" role="radio" aria-checked={role === r.id}
                    onClick={() => setRole(r.id)}
                    className="rounded-xl border-2 p-2.5 text-start"
                    style={role === r.id
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                      : { borderColor: "var(--border)" }}>
                    <span className="block font-display text-sm font-bold">{r.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-dim">{r.desc}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === "login" && (
            <>
              <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-bg p-1.5" role="tablist" aria-label={t(lang, "signIn")}>
                {([
                  { id: "password" as const, label: t(lang, "loginWithPassword"), icon: KeyRound },
                  { id: "code" as const, label: t(lang, "loginWithCode"), icon: Mail },
                ]).map((m) => (
                  <button key={m.id} type="button" role="tab" aria-selected={loginMethod === m.id}
                    onClick={() => { setLoginMethod(m.id); setError(null); }}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl font-display text-sm font-bold"
                    style={loginMethod === m.id ? { background: "var(--accent)", color: "#fff" } : { color: "var(--dim)" }}>
                    <m.icon className="h-4.5 w-4.5" /> {m.label}
                  </button>
                ))}
              </div>
              {loginMethod === "code" && (
                <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "otpDesc")}</p>
              )}
            </>
          )}
          <label htmlFor="auth-identifier" className={`mb-1.5 block text-sm font-bold ${mode === "register" ? "mt-4" : ""}`}>{t(lang, "identifier")}</label>
          <input {...FIELDS.register.identifier} id="auth-identifier" type="text" dir="ltr" value={identifier} onChange={(e) => { setIdentifier(e.target.value); setTaken(false); }}
            placeholder={t(lang, "identifierPh")} className={inputCls} autoComplete="username" />
          {(mode === "register" || loginMethod === "password") && (
            <>
              <label htmlFor="auth-password" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "password")}</label>
              <input {...FIELDS.register.password} id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder={t(lang, "passwordPh")} className={inputCls}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                onKeyDown={(e) => { if (e.key === "Enter") submitAuth(); }} />
              {mode === "register" && password.length > 0 && (
                <PasswordRules lang={lang} password={password} />
              )}
            </>
          )}
          {mode === "register" && role === "student" && (
            <div className="mt-4">
              <StageGradeFields lang={lang} stage={stage} grade={grade}
                onStage={(s) => setStage(s)} onGrade={(g) => setGrade(g)} />
            </div>
          )}
          <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-bold text-ink">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[var(--accent)]" />
            {t(lang, "rememberMe")}
          </label>
          {error && (
            <p className="mt-2 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>{error}</p>
          )}
          {taken && mode === "register" && (
            <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
              <p className="text-sm leading-relaxed text-ink">{t(lang, "takenNotice")}</p>
              <button type="button"
                onClick={() => { setMode("login"); setLoginMethod("password"); setTaken(false); setError(null); }}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent font-display font-bold text-white">
                <LogIn className="h-5 w-5" /> {t(lang, "takenSignIn")}
              </button>
            </div>
          )}
          {mode === "login" && loginMethod === "code" ? (
            <>
              <button type="button" disabled={requestOtpM.isPending || identifier.trim().length < 3 || otpWait > 0}
                onClick={() => { setError(null); setOtpNoAccount(false); setOtpShowBackup(false); requestOtpM.mutate(); }}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent font-display font-bold text-accent disabled:opacity-50">
                {requestOtpM.isPending ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "sendingCode")}</>
                ) : (
                  <><Mail className="h-5 w-5" /> {otpWait > 0 ? t(lang, "resendCodeIn", { n: otpWait }) : otpCode || otpChannel === "supabase" ? t(lang, "resendCode") : t(lang, "sendLoginCode")}</>
                )}
              </button>
              {otpNoAccount && (
                <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                  {t(lang, "otpNoAccount")}
                </p>
              )}
              {otpCode && (
                <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
                  <p className="text-sm text-ink">{t(lang, "loginCodeShown")}</p>
                  <p className="mt-1 text-center font-display text-3xl font-black tracking-[0.3em] text-ink" dir="ltr">{otpCode}</p>
                  <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "loginCodeNote")}</p>
                </div>
              )}
              {otpChannel === "supabase" && (
                <div className="pop-in mt-3 rounded-2xl bg-accentsoft p-3.5">
                  {otpAlreadySent ? (
                    <p className="text-sm leading-relaxed text-ink">{t(lang, "otpAlreadySent", { n: Math.max(otpWait, 1) })}</p>
                  ) : (
                    <>
                      <p className="text-sm leading-relaxed text-ink">{t(lang, "otpSentSupabase")}</p>
                      <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "otpSentSupabaseNote")}</p>
                    </>
                  )}
                  {otpBackupCode && !otpShowBackup && (
                    <button type="button" aria-expanded={false}
                      onClick={() => { setOtpShowBackup(true); setOtpInput(""); }}
                      className="mt-2 min-h-11 w-full rounded-xl font-bold text-accent underline decoration-dotted underline-offset-4">
                      {t(lang, "otpLinkInstead")}
                    </button>
                  )}
                  {otpBackupCode && otpShowBackup && (
                    <div className="pop-in mt-3 rounded-2xl bg-goldsoft p-3.5">
                      <p className="text-sm text-ink">{t(lang, "loginCodeShown")}</p>
                      <p className="mt-1 text-center font-display text-3xl font-black tracking-[0.3em] text-ink" dir="ltr">{otpBackupCode}</p>
                      <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "otpBackupNote")}</p>
                    </div>
                  )}
                </div>
              )}
              {(otpCode || otpChannel === "supabase") && (
                <>
                  <label htmlFor="otp-code" className="mb-1.5 mt-4 block text-sm font-bold">{t(lang, "loginCodeLabel")}</label>
                  <input {...FIELDS.verifyLoginCode.code} id="otp-code" type="text" inputMode="numeric" dir="ltr" value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ""))} className={inputCls}
                    placeholder={otpChannel === "supabase" && !otpShowBackup ? "••••••••" : "••••••"} />
                  <button type="button" disabled={verifyOtpM.isPending || otpInput.length !== (otpCode || otpShowBackup ? 6 : 8)}
                    onClick={() => { setError(null); verifyOtpM.mutate(); }}
                    className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display text-base font-bold text-white shadow-sm disabled:opacity-50">
                    {verifyOtpM.isPending ? (
                      <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "verifying")}</>
                    ) : (
                      <><LogIn className="h-5 w-5" /> {t(lang, "verifyCodeLogin")}</>
                    )}
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <button type="button" disabled={busy || identifier.trim().length < 3 || password.length < 1}
                onClick={submitAuth}
                className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display text-base font-bold text-white shadow-sm disabled:opacity-50">
                {registerM.isPending ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "signingUp")}</>
                ) : loginM.isPending ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "signingIn")}</>
                ) : (
                  <><LogIn className="h-5 w-5" /> {mode === "register" ? t(lang, "signUp") : t(lang, "signIn")}</>
                )}
              </button>
              {loginM.isPending && loginSlow && (
                <p className="pop-in mt-2 text-center text-sm leading-relaxed text-dim" role="status">
                  {t(lang, "signingInSlow")}
                </p>
              )}
              {mode === "login" && (
                <button type="button" onClick={() => { setMode("reset"); setError(null); }}
                  className="mt-2 min-h-11 w-full rounded-xl font-bold text-accent">
                  {t(lang, "forgotPassword")}
                </button>
              )}
            </>
          )}
          {!gate && (
            <button type="button" onClick={onClose}
              className="min-h-11 w-full rounded-xl font-bold text-dim">
              {t(lang, "continueAsGuest")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SupabaseStatusNote({ lang, token }: { lang: Lang; token: string | null }) {
  const statusQ = useQuery({
    queryKey: ["supabaseStatus", token],
    queryFn: () => api.getSupabaseStatus({ token: token ?? undefined }),
    staleTime: 60_000,
  });
  const s = statusQ.data;
  if (!s) return null;
  const text = !s.authOk
    ? t(lang, "supabaseStatusDown")
    : s.tablesOk
      ? t(lang, "supabaseStatusOk")
      : t(lang, "supabaseStatusTables");
  return (
    <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
      <span
        aria-hidden
        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
        style={{ background: !s.authOk ? "var(--bad)" : s.tablesOk ? "var(--good)" : "var(--gold)" }}
      />
      {text}
    </p>
  );
}

function LinkedStudentsSection({
  lang, token, onOpenAttempt,
}: {
  lang: Lang;
  token: string;
  onOpenAttempt: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const [key, setKey] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const nf = numFmt(lang);

  const linkedQ = useQuery({
    queryKey: ["linkedStudents", token],
    queryFn: () => api.getLinkedStudents({ token }),
  });
  const students = linkedQ.data?.students ?? [];

  const reportQ = useQuery({
    queryKey: ["studentProgress", token, selectedId],
    queryFn: () => api.getStudentProgress({ token, studentId: selectedId ?? 0, limit: 30 }),
    enabled: selectedId !== null,
  });

  const linkM = useMutation({
    mutationFn: async () => await api.linkStudent({ token, studentKey: key.trim() }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "linkDone") });
        setKey("");
        void queryClient.invalidateQueries({ queryKey: ["linkedStudents"] });
      } else {
        setMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });

  return (
    <section className="mb-6" aria-label={t(lang, "linkedStudents")}>
      <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
        <Users className="h-5 w-5 text-accent" /> {t(lang, "linkedStudents")}
      </h2>
      <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="font-display text-base font-bold">{t(lang, "linkStudentTitle")}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-dim">{t(lang, "linkStudentDesc")}</p>
        <div className="mt-3 flex gap-2">
          <input {...FIELDS.linkStudent.studentKey} type="text" value={key} onChange={(e) => setKey(e.target.value)}
            placeholder={t(lang, "linkStudentPh")} aria-label={t(lang, "linkStudentTitle")}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3.5 text-base text-ink outline-none focus:border-accent" />
          <button type="button" disabled={linkM.isPending || key.trim().length < 3}
            onClick={() => { setMsg(null); linkM.mutate(); }}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 font-bold text-white disabled:opacity-50">
            <Link2 className="h-4.5 w-4.5" /> {t(lang, "linkAction")}
          </button>
        </div>
        {msg && (
          <p className="mt-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold"
            style={msg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
            {msg.text}
          </p>
        )}
      </div>

      {linkedQ.isPending && <p className="py-6 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
      {!linkedQ.isPending && students.length === 0 && (
        <p className="mt-3 rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "noLinkedStudents")}
        </p>
      )}
      <div className="mt-3 flex flex-col gap-2.5">
        {students.map((s) => (
          <button key={s.user.id} type="button"
            onClick={() => setSelectedId(selectedId === s.user.id ? null : s.user.id)}
            aria-expanded={selectedId === s.user.id}
            className="w-full rounded-2xl border bg-surface px-4 py-3 text-start shadow-sm transition active:scale-[0.99]"
            style={{ borderColor: selectedId === s.user.id ? "var(--accent)" : "var(--border)" }}>
            <span className="flex items-center gap-3">
              <UserAvatar source={s.user} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-ink">{s.user.name}</span>
                <span className="block truncate text-xs text-dim">
                  {s.user.grade ? `${gradeName(s.user.grade, lang)} · ` : ""}{t(lang, "statsAvg")}: {Math.round(s.stats.avgPct)}% · {t(lang, "statsExams")}: {nf.format(s.stats.exams)}
                </span>
                <span className="block truncate text-xs text-dim">
                  {t(lang, "lastActivity")}: {s.lastAttemptAt ? fmtDate(s.lastAttemptAt, lang) : t(lang, "noActivityYet")}
                </span>
              </span>
              <span className="shrink-0 font-display text-lg font-bold" style={{ color: pctColor(s.stats.avgPct) }}>
                {s.stats.exams ? `${Math.round(s.stats.avgPct)}%` : "—"}
              </span>
            </span>
          </button>
        ))}
      </div>

      {selectedId !== null && (
        <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h3 className="mb-2 font-display text-base font-bold">{t(lang, "studentReport")}</h3>
          {reportQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {reportQ.data && (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: t(lang, "statsExams"), value: nf.format(reportQ.data.stats.exams) },
                  { label: t(lang, "statsAvg"), value: `${Math.round(reportQ.data.stats.avgPct)}%` },
                  { label: t(lang, "statsBest"), value: reportQ.data.stats.exams ? `${Math.round(reportQ.data.stats.bestPct)}%` : "—" },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-surface2 px-2 py-2.5">
                    <p className="font-display text-base font-bold">{s.value}</p>
                    <p className="text-[11px] text-dim">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {reportQ.data.attempts.map((a) => (
                  <AttemptRow key={a.id} attempt={a} lang={lang} onOpen={() => onOpenAttempt(a.id)} />
                ))}
                {reportQ.data.attempts.length === 0 && (
                  <p className="py-2 text-center text-sm text-dim">{t(lang, "noHistory")}</p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

const ROLE_OPTIONS: Role[] = ["student", "parent", "teacher", "admin"];

/** One label/value fact row inside the admin account-details dialog. */
function DetailFact({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 rounded-xl bg-bg px-3 py-2">
      <span className="shrink-0 text-xs font-bold text-dim">{label}</span>
      {ltr
        ? <span className="min-w-0 truncate text-sm font-bold text-ink" dir="ltr" style={{ textAlign: "end" }}>{value}</span>
        : <span className="min-w-0 truncate text-sm font-bold text-ink">{value}</span>}
    </div>
  );
}

/**
 * Admin panel (لوحة المدير) — rendered only for accounts whose role is
 * "admin". Platform overview, newest activity, and full account
 * management: search accounts, change any account's role (grant/revoke
 * admin included), ban/unban accounts (with a dedicated banned-accounts
 * section for lifting bans later), permanently delete an account with
 * all its data (behind a type-the-name confirmation; the admin's own
 * account and the owner's account can never be deleted), and open any
 * account's exam progress.
 * The "!" button next to an account's name opens its full details
 * dialog: usage hours (total and day by day), grades (overall and per
 * subject, with the latest attempts), games/duels/certificates activity,
 * and the rest of the account's data.
 * All data comes from the admin-guarded server actions; the server
 * re-checks the role on every call.
 */
function AdminPanel({
  lang, token, meId, onOpenAttempt,
}: {
  lang: Lang;
  token: string;
  meId: number;
  onOpenAttempt: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const nf = numFmt(lang);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Ban flow: the account whose inline ban-confirm form is open, and the
  // optional reason typed into it.
  const [banTargetId, setBanTargetId] = useState<number | null>(null);
  const [banReason, setBanReason] = useState("");

  const overviewQ = useQuery({
    queryKey: ["adminOverview", token],
    queryFn: () => api.adminOverview({ token }),
  });
  // Public launch (النشر العام): live readiness for the GitHub Pages
  // launch — real Supabase probe + real platform counts from the admin
  // action.
  const publishQ = useQuery({
    queryKey: ["adminPublishReadiness", token],
    queryFn: () => api.adminPublishReadiness({ token }),
  });
  // Launch kit (مواد النشر): which embedded text is expanded, and the
  // copy-feedback line. The texts themselves live in ./publishKit.
  const [kitOpen, setKitOpen] = useState<"rls" | "guide" | "avatar" | "daily" | null>(null);
  const [kitMsg, setKitMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const copyKitText = (kind: "rls" | "guide" | "avatar" | "daily") => {
    const text = kind === "rls" ? PUBLISH_RLS_SQL : kind === "avatar" ? PUBLISH_AVATAR_SQL : kind === "daily" ? PUBLISH_DAILY_SQL : PUBLISH_GUIDE_MD;
    void navigator.clipboard?.writeText(text).then(
      () => setKitMsg({ ok: true, text: t(lang, "publishCopied") }),
      () => {
        setKitOpen(kind);
        setKitMsg({ ok: false, text: t(lang, "publishCopyFail") });
      },
    );
  };
  const usersQ = useQuery({
    queryKey: ["adminUsers", token],
    queryFn: () => api.adminListUsers({ token }),
  });
  const bannedQ = useQuery({
    queryKey: ["adminBannedUsers", token],
    queryFn: () => api.adminListBannedUsers({ token }),
  });
  // Curriculum facts (حقائق المنهج): the knowledge base the AI assistant
  // answers from. Editing a fact here changes the assistant's answers
  // immediately — this is how the platform follows a curriculum change.
  const factsQ = useQuery({
    queryKey: ["adminCurriculumFacts", token],
    queryFn: () => api.adminListCurriculumFacts({ token }),
  });
  const [factEditId, setFactEditId] = useState<number | null>(null);
  const [factAr, setFactAr] = useState("");
  const [factEn, setFactEn] = useState("");
  const [factKeywords, setFactKeywords] = useState("");
  const [factFormOpen, setFactFormOpen] = useState(false);
  const [factDeleteConfirmId, setFactDeleteConfirmId] = useState<number | null>(null);
  const factSaveM = useMutation({
    mutationFn: async () => await api.adminUpsertCurriculumFact({
      token,
      ...(factEditId !== null ? { id: factEditId } : {}),
      factAr: factAr.trim(),
      factEn: factEn.trim(),
      keywords: factKeywords.trim(),
    }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminFactSaved") });
        setFactFormOpen(false);
        setFactEditId(null);
        setFactAr(""); setFactEn(""); setFactKeywords("");
        void queryClient.invalidateQueries({ queryKey: ["adminCurriculumFacts"] });
      } else {
        setMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });
  const factDeleteM = useMutation({
    mutationFn: async (id: number) => await api.adminDeleteCurriculumFact({ token, id }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminFactDeleted") });
        setFactDeleteConfirmId(null);
        void queryClient.invalidateQueries({ queryKey: ["adminCurriculumFacts"] });
      } else {
        setMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });
  // Official announcements & contests (الإعلانات والمسابقات الرسمية):
  // publish an announcement or a prize contest for all students or one
  // grade; students see it on Home, in the announcements page and in
  // notifications, and enter contests from there.
  const annQ = useQuery({
    queryKey: ["adminAnnouncements", token],
    queryFn: () => api.adminListAnnouncements({ token }),
  });
  const [annEditId, setAnnEditId] = useState<number | null>(null);
  const [annKind, setAnnKind] = useState<"announcement" | "contest">("announcement");
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPrize, setAnnPrize] = useState("");
  const [annTarget, setAnnTarget] = useState("");
  const [annEnds, setAnnEnds] = useState("");
  const [annFormOpen, setAnnFormOpen] = useState(false);
  const [annDeleteConfirmId, setAnnDeleteConfirmId] = useState<number | null>(null);
  const resetAnnForm = () => {
    setAnnEditId(null); setAnnKind("announcement"); setAnnTitle(""); setAnnBody("");
    setAnnPrize(""); setAnnTarget(""); setAnnEnds("");
  };
  const annSaveM = useMutation({
    mutationFn: async () => await api.adminUpsertAnnouncement({
      token,
      ...(annEditId !== null ? { id: annEditId } : {}),
      kind: annKind,
      title: annTitle.trim(),
      body: annBody.trim(),
      ...(annKind === "contest" && annPrize.trim() ? { prize: annPrize.trim() } : {}),
      targetGrade: annTarget === "" ? null : annTarget,
      endsAt: annEnds === "" ? null : annEnds,
    }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, annEditId !== null ? "adminAnnUpdated" : "adminAnnSaved") });
        setAnnFormOpen(false);
        resetAnnForm();
        void queryClient.invalidateQueries({ queryKey: ["adminAnnouncements"] });
        void queryClient.invalidateQueries({ queryKey: ["announcements"] });
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        void queryClient.invalidateQueries({ queryKey: ["notifBadge"] });
      } else {
        setMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });
  const annDeleteM = useMutation({
    mutationFn: async (id: number) => await api.adminDeleteAnnouncement({ token, id }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminAnnDeleted") });
        setAnnDeleteConfirmId(null);
        void queryClient.invalidateQueries({ queryKey: ["adminAnnouncements"] });
        void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      } else {
        setMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });
  const progressQ = useQuery({
    queryKey: ["adminUserProgress", token, selectedId],
    queryFn: () => api.adminUserProgress({ token, userId: selectedId ?? 0, limit: 30 }),
    enabled: selectedId !== null,
  });
  // Account details dialog (the "!" button next to a name): the same
  // admin-guarded dossier action, cached under its own key so it never
  // clashes with the progress section's selection.
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const detailsQ = useQuery({
    queryKey: ["adminUserDetails", token, detailsId],
    queryFn: () => api.adminUserProgress({ token, userId: detailsId ?? 0, limit: 30 }),
    enabled: detailsId !== null,
  });
  const dUser = detailsQ.data?.user ?? null;
  const dStats = detailsQ.data?.stats ?? null;
  const dDetails = detailsQ.data?.details ?? null;

  const roleM = useMutation({
    mutationFn: async (v: { userId: number; role: Role }) =>
      await api.adminSetUserRole({ token, userId: v.userId, role: v.role }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminRoleSaved") });
        void queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
        void queryClient.invalidateQueries({ queryKey: ["adminOverview"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      } else {
        setMsg({
          ok: false,
          text: res.error === "cannot_change_own_role"
            ? t(lang, "adminErrOwnRole")
            : res.error === "owner_locked"
              ? t(lang, "adminErrOwnerLocked")
              : authErrText(lang, res.error),
        });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });

  const refreshAdminLists = () => {
    void queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
    void queryClient.invalidateQueries({ queryKey: ["adminBannedUsers"] });
    void queryClient.invalidateQueries({ queryKey: ["adminOverview"] });
  };
  const banErrText = (error: string | null) =>
    error === "cannot_ban_self"
      ? t(lang, "adminErrBanSelf")
      : error === "owner_locked"
        ? t(lang, "adminErrOwnerLocked")
        : authErrText(lang, error);

  const banM = useMutation({
    mutationFn: async (v: { userId: number; reason?: string }) =>
      await api.adminBanUser({ token, userId: v.userId, reason: v.reason }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminBannedDone") });
        setBanTargetId(null);
        setBanReason("");
        refreshAdminLists();
      } else {
        setMsg({ ok: false, text: banErrText(res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });

  // Permanent deletion flow (حذف نهائي): tapping delete opens a
  // clear warning naming the account, with موافقة / رفض only — no
  // name to type (owner's request, 2026-12-28). The server still
  // refuses deleting your own account or the owner's account.
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const deleteErrText = (error: string | null) =>
    error === "cannot_delete_self"
      ? t(lang, "adminErrDeleteSelf")
      : error === "owner_locked"
        ? t(lang, "adminErrOwnerLocked")
        : error === "delete_failed"
          ? t(lang, "adminErrDeleteFailed")
          : authErrText(lang, error);
  const deleteM = useMutation({
    mutationFn: async (v: { userId: number; name: string }) =>
      await api.adminDeleteUser({ token, userId: v.userId }),
    onSuccess: (res, v) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminDeletedDone", { name: res.deletedName ?? v.name }) });
        setDeleteTargetId(null);
        if (selectedId === v.userId) setSelectedId(null);
        if (detailsId === v.userId) setDetailsId(null);
        refreshAdminLists();
        void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      } else {
        setMsg({ ok: false, text: deleteErrText(res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });

  const unbanM = useMutation({
    mutationFn: async (userId: number) => await api.adminUnbanUser({ token, userId }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg({ ok: true, text: t(lang, "adminUnbannedDone") });
        refreshAdminLists();
      } else {
        setMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });

  // Points control (in the account details dialog): grant / deduct /
  // set an account's points total — the points-derived level and rank
  // follow automatically, unless a manual override (below) is set.
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustMsg, setAdjustMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Two-tap confirm for the "remove all points" (reset to zero) button.
  const [resetPtsConfirm, setResetPtsConfirm] = useState(false);
  useEffect(() => {
    setAdjustAmount("");
    setAdjustMsg(null);
    setResetPtsConfirm(false);
  }, [detailsId]);
  const adjustM = useMutation({
    mutationFn: async (v: { userId: number; mode: "add" | "set"; amount: number }) =>
      await api.adminAdjustPoints({ token, userId: v.userId, mode: v.mode, amount: v.amount, localDate: localToday() }),
    onSuccess: (res) => {
      if (res.ok) {
        setAdjustMsg({ ok: true, text: t(lang, "adminPointsSaved") });
        setAdjustAmount("");
        void queryClient.invalidateQueries({ queryKey: ["adminUserDetails"] });
        void queryClient.invalidateQueries({ queryKey: ["adminUserProgress"] });
        void queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
        void queryClient.invalidateQueries({ queryKey: ["adminOverview"] });
      } else {
        setAdjustMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setAdjustMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });
  const runAdjust = (mode: "add" | "set", sign: 1 | -1) => {
    if (detailsId === null) return;
    const n = Number(adjustAmount);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || (mode === "add" && n === 0)) {
      setAdjustMsg({ ok: false, text: t(lang, "adminPointsInvalid") });
      return;
    }
    setAdjustMsg(null);
    adjustM.mutate({ userId: detailsId, mode, amount: mode === "add" ? sign * n : n });
  };
  // Remove ALL of the account's points: the same set-as-total path with
  // a target of zero — the pool lands exactly on 0, so the points-derived
  // level and rank fall back to their starting values at once.
  const runResetPoints = () => {
    if (detailsId === null) return;
    setResetPtsConfirm(false);
    setAdjustMsg(null);
    adjustM.mutate({ userId: detailsId, mode: "set", amount: 0 });
  };

  // Direct level / rank set (independent of points): a manual level
  // (1..100) and/or rank tier that replaces the points-derived values
  // everywhere; an empty level / "automatic" rank clears the override.
  // The inputs mirror the account's stored overrides whenever the
  // details data (re)loads with different override values.
  const [directLevel, setDirectLevel] = useState("");
  const [directRank, setDirectRank] = useState("");
  const [directMsg, setDirectMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dLevelOverride = detailsQ.data?.details.levelOverride ?? null;
  const dRankOverride = detailsQ.data?.details.rankOverride ?? null;
  useEffect(() => {
    setDirectLevel(dLevelOverride != null ? String(dLevelOverride) : "");
    setDirectRank(dRankOverride ?? "");
    setDirectMsg(null);
  }, [detailsId, dLevelOverride, dRankOverride]);
  const directM = useMutation({
    mutationFn: async (v: { userId: number; level: number | null; rankTier: RankTier | null }) =>
      await api.adminSetLevelRank({ token, userId: v.userId, setLevel: true, level: v.level, setRank: true, rankTier: v.rankTier }),
    onSuccess: (res) => {
      if (res.ok) {
        setDirectMsg({ ok: true, text: t(lang, "adminDirectSaved") });
        void queryClient.invalidateQueries({ queryKey: ["adminUserDetails"] });
        void queryClient.invalidateQueries({ queryKey: ["adminUserProgress"] });
        void queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
        void queryClient.invalidateQueries({ queryKey: ["certificates"] });
      } else {
        setDirectMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setDirectMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });
  const runDirect = () => {
    if (detailsId === null) return;
    const raw = directLevel.trim();
    let level: number | null = null;
    if (raw !== "") {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 100) {
        setDirectMsg({ ok: false, text: t(lang, "adminDirectInvalid") });
        return;
      }
      level = n;
    }
    setDirectMsg(null);
    directM.mutate({
      userId: detailsId,
      level,
      rankTier: directRank === "" ? null : (directRank as RankTier),
    });
  };
  // Remove the manual level / rank set entirely: both overrides clear
  // and the account returns to the automatic points-derived values.
  const runClearManual = () => {
    if (detailsId === null) return;
    setDirectLevel("");
    setDirectRank("");
    setDirectMsg(null);
    directM.mutate({ userId: detailsId, level: null, rankTier: null });
  };

  const totals = overviewQ.data?.totals;
  const allUsers = usersQ.data?.users ?? [];
  const q = search.trim().toLowerCase();
  const users = q
    ? allUsers.filter((u) => u.name.toLowerCase().includes(q) || u.identifier.toLowerCase().includes(q))
    : allUsers;

  const statCards = totals
    ? [
        { label: t(lang, "adminTotalUsers"), value: nf.format(totals.users) },
        { label: t(lang, "adminAttempts"), value: nf.format(totals.attempts) },
        { label: t(lang, "adminQuestions"), value: nf.format(totals.questionsAnswered) },
        { label: t(lang, "adminGamePoints"), value: nf.format(totals.gamePoints) },
        { label: t(lang, "adminUsageTotal"), value: fmtUsage(totals.usageMinutes, lang) },
        { label: t(lang, "roleAdmin"), value: nf.format(totals.admins) },
        { label: t(lang, "adminBannedCount"), value: nf.format(totals.banned) },
        { label: t(lang, "adminCheatAttempts"), value: nf.format(totals.cheatAttempts) },
      ]
    : [];

  return (
    <div>
      <h1 className="mb-3 mt-2 flex items-center gap-2 font-display text-xl font-bold">
        <ShieldCheck className="h-6 w-6 text-accent" /> {t(lang, "adminTitle")}
      </h1>

      {msg && (
        <p className="mb-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" role="status"
          style={msg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
          {msg.text}
        </p>
      )}

      {/* ---- overview ---- */}
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminOverview")}>
        <h2 className="mb-2.5 font-display text-base font-bold">{t(lang, "adminOverview")}</h2>
        {overviewQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {totals && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {statCards.map((c) => (
                <div key={c.label} className="rounded-xl bg-surface2 px-3 py-2.5 text-center">
                  <p className="font-display text-lg font-black">{c.value}</p>
                  <p className="text-[11px] font-bold text-dim">{c.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((r) => (
                <span key={r} className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                  {roleLabel(lang, r)}: {nf.format(
                    r === "student" ? totals.students : r === "parent" ? totals.parents : r === "teacher" ? totals.teachers : totals.admins,
                  )}
                </span>
              ))}
            </div>
          </>
        )}
      </section>

      {/* ---- public launch readiness (النشر العام على GitHub Pages) ---- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "publishTitle")}>
        <h2 className="mb-1.5 flex items-center gap-2 font-display text-base font-bold">
          <Rocket className="h-5 w-5 text-accent" /> {t(lang, "publishTitle")}
        </h2>
        <p className="text-sm leading-relaxed text-dim">{t(lang, "publishIntro")}</p>
        <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          {t(lang, "publishNotLive")}
        </p>
        {publishQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {publishQ.data?.isAdmin && (
          <>
            <h3 className="mb-2 mt-4 text-sm font-black text-dim">{t(lang, "publishReadyGroup")}</h3>
            <ul className="flex flex-col gap-1.5">
              {[
                {
                  ok: publishQ.data.pagesConfigReady,
                  title: t(lang, "publishPagesCfg"),
                  desc: publishQ.data.pagesConfigReady ? t(lang, "publishPagesCfgDesc") : t(lang, "publishPagesCfgMissing"),
                },
                {
                  ok: publishQ.data.supabaseAuthOk,
                  title: t(lang, "publishSupabaseAuth"),
                  desc: publishQ.data.supabaseAuthOk ? t(lang, "publishSupabaseAuthOk") : t(lang, "publishSupabaseAuthDown"),
                },
                {
                  ok: publishQ.data.supabaseTablesOk,
                  title: t(lang, "publishSupabaseTables"),
                  desc: publishQ.data.supabaseTablesOk ? t(lang, "publishSupabaseTablesOk") : t(lang, "publishSupabaseTablesPending"),
                },
                {
                  ok: publishQ.data.rlsScriptReady,
                  title: t(lang, "publishRlsScript"),
                  desc: publishQ.data.rlsScriptReady ? t(lang, "publishRlsScriptDesc") : t(lang, "publishRlsScriptMissing"),
                },
                {
                  ok: publishQ.data.anonKeyOnly,
                  title: t(lang, "publishAnonKey"),
                  desc: publishQ.data.anonKeyOnly ? t(lang, "publishAnonKeyDesc") : t(lang, "publishAnonKeyProblem"),
                },
                {
                  ok: publishQ.data.publishingGuideReady,
                  title: t(lang, "publishGuide"),
                  desc: publishQ.data.publishingGuideReady ? t(lang, "publishGuideDesc") : t(lang, "publishGuideMissing"),
                },
                {
                  ok: publishQ.data.gitRepoReady,
                  title: t(lang, "publishGitRepo"),
                  desc: publishQ.data.gitRepoReady
                    ? t(lang, "publishGitRepoDesc", {
                        branch: publishQ.data.gitBranch ?? "—",
                        remote: publishQ.data.gitRemote ?? "—",
                      })
                    : t(lang, "publishGitRepoMissing"),
                },
              ].map((item) => (
                <li key={item.title} className="flex items-start gap-2.5 rounded-xl bg-surface2 px-3.5 py-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    style={item.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                    {item.ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{item.title}</span>
                    <span className="block text-xs leading-relaxed text-dim">{item.desc}</span>
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black"
                    style={item.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                    {item.ok ? t(lang, "publishDoneBadge") : t(lang, "publishProblemBadge")}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 flex flex-col gap-1.5 rounded-xl bg-surface2 px-3.5 py-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 font-bold text-dim">{t(lang, "publishSupabaseProject")}</dt>
                <dd className="min-w-0 truncate font-mono text-xs font-bold" dir="ltr">{publishQ.data.supabaseUrl}</dd>
              </div>
            </dl>
            <p className="mt-2 text-sm leading-relaxed text-dim">
              {t(lang, "publishData", { accounts: nf.format(publishQ.data.accounts), attempts: nf.format(publishQ.data.attempts) })}
            </p>

            <h3 className="mb-2 mt-4 text-sm font-black text-dim">{t(lang, "publishExternalGroup")}</h3>
            <ol className="flex flex-col gap-1.5">
              {[
                { title: t(lang, "publishExtGithub"), desc: t(lang, "publishExtGithubDesc") },
                { title: t(lang, "publishExtPages"), desc: t(lang, "publishExtPagesDesc") },
                { title: t(lang, "publishExtRls"), desc: t(lang, "publishExtRlsDesc") },
                { title: t(lang, "publishExtSiteUrl"), desc: t(lang, "publishExtSiteUrlDesc") },
                { title: t(lang, "publishExtTest"), desc: t(lang, "publishExtTestDesc") },
              ].map((step, i) => (
                <li key={step.title} className="flex items-start gap-2.5 rounded-xl bg-surface2 px-3.5 py-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-display text-xs font-black"
                    style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                    {nf.format(i + 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{step.title}</span>
                    <span className="block text-xs leading-relaxed text-dim">{step.desc}</span>
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black"
                    style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                    {t(lang, "publishPendingBadge")}
                  </span>
                </li>
              ))}
            </ol>

            {/* Reality note: what the GitHub Pages edition can and cannot do. */}
            <div className="mt-4 rounded-xl px-3.5 py-3" style={{ background: "var(--bad-soft)" }}>
              <h3 className="mb-1 text-sm font-black" style={{ color: "var(--bad)" }}>{t(lang, "publishRealityTitle")}</h3>
              <p className="text-xs leading-relaxed">{t(lang, "publishRealityDesc")}</p>
            </div>

            {/* Launch kit: the RLS script and the launch guide, embedded
                in the platform itself with one-tap copy. */}
            <h3 className="mb-2 mt-4 text-sm font-black text-dim">{t(lang, "publishKitTitle")}</h3>
            <p className="mb-2 text-xs leading-relaxed text-dim">{t(lang, "publishKitIntro")}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copyKitText("rls")}
                className="rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-white">
                {t(lang, "publishCopyRls")}
              </button>
              <button type="button" onClick={() => copyKitText("guide")}
                className="rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-white">
                {t(lang, "publishCopyGuide")}
              </button>
              <button type="button" onClick={() => copyKitText("avatar")}
                className="rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-white">
                {t(lang, "publishCopyAvatar")}
              </button>
              <button type="button" onClick={() => copyKitText("daily")}
                className="rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-white">
                {t(lang, "publishCopyDaily")}
              </button>
              <button type="button" aria-expanded={kitOpen === "rls"}
                onClick={() => setKitOpen(kitOpen === "rls" ? null : "rls")}
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-bold">
                {kitOpen === "rls" ? t(lang, "publishHideText") : `${t(lang, "publishShowText")} — SQL`}
              </button>
              <button type="button" aria-expanded={kitOpen === "guide"}
                onClick={() => setKitOpen(kitOpen === "guide" ? null : "guide")}
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-bold">
                {kitOpen === "guide" ? t(lang, "publishHideText") : `${t(lang, "publishShowText")} — Guide`}
              </button>
              <button type="button" aria-expanded={kitOpen === "avatar"}
                onClick={() => setKitOpen(kitOpen === "avatar" ? null : "avatar")}
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-bold">
                {kitOpen === "avatar" ? t(lang, "publishHideText") : `${t(lang, "publishShowText")} — Avatar SQL`}
              </button>
              <button type="button" aria-expanded={kitOpen === "daily"}
                onClick={() => setKitOpen(kitOpen === "daily" ? null : "daily")}
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-bold">
                {kitOpen === "daily" ? t(lang, "publishHideText") : `${t(lang, "publishShowText")} — Daily SQL`}
              </button>
            </div>
            {kitMsg && (
              <p className="mt-2 text-xs font-bold" style={{ color: kitMsg.ok ? "var(--good)" : "var(--bad)" }} role="status">
                {kitMsg.text}
              </p>
            )}
            {kitOpen && (
              <pre dir="ltr" className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface2 p-3 text-left font-mono text-[11px] leading-relaxed">
                {kitOpen === "rls" ? PUBLISH_RLS_SQL : kitOpen === "avatar" ? PUBLISH_AVATAR_SQL : kitOpen === "daily" ? PUBLISH_DAILY_SQL : PUBLISH_GUIDE_MD}
              </pre>
            )}
          </>
        )}
      </section>

      {overviewQ.data && overviewQ.data.recentAttempts.length > 0 && (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminRecentAttempts")}>
          <h2 className="mb-2 font-display text-base font-bold">{t(lang, "adminRecentAttempts")}</h2>
          <ul className="flex flex-col gap-1.5">
            {overviewQ.data.recentAttempts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2 text-sm">
                <span className="min-w-0 truncate font-bold">{a.userName ?? t(lang, "adminGuest")}</span>
                <span className="shrink-0 text-dim">{subjectName(a.subject, lang)}</span>
                <span className="shrink-0 font-display font-bold" style={{ color: pctColor(a.scorePct) }}>
                  {Math.round(a.scorePct)}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- account management ---- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminUsersTitle")}>
        <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
          <Users className="h-5 w-5 text-accent" /> {t(lang, "adminUsersTitle")}
          {allUsers.length > 0 && <span className="text-sm font-bold text-dim">({nf.format(allUsers.length)})</span>}
        </h2>
        <label htmlFor="admin-search" className="sr-only">{t(lang, "adminUsersTitle")}</label>
        <input id="admin-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder={t(lang, "adminSearchPh")}
          className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-ink outline-none focus:border-accent" />
        {usersQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {!usersQ.isPending && users.length === 0 && (
          <p className="py-4 text-center text-sm text-dim">{t(lang, "adminNoUsers")}</p>
        )}
        <div className="mt-3 flex flex-col gap-2.5">
          {users.map((u) => (
            <div key={u.id} className="rounded-2xl border border-line bg-bg p-3.5">
              <div className="flex items-center gap-3">
                <UserAvatar source={u} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-bold text-ink">
                    <span className="truncate">{u.name}</span>
                    {u.id === meId && (
                      <span className="shrink-0 rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold" style={{ color: "var(--gold)" }}>
                        {t(lang, "adminYouBadge")}
                      </span>
                    )}
                    {u.banned && (
                      <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                        <Ban className="h-3 w-3" /> {t(lang, "adminBannedBadge")}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-dim" dir="ltr" style={{ textAlign: "start" }}>{u.identifier}</p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-dim">
                    <span className="truncate">
                      {u.role === "student" && u.grade ? `${gradeName(u.grade, lang)} · ` : ""}
                      {nf.format(u.exams)} {t(lang, "adminExamsCount")} · {nf.format(u.gamePoints)} {t(lang, "adminPointsCount")} · {t(lang, "adminLevelWord")} {nf.format(u.level)} · {fmtUsage(u.usageMinutes, lang)}
                    </span>
                    <RankBadge tier={u.rankTier} lang={lang} />
                    {(u.levelOverride != null || u.rankOverride != null) && (
                      <span className="shrink-0 rounded-full bg-goldsoft px-1.5 py-0.5 text-[10px] font-bold" style={{ color: "var(--gold)" }}>
                        {t(lang, "adminManualBadge")}
                      </span>
                    )}
                    {u.cheatAttempts > 0 && (
                      <span className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                        style={{ background: "var(--bad-soft)", color: "var(--bad)" }}
                        title={t(lang, "adminCheatAttempts")}>
                        <ShieldAlert className="h-3 w-3" /> {nf.format(u.cheatAttempts)}
                      </span>
                    )}
                  </p>
                </div>
                <button type="button" onClick={() => setDetailsId(u.id)}
                  aria-label={t(lang, "adminShowDetails", { name: u.name })}
                  title={t(lang, "adminDetailsTitle")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full font-display text-lg font-black transition active:scale-90"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  !
                </button>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <label htmlFor={`admin-role-${u.id}`} className="shrink-0 text-xs font-bold text-dim">
                  {t(lang, "adminChangeRole")}
                </label>
                <select {...FIELDS.adminSetUserRole.role} id={`admin-role-${u.id}`} value={u.role}
                  disabled={roleM.isPending}
                  onChange={(e) => { setMsg(null); roleM.mutate({ userId: u.id, role: e.target.value as Role }); }}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink outline-none focus:border-accent disabled:opacity-50">
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{roleLabel(lang, r)}</option>
                  ))}
                </select>
                <button type="button" aria-expanded={selectedId === u.id}
                  onClick={() => setSelectedId(selectedId === u.id ? null : u.id)}
                  className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl border-2 border-accent px-3 text-sm font-bold text-accent transition active:scale-95">
                  <TrendingUp className="h-4 w-4" />
                  {selectedId === u.id ? t(lang, "adminHideProgress") : t(lang, "adminViewProgress")}
                </button>
              </div>
              {/* ---- ban / unban ---- */}
              {u.id !== meId && (
                <div className="mt-2.5">
                  {u.banned ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 text-xs font-bold" style={{ color: "var(--bad)" }}>
                        {t(lang, "adminBannedOn")} {u.bannedAt ? fmtDate(u.bannedAt, lang) : ""}
                        {u.banReason ? ` — ${u.banReason}` : ""}
                      </p>
                      <button type="button" disabled={unbanM.isPending}
                        onClick={() => { setMsg(null); unbanM.mutate(u.id); }}
                        className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                        style={{ background: "var(--good)" }}>
                        <Check className="h-4 w-4" /> {t(lang, "adminUnban")}
                      </button>
                    </div>
                  ) : banTargetId === u.id ? (
                    <div className="pop-in rounded-xl p-3" style={{ background: "var(--bad-soft)" }}>
                      <p className="text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "adminBanConfirmQ")}</p>
                      <label htmlFor={`admin-ban-reason-${u.id}`} className="sr-only">{t(lang, "adminBanReasonPh")}</label>
                      <input {...FIELDS.adminBanUser.reason} id={`admin-ban-reason-${u.id}`} type="text" value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                        placeholder={t(lang, "adminBanReasonPh")}
                        className="mt-2 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-accent" />
                      <div className="mt-2 flex gap-2">
                        <button type="button" disabled={banM.isPending}
                          onClick={() => { setMsg(null); banM.mutate({ userId: u.id, reason: banReason.trim() || undefined }); }}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                          style={{ background: "var(--bad)" }}>
                          {banM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
                          {t(lang, "adminBanConfirm")}
                        </button>
                        <button type="button"
                          onClick={() => { setBanTargetId(null); setBanReason(""); }}
                          className="min-h-11 shrink-0 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink transition active:scale-95">
                          {t(lang, "cancel")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button"
                      onClick={() => { setMsg(null); setBanTargetId(u.id); setBanReason(""); }}
                      className="flex min-h-11 items-center gap-1 rounded-xl border-2 px-3 text-sm font-bold transition active:scale-95"
                      style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
                      <Ban className="h-4 w-4" /> {t(lang, "adminBan")}
                    </button>
                  )}
                </div>
              )}
              {/* ---- permanent deletion (حذف نهائي) ---- */}
              {u.id !== meId && (
                <div className="mt-2.5">
                  {deleteTargetId === u.id ? (
                    <div className="pop-in rounded-xl border-2 p-3" role="alertdialog" aria-label={t(lang, "adminDelete")}
                      style={{ borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
                      <p className="text-sm font-bold leading-6" style={{ color: "var(--bad)" }}>
                        {t(lang, "adminDeleteConfirmQ", { name: u.name })}
                      </p>
                      {isStaticEdition() && (
                        <p className="mt-2 text-xs leading-5 text-dim">{t(lang, "adminDeleteAuthNote")}</p>
                      )}
                      <div className="mt-2 flex gap-2">
                        <button type="button" disabled={deleteM.isPending}
                          onClick={() => { setMsg(null); deleteM.mutate({ userId: u.id, name: u.name }); }}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                          style={{ background: "var(--bad)" }}>
                          {deleteM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          {t(lang, "adminDeleteConfirm")}
                        </button>
                        <button type="button" disabled={deleteM.isPending}
                          onClick={() => setDeleteTargetId(null)}
                          className="min-h-11 flex-1 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink transition active:scale-95 disabled:opacity-50">
                          {t(lang, "adminDeleteReject")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button"
                      onClick={() => { setMsg(null); setDeleteTargetId(u.id); setBanTargetId(null); }}
                      className="flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95"
                      style={{ background: "var(--bad)" }}>
                      <Trash2 className="h-4 w-4" /> {t(lang, "adminDelete")}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ---- banned accounts ---- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminBannedTitle")}>
        <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
          <Ban className="h-5 w-5" style={{ color: "var(--bad)" }} /> {t(lang, "adminBannedTitle")}
          {(bannedQ.data?.users.length ?? 0) > 0 && (
            <span className="text-sm font-bold text-dim">({nf.format(bannedQ.data?.users.length ?? 0)})</span>
          )}
        </h2>
        {bannedQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {!bannedQ.isPending && (bannedQ.data?.users.length ?? 0) === 0 && (
          <p className="py-4 text-center text-sm text-dim">{t(lang, "adminNoBanned")}</p>
        )}
        <div className="flex flex-col gap-2.5">
          {(bannedQ.data?.users ?? []).map((u) => (
            <div key={u.id} className="rounded-2xl border border-line bg-bg p-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-base font-bold"
                  style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                  {u.name.trim().charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{u.name}</p>
                  <p className="truncate text-xs text-dim" dir="ltr" style={{ textAlign: "start" }}>{u.identifier}</p>
                  <p className="truncate text-xs text-dim">
                    {roleLabel(lang, u.role)} · {t(lang, "adminBannedOn")} {u.bannedAt ? fmtDate(u.bannedAt, lang) : ""}
                  </p>
                  {u.banReason && <p className="truncate text-xs font-bold" style={{ color: "var(--bad)" }}>{u.banReason}</p>}
                </div>
                <button type="button" onClick={() => setDetailsId(u.id)}
                  aria-label={t(lang, "adminShowDetails", { name: u.name })}
                  title={t(lang, "adminDetailsTitle")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full font-display text-lg font-black transition active:scale-90"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  !
                </button>
                <button type="button" disabled={unbanM.isPending}
                  onClick={() => { setMsg(null); unbanM.mutate(u.id); }}
                  className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                  style={{ background: "var(--good)" }}>
                  <Check className="h-4 w-4" /> {t(lang, "adminUnban")}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---- curriculum facts the assistant answers from ---- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminFactsTitle")}>
        <h2 className="mb-1.5 flex items-center gap-2 font-display text-base font-bold">
          <BookOpen className="h-5 w-5" style={{ color: "var(--accent)" }} /> {t(lang, "adminFactsTitle")}
        </h2>
        <p className="mb-3 text-sm leading-6 text-dim">{t(lang, "adminFactsHint")}</p>
        {factsQ.isPending && <p className="py-3 text-center text-sm text-dim">{t(lang, "loadingQuestions")}</p>}
        {factsQ.data && factsQ.data.facts.length === 0 && (
          <p className="py-3 text-center text-sm text-dim">{t(lang, "adminFactsEmpty")}</p>
        )}
        <div className="flex flex-col gap-2.5">
          {(factsQ.data?.facts ?? []).map((f) => (
            <div key={f.id} className="rounded-2xl border border-line bg-bg p-3.5">
              <p className="text-sm font-bold leading-6">{f.factAr}</p>
              <p className="mt-1 text-sm leading-6 text-dim" dir="ltr" style={{ textAlign: "start" }}>{f.factEn}</p>
              {f.keywords && <p className="mt-1.5 text-xs text-dim">{f.keywords}</p>}
              <div className="mt-2.5 flex gap-2">
                <button type="button"
                  onClick={() => {
                    setFactEditId(f.id); setFactAr(f.factAr); setFactEn(f.factEn); setFactKeywords(f.keywords); setFactFormOpen(true); setMsg(null);
                  }}
                  className="flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-bold transition active:scale-95"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  <Pencil className="h-4 w-4" /> {t(lang, "adminFactEdit")}
                </button>
                <button type="button" disabled={factDeleteM.isPending}
                  onClick={() => {
                    if (factDeleteConfirmId === f.id) { factDeleteM.mutate(f.id); }
                    else { setFactDeleteConfirmId(f.id); }
                  }}
                  className="flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                  style={{ background: "var(--bad)" }}>
                  <Trash2 className="h-4 w-4" /> {factDeleteConfirmId === f.id ? t(lang, "adminFactDeleteConfirm") : t(lang, "adminFactDelete")}
                </button>
              </div>
            </div>
          ))}
        </div>
        {factFormOpen ? (
          <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5">
            <label htmlFor="admin-fact-ar" className="sr-only">{t(lang, "adminFactArPh")}</label>
            <textarea {...FIELDS.adminUpsertCurriculumFact.factAr} id="admin-fact-ar" value={factAr}
              onChange={(e) => setFactAr(e.target.value)} rows={3}
              placeholder={t(lang, "adminFactArPh")}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm leading-6 outline-none" />
            <label htmlFor="admin-fact-en" className="sr-only">{t(lang, "adminFactEnPh")}</label>
            <textarea {...FIELDS.adminUpsertCurriculumFact.factEn} id="admin-fact-en" value={factEn}
              onChange={(e) => setFactEn(e.target.value)} rows={3} dir="ltr"
              placeholder={t(lang, "adminFactEnPh")}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm leading-6 outline-none" />
            <label htmlFor="admin-fact-keywords" className="sr-only">{t(lang, "adminFactKeywordsPh")}</label>
            <input {...FIELDS.adminUpsertCurriculumFact.keywords} id="admin-fact-keywords" type="text" value={factKeywords}
              onChange={(e) => setFactKeywords(e.target.value)}
              placeholder={t(lang, "adminFactKeywordsPh")}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none" />
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={factSaveM.isPending || factAr.trim().length < 5 || factEn.trim().length < 5}
                onClick={() => factSaveM.mutate()}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                style={{ background: "var(--accent)" }}>
                <Check className="h-4 w-4" /> {factEditId !== null ? t(lang, "adminFactSave") : t(lang, "adminFactAdd")}
              </button>
              <button type="button"
                onClick={() => { setFactFormOpen(false); setFactEditId(null); setFactAr(""); setFactEn(""); setFactKeywords(""); }}
                className="flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-bold transition active:scale-95">
                {t(lang, "adminFactCancel")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button"
            onClick={() => { setFactEditId(null); setFactAr(""); setFactEn(""); setFactKeywords(""); setFactFormOpen(true); setMsg(null); }}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95"
            style={{ background: "var(--accent)" }}>
            <Plus className="h-4 w-4" /> {t(lang, "adminFactAdd")}
          </button>
        )}
      </section>

      {/* ---- official announcements & contests ---- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminAnnTitle")}>
        <h2 className="mb-1.5 flex items-center gap-2 font-display text-base font-bold">
          <Megaphone className="h-5 w-5" style={{ color: "var(--gold)" }} /> {t(lang, "adminAnnTitle")}
          {(annQ.data?.items.length ?? 0) > 0 && (
            <span className="text-sm font-bold text-dim">({nf.format(annQ.data?.items.length ?? 0)})</span>
          )}
        </h2>
        <p className="mb-3 text-sm leading-6 text-dim">{t(lang, "adminAnnHint")}</p>
        {annQ.isPending && <p className="py-3 text-center text-sm text-dim">{t(lang, "loadingQuestions")}</p>}
        {annQ.data && annQ.data.items.length === 0 && !annFormOpen && (
          <p className="py-3 text-center text-sm text-dim">{t(lang, "adminAnnEmpty")}</p>
        )}
        <div className="flex flex-col gap-2.5">
          {(annQ.data?.items ?? []).map((a) => (
            <div key={a.id} className="rounded-2xl border border-line bg-bg p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black text-white"
                  style={{ background: a.kind === "contest" ? "var(--gold)" : "var(--accent)" }}>
                  {a.kind === "contest" ? <Trophy className="h-3.5 w-3.5" /> : <Megaphone className="h-3.5 w-3.5" />}
                  {t(lang, a.kind === "contest" ? "annKindContest" : "annKindAnnouncement")}
                </span>
                <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-dim">
                  {a.targetGrade ? t(lang, "annForGrade", { grade: gradeName(a.targetGrade, lang) }) : t(lang, "annAllGrades")}
                </span>
                {a.kind === "contest" && (
                  <span className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-dim">
                    <Users className="h-3.5 w-3.5" /> {t(lang, "annEntries", { n: a.entriesCount })}
                  </span>
                )}
                <span className="ms-auto text-[11px] text-dim">
                  {new Date(a.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short" })}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold leading-6">{a.title}</p>
              <p className="mt-0.5 whitespace-pre-line text-sm leading-6 text-dim">{a.body}</p>
              {a.kind === "contest" && a.prize && (
                <p className="mt-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>{t(lang, "annPrize", { prize: a.prize })}</p>
              )}
              {a.endsAt !== null && (
                <p className="mt-1 text-xs font-bold text-dim">
                  {t(lang, "annEnds", { date: new Date(a.endsAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) })}
                </p>
              )}
              <div className="mt-2.5 flex gap-2">
                <button type="button"
                  onClick={() => {
                    setAnnEditId(a.id); setAnnKind(a.kind); setAnnTitle(a.title); setAnnBody(a.body);
                    setAnnPrize(a.prize ?? ""); setAnnTarget(a.targetGrade ?? "");
                    setAnnEnds(a.endsAt !== null ? new Date(a.endsAt).toISOString().slice(0, 10) : "");
                    setAnnFormOpen(true); setMsg(null);
                  }}
                  className="flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-bold transition active:scale-95"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  <Pencil className="h-4 w-4" /> {t(lang, "adminAnnEdit")}
                </button>
                <button type="button" disabled={annDeleteM.isPending}
                  onClick={() => {
                    if (annDeleteConfirmId === a.id) { annDeleteM.mutate(a.id); }
                    else { setAnnDeleteConfirmId(a.id); }
                  }}
                  className="flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                  style={{ background: "var(--bad)" }}>
                  <Trash2 className="h-4 w-4" /> {annDeleteConfirmId === a.id ? t(lang, "adminAnnDeleteConfirm") : t(lang, "adminAnnDelete")}
                </button>
              </div>
            </div>
          ))}
        </div>
        {annFormOpen ? (
          <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5">
            <div className="flex gap-2" role="group" aria-label={t(lang, "adminAnnKind")}>
              {(["announcement", "contest"] as const).map((k) => (
                <button key={k} type="button" onClick={() => setAnnKind(k)} aria-pressed={annKind === k}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition active:scale-95"
                  style={annKind === k
                    ? { background: k === "contest" ? "var(--gold)" : "var(--accent)", color: "#fff" }
                    : { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }}>
                  {k === "contest" ? <Trophy className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
                  {t(lang, k === "contest" ? "annKindContest" : "annKindAnnouncement")}
                </button>
              ))}
            </div>
            <label htmlFor="admin-ann-title" className="sr-only">{t(lang, "adminAnnTitlePh")}</label>
            <input {...FIELDS.adminUpsertAnnouncement.title} id="admin-ann-title" type="text" value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder={t(lang, "adminAnnTitlePh")}
              className="mt-3 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-accent" />
            <label htmlFor="admin-ann-body" className="sr-only">{t(lang, "adminAnnBodyPh")}</label>
            <textarea {...FIELDS.adminUpsertAnnouncement.body} id="admin-ann-body" value={annBody}
              onChange={(e) => setAnnBody(e.target.value)} rows={4}
              placeholder={t(lang, "adminAnnBodyPh")}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm leading-6 outline-none focus:border-accent" />
            {annKind === "contest" && (
              <>
                <label htmlFor="admin-ann-prize" className="sr-only">{t(lang, "adminAnnPrizePh")}</label>
                <input {...FIELDS.adminUpsertAnnouncement.prize} id="admin-ann-prize" type="text" value={annPrize}
                  onChange={(e) => setAnnPrize(e.target.value)}
                  placeholder={t(lang, "adminAnnPrizePh")}
                  className="mt-2 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-accent" />
              </>
            )}
            <label htmlFor="admin-ann-target" className="mt-3 block text-xs font-bold text-dim">{t(lang, "adminAnnTarget")}</label>
            <select id="admin-ann-target" value={annTarget}
              onChange={(e) => setAnnTarget(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink outline-none focus:border-accent">
              <option value="">{t(lang, "annAllGrades")}</option>
              {STAGES.flatMap((s) => s.grades).map((g) => (
                <option key={g} value={g}>{gradeName(g, lang)}</option>
              ))}
            </select>
            <label htmlFor="admin-ann-ends" className="mt-3 block text-xs font-bold text-dim">{t(lang, "adminAnnEnds")}</label>
            <input {...FIELDS.adminUpsertAnnouncement.endsAt} id="admin-ann-ends" type="date" value={annEnds}
              onChange={(e) => setAnnEnds(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-accent" />
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={annSaveM.isPending || annTitle.trim().length < 3 || annBody.trim().length < 5}
                onClick={() => annSaveM.mutate()}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                style={{ background: "var(--accent)" }}>
                {annSaveM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {annEditId !== null ? t(lang, "adminAnnSave") : t(lang, "adminAnnPublish")}
              </button>
              <button type="button"
                onClick={() => { setAnnFormOpen(false); resetAnnForm(); }}
                className="flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-bold transition active:scale-95">
                {t(lang, "adminAnnCancel")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button"
            onClick={() => { resetAnnForm(); setAnnFormOpen(true); setMsg(null); }}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95"
            style={{ background: "var(--gold)" }}>
            <Plus className="h-4 w-4" /> {t(lang, "adminAnnNew")}
          </button>
        )}
      </section>

      {/* ---- selected account progress ---- */}
      {selectedId !== null && (
        <section className="pop-in mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "adminViewProgress")}>
          <h2 className="mb-2 font-display text-base font-bold">
            {progressQ.data?.user ? progressQ.data.user.name : t(lang, "adminViewProgress")}
          </h2>
          {progressQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {progressQ.data && (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: t(lang, "statsExams"), value: nf.format(progressQ.data.stats.exams) },
                  { label: t(lang, "statsAvg"), value: `${Math.round(progressQ.data.stats.avgPct)}%` },
                  { label: t(lang, "statsBest"), value: progressQ.data.stats.exams ? `${Math.round(progressQ.data.stats.bestPct)}%` : "—" },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-surface2 px-2 py-2.5">
                    <p className="font-display text-base font-bold">{s.value}</p>
                    <p className="text-[11px] text-dim">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {progressQ.data.attempts.map((a) => (
                  <AttemptRow key={a.id} attempt={a} lang={lang} onOpen={() => onOpenAttempt(a.id)} />
                ))}
                {progressQ.data.attempts.length === 0 && (
                  <p className="py-2 text-center text-sm text-dim">{t(lang, "adminNoAttempts")}</p>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* ---- account details dialog (the "!" button next to the name) ---- */}
      {detailsId !== null && createPortal((
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
          role="dialog" aria-modal="true" aria-label={t(lang, "adminDetailsTitle")}>
          <div className="pop-in flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-surface shadow-xl sm:rounded-3xl">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              {dUser ? <UserAvatar source={dUser} size={40} /> : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-black"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>!</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold text-ink">
                  {dUser ? dUser.name : t(lang, "adminDetailsTitle")}
                </p>
                {dUser && (
                  <p className="truncate text-xs text-dim" dir="ltr" style={{ textAlign: "start" }}>{dUser.identifier}</p>
                )}
              </div>
              <button type="button" onClick={() => setDetailsId(null)} aria-label={t(lang, "close")}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-ink transition active:scale-95">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-4 py-4">
              {detailsQ.isPending && <p className="py-6 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
              {!detailsQ.isPending && !dUser && (
                <p className="py-6 text-center text-sm text-dim">{t(lang, "adminNoUsers")}</p>
              )}
              {dUser && dStats && dDetails && (
                <div className="flex flex-col gap-5">
                  {/* ---- grades ---- */}
                  <section aria-label={t(lang, "adminGradesTitle")}>
                    <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                      <TrendingUp className="h-5 w-5 text-accent" /> {t(lang, "adminGradesTitle")}
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {[
                        { label: t(lang, "statsExams"), value: nf.format(dStats.exams) },
                        { label: t(lang, "statsAvg"), value: dStats.exams ? `${Math.round(dStats.avgPct)}%` : "—" },
                        { label: t(lang, "statsBest"), value: dStats.exams ? `${Math.round(dStats.bestPct)}%` : "—" },
                      ].map((s) => (
                        <div key={s.label} className="rounded-xl bg-surface2 px-2 py-2.5">
                          <p className="font-display text-base font-bold">{s.value}</p>
                          <p className="text-[11px] text-dim">{s.label}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-col gap-1.5">
                      <DetailFact label={t(lang, "statsQuestions")} value={nf.format(dStats.questionsAnswered)} />
                      <DetailFact label={t(lang, "adminCorrectTotal")} value={nf.format(dStats.correctTotal)} />
                      <DetailFact label={t(lang, "adminAttempts")}
                        value={`${nf.format(dDetails.examCount)} ${t(lang, "adminExamModeCount")} · ${nf.format(dDetails.practiceCount)} ${t(lang, "adminPracticeModeCount")}`} />
                    </div>
                    {dDetails.subjectGrades.length > 0 ? (
                      <>
                        <h4 className="mb-1.5 mt-3 text-sm font-bold text-dim">{t(lang, "adminSubjectGrades")}</h4>
                        <div className="flex flex-col gap-1.5">
                          {dDetails.subjectGrades.map((s) => (
                            <div key={`${s.subject}|${s.grade}`} className="flex items-center justify-between gap-3 rounded-xl bg-bg px-3 py-2">
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-bold text-ink">{subjectName(s.subject, lang)}</span>
                                <span className="block truncate text-xs text-dim">
                                  {gradeName(s.grade, lang)} · {nf.format(s.exams)} {t(lang, "adminExamsCount")} · {t(lang, "adminCorrectOf", { a: nf.format(s.correct), b: nf.format(s.questions) })}
                                </span>
                              </span>
                              <span className="shrink-0 text-end">
                                <span className="block font-display text-base font-bold" style={{ color: pctColor(s.avgPct) }}>
                                  {Math.round(s.avgPct)}%
                                </span>
                                <span className="block text-[11px] text-dim">
                                  {t(lang, "statsBest")} {Math.round(s.bestPct)}%
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="py-2 text-center text-sm text-dim">{t(lang, "adminNoGrades")}</p>
                    )}
                  </section>

                  {/* ---- usage hours ---- */}
                  <section aria-label={t(lang, "adminUsageTitle")}>
                    <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                      <Clock className="h-5 w-5 text-accent" /> {t(lang, "adminUsageTitle")}
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-xl bg-surface2 px-2 py-2.5">
                        <p className="font-display text-base font-bold">{fmtUsage(dDetails.usageMinutes, lang)}</p>
                        <p className="text-[11px] text-dim">{t(lang, "adminUsageTotalTime")}</p>
                      </div>
                      <div className="rounded-xl bg-surface2 px-2 py-2.5">
                        <p className="font-display text-base font-bold">{nf.format(dDetails.activeDays)}</p>
                        <p className="text-[11px] text-dim">{t(lang, "adminActiveDays")}</p>
                      </div>
                    </div>
                    {dDetails.usageDays.length > 0 ? (
                      <>
                        <h4 className="mb-1.5 mt-3 text-sm font-bold text-dim">{t(lang, "adminUsageByDay")}</h4>
                        <div className="flex flex-col gap-1.5">
                          {dDetails.usageDays.map((d) => (
                            <div key={d.date} className="flex items-center justify-between gap-3 rounded-xl bg-bg px-3 py-2">
                              <span className="text-sm font-bold text-ink">
                                {new Intl.DateTimeFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium" }).format(new Date(`${d.date}T00:00:00`))}
                              </span>
                              <span className="shrink-0 text-sm font-bold text-accent">{fmtUsage(d.minutes, lang)}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="py-2 text-center text-sm text-dim">{t(lang, "adminNoUsage")}</p>
                    )}
                  </section>

                  {/* ---- anti-cheat record ---- */}
                  <section aria-label={t(lang, "adminCheatTitle")}>
                    <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                      <ShieldAlert className="h-5 w-5" style={{ color: "var(--bad)" }} /> {t(lang, "adminCheatTitle")}
                    </h3>
                    <div className="rounded-xl px-2 py-2.5 text-center"
                      style={dDetails.cheatAttempts > 0
                        ? { background: "var(--bad-soft)" }
                        : { background: "var(--surface-2)" }}>
                      <p className="font-display text-base font-bold" style={dDetails.cheatAttempts > 0 ? { color: "var(--bad)" } : undefined}>
                        {nf.format(dDetails.cheatAttempts)}
                      </p>
                      <p className="text-[11px] text-dim">{t(lang, "adminCheatTotal")}</p>
                    </div>
                    {dDetails.cheatEvents.length > 0 ? (
                      <>
                        <h4 className="mb-1.5 mt-3 text-sm font-bold text-dim">{t(lang, "adminCheatRecent")}</h4>
                        <div className="flex flex-col gap-1.5">
                          {dDetails.cheatEvents.map((e, i) => (
                            <div key={`${e.createdAt}-${i}`} className="flex items-center justify-between gap-3 rounded-xl bg-bg px-3 py-2">
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-bold text-ink">
                                  {subjectName(e.subject, lang)} · {gradeName(e.grade, lang)}
                                </span>
                                <span className="block truncate text-xs text-dim">
                                  {e.examKind === "interactive" ? t(lang, "cheatExamInteractive") : t(lang, "cheatExamStandard")}
                                  {" · "}
                                  {e.kind === "tab_switch" ? t(lang, "cheatKindTab") : t(lang, "cheatKindBlur")}
                                </span>
                              </span>
                              <span className="shrink-0 text-xs font-bold text-dim">
                                {new Intl.DateTimeFormat(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(e.createdAt))}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="py-2 text-center text-sm text-dim">{t(lang, "adminCheatNone")}</p>
                    )}
                  </section>

                  {/* ---- points / level / rank control ---- */}
                  <section aria-label={t(lang, "adminPointsControl")}>
                    <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                      <Star className="h-5 w-5 text-accent" /> {t(lang, "adminPointsControl")}
                    </h3>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-surface2 px-2 py-2.5">
                        <p className="font-display text-base font-bold">{nf.format(dDetails.gamePoints)}</p>
                        <p className="text-[11px] text-dim">{t(lang, "adminCurrentPoints")}</p>
                      </div>
                      <div className="rounded-xl bg-surface2 px-2 py-2.5">
                        <p className="font-display text-base font-bold">{nf.format(dDetails.level)}</p>
                        <p className="text-[11px] text-dim">
                          {t(lang, "adminCurrentLevel")}
                          {dDetails.levelOverride != null && (
                            <span className="ms-1 rounded-full bg-goldsoft px-1.5 py-0.5 font-bold" style={{ color: "var(--gold)" }}>
                              {t(lang, "adminManualBadge")}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl bg-surface2 px-2 py-2.5">
                        <p className="flex items-center justify-center py-0.5">
                          <RankBadge tier={dDetails.rank.tier} lang={lang} />
                        </p>
                        <p className="text-[11px] text-dim">
                          {t(lang, "adminCurrentRank")} · {nf.format(dDetails.rank.points)}
                          {dDetails.rankOverride != null && (
                            <span className="ms-1 rounded-full bg-goldsoft px-1.5 py-0.5 font-bold" style={{ color: "var(--gold)" }}>
                              {t(lang, "adminManualBadge")}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-dim">{t(lang, "adminPointsNote")}</p>
                    <label htmlFor="admin-adjust-amount" className="sr-only">{t(lang, "adminAmountPh")}</label>
                    <input {...FIELDS.adminAdjustPoints.amount} id="admin-adjust-amount" value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      placeholder={t(lang, "adminAmountPh")} inputMode="numeric"
                      className="mt-2 min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-ink outline-none focus:border-accent" />
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={adjustM.isPending}
                        onClick={() => runAdjust("add", 1)}
                        className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                        style={{ background: "var(--good)" }}>
                        {adjustM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        {t(lang, "adminGrant")}
                      </button>
                      <button type="button" disabled={adjustM.isPending}
                        onClick={() => runAdjust("add", -1)}
                        className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl border-2 px-3 text-sm font-bold transition active:scale-95 disabled:opacity-50"
                        style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
                        <X className="h-4 w-4" /> {t(lang, "adminDeduct")}
                      </button>
                      <button type="button" disabled={adjustM.isPending}
                        onClick={() => runAdjust("set", 1)}
                        className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-accent px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50">
                        {t(lang, "adminSetExact")}
                      </button>
                    </div>
                    {adjustMsg && (
                      <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold" role="status"
                        style={adjustMsg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                        {adjustMsg.text}
                      </p>
                    )}
                    {/* ---- remove all points (reset to zero) ---- */}
                    {resetPtsConfirm ? (
                      <div className="pop-in mt-2 rounded-xl p-3" style={{ background: "var(--bad-soft)" }}>
                        <p className="text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "adminResetPointsQ")}</p>
                        <div className="mt-2 flex gap-2">
                          <button type="button" disabled={adjustM.isPending}
                            onClick={runResetPoints}
                            className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50"
                            style={{ background: "var(--bad)" }}>
                            {adjustM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            {t(lang, "adminResetPointsConfirm")}
                          </button>
                          <button type="button"
                            onClick={() => setResetPtsConfirm(false)}
                            className="min-h-11 shrink-0 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink transition active:scale-95">
                            {t(lang, "cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" disabled={adjustM.isPending || dDetails.gamePoints === 0}
                        onClick={() => setResetPtsConfirm(true)}
                        className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border-2 px-3 text-sm font-bold transition active:scale-95 disabled:opacity-50"
                        style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
                        <Trash2 className="h-4 w-4" /> {t(lang, "adminResetPoints")}
                      </button>
                    )}

                    {/* ---- direct level / rank set (no points) ---- */}
                    <div className="mt-4 border-t border-line pt-3">
                      <h4 className="font-display text-sm font-bold">{t(lang, "adminDirectTitle")}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "adminDirectNote")}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="admin-direct-level" className="mb-1 block text-xs font-bold text-dim">
                            {t(lang, "adminDirectLevel")}
                          </label>
                          <input {...FIELDS.adminSetLevelRank.level} id="admin-direct-level" type="number" value={directLevel}
                            onChange={(e) => setDirectLevel(e.target.value)}
                            placeholder={t(lang, "adminAutoOption")} inputMode="numeric"
                            className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-ink outline-none focus:border-accent" />
                        </div>
                        <div>
                          <label htmlFor="admin-direct-rank" className="mb-1 block text-xs font-bold text-dim">
                            {t(lang, "adminDirectRank")}
                          </label>
                          <select {...FIELDS.adminSetLevelRank.rankTier} id="admin-direct-rank" value={directRank}
                            onChange={(e) => setDirectRank(e.target.value)}
                            className="min-h-12 w-full rounded-xl border border-line bg-bg px-3 text-base font-bold text-ink outline-none focus:border-accent">
                            <option value="">{t(lang, "adminAutoOption")}</option>
                            <option value="bronze">{t(lang, "rankBronze")}</option>
                            <option value="silver">{t(lang, "rankSilver")}</option>
                            <option value="gold">{t(lang, "rankGold")}</option>
                            <option value="diamond">{t(lang, "rankDiamond")}</option>
                            <option value="global">{t(lang, "rankGlobal")}</option>
                            <option value="legendary">{t(lang, "rankLegendary")}</option>
                            <option value="super">{t(lang, "rankSuper")}</option>
                          </select>
                        </div>
                      </div>
                      <button type="button" disabled={directM.isPending}
                        onClick={runDirect}
                        className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-accent px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50">
                        {directM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        {t(lang, "adminDirectSave")}
                      </button>
                      {directMsg && (
                        <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold" role="status"
                          style={directMsg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                          {directMsg.text}
                        </p>
                      )}
                      {(dLevelOverride != null || dRankOverride != null) && (
                        <button type="button" disabled={directM.isPending}
                          onClick={runClearManual}
                          className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border-2 px-3 text-sm font-bold transition active:scale-95 disabled:opacity-50"
                          style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
                          <RotateCcw className="h-4 w-4" /> {t(lang, "adminClearManual")}
                        </button>
                      )}
                    </div>
                  </section>

                  {/* ---- games / duels / certificates ---- */}
                  <section aria-label={t(lang, "adminGamePoints")}>
                    <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                      <Gamepad2 className="h-5 w-5 text-accent" /> {t(lang, "adminGamePoints")}
                    </h3>
                    <div className="flex flex-col gap-1.5">
                      <DetailFact label={t(lang, "adminGamePoints")} value={nf.format(dDetails.gamePoints)} />
                      <DetailFact label={t(lang, "adminGamesCount")} value={nf.format(dDetails.gamesPlayed)} />
                      <DetailFact label={t(lang, "adminDuelsCount")}
                        value={`${nf.format(dDetails.duelsPlayed)} · ${nf.format(dDetails.duelsWon)} ${t(lang, "adminDuelsWonCount")}`} />
                      <DetailFact label={t(lang, "adminCertsCount")} value={nf.format(dDetails.certificates)} />
                    </div>
                  </section>

                  {/* ---- account data ---- */}
                  <section aria-label={t(lang, "adminAccountData")}>
                    <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                      <UserRound className="h-5 w-5 text-accent" /> {t(lang, "adminAccountData")}
                    </h3>
                    <div className="flex flex-col gap-1.5">
                      <DetailFact label={t(lang, "adminRoleLabel")} value={roleLabel(lang, dUser.role)} />
                      <DetailFact label={dUser.identifierType === "email" ? t(lang, "adminContactEmail") : t(lang, "adminContactPhone")} value={dUser.identifier} ltr />
                      {dUser.stage && STAGES.some((s) => s.id === dUser.stage) && (
                        <DetailFact label={t(lang, "adminStageLabel")} value={stageName(dUser.stage as StageId, lang)} />
                      )}
                      {dUser.grade && (
                        <DetailFact label={t(lang, "adminGradeLabel")} value={gradeName(dUser.grade, lang)} />
                      )}
                      <DetailFact label={t(lang, "adminJoinedOn")} value={fmtDate(dUser.createdAt, lang)} />
                      <DetailFact label={t(lang, "adminStatusLabel")}
                        value={dUser.banned
                          ? `${t(lang, "adminBannedBadge")} · ${dUser.bannedAt ? fmtDate(dUser.bannedAt, lang) : ""}`
                          : t(lang, "adminStatusActive")} />
                      {dUser.banned && dUser.banReason && (
                        <DetailFact label={t(lang, "adminBan")} value={dUser.banReason} />
                      )}
                      <DetailFact label={t(lang, "adminAccountIdLabel")} value={dUser.accountId} ltr />
                      <DetailFact label={t(lang, "adminLinkCodeLabel")} value={dUser.linkCode} ltr />
                    </div>
                  </section>

                  {/* ---- latest attempts & grades ---- */}
                  {(detailsQ.data?.attempts.length ?? 0) > 0 && (
                    <section aria-label={t(lang, "adminRecentAttemptsTitle")}>
                      <h3 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
                        <ClipboardList className="h-5 w-5 text-accent" /> {t(lang, "adminRecentAttemptsTitle")}
                      </h3>
                      <div className="flex flex-col gap-2">
                        {(detailsQ.data?.attempts ?? []).map((a) => (
                          <AttemptRow key={a.id} attempt={a} lang={lang}
                            onOpen={() => { setDetailsId(null); onOpenAttempt(a.id); }} />
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ), document.body)}
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [lang, setLang] = useState<Lang>(() => (lsGet("emtehanak.lang") === "en" ? "en" : "ar"));
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = lsGet("emtehanak.theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [name, setName] = useState(() => lsGet("emtehanak.name") ?? "");
  const [nameDraft, setNameDraft] = useState(name);
  const [tab, setTab] = useState<Tab>("home");
  const [flow, setFlow] = useState<Flow>({ step: "stages" });
  const [session, setSession] = useState<Session | null>(null);
  const [resumable, setResumable] = useState<Session | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const [reviewLocal, setReviewLocal] = useState<{ title: string; grade: string; items: DetailItem[] } | null>(null);
  const [reviewAttemptId, setReviewAttemptId] = useState<number | null>(null);
  const [setupMode, setSetupMode] = useState<Mode>("exam");
  // Question style: plain multiple choice, or the mixed interactive
  // exam (ordering / matching / picture / tap-on-the-picture items
  // derived from the same bank sample).
  const [setupStyle, setSetupStyle] = useState<"mcq" | "interactive">("mcq");
  const [interactiveLaunch, setInteractiveLaunch] = useState<{
    bankId: string; stage: StageId; grade: string; subject: string;
    topic: string | null; mode: Mode; count: number; minutes: number;
  } | null>(null);
  const [labOpen, setLabOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [codingOpen, setCodingOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  // Sections hub navigation: null = the sections page; otherwise the
  // id of the open section (study / arabic / languages / physics /
  // chemmath / nature / explore / tech / compete / community), whose
  // own page lists only that section's sub-folders.
  const [featureFolder, setFeatureFolder] = useState<string | null>(null);
  // One level deeper inside every section, each of which is split
  // into small sub-folders: null = the open section's sub-folders
  // page; otherwise the id of the open sub-folder, whose own page
  // lists only its cards. Back steps back one level at a time:
  // search → sub-folder page → section page → sections page → home.
  const [featureSubfolder, setFeatureSubfolder] = useState<string | null>(null);
  // Global feature search + favourites + recently used (تنظيم المنصة,
  // 2026-12-11): one query shared by Home and the sections hub, and
  // star/recent lists persisted on this device per account (loaded
  // once the account is known, below).
  const [featureQuery, setFeatureQuery] = useState("");
  const [favIds, setFavIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  // LEGENDARY personalisation (2026-12-29): pinned tools, accent
  // colour, density, home-widget order/visibility, exam countdown
  // date, command search + floating quick menu. All on-device,
  // keyed by account where personal.
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [accent, setAccent] = useState<AccentId>(() => {
    const v = lsGet("emtehanak.accent");
    return v === "violet" || v === "blue" || v === "rose" || v === "amber" ? v : "emerald";
  });
  const [density, setDensity] = useState<Density>(() => (lsGet("emtehanak.density") === "compact" ? "compact" : "cozy"));
  const [widgetOrder, setWidgetOrder] = useState<HomeWidgetId[]>(HOME_WIDGET_DEFAULT);
  const [widgetHidden, setWidgetHidden] = useState<HomeWidgetId[]>([]);
  const [examDate, setExamDate] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [multRaceOpen, setMultRaceOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [companionStudioOpen, setCompanionStudioOpen] = useState(false);
  const [shareCardOpen, setShareCardOpen] = useState(false);
  const [setupCount, setSetupCount] = useState(20);
  const [setupMinutes, setSetupMinutes] = useState(20);
  // Exam scope: null = comprehensive (the whole subject bank); otherwise
  // the name of one topic from the bank's own topic list.
  const [setupTopic, setSetupTopic] = useState<string | null>(null);
  const [startError, setStartError] = useState(false);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  // ---- account state ----
  const [token, setToken] = useState<string | null>(() => storedToken());
  const [authOpen, setAuthOpen] = useState(false);
  const [claimedMsg, setClaimedMsg] = useState(0);
  const [profileName, setProfileName] = useState("");
  const [profileStage, setProfileStage] = useState<StageId | null>(null);
  const [profileGrade, setProfileGrade] = useState<string | null>(null);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(false);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [tournamentOpen, setTournamentOpen] = useState(false);
  const [tournamentPage, setTournamentPage] = useState<"tournament" | "season">("tournament");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [gamesLaunch, setGamesLaunch] = useState<{ duelId?: number; raceId?: number; matchId?: number; matchGame?: BoardGameKind; arcadeGame?: BoardGameKind } | null>(null);
  const [placementOpen, setPlacementOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantSeed, setAssistantSeed] = useState<AssistantSeed | null>(null);
  const [pathOpen, setPathOpen] = useState(false);
  const [nightOpen, setNightOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [mindMapOpen, setMindMapOpen] = useState(false);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [studyRoomsOpen, setStudyRoomsOpen] = useState(false);
  const [examChallengeOpen, setExamChallengeOpen] = useState(false);
  const [homeworkOpen, setHomeworkOpen] = useState(false);
  const [essayOpen, setEssayOpen] = useState(false);
  const [irabOpen, setIrabOpen] = useState(false);
  const [wordProblemOpen, setWordProblemOpen] = useState(false);
  const [handwritingOpen, setHandwritingOpen] = useState(false);
  const [photoTranslateOpen, setPhotoTranslateOpen] = useState(false);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [lawsOpen, setLawsOpen] = useState(false);
  const [chemLabOpen, setChemLabOpen] = useState(false);
  const [circuitOpen, setCircuitOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [geometryOpen, setGeometryOpen] = useState(false);
  const [escapeOpen, setEscapeOpen] = useState(false);
  const [plantOpen, setPlantOpen] = useState(false);
  const [crosswordOpen, setCrosswordOpen] = useState(false);
  const [volcanoOpen, setVolcanoOpen] = useState(false);
  const [waterCycleOpen, setWaterCycleOpen] = useState(false);
  const [buoyancyOpen, setBuoyancyOpen] = useState(false);
  const [projectileOpen, setProjectileOpen] = useState(false);
  const [magnetOpen, setMagnetOpen] = useState(false);
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [fractionsOpen, setFractionsOpen] = useState(false);
  const [starMapOpen, setStarMapOpen] = useState(false);
  const [cyberOpen, setCyberOpen] = useState(false);
  const [rhetoricOpen, setRhetoricOpen] = useState(false);
  const [poetryOpen, setPoetryOpen] = useState(false);
  const [calligraphyOpen, setCalligraphyOpen] = useState(false);
  const [primesOpen, setPrimesOpen] = useState(false);
  const [geneticsOpen, setGeneticsOpen] = useState(false);
  const [fossilsOpen, setFossilsOpen] = useState(false);
  const [oceanOpen, setOceanOpen] = useState(false);
  const [pendulumOpen, setPendulumOpen] = useState(false);
  const [greenhouseOpen, setGreenhouseOpen] = useState(false);
  const [mapsOpen, setMapsOpen] = useState(false);
  const [populationOpen, setPopulationOpen] = useState(false);
  const [frictionOpen, setFrictionOpen] = useState(false);
  const [egyptTrainOpen, setEgyptTrainOpen] = useState(false);
  const [tidesOpen, setTidesOpen] = useState(false);
  const [hamzaOpen, setHamzaOpen] = useState(false);
  const [airPressureOpen, setAirPressureOpen] = useState(false);
  const [trafficOpen, setTrafficOpen] = useState(false);
  const [rockCycleOpen, setRockCycleOpen] = useState(false);
  const [immuneOpen, setImmuneOpen] = useState(false);
  const [probabilityOpen, setProbabilityOpen] = useState(false);
  const [logicGatesOpen, setLogicGatesOpen] = useState(false);
  const [earthLayersOpen, setEarthLayersOpen] = useState(false);
  const [forensicOpen, setForensicOpen] = useState(false);
  const [hieroglyphsOpen, setHieroglyphsOpen] = useState(false);
  const [internetOpen, setInternetOpen] = useState(false);
  const [naturalSelectionOpen, setNaturalSelectionOpen] = useState(false);
  const [osmosisOpen, setOsmosisOpen] = useState(false);
  const [beeColonyOpen, setBeeColonyOpen] = useState(false);
  const [cryptographyOpen, setCryptographyOpen] = useState(false);
  const [desalinationOpen, setDesalinationOpen] = useState(false);
  const [soilOpen, setSoilOpen] = useState(false);
  const [votingOpen, setVotingOpen] = useState(false);
  const [languagesOpen, setLanguagesOpen] = useState(false);
  const [videosOpen, setVideosOpen] = useState(false);
  const [languagesView, setLanguagesView] = useState<"home" | "mixed">("home");
  const [soundLabOpen, setSoundLabOpen] = useState(false);
  const [energyCityOpen, setEnergyCityOpen] = useState(false);
  const [opticsOpen, setOpticsOpen] = useState(false);
  const [funcGraphOpen, setFuncGraphOpen] = useState(false);
  const [seasonsOpen, setSeasonsOpen] = useState(false);
  const [moonPhasesOpen, setMoonPhasesOpen] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [homeDesignOpen, setHomeDesignOpen] = useState(false);
  const [stockMarketOpen, setStockMarketOpen] = useState(false);
  const [podcastOpen, setPodcastOpen] = useState(false);
  const [restaurantOpen, setRestaurantOpen] = useState(false);
  const [perfumeOpen, setPerfumeOpen] = useState(false);
  const [shortFilmOpen, setShortFilmOpen] = useState(false);
  const [footballOpen, setFootballOpen] = useState(false);
  const [musicStudioOpen, setMusicStudioOpen] = useState(false);
  const [gameMakerOpen, setGameMakerOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [photographyOpen, setPhotographyOpen] = useState(false);
  const [fashionOpen, setFashionOpen] = useState(false);
  const [reserveOpen, setReserveOpen] = useState(false);
  const [marsOpen, setMarsOpen] = useState(false);
  const [pyramidOpen, setPyramidOpen] = useState(false);
  const [islandOpen, setIslandOpen] = useState(false);
  const [epidemicOpen, setEpidemicOpen] = useState(false);
  const [dubbingOpen, setDubbingOpen] = useState(false);
  const [raceCarOpen, setRaceCarOpen] = useState(false);
  const [fantasyOpen, setFantasyOpen] = useState(false);
  const [cairoMetroOpen, setCairoMetroOpen] = useState(false);
  const [restorationOpen, setRestorationOpen] = useState(false);
  const [atcOpen, setAtcOpen] = useState(false);
  const [robotRaceOpen, setRobotRaceOpen] = useState(false);
  const [redSeaOpen, setRedSeaOpen] = useState(false);
  const [amusementOpen, setAmusementOpen] = useState(false);
  const [antarcticOpen, setAntarcticOpen] = useState(false);
  const [animationOpen, setAnimationOpen] = useState(false);
  const [suezOpen, setSuezOpen] = useState(false);
  const [damOpen, setDamOpen] = useState(false);
  const [weatherBalloonOpen, setWeatherBalloonOpen] = useState(false);
  const [glassOpen, setGlassOpen] = useState(false);
  const [fishFarmOpen, setFishFarmOpen] = useState(false);
  const [hotAirOpen, setHotAirOpen] = useState(false);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [cellOpen, setCellOpen] = useState(false);
  const [computerOpen, setComputerOpen] = useState(false);
  const [heartPulseOpen, setHeartPulseOpen] = useState(false);
  const [engineeringCityOpen, setEngineeringCityOpen] = useState(false);
  const [robotLabOpen, setRobotLabOpen] = useState(false);
  const [flightOpen, setFlightOpen] = useState(false);
  const [kitchenChemOpen, setKitchenChemOpen] = useState(false);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [treasureOpen, setTreasureOpen] = useState(false);
  const [nileOpen, setNileOpen] = useState(false);
  const [museumOpen, setMuseumOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [logicPuzzlesOpen, setLogicPuzzlesOpen] = useState(false);
  const [storyWorkshopOpen, setStoryWorkshopOpen] = useState(false);
  const [colorMixOpen, setColorMixOpen] = useState(false);
  const [speedReadOpen, setSpeedReadOpen] = useState(false);
  const [signLangOpen, setSignLangOpen] = useState(false);
  const [sentenceBuilderOpen, setSentenceBuilderOpen] = useState(false);
  const [countryGuessOpen, setCountryGuessOpen] = useState(false);
  const [wordBuildOpen, setWordBuildOpen] = useState(false);
  const [chessPuzzlesOpen, setChessPuzzlesOpen] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [voiceSearchOpen, setVoiceSearchOpen] = useState(false);
  const [oralExamOpen, setOralExamOpen] = useState(false);
  const [enChatOpen, setEnChatOpen] = useState(false);
  const [smartNotesOpen, setSmartNotesOpen] = useState(false);
  const [recitationOpen, setRecitationOpen] = useState(false);
  const [dialogueOpen, setDialogueOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [announcementsOpen, setAnnouncementsOpen] = useState(false);
  const [achievementOpen, setAchievementOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [legendaryOpen, setLegendaryOpen] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advancedQuery, setAdvancedQuery] = useState("");
  const [advancedGroup, setAdvancedGroup] = useState<string | null>(null);
  const [topicQuery, setTopicQuery] = useState("");
  const [progressView, setProgressView] = useState<"overview" | "games" | "certs" | "history">("overview");
  const tokenRef = useRef<string | null>(token);
  tokenRef.current = token;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const appliedSettingsRef = useRef(false);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;
  // Anti-cheat episodes recorded during the current standard-exam
  // sitting (reported to the server live; the count also lands on the
  // result screen). Reset whenever a fresh sitting starts.
  const cheatCountRef = useRef(0);

  const nf = useMemo(() => numFmt(lang), [lang]);
  // Full-screen views replace the whole page; without this the browser
  // keeps the home scroll offset and the new screen opens mid-page
  // (its header off-screen). Reset to the top whenever one opens.
  const anyFullScreen = advancedOpen || legendaryOpen !== null || labOpen || exploreOpen || codingOpen || featuresOpen || speedOpen || multRaceOpen || cityOpen
    || companionStudioOpen || shareCardOpen || gamesOpen || socialOpen || questsOpen
    || tournamentOpen || notificationsOpen || placementOpen || assistantOpen
    || pathOpen || nightOpen || summaryOpen || mindMapOpen || storiesOpen || studyRoomsOpen || examChallengeOpen || homeworkOpen || essayOpen || irabOpen || wordProblemOpen || handwritingOpen || photoTranslateOpen || tripsOpen || termsOpen || lawsOpen || chemLabOpen || circuitOpen || timelineOpen || geometryOpen || escapeOpen || plantOpen || crosswordOpen || volcanoOpen || waterCycleOpen || buoyancyOpen || projectileOpen || magnetOpen || bridgeOpen || photoOpen || fractionsOpen || starMapOpen || cyberOpen || rhetoricOpen || poetryOpen || calligraphyOpen || primesOpen || geneticsOpen || fossilsOpen || oceanOpen || pendulumOpen || greenhouseOpen || mapsOpen || populationOpen || frictionOpen || egyptTrainOpen || tidesOpen || hamzaOpen || airPressureOpen || trafficOpen || rockCycleOpen || immuneOpen || probabilityOpen || logicGatesOpen || earthLayersOpen || forensicOpen || hieroglyphsOpen || internetOpen || naturalSelectionOpen || osmosisOpen || soundLabOpen || opticsOpen || funcGraphOpen || seasonsOpen || moonPhasesOpen || marketOpen || budgetOpen || homeDesignOpen || stockMarketOpen || measureOpen || cellOpen || computerOpen || heartPulseOpen || engineeringCityOpen || robotLabOpen || flightOpen || kitchenChemOpen || spaceOpen || treasureOpen || nileOpen || museumOpen || weatherOpen || logicPuzzlesOpen || storyWorkshopOpen || colorMixOpen || speedReadOpen || signLangOpen || sentenceBuilderOpen || countryGuessOpen || wordBuildOpen || chessPuzzlesOpen || atlasOpen || communityOpen || achievementOpen || voiceSearchOpen || oralExamOpen || enChatOpen || smartNotesOpen || recitationOpen || dialogueOpen || announcementsOpen || reportOpen || footballOpen || musicStudioOpen || gameMakerOpen || emergencyOpen || photographyOpen || fashionOpen || reserveOpen || marsOpen || pyramidOpen || islandOpen || epidemicOpen || dubbingOpen || raceCarOpen || fantasyOpen || cairoMetroOpen || restorationOpen || atcOpen || robotRaceOpen || redSeaOpen || amusementOpen || antarcticOpen || animationOpen || suezOpen || damOpen || weatherBalloonOpen || glassOpen || fishFarmOpen || hotAirOpen || podcastOpen || restaurantOpen || perfumeOpen || shortFilmOpen || languagesOpen || videosOpen;
  useEffect(() => {
    if (!anyFullScreen) return;
    // The page scrolls inside the fixed [data-generated-space-root]
    // container (overflow:auto), not the window — reset that scroller.
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, [anyFullScreen]);
  // Opening a features folder swaps the hub page in place (anyFullScreen
  // stays true), so reset the scroll explicitly on every folder change.
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, [tab]);
  useEffect(() => {
    if (!featuresOpen) return;
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, [featuresOpen, featureFolder, featureSubfolder]);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  // ---- preferences: apply + persist ----
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    lsSet("emtehanak.theme", theme);
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    lsSet("emtehanak.accent", accent);
  }, [accent]);
  useEffect(() => {
    document.documentElement.dataset.density = density;
    lsSet("emtehanak.density", density);
  }, [density]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdQuery("");
        setCommandOpen(true);
      }
      if (e.key === "Escape") { setCommandOpen(false); setQuickOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    lsSet("emtehanak.lang", lang);
  }, [lang]);

  const saveSettingsM = useMutation({
    mutationFn: async (values: Record<string, string>) => await api.saveSettings({ values }),
  });
  const persist = (values: Record<string, string>) => saveSettingsM.mutate(values);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    persist({ theme: next });
  };

  const settingsQ = useQuery({ queryKey: ["settings"], queryFn: () => api.getSettings({}) });
  useEffect(() => {
    if (!settingsQ.data || appliedSettingsRef.current) return;
    appliedSettingsRef.current = true;
    const v = settingsQ.data.values;
    if (v.theme === "dark" || v.theme === "light") setTheme(v.theme);
    if (v.lang === "ar" || v.lang === "en") setLang(v.lang);
    if (typeof v.name === "string" && v.name) {
      setName(v.name);
      setNameDraft(v.name);
      lsSet("emtehanak.name", v.name);
    }
  }, [settingsQ.data]);

  // ---- account session ----
  const meQ = useQuery({
    queryKey: ["me", token],
    queryFn: () => api.getMe({ token: token ?? undefined }),
    enabled: token !== null,
    // Live refresh (owner's request, 2026-12-02): rank and profile data
    // re-check themselves every 15s, so server-awarded changes (an
    // admin grant, a tournament crown, a community best-answer pin)
    // appear on their own — no page refresh needed.
    refetchInterval: 15000,
  });
  const user: MeUser | null = token ? (meQ.data?.user ?? null) : null;
  const myRank = token ? (meQ.data?.rank ?? null) : null;
  const userId = user?.id ?? 0;

  // Favourites / recently used live on this device, keyed by account
  // so two students sharing a phone never see each other's lists.
  useEffect(() => {
    const load = (key: string): string[] => {
      try {
        const v: unknown = JSON.parse(lsGet(key) ?? "[]");
        return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
      } catch { return []; }
    };
    setFavIds(load(`emtehanak.fav.${userId || "guest"}`));
    setRecentIds(load(`emtehanak.recent.${userId || "guest"}`));
    setPinnedIds(load(`emtehanak.pinned.${userId || "guest"}`));
    const savedOrder = load(`emtehanak.widgets.${userId || "guest"}`)
      .filter((x): x is HomeWidgetId => (HOME_WIDGET_DEFAULT as string[]).includes(x));
    setWidgetOrder([...savedOrder, ...HOME_WIDGET_DEFAULT.filter((w) => !savedOrder.includes(w))]);
    setWidgetHidden(load(`emtehanak.widgetsHidden.${userId || "guest"}`)
      .filter((x): x is HomeWidgetId => (HOME_WIDGET_DEFAULT as string[]).includes(x)));
    setExamDate(lsGet(`emtehanak.examDate.${userId || "guest"}`) ?? "");
  }, [userId]);

  /** Opens the AI assistant pre-loaded with one reviewed question. */
  const askAssistantAbout = (item: DetailItem, subject?: string) => {
    setAssistantSeed({
      question: item.q,
      why: item.why,
      answerText: item.options[item.answer] ?? "",
      subject,
    });
    setAssistantOpen(true);
  };

  useEffect(() => {
    // Expired/invalid stored token: drop it and fall back to guest mode.
    if (token && meQ.data && !meQ.data.user) {
      clearStoredToken();
      setToken(null);
    }
  }, [token, meQ.data]);

  useEffect(() => {
    // Restore watchdog: the "restoring your session…" splash may never
    // spin forever. If getMe has not answered within 35s (the static
    // Pages backend caps its own restore at 30s; this is the last-resort
    // net for any backend), drop the stored token so the sign-in form
    // appears instead of an endless spinner.
    if (!token || !meQ.isPending) return;
    const id = setTimeout(() => {
      clearStoredToken();
      setToken(null);
    }, 35000);
    return () => clearTimeout(id);
  }, [token, meQ.isPending]);

  useEffect(() => {
    // The admin tab exists only for admin accounts: if the session ends or
    // the role changes while it is open, fall back to Home instead of
    // showing an empty screen.
    if (tab === "admin" && user?.role !== "admin") setTab("home");
  }, [tab, user?.role]);

  useEffect(() => {
    if (!user) return;
    // Migrate a token stored by an older build (sessionStorage when
    // "remember me" was off) into localStorage, so this session also
    // survives closing and reopening the platform.
    if (token) storeToken(token, true);
    setName(user.name);
    setNameDraft(user.name);
    lsSet("emtehanak.name", user.name);
    setProfileName(user.name);
    setProfileStage((user.stage as StageId | null) ?? null);
    setProfileGrade(user.grade ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const openProfileEdit = () => {
    if (!user) return;
    setProfileName(user.name);
    setProfileStage((user.stage as StageId | null) ?? null);
    setProfileGrade(user.grade ?? null);
    setProfileMsg(null);
    setAvatarMsg(null);
    setCurPw("");
    setNewPw("");
    setConfirmPw("");
    setPwMsg(null);
    setProfileEditOpen(true);
  };

  // ---- profile picture (صورة الحساب) ----
  type AvatarChoice = "owl" | "fox" | "panda" | "lion" | "cat" | "rabbit" | "penguin" | "koala" | "custom" | null;
  const setAvatarM = useMutation({
    mutationFn: async (preset: AvatarChoice) => await api.updateAvatar({ token: tokenRef.current ?? "", preset }),
    onSuccess: (res) => {
      if (res.ok) {
        setAvatarMsg(t(lang, "avatarSaved"));
        void queryClient.invalidateQueries({ queryKey: ["me"] });
        void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      } else {
        setAvatarMsg(t(lang, "avatarErrImage"));
      }
    },
    onError: () => setAvatarMsg(t(lang, "avatarErrImage")),
  });

  const uploadAvatarM = useMutation({
    mutationFn: async (dataBase64: string) =>
      await api.uploadAvatarPhoto({ token: tokenRef.current ?? "", mimeType: "image/jpeg" as const, dataBase64 }),
    onSuccess: (res) => {
      if (res.ok) {
        setAvatarMsg(t(lang, "avatarSaved"));
        void queryClient.invalidateQueries({ queryKey: ["me"] });
        void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      } else if (res.error === "storage_full") {
        setAvatarMsg(t(lang, "avatarErrStorage"));
      } else {
        setAvatarMsg(t(lang, "avatarErrImage"));
      }
    },
    onError: () => setAvatarMsg(t(lang, "avatarErrImage")),
  });

  // Gallery pick → prepared by avatarImage.ts (bitmap decode with
  // EXIF orientation, HEIC conversion when the photo needs it, and a
  // size-capped 512px JPEG re-encode), so large photos and
  // HEIC/WebP/PNG picks upload reliably in both editions; the
  // server/static backend validates the bytes before storing them.
  const [avatarPreparing, setAvatarPreparing] = useState(false);
  const onAvatarFile = (file: File | undefined) => {
    if (!file || avatarPreparing) return;
    setAvatarMsg(null);
    setAvatarPreparing(true);
    void fileToAvatarJpegBase64(file)
      .then((base64) => {
        uploadAvatarM.mutate(base64);
      })
      .catch(() => {
        setAvatarMsg(t(lang, "avatarErrImage"));
      })
      .finally(() => {
        setAvatarPreparing(false);
      });
  };

  // While the edit-profile modal is open: lock page scroll and close on Escape.
  useEffect(() => {
    if (!profileEditOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileEditOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [profileEditOpen]);

  // ---- usage-time tracking (لوحة الشرف: ساعات الاستخدام) ----
  // While the platform is open and visible, accumulate visible seconds and
  // report one minute at a time to `recordUsage`. Guest minutes are stored
  // un-owned and claimed by the first account that signs in on this device.
  useEffect(() => {
    let visibleSeconds = 0;
    const iv = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      visibleSeconds += 30;
      if (visibleSeconds >= 60) {
        visibleSeconds = 0;
        void api
          .recordUsage({ token: tokenRef.current ?? undefined, localDate: localToday(), minutes: 1 })
          .then(() => {
            void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
          })
          .catch(() => {
            // Usage tracking is best effort; a failed ping just loses that minute.
          });
      }
    }, 30000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthDone = (newToken: string, newUser: MeUser, claimed: number, remember: boolean) => {
    storeToken(newToken, remember);
    setToken(newToken);
    setAuthOpen(false);
    setName(newUser.name);
    setNameDraft(newUser.name);
    lsSet("emtehanak.name", newUser.name);
    if (claimed > 0) setClaimedMsg(claimed);
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["attempts"] });
  };

  const logoutM = useMutation({
    mutationFn: async () => await api.logout({ token: tokenRef.current ?? undefined }),
    onSettled: () => {
      clearStoredToken();
      setToken(null);
      setProfileEditOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["attempts"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const updateProfileM = useMutation({
    mutationFn: async () => await api.updateProfile({
      token: tokenRef.current ?? "",
      name: profileName.trim(),
      stage: profileStage,
      grade: profileGrade,
    }),
    onSuccess: (res) => {
      if (res.ok && res.user) {
        setProfileMsg(t(lang, "profileSaved"));
        setName(res.user.name);
        setNameDraft(res.user.name);
        lsSet("emtehanak.name", res.user.name);
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      } else {
        setProfileMsg(authErrText(lang, res.error));
      }
    },
    onError: () => setProfileMsg(t(lang, "authErrGeneric")),
  });

  const changePwM = useMutation({
    mutationFn: async () => await api.changePassword({
      token: tokenRef.current ?? "",
      currentPassword: curPw,
      newPassword: newPw,
    }),
    onSuccess: (res) => {
      if (res.ok) {
        setPwMsg({ ok: true, text: t(lang, "passwordChanged") });
        setCurPw("");
        setNewPw("");
        setConfirmPw("");
      } else {
        setPwMsg({ ok: false, text: authErrText(lang, res.error) });
      }
    },
    onError: () => setPwMsg({ ok: false, text: t(lang, "authErrGeneric") }),
  });

  const submitChangePassword = () => {
    if (passwordIsWeakClient(newPw)) {
      setPwMsg({ ok: false, text: t(lang, "authErrWeakPassword") });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ ok: false, text: t(lang, "passwordMismatch") });
      return;
    }
    changePwM.mutate();
  };

  const attemptsQ = useQuery({
    queryKey: ["attempts", { limit: 30, userId }],
    queryFn: () => api.listAttempts({ limit: 30, token: token ?? undefined }),
  });
  const stats = attemptsQ.data?.stats;
  const attempts = attemptsQ.data?.attempts ?? [];

  const gameStatsQ = useQuery({
    queryKey: ["gameStats", token, localToday()],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today: localToday() }),
    // Live refresh (owner's request, 2026-12-02): points, streak and
    // the level they drive re-check every 15s, so newly earned points
    // show up everywhere at once without refreshing the page. The
    // games hub shares this exact query key, so it stays live too.
    refetchInterval: 15000,
  });
  const gameStats = gameStatsQ.data;

  // Notification bell badge: the unread count, re-checked every 30s so
  // a friend challenge or tournament pairing shows up without a page
  // refresh. Shares its data with the notification center itself.
  const notifBadgeQ = useQuery({
    queryKey: ["notifBadge", token, localToday()],
    queryFn: () => api.getNotifications({ token: token ?? "", today: localToday() }),
    enabled: Boolean(token && user),
    refetchInterval: 30000,
  });
  const notifUnread = notifBadgeQ.data?.unread ?? 0;

  // Official announcements & contests targeting this account (home
  // preview: the newest two, with the full list one tap away).
  const announcementsQ = useQuery({
    queryKey: ["announcements", token],
    queryFn: () => api.getAnnouncements({ token: token ?? "" }),
    enabled: Boolean(token && user),
  });
  const homeAnnouncements = announcementsQ.data?.items ?? [];

  // Placement state for the home banner. The banner itself is ALWAYS
  // visible on Home (and a button always sits in Settings) so the test
  // can be found whatever the account type is; this state only picks
  // which wording the banner shows — "start" until every subject of the
  // student's grade has a result, then a "done — retake any time" one.
  // (It used to render only for students with a grade set who had not
  // finished yet, which made the feature invisible to everyone else.)
  const placementQ = useQuery({
    queryKey: ["placement", token],
    queryFn: () => api.getPlacement({ token: token ?? "" }),
    enabled: Boolean(token && user),
  });
  const placementSubjects = user?.grade ? GRADE_SUBJECTS[user.grade] ?? [] : [];
  const placementDoneCount = placementQ.data?.results.filter((r) => r.grade === user?.grade).length ?? 0;
  const placementAllDone = Boolean(
    user?.grade && placementSubjects.length > 0 && placementQ.data && placementDoneCount >= placementSubjects.length,
  );

  const attemptQ = useQuery({
    queryKey: ["attempt", reviewAttemptId, userId],
    queryFn: () => api.getAttempt({ id: reviewAttemptId ?? 0, token: token ?? undefined }),
    enabled: reviewAttemptId !== null,
  });

  // ---- exam topics (موضوعات المادة) ----
  const setupBankId = flow.step === "setup" ? `${flow.grade}-${flow.subject}` : null;
  const topicsQ = useQuery({
    queryKey: ["bankTopics", setupBankId],
    queryFn: () => api.getBankTopics({ bankId: setupBankId ?? "" }),
    enabled: setupBankId !== null,
  });
  const bankTopics = topicsQ.data?.topics ?? [];
  // Switching subject resets the scope back to comprehensive — unless a
  // deep link into this exact bank (learning-path stage, placement focus
  // topic, voice-search lesson) named a topic for it: that topic travels
  // as a one-shot intent the reset applies instead of clearing, because
  // the deep link sets the topic and the new bank in the same batch and
  // a plain reset would wipe the topic before the student lands.
  const setupTopicIntentRef = useRef<{ bankId: string; topic: string | null } | null>(null);
  useEffect(() => {
    const intent = setupTopicIntentRef.current;
    setupTopicIntentRef.current = null;
    setSetupTopic(intent && intent.bankId === setupBankId ? intent.topic : null);
  }, [setupBankId]);
  // Shared landing for every "take me to this lesson/subject" entry
  // point: opens the exams tab on the bank's setup with the topic (or
  // the comprehensive scope, when null) preselected.
  const goToSetup = (bankId: string, topic: string | null) => {
    const [g = "", ...rest] = bankId.split("-");
    const stage = (["prim", "prep", "sec"] as StageId[]).find((s) => g.startsWith(s)) ?? "prim";
    setupTopicIntentRef.current = { bankId, topic };
    setResult(null);
    setSetupTopic(topic);
    setFlow({ step: "setup", stage, grade: g, subject: rest.join("-") });
    setTab("exams");
  };

  // ---- exam lifecycle ----
  const saveSession = (s: Session | null) => {
    if (!s) { lsDel(SESSION_KEY); return; }
    const remainingSec = s.deadline ? Math.max(0, Math.round((s.deadline - Date.now()) / 1000)) : null;
    lsSet(SESSION_KEY, JSON.stringify({ ...s, remainingSec }));
  };

  useEffect(() => {
    const raw = lsGet(SESSION_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Session & { remainingSec?: number | null };
      if (Array.isArray(parsed.questions) && parsed.questions.length > 0 && Array.isArray(parsed.answers)) {
        setResumable(parsed);
      }
    } catch { /* corrupted saved session: ignore */ }
  }, []);

  const pendingStartRef = useRef<{ stage: StageId; grade: string; subject: string; topic: string | null; mode: Mode; minutes: number; seed: number } | null>(null);
  const startExamM = useMutation({
    mutationFn: async (args: { bankId: string; count: number; seed: number; topic?: string }) =>
      await api.startExam({ ...args, token: tokenRef.current ?? undefined }),
    onSuccess: (data) => {
      const p = pendingStartRef.current;
      if (!p) return;
      const timeLimitSec = p.minutes * 60;
      const s: Session = {
        bankId: data.bankId,
        stage: p.stage,
        grade: p.grade,
        subject: p.subject,
        topic: p.topic,
        mode: p.mode,
        seed: p.seed,
        questions: data.questions,
        answers: data.questions.map(() => null),
        idx: 0,
        startedAt: Date.now(),
        deadline: timeLimitSec > 0 ? Date.now() + timeLimitSec * 1000 : null,
        timeLimitSec,
      };
      cheatCountRef.current = 0;
      setSession(s);
      saveSession(s);
      setResumable(null);
      setResult(null);
    },
    onError: () => setStartError(true),
  });

  // Whether the just-finished exam is still syncing to the shared
  // record (the one the admin panel reads) — shown on the result
  // screen instead of the sync state being swallowed.
  const [resultSyncPending, setResultSyncPending] = useState(false);
  const recordAttemptM = useMutation({
    mutationFn: async (args: Parameters<typeof api.recordAttempt>[0]) => await api.recordAttempt(args),
    onSuccess: (data) => {
      setResultSyncPending(data.synced === false);
      void queryClient.invalidateQueries({ queryKey: ["attempts"] });
    },
    onError: () => setResultSyncPending(true),
  });

  // Anti-cheat reporting: fire-and-forget — the event matters server-side
  // (the admin panel reads it), and a failed report must never interrupt
  // or annotate the running exam, so errors are swallowed on purpose.
  const reportCheatM = useMutation({
    mutationFn: async (args: Parameters<typeof api.reportCheatAttempt>[0]) => await api.reportCheatAttempt(args),
    onError: () => { /* best effort: the exam continues regardless */ },
  });

  const finishExam = (timedOut: boolean) => {
    const s = sessionRef.current;
    if (!s) return;
    const detail: DetailItem[] = s.questions.map((q, i) => ({ ...q, chosen: s.answers[i] ?? null }));
    const correct = detail.filter((d) => d.chosen === d.answer).length;
    const durationSec = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000));
    setResultSyncPending(false);
    recordAttemptM.mutate({
      token: tokenRef.current ?? undefined,
      bankId: s.bankId,
      stage: s.stage,
      grade: s.grade,
      subject: s.subject,
      topic: s.topic ?? null,
      mode: s.mode,
      total: s.questions.length,
      correct,
      durationSec,
      timeLimitSec: s.timeLimitSec > 0 ? s.timeLimitSec : null,
      detail,
    });
    setResult({
      bankId: s.bankId, stage: s.stage, grade: s.grade, subject: s.subject, topic: s.topic ?? null, mode: s.mode,
      detail, correct, durationSec, timedOut, cheatCount: cheatCountRef.current,
    });
    setSession(null);
    saveSession(null);
    setResumable(null);
  };

  const quitExam = () => {
    setSession(null);
    saveSession(null);
    setResumable(null);
    setTab("exams");
  };

  const updateSession = (patch: Partial<Session>) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      saveSession(next);
      return next;
    });
  };

  const beginStart = () => {
    if (flow.step !== "setup") return;
    setStartError(false);
    if (setupStyle === "interactive") {
      setInteractiveLaunch({
        bankId: `${flow.grade}-${flow.subject}`,
        stage: flow.stage, grade: flow.grade, subject: flow.subject,
        topic: setupTopic, mode: setupMode, count: setupCount, minutes: setupMinutes,
      });
      return;
    }
    const seed = Math.floor(Math.random() * 2_000_000_000);
    pendingStartRef.current = {
      stage: flow.stage, grade: flow.grade, subject: flow.subject,
      topic: setupTopic,
      mode: setupMode, minutes: setupMinutes, seed,
    };
    startExamM.mutate({
      bankId: `${flow.grade}-${flow.subject}`,
      count: setupCount,
      seed,
      topic: setupTopic ?? undefined,
    });
  };

  const resumeSaved = () => {
    if (!resumable) return;
    const stored = resumable as Session & { remainingSec?: number | null };
    const s: Session = {
      ...resumable,
      // Sessions saved before topics existed carry no topic field.
      topic: resumable.topic ?? null,
      // Sessions saved before seeds were stored carry no seed: -1 keeps
      // the read-aloud button hidden rather than voicing a wrong guess.
      seed: typeof resumable.seed === "number" ? resumable.seed : -1,
      deadline: stored.remainingSec ? Date.now() + stored.remainingSec * 1000 : null,
    };
    // A resumed sitting starts a fresh anti-cheat count for its result
    // screen; episodes from the earlier sitting were already reported.
    cheatCountRef.current = 0;
    setSession(s);
    setResumable(null);
    setResult(null);
  };

  // ---- data management ----
  const deleteAttemptM = useMutation({
    mutationFn: async (id: number) => await api.deleteAttempt({ id, token: tokenRef.current ?? undefined }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["attempts"] }); },
  });
  const clearM = useMutation({
    mutationFn: async () => await api.clearProgress({ token: tokenRef.current ?? undefined }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["attempts"] }); },
  });
  const exportM = useMutation({
    mutationFn: async () => await api.exportProgress({ token: tokenRef.current ?? undefined }),
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "emtehanak-progress.json";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    },
  });
  type ImportPayload = ApiRequest<typeof api, "importProgress">["payload"];
  const importM = useMutation({
    mutationFn: async (payload: ImportPayload) => await api.importProgress({ payload, token: tokenRef.current ?? undefined }),
    onSuccess: (data) => {
      setImportMsg({ ok: true, text: t(lang, "importDone", { n: data.imported }) });
      void queryClient.invalidateQueries({ queryKey: ["attempts"] });
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      appliedSettingsRef.current = false;
    },
    onError: () => setImportMsg({ ok: false, text: t(lang, "importError") }),
  });

  const onImportFile = (file: File) => {
    setImportMsg(null);
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as ImportPayload & { attempts?: unknown[]; settings?: unknown };
        if (typeof parsed !== "object" || parsed === null || (!parsed.attempts && !parsed.settings)) {
          setImportMsg({ ok: false, text: t(lang, "importError") });
          return;
        }
        importM.mutate(parsed);
      } catch {
        setImportMsg({ ok: false, text: t(lang, "importError") });
      }
    }).catch(() => setImportMsg({ ok: false, text: t(lang, "importError") }));
  };

  // ================= sign-in gate =================
  // The platform is not open to guests: without a valid session, the only
  // screen is the sign-in page — no browsing, exams or games. While a
  // stored token is still being validated (e.g. right after a refresh),
  // show a restoring splash instead of flashing the sign-in page at a
  // student who is actually signed in.
  // ===== Platform sections (تنظيم المنصة الأسطوري — 2026-12-29) =====
  // Owner: organising means the WHOLE site, legendary not just nice.
  // One mental model everywhere: 5 bottom destinations, and every
  // one of the 205 tools lives exactly once in one of EIGHT balanced
  // sections (18–28 tools each — the old 11 sections ran 3 to 35),
  // each split into ≤7 sub-folders of ≤8 cards, so no page ever
  // lists more than 8 choices and any tool is ≤3 taps from Home
  // (section → sub-folder → tool) or one search away. Each section
  // carries its own colour identity (theme.css --sec-*) used on
  // Home, the sections hub, search rows and the advanced hub, so
  // the student recognises where they are by colour alone. The
  // same registry powers the home section cards, the
  // global search (Arabic + English titles, section names and
  // synonyms), favourites and recently used, so a tool is never more
  // than two taps — or one search — away. Card titles, descriptions
  // and open handlers are unchanged from the old hub, so points,
  // badges and saved progress are untouched.
  type FeatureCard = { id: string; icon: typeof Bot; title: string; desc: string; kw: string; open: () => void };
  type FeatureSubfolder = { id: string; icon: typeof Bot; title: string; desc: string; cards: FeatureCard[] };
  type FeatureGroup = { id: string; icon: typeof Bot; tint: string; title: string; desc: string; subfolders: FeatureSubfolder[] };
  // Board games (ألعاب لوحية): one searchable card per real board game,
  // generated from ARCADE_META so the folder, global search and the
  // games hub can never disagree on a game's name. Each card opens
  // straight into that game's lobby (vs computer / online / same device).
  const boardGameCard = (game: BoardGameKind, kwExtra: string): FeatureCard => {
    const meta = ARCADE_META[game];
    return {
      id: `board-${game}`,
      icon: meta.icon,
      title: t(lang, meta.nameKey),
      desc: t(lang, meta.descKey),
      kw: `ألعاب لوحية العاب لوحية لعبة لوحية board games الألعاب والمنافسات ومهارات الحياة Games Contests ركن الترفيه ${t("ar", meta.nameKey)} ${t("en", meta.nameKey)} ${kwExtra}`,
      open: () => { setFeaturesOpen(false); setFeatureFolder(null); setFeatureSubfolder(null); setGamesLaunch({ arcadeGame: game }); setGamesOpen(true); },
    };
  };
  const featureGroups: FeatureGroup[] = [
    { id: "study", icon: Bot, tint: "study", title: lang === "ar" ? "المذاكرة والمساعد" : "Study & Assistant", desc: lang === "ar" ? "المساعد الذكي وخطتك وملخصاتك ومساعدة الواجب وحسابك" : "The smart assistant, your plan, summaries, homework help and your account", subfolders: [
      { id: "study-videos", icon: Clapperboard, title: lang === "ar" ? "المراجعات والفيديوهات" : "Revisions & Videos", desc: lang === "ar" ? "فيديوهات شرح ومراجعات نهائية لكل الصفوف واللغات والبرمجة ومدارس اللغات" : "Explanation videos and final revisions for every grade, languages, programming and language schools", cards: [
        { id: "videos", kw: "المراجعات والفيديوهات Revisions and Videos المذاكرة والمساعد Study and Assistant فيديو فيديوهات مراجعة نهائية شرح دروس مدرسين مشهورين حسب المدرس محمد صلاح بسطتهالك خالد صقر محمد عبد المعبود محمود مجدي محمد أيمن أحمد الجوهري لطفي زهران إنجلشاوي عبقري لغة مهاب سلامة عطا زكي مستر إنجليزي شارع العلوم يوتيوب مدرستنا لغات برمجة مدارس لغات math science video revision youtube lessons famous teachers", icon: Clapperboard, title: lang === "ar" ? "المراجعات والفيديوهات" : "Revisions & Videos", desc: lang === "ar" ? "٨,٧١٧ درس شرح ومراجعة بأسماء الدروس والمدرسين من أشهر مدرس في كل مادة ومرحلة: محمد صلاح عربي، خالد صقر كيمياء، محمد عبد المعبود ومحمود مجدي فيزياء، محمد أيمن أحياء، لطفي زهران رياضيات — تصفح حسب المدرس أو الكل، وصفّي بصفك ومادتك والترم، وكمل مشاهدة ومفضلة، وكل فيديو بيشتغل هنا على الموقع" : "8,717 named lessons from the most famous teacher in every subject and stage — Mohamed Salah (Arabic), Khaled Sakr (chemistry), AbdelMaaboud and Mahmoud Magdy (physics) — browse by teacher or all, filter by grade, subject and term, continue watching and favorites, every video plays right here", open: () => setVideosOpen(true) },
        { id: "lesson-film", kw: "ميزات متقدمة advanced features جديدة new استوديو فيلم الدرس Lesson Film Studio المذاكرة والمساعد Study Assistant المراجعات والفيديوهات Revisions Videos فيلم كرتون درس مشاهد حوار صوت تأليف cartoon film lesson scenes dialogue voice", icon: Clapperboard, title: lang === "ar" ? "استوديو فيلم الدرس" : "Lesson Film Studio", desc: lang === "ar" ? "حوّل أي درس من منهجك لفيلم كرتون من تأليفك: مشاهد وخلفيات وحوار بصوت طبيعي وترجمة على الشاشة، واحفظ أفلامك في مكتبتك، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مخرج فيلم الدرس»" : "Turn any curriculum lesson into a cartoon film you author: scenes, backgrounds and natural-voice dialogue with subtitles, saved in your library, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Lesson Film Director badge", open: () => setLegendaryOpen("lesson-film") },
        { id: "draw-lesson", kw: "ميزات متقدمة advanced features جديدة new ذكاء يرسم الدرس AI Draws the Lesson المذاكرة والمساعد Study Assistant المراجعات والفيديوهات فكرة فيلم قصير مشاهد متحركة صوت idea animated film scenes voice", icon: Palette, title: lang === "ar" ? "ذكاء يرسم الدرس" : "AI Draws the Lesson", desc: lang === "ar" ? "اكتب أي فكرة أو درس فيتحول لفيلم قصير متحرك من ٦ مشاهد بصوت وتعليق، واحفظ أفلامك في مكتبتك، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مخرج الأفلام التعليمية»" : "Type any idea or lesson and it becomes a short animated film of 6 scenes with voice narration, saved to your library, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Educational Film Director badge", open: () => setLegendaryOpen("draw-lesson") },
      ] },
      { id: "study-assistant", icon: Bot, title: lang === "ar" ? "المساعد والشرح" : "Assistant & Explanations", desc: lang === "ar" ? "اسأل الروبوت واتكلم معاه صوت وصورة" : "Ask the robot and talk with it by voice and photo", cards: [
        { id: "voice-tutor", kw: "ميزات متقدمة advanced features جديدة new مدرس صوتي تفاعلي Interactive Voice Tutor المذاكرة والمساعد Study Assistant المساعد والشرح شرح درس صوت يقف يسأل يعيد الشرح voice tutor lesson explain pause ask", icon: Mic, title: lang === "ar" ? "مدرس صوتي تفاعلي" : "Interactive Voice Tutor", desc: lang === "ar" ? "اختار أي درس: شرح بصوت طبيعي جزءًا جزءًا، وقفة سؤال بعد كل جزء، ولو غلطت إعادة شرح بطريقة مختلفة بمثال من الحياة، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «تلميذ المدرس الصوتي»" : "Pick any lesson: natural-voice explanation part by part, a pause-and-ask question after each part, and a different re-explanation with an everyday example if you slip, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Voice Tutor Pupil badge", open: () => setLegendaryOpen("voice-tutor") },
        { id: "magic-camera", kw: "ميزات متقدمة advanced features جديدة new الكاميرا السحرية Magic Camera المذاكرة والمساعد Study Assistant المساعد والشرح كاميرا تصوير تعرف على الأشياء حولك شرح منهج camera recognize objects explain curriculum", icon: Camera, title: lang === "ar" ? "الكاميرا السحرية" : "Magic Camera", desc: lang === "ar" ? "وجّه كاميرا موبايلك لأي حاجة حواليك فتتعرف عليها وتشرحها وتربطها بدرس من منهجك، أو ارفع صورة من المعرض لو الكاميرا مقفولة، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «عين المستكشف»" : "Point your phone camera at anything around you to recognise, explain and link it to your curriculum, or upload a photo if the camera is blocked, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Explorer's Eye badge", open: () => setLegendaryOpen("magic-camera") },
        { id: "assistant", kw: "المساعد الذكي Smart Assistant المذاكرة والمساعد Study & Assistant المساعد والشرح Assistant & Explanations روبوت ذكاء اصطناعي اسأل شرح ai robot chat", icon: Bot, title: t(lang, "assistantTitle"), desc: t(lang, "assistantDesc"), open: () => { setAssistantSeed(null); setAssistantOpen(true); } },
        { id: "oral-exam", kw: "امتحان شفوي مع الروبوت Oral Exam with the Robot المذاكرة والمساعد Study & Assistant المساعد والشرح Assistant & Explanations شفوي صوت روبوت oral voice", icon: MessagesSquare, title: lang === "ar" ? "امتحان شفوي مع الروبوت" : "Oral Exam with the Robot", desc: lang === "ar" ? "الروبوت يسألك أسئلة المادة بصوته، وانت تجاوب بصوتك بكلماتك — وهو يقيّم إجابتك ويصححها لك فوراً" : "The robot asks you the subject's questions out loud, you answer with your voice in your own words — and it grades and corrects you on the spot", open: () => (user ? setOralExamOpen(true) : setAuthOpen(true)) },
        { id: "en-chat", kw: "محادثة إنجليزية صوتية مع الروبوت English Voice Chat with the Robot المذاكرة والمساعد Study & Assistant المساعد والشرح Assistant & Explanations انجليزي محادثة كلام english speaking conversation", icon: Speech, title: lang === "ar" ? "محادثة إنجليزية صوتية مع الروبوت" : "English Voice Chat with the Robot", desc: lang === "ar" ? "اتكلم إنجليزي بصوتك في ٦ مواقف من الحياة اليومية (في المطعم، في محل الملابس، صديق جديد في المدرسة، في المطار، عند الطبيب، وسؤال عن الطريق): الروبوت بيلعب الشخص اللي قدامك وبيتكلم بصوته الطبيعي، وانت ترد بصوتك أو بالكتابة — وكل رد بيتصحح: الكلمات المهمة اللي استخدمتها واللي ناقصاك، ومقارنة كلمة كلمة بإجابة نموذجية تقدر تسمعها، وملحوظة تصحيح نطق من الروبوت، ورد فعل صوتي منه على كل إجابة — مع نجوم ونتيجة لكل موقف بتتحفظ على جهازك" : "Speak English with your voice in 6 everyday scenes (at the restaurant, at the clothes shop, a new friend at school, at the airport, at the doctor, and asking for directions): the robot plays the person facing you and speaks in its natural voice, you answer with your voice or by typing — and every reply is corrected: the key words you used and the ones you missed, a word-by-word comparison with a model reply you can listen to, a pronunciation coaching note from the robot, and a spoken reaction to every answer — with stars and a score per scene saved on your device", open: () => (user ? setEnChatOpen(true) : setAuthOpen(true)) },
        { id: "dialogue", kw: "الدرس في حوار صوتي The Lesson as an Audio Dialogue المذاكرة والمساعد Study & Assistant المساعد والشرح Assistant & Explanations حوار صوتي درس استماع listening dialogue", icon: AudioLines, title: lang === "ar" ? "الدرس في حوار صوتي" : "The Lesson as an Audio Dialogue", desc: lang === "ar" ? "أي درس يتحول لحوار ممتع بين «نور» المعلّمة و«عمر» الطالب الفضولي بيشرحوا أفكاره بصوت المنصة — اسمع واقرأ معاهم، والحوار بيتحفظ عندك" : "Any lesson becomes a fun dialogue between “Nour” the teacher and “Omar” the curious student explaining its ideas in the platform voice — listen and read along, and the dialogue is saved for you", open: () => (user ? setDialogueOpen(true) : setAuthOpen(true)) },
        { id: "voice-search", kw: "البحث الصوتي الموحد Unified Voice Search المذاكرة والمساعد Study & Assistant المساعد والشرح Assistant & Explanations بحث صوت ميكروفون voice search mic", icon: Mic, title: t(lang, "vsTitle"), desc: t(lang, "vsDesc"), open: () => (user ? setVoiceSearchOpen(true) : setAuthOpen(true)) },
        { id: "live-teacher", kw: "ميزات متقدمة advanced features جديدة new مدرس يعيش معاك Teacher Who Lives With You المذاكرة والمساعد Study Assistant المساعد والشرح خطة اليوم مستواي الحقيقي صوت متابعة daily plan real level voice follow-up", icon: Speech, title: lang === "ar" ? "مدرس يعيش معاك" : "The Teacher Who Lives With You", desc: lang === "ar" ? "مدرسك الشخصي يقرأ امتحاناتك الحقيقية ويعرف أضعف موادك ويصحيك كل يوم بخطة على قد مستواك صوتًا وكتابة ومتابعة، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «تلميذ المدرس الحي»" : "Your personal teacher reads your real exams, knows your weakest subjects and wakes you daily with a plan matched to your level, by voice and text, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Live Teacher's Pupil badge", open: () => setLegendaryOpen("live-teacher") },
      ] },
      { id: "study-plan", icon: ListChecks, title: lang === "ar" ? "خطتي وملخصاتي" : "My Plan & Summaries", desc: lang === "ar" ? "مسارك التعليمي وملخصاتك وخرائطك الذهنية" : "Your learning path, summaries and mind maps", cards: [
        { id: "digital-twin", kw: "ميزات متقدمة advanced features جديدة new توأمك الرقمي Digital Twin المذاكرة والمساعد Study Assistant خطتي وملخصاتي تحليل مستوى تنبؤ درجة خطة مذاكرة يوم بيوم predict score study plan", icon: Sparkles, title: lang === "ar" ? "توأمك الرقمي" : "Your Digital Twin", desc: lang === "ar" ? "توأمك يقرأ امتحاناتك الحقيقية: تحليل مادة مادة، تنبؤ بدرجتك، سيناريو «لو ذاكرت كذا ساعة هتوصل لكذا» وخطة يوم بيوم لحد الامتحان، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «قارئ المستقبل»" : "Your twin reads your real exams: subject-by-subject analysis, a score prediction, a what-if study-hours scenario and a day-by-day plan to exam day, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Future Reader badge", open: () => setLegendaryOpen("digital-twin") },
        { id: "path", kw: "مساري التعليمي My Learning Path المذاكرة والمساعد Study & Assistant خطتي وملخصاتي My Plan & Summaries مسار خطة مذاكرة path plan", icon: MapIcon, title: t(lang, "pathTitle"), desc: t(lang, "pathDesc"), open: () => setPathOpen(true) },
        { id: "night", kw: "وضع ليلة الامتحان Exam-Night Mode المذاكرة والمساعد Study & Assistant خطتي وملخصاتي My Plan & Summaries ليلة امتحان مراجعة exam night revision", icon: MoonStar, title: t(lang, "nightTitle"), desc: t(lang, "nightDesc"), open: () => setNightOpen(true) },
        { id: "summary", kw: "ملخص الدرس في صفحة واحدة One-Page Lesson Summary المذاكرة والمساعد Study & Assistant خطتي وملخصاتي My Plan & Summaries ملخص تلخيص summary", icon: FileText, title: t(lang, "sumTitle"), desc: t(lang, "sumDesc"), open: () => setSummaryOpen(true) },
        { id: "smart-notes", kw: "دفتر ملاحظات ذكي Smart Notebook المذاكرة والمساعد Study & Assistant خطتي وملخصاتي My Plan & Summaries دفتر ملاحظات نوت notes notebook", icon: NotebookPen, title: lang === "ar" ? "دفتر ملاحظات ذكي" : "Smart Notebook", desc: lang === "ar" ? "اكتب ملاحظاتك أو صوّرها من كراستك، والمنصة تلخّصها وتحوّلها لأسئلة اختبار ذاتي وبطاقات مراجعة — وبتتحفظ في دفترك على حسابك" : "Write your notes or photograph them from your notebook — the platform summarizes them and turns them into a self-check quiz and review flashcards, saved in your notebook on your account", open: () => (user ? setSmartNotesOpen(true) : setAuthOpen(true)) },
        { id: "mind-map", kw: "الخرائط الذهنية Mind Maps المذاكرة والمساعد Study & Assistant خطتي وملخصاتي My Plan & Summaries خرائط ذهنية mind map", icon: Network, title: t(lang, "mmTitle"), desc: t(lang, "mmCardDesc"), open: () => setMindMapOpen(true) },
        { id: "thanaweya-coach", kw: "ميزات متقدمة advanced features جديدة new مدرب ثانوية عامة Thanaweya Amma Coach المذاكرة والمساعد Study Assistant خطتي وملخصاتي مراجعة نهائية خطة ساعة بساعة ليلة الامتحان final revision hour by hour exam night", icon: Timer, title: lang === "ar" ? "مدرب ثانوية عامة" : "Thanaweya Amma Coach", desc: lang === "ar" ? "خطة المراجعة النهائية ساعة بساعة من أيامك وساعاتك وموادك الضعيفة، لحد محاكاة الامتحان الشامل وخطة ليلة الامتحان صوتًا، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «بطل الثانوية العامة»" : "The final-revision plan hour by hour from your days, hours and weak subjects, to full exam simulations and the exam-night plan aloud, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Thanaweya Champion badge", open: () => setLegendaryOpen("thanaweya-coach") },
      ] },
      { id: "study-homework", icon: Lightbulb, title: lang === "ar" ? "مساعدة الواجب والمسائل" : "Homework & Problem Help", desc: lang === "ar" ? "مساعدة خطوة بخطوة في الواجب والمسائل اللفظية" : "Step-by-step help with homework and word problems", cards: [
        { id: "homework", kw: "مساعد الواجب بالتلميحات Homework Hint Helper المذاكرة والمساعد Study & Assistant مساعدة الواجب والمسائل Homework & Problem Help واجب تلميحات homework hints", icon: Lightbulb, title: t(lang, "hwTitle"), desc: t(lang, "hwCardDesc"), open: () => setHomeworkOpen(true) },
        { id: "word-problem", kw: "مساعد المسائل اللفظية Word-Problem Helper المذاكرة والمساعد Study & Assistant مساعدة الواجب والمسائل Homework & Problem Help مسائل لفظية رياضيات word problems maths", icon: Calculator, title: lang === "ar" ? "مساعد المسائل اللفظية" : "Word-Problem Helper", desc: lang === "ar" ? "اكتب أو صوّر أي مسألة لفظية في الرياضيات، والمساعد يفككها معاك: المعطيات والمطلوب والكلمات المفتاحية وخطة حل — وبعدين تحل كل خطوة بنفسك وهو يتحقق منها، والحل الكامل بيظهر في الآخر بس بعد ما تخلّص الخطوات" : "Type or photograph any maths word problem and the helper takes it apart with you: the givens, the required unknown, the signal words and a solving plan — then you solve each step yourself while it checks you, and the full solution appears only at the end, after you finish the steps", open: () => setWordProblemOpen(true) },
        { id: "voice-exam", kw: "ميزات متقدمة advanced features جديدة new امتحان بصوتك Voice Exam المذاكرة والمساعد Study Assistant مساعدة الواجب والمسائل امتحان شفهي مايك تصحيح مناقشة oral exam mic grading discussion", icon: Mic, title: lang === "ar" ? "امتحان بصوتك" : "The Voice Exam", desc: lang === "ar" ? "تجاوب شفهي بالمايك أو كتابة في ٥ مواد، والروبوت يصحح إجابتك على النقاط الأساسية ويناقشك فيها، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «المتحدث الواثق»" : "Answer aloud by mic or typing in 5 subjects; the robot grades your key points and discusses your answer, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Confident Speaker badge", open: () => setLegendaryOpen("voice-exam") },
      ] },
      { id: "study-banks", icon: BookMarked, title: lang === "ar" ? "بنوك سريعة" : "Quick Banks", desc: lang === "ar" ? "المصطلحات والقوانين والمعادلات في مكان واحد" : "Terms, laws and equations in one place", cards: [
        { id: "terms", kw: "بنك المصطلحات Terms Bank المذاكرة والمساعد Study & Assistant بنوك سريعة Quick Banks مصطلحات قاموس terms dictionary glossary", icon: BookMarked, title: t(lang, "termsTitle"), desc: t(lang, "termsCardDesc"), open: () => setTermsOpen(true) },
        { id: "laws", kw: "بنك القوانين والمعادلات Laws & Formulas Bank المذاكرة والمساعد Study & Assistant بنوك سريعة Quick Banks قوانين معادلات فيزياء laws equations formulas", icon: Sigma, title: lang === "ar" ? "بنك القوانين والمعادلات" : "Laws & Formulas Bank", desc: lang === "ar" ? "قوانين الرياضيات والفيزياء والكيمياء مع آلة حاسبة تجريبية لكل قانون — اكتب أرقامك وشاهد النتيجة وخطوات الحل" : "Math, physics and chemistry laws, each with an experimental calculator — type your numbers and see the result with its working steps", open: () => setLawsOpen(true) },
      ] },
      { id: "study-together", icon: Users, title: lang === "ar" ? "المذاكرة مع أصحابي" : "Study With Friends", desc: lang === "ar" ? "غرف مذاكرة جماعية ومدينتك التعليمية" : "Group study rooms and your learning city", cards: [
        { id: "city-3d", kw: "ميزات متقدمة advanced features جديدة new مدينة امتحانك ثلاثية الأبعاد Emtehanak 3D City المذاكرة والمساعد Study Assistant المذاكرة مع أصحابي مدينة تمشي شخصية مباني مواد دروس تحديات كنوز walkable city buildings subjects treasures", icon: Building2, title: lang === "ar" ? "مدينة امتحانك ثلاثية الأبعاد" : "Emtehanak 3D City", desc: lang === "ar" ? "مدينة ثلاثية الأبعاد تمشي فيها بشخصيتك: كل مبنى مادة من موادك، ادخل المبنى لدروسه وتحدٍّ من بنكه، واجمع ٥ كنوز ذهبية في الشوارع، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «عمدة مدينة امتحانك»" : "A 3D city you walk with your character: every building is one of your subjects, enter for its lessons and a bank challenge, and collect 5 golden street treasures, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Mayor of Emtehanak City badge", open: () => setLegendaryOpen("city-3d") },
        { id: "study-rooms", kw: "غرف مذاكرة جماعية Group Study Rooms المذاكرة والمساعد Study & Assistant المذاكرة مع أصحابي Study With Friends غرف مذاكرة جماعية اصحاب rooms group", icon: Users, title: t(lang, "srTitle"), desc: t(lang, "srCardDesc"), open: () => setStudyRoomsOpen(true) },
        { id: "city", kw: "مدينتي التعليمية My Learning City المذاكرة والمساعد Study & Assistant المذاكرة مع أصحابي Study With Friends مدينة تعليمية city", icon: Building2, title: lang === "ar" ? "مدينتي التعليمية" : "My Learning City", desc: lang === "ar" ? "مدينة بتكبر بمذاكرتك الحقيقية — كل إنجاز بيبني مبنى جديد" : "A city that grows with your real study — every achievement builds something new", open: () => setCityOpen(true) },
        { id: "virtual-school", kw: "ميزات متقدمة advanced features جديدة new مدرسة افتراضية كاملة Complete Virtual School المذاكرة والمساعد Study Assistant المذاكرة مع أصحابي طابور جرس جدول حصص فصول مباشرة assembly bell timetable live classes", icon: GraduationCap, title: lang === "ar" ? "مدرسة افتراضية كاملة" : "The Complete Virtual School", desc: lang === "ar" ? "طابور صباح وجرس وجدول حصص من مواد صفك وفصول مباشرة الأسلوب مع زملاء افتراضيين من محافظات مصر، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «طالب المدرسة الافتراضية»" : "Morning assembly, a bell, a timetable from your grade's subjects and live-style classes with virtual classmates from Egypt's governorates, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Virtual School Student badge", open: () => setLegendaryOpen("virtual-school") },
      ] },
      { id: "comm-mine", icon: IdCard, title: lang === "ar" ? "حسابي وتقاريري" : "My Account & Reports", desc: lang === "ar" ? "ملف إنجازك وشهاداتك وتقرير تقدمك" : "Your achievement profile, certificates and progress report", cards: [
        { id: "achievement", kw: "ملف إنجازي وشهاداتي My achievement profile & certificates المجتمع وحسابي Community & My Account حسابي وتقاريري My Account & Reports انجاز شهادات ملف achievement certificates profile", icon: IdCard, title: t(lang, "profileCardTitle"), desc: t(lang, "profileCardDesc"), open: () => setAchievementOpen(true) },
        { id: "report", kw: "تقرير التقدم Progress report المجتمع وحسابي Community & My Account حسابي وتقاريري My Account & Reports تقرير تقدم pdf report progress", icon: FileDown, title: t(lang, "reportTitle"), desc: t(lang, "reportCardDesc"), open: () => (user ? setReportOpen(true) : setAuthOpen(true)) },
      ] },
    ] },
    { id: "languages-world", icon: Languages, tint: "languages-world", title: lang === "ar" ? "اللغات والكتابة والقراءة" : "Languages, Writing & Reading", desc: lang === "ar" ? "العربية واللغات الإحدى عشرة والقراءة والقصص والحفظ" : "Arabic, the 11 languages, reading, stories and memorising", subfolders: [
      { id: "arabic-writing", icon: PenLine, title: lang === "ar" ? "الكتابة والخط والإملاء" : "Writing, Calligraphy & Spelling", desc: lang === "ar" ? "تصحيح التعبير وتدريب الخط وورشة الخط العربي والهمزات" : "Essay correction, handwriting, calligraphy and hamza", cards: [
        { id: "essay", kw: "تصحيح التعبير والمقالات Essay & Writing Correction اللغة العربية والكتابة Arabic & Writing الكتابة والخط والإملاء Writing, Calligraphy & Spelling تعبير مقال كتابة انجليزي essay writing", icon: Pencil, title: t(lang, "essayTitle"), desc: t(lang, "essayCardDesc"), open: () => setEssayOpen(true) },
        { id: "handwriting", kw: "تدريب الخط والإملاء بالتصوير Handwriting & Spelling Photo Training اللغة العربية والكتابة Arabic & Writing الكتابة والخط والإملاء Writing, Calligraphy & Spelling خط يد املاء تصوير كراسة handwriting dictation", icon: PenLine, title: t(lang, "handTitle"), desc: t(lang, "handCardDesc"), open: () => setHandwritingOpen(true) },
        { id: "calligraphy", kw: "ورشة الخط العربي Arabic Calligraphy Workshop اللغة العربية والكتابة Arabic & Writing الكتابة والخط والإملاء Writing, Calligraphy & Spelling خط عربي نسخ رقعة ثلث ديواني calligraphy", icon: NotebookPen, title: lang === "ar" ? "ورشة الخط العربي" : "Arabic Calligraphy Workshop", desc: lang === "ar" ? "ورشة خط كاملة بأربعة خطوط عظيمة: معرض يقارن «العلم نور» مكتوبة بالنسخ والرقعة والثلث والديواني مع قصة كل خط وأعلامه وخصائصه — ومحطة ترتيب حركات بتفكك ١٠ حروف حركةً حركة بترتيب القلم الحقيقي (الجسم أولًا والنقط آخرًا) بجولة متحركة وشرح لكل حركة — ولوحة تتبّع حقيقية على ورق تدريب مسطّر: اختار الخط والحرف أو الكلمة واكتب بإصبعك فوق الدليل الباهت، والدرجة بتتقاس فعليًا (كام من الحرف غطّاه حبرك وكام طلع برّه) — ولعبة «خمّن الخط» على ٨ جمل — و٦ بطاقات تعلّم (نظام النسب بالنقطة والألف لابن مقلة، والخطوط الأربعة، وأدوات الخطاط وقواعد تدريبه) و٦ تحديات واختبار ختامي من ٨ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «الخطّاط الصغير»" : "A complete calligraphy workshop in four great scripts: a gallery comparing “Knowledge is light” written in naskh, ruqaa, thuluth and diwani with each script's story, masters and features — a stroke-order station taking 10 letters apart stroke by stroke in the pen's real order (body first, dots last) with an animated tour and an instruction per stroke — a real tracing board on ruled practice paper: pick the script and the letter or word, write with your finger over the faint guide, and get a truly measured grade (how much of the letter your ink covered and how much strayed outside) — a Guess-the-Script game over 8 phrases — 6 learn cards (Ibn Muqla's dot & alif proportion system, the four scripts, and the calligrapher's tools and training rules), 6 challenges and an 8-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Young Calligrapher” badge for finishing all six challenges", open: () => setCalligraphyOpen(true) },
        { id: "hamza", kw: "ورشة الهمزات والإملاء Hamza & Spelling Workshop اللغة العربية والكتابة Arabic & Writing الكتابة والخط والإملاء Writing, Calligraphy & Spelling همزة همزات املاء spelling hamza", icon: SpellCheck, title: lang === "ar" ? "ورشة الهمزات والإملاء" : "Hamza & Spelling Workshop", desc: lang === "ar" ? "الهمزة أكتر حرف بيتلخبط فيه الطلاب، وقواعدها أبسط مما تبدو: مختبر مقعد بيحسب كتابة الهمزة قدامك بالقاعدة الحقيقية — في أول الكلمة قطع أو وصل بقوائم مواضع كل واحدة وأمثلتها واختبار الواو السريع، وفي وسطها قاعدة أقوى الحركتين (كسرة ثم ضمة ثم فتحة ثم سكون) اختار حركة الهمزة وحركة ما قبلها وشوف مقعدها على نبرة أو واو أو ألف أو السطر مع مثال حقيقي لكل تركيبة واستثناءات ألف المد (قراءة على السطر وتفاؤل على واو وقائل على نبرة)، وفي آخرها حركة ما قبلها بس (نبأ ويجرؤ وشاطئ وسماء). ولعبة «صحّح الهمزة»: ٨ جمل في الجولة من بنك ١٦ جملة تختار فيها الكتابة الصحيحة وتقرأ سببها — إن شاء الله ولا إنشاء الله، وسُئِل وبئر وشاطئ ومؤمن واستخرج وامرأة — و٦ بطاقات تعلّم (القطع والوصل، أقوى الحركتين، المتطرفة، المدّة آ، استثناءات المد، أخطاء مشهورة) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «بطل الهمزات»" : "The hamza is the letter students stumble over most, and its rules are simpler than they look: a seat lab that computes the hamza's spelling in front of you by the real rule — initial qat' or wasl with each one's positions, examples and the quick waw test; the middle hamza by the strongest of the two vowels (kasra, then damma, then fatha, then sukun), picking the hamza's vowel and the one before it to see its seat on nabra, waw, alif or the line with a real example for every combination and the alif-madd exceptions (قراءة on the line, تفاؤل on waw, قائل on nabra); and the final hamza by the preceding vowel alone (نبأ، يجرؤ، شاطئ، سماء). The Fix the Hamza game: 8 sentences a round from a 16-sentence bank, choosing the correct spelling and reading why — إن شاء الله or إنشاء الله, سُئِل, بئر, شاطئ, مؤمن, استخرج, امرأة — plus six learn cards (qat' and wasl, the strongest-vowel rule, the final hamza, the madda, madd exceptions, famous traps), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Hamza Champion' badge for finishing all six challenges", open: () => setHamzaOpen(true) },
        { id: "word-build", kw: "لعبة بناء الكلمات العربية Arabic Word Builder اللغة العربية والكتابة Arabic & Writing الكتابة والخط والإملاء Writing, Calligraphy & Spelling بناء كلمات حروف word building letters", icon: Type, title: lang === "ar" ? "لعبة بناء الكلمات العربية" : "Arabic Word Builder", desc: lang === "ar" ? "هيجيلك ٧ أو ٨ حروف ووقت بيعدّ (٩٠–١٥٠ ثانية): كوّن منهم أكبر عدد من الكلمات العربية الحقيقية بالضغط على الحروف — كل حرف مرة واحدة في الكلمة، والكلمة الأطول بنقاط أكتر (لحد ٦٠ نقطة)، مع تلميحات و٥ مجموعات فيها ٢٣١ كلمة حقيقية، وفي الآخر تشوف اللي لقّيته واللي فاتك بمعانيهم" : "You get 7 or 8 letters and a running clock (90–150 seconds): build as many real Arabic words as you can by tapping the letters — each tile once per word, and longer words score more (up to 60 points) — with hints, 5 sets holding 231 real words, and a final review of what you found and what you missed, with meanings", open: () => setWordBuildOpen(true) },
      ] },
      { id: "arabic-grammar", icon: ScrollText, title: lang === "ar" ? "النحو والبلاغة والشعر" : "Grammar, Rhetoric & Poetry", desc: lang === "ar" ? "الإعراب والبلاغة وورشة الشعر والقافية" : "I'rab, rhetoric and the poetry workshop", cards: [
        { id: "debate-ai", kw: "ميزات متقدمة advanced features جديدة new مناظرة مع الذكاء الاصطناعي Debate AI اللغة العربية والكتابة Arabic Writing النحو والبلاغة والشعر مناظرة حجج إقناع رد تقييم debate arguments persuasion rebuttal", icon: MessagesSquare, title: lang === "ar" ? "مناظرة مع الذكاء الاصطناعي" : "Debate the AI", desc: lang === "ar" ? "ناظر الذكاء الاصطناعي ٣ جولات في أي موضوع: ردود مضادة على حججك، تقييم فوري لكل حجة (دليل وترتيب ورد على الخصم) وتدريب على الإقناع، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «خطيب المناظرات»" : "Debate the AI for 3 rounds on any topic: counter-arguments to yours, instant scoring of each argument (evidence, structure, rebuttal) and persuasion coaching, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Debate Orator badge", open: () => setLegendaryOpen("debate-ai") },
        { id: "irab", kw: "مساعد إعراب عربي Arabic I'rab Helper اللغة العربية والكتابة Arabic & Writing النحو والبلاغة والشعر Grammar, Rhetoric & Poetry اعراب نحو قواعد grammar irab", icon: SpellCheck, title: lang === "ar" ? "مساعد إعراب عربي" : "Arabic I'rab Helper", desc: lang === "ar" ? "اكتب أي جملة عربية والمساعد يعرب لك كل كلمة فيها إعرابًا كاملًا: وظيفتها وعلامة إعرابها وسبب الإعراب بجملة بسيطة — مع قاعدة ذهبية من الجملة" : "Type any Arabic sentence and the helper parses every word in full: its grammatical role, its case marker, and the reason for that role in one simple sentence — plus a golden rule from the sentence", open: () => setIrabOpen(true) },
        { id: "rhetoric", kw: "ورشة البلاغة العربية Arabic Rhetoric Workshop اللغة العربية والكتابة Arabic & Writing النحو والبلاغة والشعر Grammar, Rhetoric & Poetry بلاغة تشبيه استعارة rhetoric", icon: Feather, title: lang === "ar" ? "ورشة البلاغة العربية" : "Arabic Rhetoric Workshop", desc: lang === "ar" ? "ورشة بلاغة كاملة في خمسة دروس قصيرة: التشبيه بأركانه الأربعة وأنواعه (تام ومجمل وبليغ)، والاستعارة تصريحية ومكنية، والكناية بأنواعها الثلاثة (عن صفة وعن موصوف وعن نسبة)، وطريقة من ثلاث خطوات للتفريق بين الصور الثلاث، ولمسة بديعية (الطباق والمقابلة والجناس) — وكل درس بمثال محلّل وقاعدة ذهبية — ولعبة «خمّن الصورة»: ١٢ جملة تحدد صورتها وتتعلم نوعها بالظبط والدليل اللي فضحها — وطاولة «ابنِ تشبيهك»: اختار المشبه والأداة والمشبه به ووجه الشبه وشاهد التشبيه بيتركب قدامك وكل ركن متسمّي تحته — واختبار ختامي من ٨ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات الأربع واكسب شارة «نجم البلاغة»" : "A complete rhetoric workshop in five short lessons: the simile with its four pillars and kinds (complete, summarised, eloquent), the metaphor in its explicit and implicit forms, metonymy in its three kinds (attribute, thing described, attribution), a three-step method for telling the three figures apart, and a badi' touch (antithesis, parallelism, paronomasia) — each with an analysed example and a golden rule — the “Guess the Figure” game: 12 sentences whose figure you name, learning its exact subtype and the clue that gave it away — a “Build Your Own Simile” bench: pick the compared, the tool, the compared-to and the shared trait and watch the simile assemble with every pillar labelled beneath it — and an 8-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Rhetoric Star” badge for finishing all four stations", open: () => setRhetoricOpen(true) },
        { id: "poetry", kw: "ورشة الشعر والقافية Poetry & Rhyme Workshop اللغة العربية والكتابة Arabic & Writing النحو والبلاغة والشعر Grammar, Rhetoric & Poetry شعر قافية بيت poetry rhyme", icon: Feather, title: lang === "ar" ? "ورشة الشعر والقافية" : "Poetry & Rhyme Workshop", desc: lang === "ar" ? "ديوان فيه ١٢ بيتًا من أشهر أبيات العربية — مطالع معلقات امرئ القيس وطرفة وزهير، وعنترة والمتنبي وأبو تمام وأبو فراس وابن زيدون والشافعي وشوقي وحافظ إبراهيم — وكل بيت بشاعره وبحره ورويّ قافيته وشرح معناه بلغة بسيطة. وبعدين ثلاث ألعاب تدريب أذن على الشعر الحقيقي: «أكمل البيت» تكمل كلمة الشاعر الناقصة اللي تحافظ على المعنى والقافية معًا، و«مطابقة القوافي» تدوّر على الكلمة اللي بتقافي بجد (نفس الرويّ ونفس الموسيقى الختامية)، ولوحة البحور الثمانية المدرسية بتفعيلاتها مرسومة شرائط نغمات (◡ قصير و▬ طويل) ولعبة «خمّن البحر» على أبيات حقيقية — و٦ بطاقات تعلّم (تشريح البيت: الصدر والعجز، والقافية والرويّ وتسمية القصائد به، والمطلقة والمقيدة والتصريع، وإيه هو البحر والتفعيلة ومين وضع علم العروض، وأشهر البحور وسماعها، وكيف تحفظ الشعر) و٦ تحديات واختبار ختامي من ٨ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «نجم الشعر»" : "A Diwan of 12 of the most famous verses in Arabic — the Mu'allaqa openers of Imru' al-Qays, Tarafa and Zuhayr, Antara, al-Mutanabbi, Abu Tammam, Abu Firas, Ibn Zaydun, al-Shafi'i, Shawqi and Hafiz Ibrahim — every verse with its poet, its meter, its rhyme's rawī and a plain-language explanation of its meaning. Then three ear-training games over the real canon: “Complete the Verse”, filling in the poet's own missing word that keeps both the meaning and the rhyme; “Rhyme Matching”, hunting the word that truly rhymes (same rawī, same closing music); and a board of the eight school meters with their feet drawn as beat strips (◡ short, ▬ long) plus a “Guess the Meter” game over real verses — with 6 learn cards (the verse's anatomy: ṣadr and ʿajz; the rhyme and the rawī and how poems are named after it; absolute and bound rhymes and taṣrīʿ; what a meter and a foot are and who founded the science of ʿarūḍ; the famous meters and hearing them; and how to memorise poetry), 6 challenges and an 8-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Poetry Star” badge for finishing all six challenges", open: () => setPoetryOpen(true) },
      ] },
      { id: "lang-learn", icon: Languages, title: lang === "ar" ? "تعليم اللغات" : "Learn Languages", desc: lang === "ar" ? "قاموس ونطق وامتحانات في ١١ لغة وبناء الجمل والترجمة بالصور" : "Dictionary, pronunciation and exams in 11 languages, sentence building and photo translation", cards: [
        { id: "languages-home", kw: "تعليم اللغات Learn Languages اللغات والقراءة والحفظ Languages, Reading & Memorisation تعليم اللغات Learn Languages لغات انجليزي فرنساوي الماني اسباني ايطالي برتغالي روسي تركي صيني كوري هندي قاموس نطق كلمات languages english french german spanish dictionary pronunciation", icon: Languages, title: lang === "ar" ? "تعليم اللغات" : "Learn Languages", desc: lang === "ar" ? "١١ لغة عالمية بحروفها وكلماتها: قاموس قابل للبحث فيه ٧٤٠٩٨ كلمة فريدة لكل لغة (الهندية ٦٣٧٣٩) بدون أي تكرار في ٩٣١ فئة وقاموس إضافي لكل لغة، كل كلمة بمعناها ونطقها المكتوب ومثال وزر سماع بصوت اللغة الحقيقي، مع أرقام وعبارات وقواعد وتدريب كتابة بالتتبع بالإصبع وإملاء واستماع وامتحان لكل لغة بنقاط حقيقية وشارات تقدم" : "11 world languages with their scripts and words: a searchable dictionary of 74098 unique words per language (Hindi 63739) with no duplicates in 931 categories plus a supplementary dictionary per language, every word with meaning, written pronunciation, an example and a listen button in the language's real voice, plus numbers, phrases, grammar, finger-tracing writing practice, dictation, listening and a points-paying exam per language with progress badges", open: () => (user ? (setLanguagesView("home"), setLanguagesOpen(true)) : setAuthOpen(true)) },
        { id: "languages-mixed", kw: "امتحان اللغات المختلط Mixed Languages Exam اللغات والقراءة والحفظ Languages, Reading & Memorisation تعليم اللغات Learn Languages امتحان لغات مختلط اختبار languages exam mixed", icon: Trophy, title: lang === "ar" ? "امتحان اللغات المختلط" : "Mixed Languages Exam", desc: lang === "ar" ? "امتحان واحد من كل اللغات: تعرّف على اللغة، معاني الكلمات، الاستماع والإملاء الكتابي — بنقاط حقيقية على حسابك" : "One exam across every language: identify the language, word meanings, listening and written dictation — paying real account points", open: () => (user ? (setLanguagesView("mixed"), setLanguagesOpen(true)) : setAuthOpen(true)) },
        { id: "sentence-builder", kw: "بناء جمل إنجليزية English Sentence Builder اللغات والقراءة والحفظ Languages, Reading & Memorisation تعليم اللغات Learn Languages جمل انجليزية ترتيب كلمات sentences english", icon: Blocks, title: lang === "ar" ? "بناء جمل إنجليزية" : "English Sentence Builder", desc: lang === "ar" ? "رتّب الكلمات الإنجليزية المتلخبطة لتكوين جمل صحيحة في ٣ مجموعات (المضارع البسيط، الماضي والمستقبل، الأسئلة والنفي) — كل كلمة بتتنطق وانت بتحطها، والجملة الصح بتتسمع كاملة مع شرح قاعدتها وتقطيعها لفاعل وفعل ومفعول" : "Arrange shuffled English words into correct sentences in 3 packs (present simple, past & future, questions & negatives) — every word is spoken as you place it, and a solved sentence is spoken in full with its grammar rule and its subject / verb / object parts explained", open: () => setSentenceBuilderOpen(true) },
        { id: "photo-translate", kw: "الترجمة الفورية بالصور Instant Photo Translation اللغات والقراءة والحفظ Languages, Reading & Memorisation تعليم اللغات Learn Languages ترجمة صور كاميرا translate photo camera", icon: Languages, title: t(lang, "ptTitle"), desc: t(lang, "ptCardDesc"), open: () => setPhotoTranslateOpen(true) },
        { id: "voice-translate", kw: "ميزات متقدمة advanced features جديدة new مترجم فوري صوتي Live Voice Translator اللغات والقراءة والحفظ Languages Reading تعليم اللغات Learn Languages ترجمة صوتية فورية مايك لغات كلام voice translation live microphone languages speak", icon: Languages, title: lang === "ar" ? "مترجم فوري صوتي" : "Live Voice Translator", desc: lang === "ar" ? "اتكلم عربي فيترجم صوتك لايف لأي لغة من اللغات الإحدى عشرة والعكس، بصوت طبيعي ومن غير مفتاح، مع عبارات جاهزة وسجل ترجماتك، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مترجم العالم»" : "Speak Arabic and hear it translated live into any of the 11 languages and back, in a natural voice with no key, plus ready phrases and history, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the World Interpreter badge", open: () => setLegendaryOpen("voice-translate") },
      ] },
      { id: "lang-reading", icon: BookOpen, title: lang === "ar" ? "القراءة والقصص" : "Reading & Stories", desc: lang === "ar" ? "قصص المنهج وورشة القصة وتدريب القراءة السريعة" : "Curriculum stories, story workshop and speed reading", cards: [
        { id: "audio-library", kw: "ميزات متقدمة advanced features جديدة new مكتبة صوتية كاملة Complete Audio Library اللغات والقراءة والحفظ Languages Reading القراءة والقصص دروس مسموعة قصص قائمة تشغيل مؤقّت نوم audio lessons stories playlist sleep timer", icon: Headphones, title: lang === "ar" ? "مكتبة صوتية كاملة" : "Complete Audio Library", desc: lang === "ar" ? "كل دروسك وقصص المنهج مسموعة بصوت طبيعي: بحث وتشغيل وقائمة تشغيل ومؤقّت نوم يوقف الصوت وانت نايم، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مستمع الليل»" : "All your lessons and curriculum stories in a natural voice: search, playback, playlists and a sleep timer, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Night Listener badge", open: () => setLegendaryOpen("audio-library") },
        { id: "stories", kw: "قصص المنهج التفاعلية Interactive Curriculum Stories اللغات والقراءة والحفظ Languages, Reading & Memorisation القراءة والقصص Reading & Stories قصص منهج انجليزي stories curriculum", icon: BookOpen, title: t(lang, "storyTitle"), desc: t(lang, "storyDesc"), open: () => setStoriesOpen(true) },
        { id: "story-workshop", kw: "ورشة قصة تفاعلية Interactive Story Workshop اللغات والقراءة والحفظ Languages, Reading & Memorisation القراءة والقصص Reading & Stories قصة تفاعلية تأليف story writing", icon: PenLine, title: lang === "ar" ? "ورشة قصة تفاعلية" : "Interactive Story Workshop", desc: lang === "ar" ? "انت المؤلف والبطل: ٣ قصص مغامرات متفرعة (مغامرة على ضفاف النيل، وروبوت المدرسة الضائع، ورحلة إلى حديقة النجوم) — كل مشهد بينتهي باختيار حقيقي منك بيوديك لطريق مختلف، وكل قصة ليها ٣ نهايات مختلفة توصلها باختياراتك، مع مغزى لكل نهاية وطريقك اللي مشيته. وفي كل مشهد كلمتين إنجليزي جداد جوه الحكاية نفسها: اضغط على بطاقة الكلمة عشان تعرف معناها العربي والإنجليزي ومثال عليها وتتحفظ في كلماتك اللي اتعلمتها (+٥ نقاط)، واكتشاف أي نهاية بـ١٠ نقاط — وبعد أي قصة اختبار مفردات سريع على كلماتها اللي اتعلمتها (الصح بـ١٠ نقاط)، ونهاياتك المكتشفة وكلماتك وأفضل نتيجتك بيتحفظوا على جهازك" : "You are both author and hero: 3 branching adventure stories (Adventure on the Banks of the Nile, The Lost School Robot, and Journey to the Star Garden) — every scene ends with a real choice of yours that takes you down a different path, and every story has 3 different endings reached by your choices, each with its own moral and a recap of the path you took. Every scene also teaches two new English words inside the tale itself: tap a word's card for its Arabic meaning, English meaning and an example, and it is saved to your learned words (+5 points), discovering any ending earns 10 points — and after any story, a quick vocabulary quiz on its learned words (10 points per correct answer), with your discovered endings, learned words and best score kept on your device", open: () => setStoryWorkshopOpen(true) },
        { id: "speed-read", kw: "تدريب القراءة السريعة Speed-Reading Training اللغات والقراءة والحفظ Languages, Reading & Memorisation القراءة والقصص Reading & Stories قراءة سريعة speed reading", icon: Gauge, title: lang === "ar" ? "تدريب القراءة السريعة" : "Speed-Reading Training", desc: lang === "ar" ? "٦ نصوص حقيقية من دروسك (النيل والفراشة والبراكين وسرعة الضوء والأهرامات ومحطة الفضاء) تقرأها بطريقتين: بمؤقّت والنص كله قدامك، أو قراءة خاطفة بكلمات بتعدي واحدة واحدة بسرعة تختارها لحد ٦٠٠ كلمة في الدقيقة — وبعدها ٤ أسئلة فهم، ونتيجتك هي سرعتك الحقيقية بالكلمات في الدقيقة ونسبة فهمك و«السرعة الفعالة» اللي بتجمعهم، مع أفضل نتيجة لك في كل نص ونقاط على كل إجابة فهم صح" : "6 real lesson passages (the Nile, the butterfly, volcanoes, the speed of light, the pyramids and the Space Station) read two ways: timed with the full text in front of you, or flash reading with words streaming one at a time at a speed you choose up to 600 wpm — then 4 comprehension questions, and your result is your real words-per-minute, your comprehension percentage and the 'effective speed' combining them, with your best score per passage and points for every correct comprehension answer", open: () => setSpeedReadOpen(true) },
        { id: "talking-book", kw: "ميزات متقدمة advanced features جديدة new كتاب يتكلم Talking Book اللغات والقراءة والحفظ Languages Reading القراءة والقصص تصوير صفحة شرح أسئلة صوت photo page explanation questions voice", icon: BookOpen, title: lang === "ar" ? "كتاب يتكلم" : "The Talking Book", desc: lang === "ar" ? "صوّر أي صفحة من كتابك فتتحول لشرح تفاعلي منظم وأسئلة اختبار من غير أي مفتاح، واسمعها بصوت واحفظها في مكتبتك، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «قارئ الكتاب المتكلم»" : "Photograph any book page for an organised interactive explanation with quiz questions, no key needed; hear it aloud and save it, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Talking Book Reader badge", open: () => setLegendaryOpen("talking-book") },
      ] },
      { id: "lang-memorize", icon: Ear, title: lang === "ar" ? "الحفظ ولغة الإشارة" : "Memorisation & Sign Language", desc: lang === "ar" ? "تسميع الحفظ بالصوت وتعلّم لغة الإشارة العربية" : "Voice recitation and Arabic sign language", cards: [
        { id: "sign-camera", kw: "ميزات متقدمة advanced features جديدة new مترجم لغة إشارة بالكاميرا Sign Language Camera Translator اللغات والقراءة والحفظ Languages Reading الحفظ ولغة الإشارة إشارة يد كاميرا أرقام أصابع حروف sign camera fingers letters", icon: Hand, title: lang === "ar" ? "مترجم لغة إشارة بالكاميرا" : "Sign-Language Camera Translator", desc: lang === "ar" ? "اكتب كلمة عربية فتتحول لإشارات حروف متحركة، أو اعمل إشارة أرقام بأصابعك (٠–٥) قدام الكاميرا فتُقرأ مباشرة على جهازك مع فحص بالذكاء الاصطناعي للحروف والكلمات، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «جسر التواصل»" : "Type an Arabic word to see animated letter signs, or sign finger numbers (0–5) to the camera to be read live on your device with an AI check for letters and words, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Bridge of Communication badge", open: () => setLegendaryOpen("sign-camera") },
        { id: "recitation", kw: "تسميع الحفظ بالصوت Recite from Memory اللغات والقراءة والحفظ Languages, Reading & Memorisation الحفظ ولغة الإشارة Memorisation & Sign Language تسميع حفظ قرآن صوت recitation memorise quran", icon: Mic, title: lang === "ar" ? "تسميع الحفظ بالصوت" : "Recite from Memory", desc: lang === "ar" ? "اختر سورة قصيرة أو نصّك اللي حافظه وسمّعه بصوتك من غير ما تبص — المنصة تتابع الكلمات وتورّيك مكان الغلط والنسيان بالضبط" : "Pick a short surah or your own memorised text and recite it aloud without looking — the platform follows the words and shows you exactly where you slipped or forgot", open: () => (user ? setRecitationOpen(true) : setAuthOpen(true)) },
        { id: "sign-lang", kw: "تعلّم لغة الإشارة العربية Learn Arabic Sign Language اللغات والقراءة والحفظ Languages, Reading & Memorisation الحفظ ولغة الإشارة Memorisation & Sign Language لغة اشارة صم sign language deaf", icon: Hand, title: lang === "ar" ? "تعلّم لغة الإشارة العربية" : "Learn Arabic Sign Language", desc: lang === "ar" ? "الأبجدية الإشارية العربية الموحّدة كاملة (٢٨ حرفًا) كل حرف بصورة شكل اليد وشرح خطوة بخطوة وكلمة تبدأ بيه، والأرقام من صفر لعشرة بعدّ الأصابع، و١٦ كلمة أساسية من الحياة اليومية (مرحبًا وشكرًا ونعم ولا وماء وكتاب ومدرسة وصديق وأحبك) بتتفكك لمكان اليد وحركتها وخطواتها، وبعدين تدريب تفاعلي من ١٠ جولات: تشوف شكل اليد وتخمّن الحرف أو الرقم أو الكلمة، مع سلسلة إجابات صح وأفضل نتيجة على جهازك وآداب الكلام مع شخص أصم" : "The full unified Arabic manual alphabet (28 letters), each with a hand-shape illustration, a step-by-step description and a word starting with it; the numbers 0–10 by finger counting; and 16 everyday key words (hello, thank you, yes, no, water, book, school, friend, I love you) broken down into hand place, movement and steps — then a 10-round interactive training where you see a hand shape and guess the letter, number or word, with a correct-answer streak, a device best score, and etiquette for talking with a deaf person", open: () => setSignLangOpen(true) },
      ] },
    ] },
    { id: "sciences", icon: Atom, tint: "sciences", title: lang === "ar" ? "الفيزياء والكيمياء والرياضيات" : "Physics, Chemistry & Maths", desc: lang === "ar" ? "مختبرات تفاعلية في الحركة والكهرباء والكيمياء والحساب" : "Interactive labs for motion, electricity, chemistry and maths", subfolders: [
      { id: "phys-motion", icon: Gauge, title: lang === "ar" ? "الحركة والقوى" : "Motion & Forces", desc: lang === "ar" ? "الطفو والمقذوفات والبندول والاحتكاك وضغط الهواء" : "Buoyancy, projectiles, pendulum, friction and air pressure", cards: [
        { id: "buoyancy", kw: "تجربة الطفو والغوص Buoyancy & Diving Experiment مختبرات الفيزياء والحركة Physics & Motion Labs الحركة والقوى Motion & Forces طفو غوص ماء buoyancy float sink", icon: LifeBuoy, title: lang === "ar" ? "تجربة الطفو والغوص" : "Buoyancy & Diving Experiment", desc: lang === "ar" ? "حوض زجاجي وغواصة في تجربة فيزياء حقيقية بقاعدة واحدة: قارن كثافة الجسم بكثافة السائل — املأ الحوض بواحد من ٤ سوائل حقيقية (زيت الزيتون ٠٫٩١ وماء عذب ١٫٠٠ وماء البحر ١٫٠٣ وماء البحر الميت ١٫٢٤ جم/سم³) وأسقط واحدًا من ٩ أجسام بكثافاتها الحقيقية (فلين ٠٫٢٤ وخشب ٠٫٦٠ وتفاحة ٠٫٨٥ وبرتقالة بقشرها ٠٫٩٠ وثلج ٠٫٩١٧ وبيضة ١٫٠٣ وبرتقالة مقشّرة ١٫٠٥ وحجر ٢٫٦ وكرة حديد ٧٫٨) وشاهده بيستقر زي ما الفيزياء بتقول: عائمًا بنسبة غاطسة حقيقية، أو حائمًا في النص لما الكثافتين يتساووا (البيضة في ماء البحر!)، أو غاطسًا للقاع — مع شريطي قوة الوزن ضد دفع أرخميدس ووضع توقّع قبل الإسقاط وعدّاد اكتشافات ٣٦ تركيبة. والمفاجآت حقيقية: الثلج بيغوص في الزيت والبرتقالة المقشّرة بتغوص بعد ما كانت بتعوم. وبعدها محطة غواصة بخزانات صابورة بتتحكم في كثافتها المتوسطة (٠٫٨٢–١٫٢٠) فتطلع أو تحوم أو تغوص مع عدّاد عمق وتحدي حومان يكسبك شارة القائد، و٦ بطاقات تعلّم (أرخميدس والكثافة وسر السفينة الحديدية والبحر الميت ومثانة السمكة وخزانات الغواصة) واختبار سريع من ٦ أسئلة، واكتشافاتك وأطول سلسلة توقعاتك وشارة الغواصة بتتحفظ على جهازك" : "A glass tank and a submarine in a real physics experiment with one rule: compare the object's density with the liquid's — fill the tank with one of 4 real liquids (olive oil 0.91, fresh water 1.00, sea water 1.03, Dead Sea water 1.24 g/cm³) and drop in one of 9 objects at their real densities (cork 0.24, wood 0.60, apple 0.85, an orange in its peel 0.90, ice 0.917, an egg 1.03, a peeled orange 1.05, stone 2.60, an iron ball 7.80) and watch it settle exactly as physics says: floating with its true submerged share, hovering mid-water when the densities match (the egg in sea water!), or sunk to the floor — with weight-vs-Archimedes-push force bars, a predict-before-you-drop mode and a 36-combination discovery counter. The surprises are real: ice sinks in oil and the peeled orange sinks where the unpeeled one floated. Then a ballast submarine station: steer her average density (0.82–1.20) to rise, hover or dive, with a depth meter and a hover challenge that earns the captain's badge, plus 6 learn cards (Archimedes, density, the steel ship's secret, the Dead Sea, swim bladders & ballast tanks) and a quick 6-question quiz — your discoveries, best prediction streak and submarine badge saved on your device", open: () => setBuoyancyOpen(true) },
        { id: "projectile", kw: "محاكاة حركة المقذوفات Projectile Motion Simulation مختبرات الفيزياء والحركة Physics & Motion Labs الحركة والقوى Motion & Forces مقذوفات حركة projectile motion", icon: Rocket, title: lang === "ar" ? "محاكاة حركة المقذوفات" : "Projectile Motion Simulation", desc: lang === "ar" ? "مدفع ومعادلات حقيقية: ظبط زاوية القذف (١٠–٨٠°) وسرعته (١٠–٦٠ م/ث) وشاهد الكرة ترسم القطع المكافئ الحقيقي بمعادلتي x = سرعة×جتا الزاوية×الزمن وy = سرعة×جا الزاوية×الزمن − ½×الجاذبية×الزمن² — والمدى وأقصى ارتفاع وزمن التحليق بيتحسبوا قدامك من قوانينهم الحقيقية (المدى = السرعة²×جا ضعف الزاوية÷الجاذبية) والمسار المتوقع بيترسم متقطع قبل القذفة عشان تصوّب بالفيزياء مش بالحظ. في اللعب الحر جرّب جاذبية القمر (١٫٦٢) والمريخ (٣٫٧١) وشاهد نفس القذفة بتطير أبعد بكتير، وفي التحديات ٦ أهداف مستنية إصابتك: أربعة على الأرض (٤٠ و٧٥ و٩٥ و١٢٠ متر) واتنين فوق أبراج (٣٠ متر على برج ١٢ متر، و٦٠ متر على برج ١٨ متر) — والإصابة بتتقاس على المسار الحقيقي نفسه. و٦ بطاقات تعلّم (إيه هو المقذوف، والحركتان المستقلتان، والأرقام الثلاثة، وسر الزاوية ٤٥، والزاويتان التوأم، والعوالم التانية) واختبار ختامي من ٦ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات التلات واكسب شارة «قنّاص المقذوفات»" : "A cannon and the real equations: set the launch angle (10–80°) and speed (10–60 m/s) and watch the ball draw the true parabola from x = v·cos θ·t and y = v·sin θ·t − ½·g·t² — with the range, peak height and flight time computed in front of you from their real formulas (range = v²·sin 2θ ÷ g) and the predicted path drawn dashed before the shot, so you aim by physics, not luck. In free play try the Moon's gravity (1.62) and Mars' (3.71) and watch the same shot fly far farther; in the challenges, 6 targets await your hit: four on the ground (40, 75, 95 and 120 m) and two on towers (30 m on a 12 m tower, 60 m on an 18 m tower) — a hit is measured on the true path itself. Plus 6 learn cards (what a projectile is, the two independent motions, the three numbers, the secret of 45°, the twin angles, other worlds) and a 6-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Sharpshooter” badge for finishing all three stations", open: () => setProjectileOpen(true) },
        { id: "pendulum", kw: "مختبر البندول Pendulum Lab مختبرات الفيزياء والحركة Physics & Motion Labs الحركة والقوى Motion & Forces بندول اهتزاز pendulum", icon: Timer, title: lang === "ar" ? "مختبر البندول" : "Pendulum Lab", desc: lang === "ar" ? "خيط وثقل وجاذبية: منضدة بندول بتتمرجح قدامك بالقانون الحقيقي T = ٢π√(L/g) — غيّر طول الخيط (٠٫٢–٣ متر) وكتلة الثقل (٠٫١–٥ كجم) وزاوية الإطلاق وانقل البندول بين القمر والمريخ وعطارد والزهرة والأرض والمشتري، واكتشف إن الكتلة مش بتفرق في الزمن الدوري خالص واللي بيحكمه الطول والجاذبية بس، مع التردد وعدد الذبذبات في الدقيقة وأقصى سرعة للثقل محسوبة لحظيًا. مقارنة بندول متر واحد على العوالم الستة، وتجربة توقيت بساعة إيقاف: عدّ خمس ذبذبات كاملة بنفسك وقارن قياسك بالقانون واستنتج جاذبية الأرض من قياسك، و٦ بطاقات تعلّم (مصباح جاليليو، قانون الزمن الدوري، ليه الكتلة مش بتفرق، سر الزاوية الصغيرة، ساعة هيغنز وبندول فوكو، قياس الجاذبية) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «ضابط الإيقاع»" : "A string, a bob and gravity: a pendulum bench swinging before you on the real law T = 2π√(L/g) — change the string length (0.2–3 m), the bob mass (0.1–5 kg) and the release angle, and carry the pendulum between the Moon, Mars, Mercury, Venus, Earth and Jupiter, discovering that mass makes no difference to the period at all and only length and gravity rule it, with frequency, swings per minute and the bob's top speed computed live. A one-metre pendulum compared across all six worlds, a stopwatch timing experiment — count five full swings yourself, compare your measurement with the law and derive Earth's gravity from it — six learn cards (Galileo's lamp, the period law, why mass does not matter, the small-angle secret, Huygens' clock and Foucault's pendulum, measuring gravity), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Timekeeper' badge for finishing all six challenges", open: () => setPendulumOpen(true) },
        { id: "friction", kw: "مختبر الاحتكاك والمنحدرات Friction & Inclines Lab مختبرات الفيزياء والحركة Physics & Motion Labs الحركة والقوى Motion & Forces احتكاك منحدر friction ramp", icon: Triangle, title: lang === "ar" ? "مختبر الاحتكاك والمنحدرات" : "Friction & Inclines Lab", desc: lang === "ar" ? "صندوق على منحدر وستة أسطح حقيقية بمعاملات احتكاكها (جليد وتيفلون وخشب مصقول وخشب على خشب وورق صنفرة ومطاط على أسفلت): ارفع الزاوية من صفر لـ٤٥ درجة وغيّر كتلة الصندوق، وشوفه ثابت طول ما tanθ أصغر من μs وبينزلق أول ما تعدّي الزاوية الحرجة atan(μs) بتسارع حقيقي a = g(sinθ − μk·cosθ) مع قوى الشد والعمودية والاحتكاك محسوبة لحظيًا — واكتشف إن الكتلة بتكبّر القوى كلها لكن التسارع ثابت. وبعدين محطة مسافة التوقف: افرمل من ١٨ لـ١٠٨ كم/ساعة على نفس الأسطح بقانون d = v²/(2·μk·g) وقارنهم كلهم، واكتشف إن مضاعفة السرعة بتربّع المسافة وإن الجليد من سرعة الطريق السريع محتاج أكتر من كيلومتر عشان يقف. و٦ بطاقات تعلّم (إيه هو الاحتكاك، الساكن والحركي، معامل μ، تقسيم الوزن على المنحدر، ليه الكتلة مش بتفرق، مسافة التوقف وسلامة الطريق) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير الاحتكاك»" : "A block on a slope and six real surfaces with their friction coefficients (ice, Teflon, polished wood, wood on wood, sandpaper and rubber on asphalt): raise the angle from 0 to 45 degrees and change the block's mass, watching it stick while tanθ stays below μs and slide the moment you pass the critical angle atan(μs) with the real acceleration a = g(sinθ − μk·cosθ), with the pull, normal and friction forces computed live — and discover that mass scales every force while the acceleration never moves. Then the stopping-distance station: brake from 18 to 108 km/h on the same surfaces by the law d = v²/(2·μk·g) and compare them all, finding that doubling the speed quadruples the distance and that ice from highway speed needs over a kilometre to stop. Six learn cards (what friction is, static vs kinetic, the coefficient μ, splitting the weight on an incline, why mass does not matter, stopping distance and road safety), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Friction Expert' badge for finishing all six challenges", open: () => setFrictionOpen(true) },
        { id: "air-pressure", kw: "مختبر ضغط الهواء والبالون Air Pressure & Balloon Lab مختبرات الفيزياء والحركة Physics & Motion Labs الحركة والقوى Motion & Forces ضغط هواء بالون air pressure balloon", icon: Gauge, title: lang === "ar" ? "مختبر ضغط الهواء والبالون" : "Air Pressure & Balloon Lab", desc: lang === "ar" ? "الهواء بيضغط عليك بقوة ١٠ أطنان وإنت مش حاسس: طلّع بالون من سطح البحر لحد ١٠٠٠٠ متر (جبل موسى وقمة إفرست وطائرة ركاب) بنموذج الغلاف الجوي القياسي الحقيقي، وشوف الضغط بينزل من ١٠١ كيلوباسكال والحرارة بتنزل ٦٫٥ درجات كل كيلومتر والبالون بيكبر حوالي ٣ أضعاف على إفرست. وبعدين مكبس بويل: اضغط غازًا محبوسًا من ٥٠ لـ٣٠٠ كيلوباسكال وشوف حاصل ضرب الضغط في الحجم ثابت دائمًا، ومحطة تسخين شارل من −٥٠ لـ١٥٠ درجة والحجم بيتبع الحرارة بالكلفن مش بالمئوي. و٦ بطاقات تعلّم (إيه هو ضغط الهواء، الضغط والارتفاع، قانون بويل، قانون شارل والكلفن، ودانك وكيس الشيبسي، البارومتر والطقس) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير الضغط»" : "The air presses on you with 10 tonnes of force and you never feel it: take a balloon from sea level to 10,000 m (Mount Sinai, Everest's summit, an airliner) on the real standard-atmosphere model, watching the pressure fall from 101 kPa, the temperature drop 6.5 °C per kilometre and the balloon swell about 3-fold on Everest. Then Boyle's piston: squeeze a sealed gas from 50 to 300 kPa with pressure × volume always constant, and Charles's heating station from −50 to 150 °C with the volume following kelvin, not Celsius. Six learn cards (what air pressure is, pressure & altitude, Boyle's law, Charles's law & kelvin, your ears & the chip bag, barometers & weather), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Pressure Expert' badge for finishing all six challenges", open: () => setAirPressureOpen(true) },
      ] },
      { id: "phys-electric", icon: Zap, title: lang === "ar" ? "الكهرباء والمغناطيس والقياس" : "Electricity, Magnetism & Measurement", desc: lang === "ar" ? "الدوائر الكهربية والمغناطيس وأدوات القياس والمختبر التفاعلي" : "Circuits, magnets, measuring tools and the interactive lab", cards: [
        { id: "circuit", kw: "بناء الدوائر الكهربية Build Electric Circuits مختبرات الفيزياء والحركة Physics & Motion Labs الكهرباء والمغناطيس والقياس Electricity, Magnetism & Measurement دوائر كهربية كهرباء بطارية لمبة circuit electricity battery", icon: CircuitBoard, title: lang === "ar" ? "بناء الدوائر الكهربية" : "Build Electric Circuits", desc: lang === "ar" ? "وصّل البطارية والأسلاك والمصباح والمقاومات والمفتاح بنفسك على لوحة توصيل — وشاهد التيار يجري والمصباح ينوّر فوراً بفيزياء حقيقية وقانون أوم" : "Wire up the battery, wires, lamp, resistors and switch yourself on a connection board — and watch the current flow and the lamp light up instantly, with real physics and Ohm's law", open: () => setCircuitOpen(true) },
        { id: "magnet", kw: "مختبر المغناطيس والبوصلة Magnet & Compass Lab مختبرات الفيزياء والحركة Physics & Motion Labs الكهرباء والمغناطيس والقياس Electricity, Magnetism & Measurement مغناطيس بوصلة magnet compass", icon: Magnet, title: lang === "ar" ? "مختبر المغناطيس والبوصلة" : "Magnet & Compass Lab", desc: lang === "ar" ? "ثلاث محطات مغناطيسية حقيقية بنموذج القطبين الفعلي: (١) خطوط قوة مرسومة بتكامل مجال مغناطيس قضيبي حقيقي — بتخرج من القطب الشمالي وتلف وتدخل الجنوبي — وبوصلة بتنقلها بين ٨ نقاط حوالين المغناطيس فتستقر إبرتها على اتجاه المجال الحقيقي في كل نقطة مع قوة المجال النسبية، وتحديا تخمين لاتجاه الإبرة (فوق القطب الشمالي بتشاور لفوق بعيدًا عنه، وورا القطب الجنوبي على المحور بتشاور راجعة للمغناطيس)؛ (٢) مغناطيسان قضيبيان بتقلبهم وتحرّر اليمين منهم: الأقطاب المختلفة بتتجاذب وتلزق والمتشابهة بتتنافر وتدفعه لآخر المسار، بقوة قطبين بتتحسب بقانون التربيع العكسي الحقيقي (نص المسافة = أربع أضعاف القوة) وتحدي لزق وتحدي دفعة قوية من ٥ سم أو أقل؛ (٣) مغناطيس كهربي: لفات سلك (٥–٦٠) وتيار (٠–٣ أمبير) وقلب حديدي (×٥) أو هوائي (×١) بيرفع مشابك ورق بعدد حقيقي = اللفات × التيار × معامل القلب ÷ ٦ — وبيفقد مغناطيسيته فورًا لما تقطع التيار، مع تحدي رفع ١٢ مشبك وتحدي لمسة خفيفة من ٤–٦ مشابك بس. و٦ بطاقات تعلّم (القطبان الدائمان، خطوط القوة، التجاذب والتنافر وقانون المسافة، البوصلة والأرض المغناطيس العملاق، المغناطيس الكهربي، المواد المغناطيسية) واختبار ختامي من ٦ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات التلات واكسب شارة «خبير المغناطيس»" : "Three stations of real magnetism on the true two-pole model: (1) field lines drawn by integrating a real bar magnet's field — leaving the north pole, looping round and entering the south — with a compass you move between 8 points around the magnet, its needle settling on the field's real direction at every point with the relative field strength, plus two guess-the-needle challenges (above the north pole it points up, away from the pole; beyond the south pole on the axis it points back at the magnet); (2) two bar magnets you flip and release — unlike poles attract and stick, like poles repel and push the free magnet to the end of the track, with the pole force computed by the real inverse-square law (half the gap = four times the force), a sticking challenge and a strong-push challenge from 5 cm or less; (3) an electromagnet: coil turns (5–60), current (0–3 A) and an iron core (×5) or air core (×1) lifting paper clips by the real count = turns × current × core factor ÷ 6 — and losing its magnetism the instant the current is cut, with a lift-12-clips challenge and a gentle-touch challenge of only 4–6 clips. Plus 6 learn cards (the two eternal poles, field lines, attraction, repulsion & the distance law, the compass & Earth the giant magnet, the electromagnet, magnetic materials) and a 6-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Magnet Master” badge for finishing all three stations", open: () => setMagnetOpen(true) },
        { id: "measure", kw: "مختبر القياس والأدوات Measurement & Tools Lab مختبرات الفيزياء والحركة Physics & Motion Labs الكهرباء والمغناطيس والقياس Electricity, Magnetism & Measurement قياس ادوات مسطرة ميزان measure tools ruler", icon: Ruler, title: lang === "ar" ? "مختبر القياس والأدوات" : "Measurement & Tools Lab", desc: lang === "ar" ? "خمس أدوات قياس حقيقية بين إيديك: مسطرة تقيس بيها أشياء بمقاسها الحقيقي وتحوّل بين المليمتر والسنتيمتر والمتر، ومنقلة تصنع بيها الزوايا وتقرأ درجاتها وتصنّفها (حادة وقائمة ومنفرجة) مع تحدي الزاوية الذهبية، وميزان كفتين توازن بيه الأشياء بأثقال الجرام لحد ما تستوي العارضة، وترمومتر زئبقي من −١٠ لـ١١٠ درجة بعلامات المنهج (تجمّد الماء صفر وجسم الإنسان ٣٧ وغليانه ١٠٠) وتحويل فهرنهايت، وساعة عقارب تضبطها وتقرأ وقتها بالكلام (والربع والنصف وإلا الربع) — مع لوحة وحدات وتحويلات (طول وكتلة وسعة وزمن) واختبار سريع" : "Five real measuring tools in your hands: a ruler to measure true-size objects and convert between millimetres, centimetres and metres; a protractor to build angles, read their degrees and classify them (acute, right, obtuse) with a golden-angle challenge; a beam balance to level against gram weights; a mercury thermometer from −10° to 110° with the curriculum landmarks (water freezes at 0°, the body at 37°, boiling at 100°) and a Fahrenheit conversion; and an analogue clock to set and read in words (quarter past, half past, quarter to) — with a units & conversions board (length, mass, capacity, time) and a quick quiz", open: () => setMeasureOpen(true) },
        { id: "lab", kw: "المختبر التفاعلي Interactive Lab مختبرات الفيزياء والحركة Physics & Motion Labs الكهرباء والمغناطيس والقياس Electricity, Magnetism & Measurement مختبر تجارب معمل lab experiments", icon: FlaskConical, title: t(lang, "labTitle"), desc: t(lang, "labDesc"), open: () => setLabOpen(true) },
      ] },
      { id: "phys-waves", icon: Waves, title: lang === "ar" ? "الضوء والصوت" : "Light & Sound", desc: lang === "ar" ? "مختبر الصوت والموجات والضوء والعدسات والمرايا" : "Sound and waves, light, lenses and mirrors", cards: [
        { id: "sound-lab", kw: "مختبر الصوت والموجات المتقدم Advanced Sound & Waves Lab مختبرات الفيزياء والحركة Physics & Motion Labs الضوء والصوت Light & Sound صوت موجات تردد sound waves frequency", icon: AudioLines, title: lang === "ar" ? "مختبر الصوت والموجات المتقدم" : "Advanced Sound & Waves Lab", desc: lang === "ar" ? "أربع محطات صوت حقيقية: (١) منضدة الموجات — اصنع صوتك بنفسك: اتحكم في التردد (٥٠–١٢٠٠ هرتز) والسعة وشكل الموجة (جيبية ومثلثة ومربعة ومنشارية) وشاهد الموجة بتترسم على شاشة راسم الذبذبات واسمعها حقيقي من جهازك في نفس اللحظة، مع أقرب نغمة موسيقية والطول الموجي وزمن الموجة وشدة الصوت التقريبية بالديسيبل وشريط مدى سمع الإنسان من تحت الصوتية لفوق الصوتية وتحدي مطابقة الموجة الذهبية؛ (٢) الأوتار المهتزة بقانون الوتر الحقيقي f = (1/2L)·√(T/μ) — غيّر الطول والشد والسمك وشاهد الموجة الواقفة وتوافقياتها واعزف النغمة اللي الفيزياء بتتوقعها، واضبط الوتر على «لا» ٤٤٠؛ (٣) الصدى — صفّق لحائط على مسافة تختارها واسمع الصدى بعد زمنه الحقيقي رايح جاي t = 2d/343 زي سونار السفن وخفافيش الليل؛ (٤) تأثير دوبلر — صفارة بتعدّي من جنبك بسرعة لحد ٦٠ م/ث فتتضغط موجاتها وهي جاية وتسمعها أحدّ وتتمدّد وهي ماشية. وبعدين ستة تحديات عملية وست بطاقات تعلّم واختبار ختامي من ٨ أسئلة بنقاط حقيقية وشارة «خبير الصوت والموجات»" : "Four real sound stations: (1) the wave bench — build your own sound: control the frequency (50–1,200 Hz), the amplitude and the waveform (sine, triangle, square and sawtooth), watch the wave draw itself on an oscilloscope and hear it for real from your device at the same moment, with the nearest musical note, the wavelength and the period, an approximate loudness in decibels, a human hearing-range strip from infrasound to ultrasound and the match-the-golden-wave challenge; (2) vibrating strings on the real string law f = (1/2L)·√(T/μ) — change the length, tension and thickness, watch the standing wave and its harmonics, pluck the exact note physics predicts, and tune the string to A 440; (3) the echo — clap toward a wall at a distance you choose and hear the echo after its true round-trip time t = 2d/343, like ships' sonar and bats at night; (4) the Doppler effect — a siren speeds past you at up to 60 m/s, its waves bunching up as it comes so you hear it higher and stretching as it leaves. Then six hands-on challenges, six learn cards, an 8-question final quiz paying real points and the “Sound & Waves Expert” badge", open: () => setSoundLabOpen(true) },
        { id: "optics", kw: "مختبر الضوء والعدسات والمرايا Light, Lenses & Mirrors Lab مختبرات الفيزياء والحركة Physics & Motion Labs الضوء والصوت Light & Sound ضوء عدسات مرايا انكسار light lenses mirrors optics", icon: Eye, title: lang === "ar" ? "مختبر الضوء والعدسات والمرايا" : "Light, Lenses & Mirrors Lab", desc: lang === "ar" ? "حرّك الجسم والعدسة أو المرآة بنفسك وشاهد الصورة وهي بتتكوّن قدامك لحظيًا: أربع محطات (عدسة محدبة ومقعرة ومرآة مقعرة ومحدبة)، والأشعة الأساسية الثلاثة بتترسم بقانون العدسات والمرايا الحقيقي — صورة حقيقية مقلوبة أو خيالية معتدلة، مكبرة أو مصغرة، مع بُعد الصورة والتكبير لحظيًا وبطاقة هوية للصورة وأوضاع الكتاب الجاهزة وتحدي الصورة الذهبية واختبار سريع" : "Move the object and the lens or mirror yourself and watch the image form live in front of you: four stations (convex and concave lenses, concave and convex mirrors) with the three principal rays traced by the real lens & mirror law — a real inverted image or a virtual upright one, magnified or shrunk, with the live image distance and magnification, an image identity card, ready textbook positions, a golden-image challenge and a quick quiz", open: () => setOpticsOpen(true) },
      ] },
      { id: "chem", icon: FlaskConical, title: lang === "ar" ? "الكيمياء والألوان" : "Chemistry & Colours", desc: lang === "ar" ? "المعمل الافتراضي ومطبخ الكيمياء وخلط الألوان والطب الشرعي" : "Virtual lab, chemistry kitchen, colour mixing and forensics", cards: [
        { id: "chem-lab", kw: "معمل الكيمياء الافتراضي Virtual Chemistry Lab الكيمياء والرياضيات Chemistry & Maths الكيمياء والألوان Chemistry & Colours كيمياء معمل تفاعلات chemistry reactions", icon: FlaskConical, title: lang === "ar" ? "معمل الكيمياء الافتراضي" : "Virtual Chemistry Lab", desc: lang === "ar" ? "اخلط أي مادتين بأمان وشاهد التفاعل الحقيقي: فوران غاز وتغيّر لون وراسب وحرارة تعادل — مع المعادلة والشرح وسجل اكتشافاتك" : "Mix any two substances safely and watch the real reaction: fizzing gas, colour changes, precipitates and neutralisation heat — with the equation, the explanation and your discovery journal", open: () => setChemLabOpen(true) },
        { id: "kitchen-chem", kw: "مطبخ الكيمياء Chemistry Kitchen الكيمياء والرياضيات Chemistry & Maths الكيمياء والألوان Chemistry & Colours مطبخ كيمياء اكل تخمير kitchen chemistry food", icon: ChefHat, title: lang === "ar" ? "مطبخ الكيمياء" : "Chemistry Kitchen", desc: lang === "ar" ? "المطبخ هو أول معمل كيمياء في حياتك — ٣ محطات تجارب أكل آمنة: (١) تخمير العجينة بخميرة حية: اتحكم في حرارة الماء (البارد بيبطّأها، والدافئ ٣٥–٤٠° بيصحّيها بأقصى سرعة، والسخن فوق ٥٢° بيموّتها) والسكر اللي هو أكلها ووقت الانتظار، وشاهد العجينة وهي بترتفع بفقاعات ثاني أكسيد الكربون لحد ما تحقق ارتفاع ٦٥٪؛ (٢) إذابة السكر في ١٠٠ مل ماء ضد حدّ الذوبان الحقيقي اللي بيزيد مع الحرارة (حوالي ٢٠٠ جم عند ٢٠° و٣٦٠ جم عند ٨٠°) — والتقليب وتكسير البلّورات بيغيّروا السرعة بس مش الحدّ، والزيادة عن الحدّ بتفضل بلّورات في القاع (محلول مشبّع)، والتحدي تذوّب ٢٤٠ جم بالكامل؛ (٣) كاشف الكرنب الأحمر: صبغة الأنثوسيانين بتقرأ الحمضية باللون (وردي في الحمض وبنفسجي في المتعادل وأزرق وأخضر في القلوي) — اختبر الليمون والخلّ والماء ومحلول البيكربونات وماء الصابون على مقياس pH، وبعدين اعرف السائل الغامض من لونه لوحده. مع ٦ بطاقات علم (التخمير، الحرارة والإنزيمات، الإذابة، التشبّع، الكواشف، أمان المطبخ) وتنبيه أمان تحت كل تجربة واختبار سريع من ٦ أسئلة" : "The kitchen is the first chemistry lab of your life — 3 safe food-experiment stations: (1) dough fermentation with living yeast: control the water temperature (cold slows it, warm 35–40° wakes it at full speed, hotter than 52° kills it), the sugar that is its food and the waiting time, and watch the dough rise on carbon-dioxide bubbles until you reach a 65% rise; (2) dissolving sugar in 100 ml of water against the real solubility limit that grows with heat (about 200 g at 20° and 360 g at 80°) — stirring and crushing crystals change only the speed, never the limit, and anything past the limit stays as crystals at the bottom (a saturated solution), with the challenge of dissolving a full 240 g; (3) the red-cabbage indicator: the anthocyanin pigment reads acidity by colour (pink in acids, purple when neutral, blue and green in alkalis) — test lemon, vinegar, water, baking-soda solution and soapy water on the pH scale, then identify the mystery liquid from its colour alone. With 6 science cards (fermentation, temperature & enzymes, dissolving, saturation, indicators, kitchen safety), a safety note under every experiment and a quick 6-question quiz", open: () => setKitchenChemOpen(true) },
        { id: "color-mix", kw: "مختبر خلط الألوان Colour Mixing Lab الكيمياء والرياضيات Chemistry & Maths الكيمياء والألوان Chemistry & Colours الوان خلط colors mixing", icon: Palette, title: lang === "ar" ? "مختبر خلط الألوان" : "Colour Mixing Lab", desc: lang === "ar" ? "اخلط الألوان الأساسية الثلاثة (الأحمر والأصفر والأزرق) نقطة نقطة واكتشف الألوان الجديدة اللي بتتولد منها: البرتقالي والأخضر والبنفسجي والبني، مع سجل اكتشافات لكل لون جديد توصله أول مرة — واتعلم تصنع درجات كل لون: سلّم من سبع درجات من الغامق بالأسود للنقي للفاتح بالأبيض، ومنزلقات تفتيح وتغميق حرة، وبعدين شوف الفرق بنفسك بين خلط الدهان وخلط الضوء (كشافات أحمر وأخضر وأزرق بتجمع لحد الأبيض)، وتحدي لون هدف بتصنعه بوصفتك ويتفحص بمسافة اللون الحقيقية، واختبار سريع" : "Mix the three paint primaries (red, yellow and blue) drop by drop and discover the new colours born from them — orange, green, purple and brown — with a discovery journal for every colour you reach first, then learn to make every shade of a colour: a seven-step ladder from black-darkened shades through the pure colour to white-lightened tints, free lightening and darkening sliders, the difference between mixing paint and mixing light with your own eyes (red, green and blue lamps adding up to white), a target-colour challenge you reproduce with your own recipe and that is checked by real colour distance, and a quick quiz", open: () => setColorMixOpen(true) },
        { id: "forensic", kw: "مختبر الطب الشرعي Forensic Science Lab الكيمياء والرياضيات Chemistry & Maths الكيمياء والألوان Chemistry & Colours طب شرعي بصمات تحقيق forensic detective fingerprints", icon: ScanSearch, title: lang === "ar" ? "مختبر الطب الشرعي" : "Forensic Science Lab", desc: lang === "ar" ? "كل تلامس يترك أثرًا: تعرّف على عائلات البصمات الثلاث (حلقة ٦٥٪ ودوّامة ٣٠٪ وقوس ٥٪) على بصمات مرسومة بخطوطها الحقيقية، وطابق بصمة الدليل بصاحبها بعلاماتها الدقيقة، وميّز الألياف تحت المجهر (قطن ملتوٍ وصوف بقشور وبوليستر أملس وحرير لامع)، وافصل أصباغ الحبر بالكروماتوجرافيا واحسب قيمة Rf لكل صبغة لتطابق القلم الصح، ثم حل قضيتين (كأس البطولة ومخطوطة المكتبة) بالأدلة الثلاثة معًا، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «المحقق العلمي»" : "Every contact leaves a trace: identify the three fingerprint families (loop 65%, whorl 30%, arch 5%) on prints drawn with real ridge patterns, match the evidence print to its owner by its minutiae, tell fibres apart under the microscope (twisted cotton, scaly wool, smooth polyester, shiny silk), separate ink dyes by chromatography and use each dye Rf value to find the right pen, then solve two cases (the championship trophy and the library manuscript) from all three clues together, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Scientific Detective badge for finishing all six challenges", open: () => setForensicOpen(true) },
        { id: "science-detective", kw: "ميزات متقدمة advanced features جديدة new محقق جرائم علمية Science Detective الكيمياء والرياضيات Chemistry Maths الكيمياء والألوان Chemistry Colours محقق جريمة أدلة مشتبهين معمل تحقيق detective crime clues suspects lab investigation", icon: ScanSearch, title: lang === "ar" ? "محقق جرائم علمية" : "Science Detective", desc: lang === "ar" ? "سرقة في معمل المدرسة وأربعة مشتبهين وستة أدلة بعضها مضلّل: افحص الأدلة ورتّب الخط الزمني واكشف الجاني الحقيقي، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «محقق الأدلة»" : "A theft in the school lab, four suspects and six clues — some misleading: examine the evidence, order the timeline and unmask the real culprit, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Evidence Detective badge", open: () => setLegendaryOpen("science-detective") },
        { id: "limitless-lab", kw: "ميزات متقدمة advanced features جديدة new معمل بلا حدود Limitless Lab الفيزياء والكيمياء والرياضيات Physics Chemistry Maths الكيمياء والألوان بركان صوديوم برق صاروخ تجارب خطيرة volcano sodium lightning rocket dangerous experiments", icon: FlaskConical, title: lang === "ar" ? "معمل بلا حدود" : "The Limitless Lab", desc: lang === "ar" ? "التجارب الخطيرة الممنوعة في معمل المدرسة — بركان وصوديوم في الماء وبرق وصاروخ وثلج جاف — بأمان كامل وبقوانين علمية حقيقية، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «عالم المعمل اللامحدود»" : "The dangerous experiments banned in school labs — volcano, sodium in water, lightning, rocket, dry ice — in complete safety with real science, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Limitless Lab Scientist badge", open: () => setLegendaryOpen("limitless-lab") },
      ] },
      { id: "math", icon: Sigma, title: lang === "ar" ? "الرياضيات والهندسة" : "Maths & Geometry", desc: lang === "ar" ? "الرسم الهندسي والاحتمالات ورسم الدوال" : "Geometry drawing, probability and function graphs", cards: [
        { id: "geometry", kw: "رسم هندسي تفاعلي Interactive Geometric Drawing الكيمياء والرياضيات Chemistry & Maths الرياضيات والهندسة Maths & Geometry رسم هندسي اشكال geometry drawing shapes", icon: DraftingCompass, title: lang === "ar" ? "رسم هندسي تفاعلي" : "Interactive Geometric Drawing", desc: lang === "ar" ? "إنشاءات هندسية بالمسطرة والفرجار خطوة بخطوة: المنصّف العمودي ومنصّف الزاوية والمثلث متساوي الأضلاع والعمود من نقطة — وكل خطوة بتتصحح فوراً" : "Ruler-and-compass constructions step by step: the perpendicular bisector, the angle bisector, the equilateral triangle and a perpendicular from a point — every step checked instantly", open: () => setGeometryOpen(true) },
        { id: "probability", kw: "مختبر الاحتمالات Probability Lab الكيمياء والرياضيات Chemistry & Maths الرياضيات والهندسة Maths & Geometry احتمالات نرد عملة probability dice coin", icon: Dices, title: lang === "ar" ? "مختبر الاحتمالات" : "Probability Lab", desc: lang === "ar" ? "ارمِ العملة والنرد بنفسك وقارن التكرار المشاهد بالاحتمال النظري، واكتشف ليه مجموع ٧ في نردين هو الأشهر بـ٦ طرق من ٣٦، ثم تابع قانون الأعداد الكبيرة وهو يقرّب النسبة من النظرية من غير ما يعوّض الماضي، والعب مفارقة مونت هول بابًا بابًا وحاكِ مئات الألعاب لتشوف التبديل يكسب الثلثين، واسحب عينات من مدرسة تأييدها الحقيقي ٥٢٪ لتشوف كيف تضلّلك عينة فريق الرياضة أو المكتبة مهما كبرت، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير الاحتمالات»" : "Flip coins and roll dice yourself and compare observed frequencies with exact theoretical probabilities, discover why a two-dice sum of 7 is most common with 6 ways out of 36, follow the law of large numbers as it pulls the percentage toward theory without compensating for the past, play the Monty Hall paradox door by door and simulate hundreds of games to see switching win two-thirds, and draw samples from a school whose true support is 52% to see how sports-team or library samples mislead at any size, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Probability Expert badge for finishing all six challenges", open: () => setProbabilityOpen(true) },
        { id: "func-graph", kw: "رسم بياني تفاعلي للدوال Interactive Function Grapher الكيمياء والرياضيات Chemistry & Maths الرياضيات والهندسة Maths & Geometry دوال رسم بياني functions graph", icon: TrendingUp, title: lang === "ar" ? "رسم بياني تفاعلي للدوال" : "Interactive Function Grapher", desc: lang === "ar" ? "حرّك معاملات الدالة بالمنزلقات وشاهد المنحنى وهو بيتحرك قدامك لحظيًا على المستوى الإحداثي: أربع عائلات من المنهج (خطية وتربيعية وقيمة مطلقة وجيبية) — مع المعادلة وهي بتتكتب لوحدها، والرأس والجذور والمميز كنقط على الرسم، وبطاقة هوية حية للمنحنى، ونقطة بتتزحلق على المنحنى تقرأ إحداثياتها، وتحدي مطابقة المنحنى الذهبي واختبار سريع" : "Steer a function's coefficients with sliders and watch the curve move in front of you in real time on the coordinate plane: four curriculum families (linear, quadratic, absolute value and sine) — with the equation writing itself, the vertex, roots and discriminant dotted on the graph, a live identity card for the curve, a point sliding along it reading its coordinates, a match-the-golden-curve challenge and a quick quiz", open: () => setFuncGraphOpen(true) },
      ] },
    ] },
    { id: "body-nature", icon: Leaf, tint: "body-nature", title: lang === "ar" ? "الجسم والطبيعة والصحة" : "Body, Nature & Health", desc: lang === "ar" ? "جسم الإنسان والحياة والماء والطقس والرياضة والصحة" : "The human body, living things, water, weather, sport and health", subfolders: [
      { id: "nature-body", icon: Heart, title: lang === "ar" ? "جسم الإنسان" : "The Human Body", desc: lang === "ar" ? "رحلة الدم والخلية والقلب والمناعة والوراثة" : "Blood journey, cell, heart, immunity and genetics", cards: [
        { id: "body-journey", kw: "ميزات متقدمة advanced features جديدة new رحلة سينمائية جوه جسم الإنسان Cinematic Journey Inside the Body الطبيعة والجسم والأرض Nature Body جسم الإنسان دم قلب رئتين مخ شرايين أوردة blood heart lungs brain journey", icon: Heart, title: lang === "ar" ? "رحلة سينمائية جوه جسم الإنسان" : "Cinematic Journey Inside the Body", desc: lang === "ar" ? "أنت خلية دم حمراء: من القلب للرئتين، في الشرايين للمخ والعضلات، ورجوعًا في الأوردة — مشاهد متحركة وشرح صوتي وسؤال في كل محطة، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مسافر الدم»" : "You are a red blood cell: heart to lungs, through arteries to brain and muscles, back through veins — animated scenes, voice narration and a station question each stop, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Blood Traveller badge", open: () => setLegendaryOpen("body-journey") },
        { id: "genetics", kw: "مختبر الوراثة والجينات Genetics & Heredity Lab الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life وراثة جينات dna genetics genes", icon: Dna, title: lang === "ar" ? "مختبر الوراثة والجينات" : "Genetics & Heredity Lab", desc: lang === "ar" ? "ليه ابن أبوين عيونهم بنية ممكن يطلع عيونه زرقاء؟ ست صفات (لون بذرة البازلاء وزهرتها وطولها عند مندل، وشحمة الأذن ولف اللسان ولون العين بنموذج مبسط) بتختار تركيب كل أب فيها (نقي سائد أو هجين حامل أو نقي متنحٍّ) ومربع بانيت بيتحسب خانة خانة قدامك بنسب التركيب الجيني والشكل الظاهري — ومحاكاة نسل بتولّد ١٠ أو ٥٠ أو ١٠٠ ابن من نفس التزاوج، كل ابن بياخد أليل عشوائي من كل أب، فتشوف النسب الحقيقية وهي بتقرب من توقع المربع كل ما العيلة تكبر. ٦ بطاقات تعلّم (مندل والبازلاء، الجين والأليل والكروموسوم، السائد والمتنحي، التركيب الجيني والشكل الظاهري، قراءة مربع بانيت، الحاملون والاحتمالات وحدود النموذج) و٦ تحديات واختبار ختامي من ٨ أسئلة بتتولّد من تزاوجات حقيقية، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير الجينات»" : "Why can two brown-eyed parents have a blue-eyed child? Six traits (Mendel's pea seed colour, flower colour and height, plus earlobe, tongue rolling and eye colour in the simplified model): set each parent's genotype (pure dominant, hybrid carrier or pure recessive) and the Punnett square is computed box by box in front of you with genotype and phenotype ratios — plus an offspring simulation breeding 10, 50 or 100 children from the same cross, each drawing a random allele from each parent, so you watch the real ratios close in on the square's prediction as the family grows. Six learn cards (Mendel and the peas, gene, allele and chromosome, dominant and recessive, genotype and phenotype, reading a Punnett square, carriers, probability and the model's limits), 6 challenges and an 8-question final quiz generated from real crosses, with 2 real account points per correct answer, your progress saved on your device and the 'Gene Expert' badge for finishing all six challenges", open: () => setGeneticsOpen(true) },
        { id: "cell", kw: "رحلة داخل الخلية الحية Journey Inside the Living Cell الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life خلية حية cell biology", icon: Dna, title: lang === "ar" ? "رحلة داخل الخلية الحية" : "Journey Inside the Living Cell", desc: lang === "ar" ? "ادخل جوه الخلية الحية نفسها: خلية حيوانية ونباتية مرسومة قدامك، وكل عضية فيها (النواة والميتوكوندريا والريبوسومات وجهاز جولجي والبلاستيدات الخضراء…) بتضغط عليها في مكانها فتتعرف على وظيفتها ولقبها ومعلومة عنها و«ماذا لو غابت؟» — مع جولة موجّهة عضية عضية، وعدّاد اكتشاف لـ١١ عضية في الخليتين، و«رحلة البروتين» اللي بتسافر بيك مع بروتين واحد من الوصفة في النواة لحد باب الخلية، وتحدي تسمية بيخفي الأسماء ويطلب منك تضغط العضية الصح على الرسم، واختبار سريع من ٦ أسئلة بيديك نقط حقيقية" : "Step inside the living cell itself: a drawn animal and plant cell in front of you, and every organelle in it (the nucleus, mitochondria, ribosomes, Golgi apparatus, chloroplasts…) is tapped in its place to reveal its job, its nickname, a fact about it and “what if it were missing?” — with a guided organelle-by-organelle tour, a discovery counter for 11 organelles across both cells, a “Protein Journey” that travels with one protein from the recipe in the nucleus to the cell's door, a label challenge that hides the names and asks you to tap the right organelle on the drawing, and a quick 6-question quiz that pays real points", open: () => setCellOpen(true) },
        { id: "heart-pulse", kw: "محاكاة القلب والنبض Heart & Pulse Simulation الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life قلب نبض heart pulse", icon: Heart, title: lang === "ar" ? "محاكاة القلب والنبض" : "Heart & Pulse Simulation", desc: lang === "ar" ? "شغّل قلبًا حيًا بينبض قدامك بسرعته الحقيقية: قلب نابض ورسم تخطيط قلب (ECG) حي بموجات P وQRS وT بيتحرك بسرعة نبضك، ولوحة علامات حيوية كاملة (النبض وأكسجين الدم SpO₂ والتنفس وضخّ القلب والضغط) — غيّر مجهودك بين ٦ مستويات (نوم عميق ٥٢ نبضة، راحة ٧٢، مشي ٩٦، جري خفيف ١٢٨، جري سريع ١٥٨، مجهود أقصى ١٨٢) أو حرّك منزلق المجهود بنفسك وشاهد القلب والرسم والأكسجين والتنفس بيتغيروا مع بعض لحظيًا بفيزيولوجيا حقيقية، مع صوت نبض اختياري وعدّاد نبضات، ومقطع قلب تفاعلي من ٨ أجزاء (الأذينان والبطينان والأورطي والشريان الرئوي والصمامات ومنظّم النبض)، ورحلة دم متحركة في الدورتين الصغرى والكبرى، واختبار سريع من ٦ أسئلة" : "Run a living heart beating in front of you at its true rate: a beating heart and a live ECG trace with real P, QRS and T waves moving at your pulse speed, and a full vitals board (rate, blood oxygen SpO2, breathing, cardiac output and pressure) — switch your effort across 6 levels (deep sleep 52 bpm, rest 72, walking 96, jogging 128, fast running 158, maximum effort 182) or drag the effort slider yourself and watch the heart, the trace, oxygen and breathing all change together live with real physiology, with an optional heartbeat sound and a beat counter, a tappable 8-part heart cross-section (both atria, both ventricles, aorta, pulmonary artery, valves and the pacemaker node), an animated blood journey through both circuits, and a quick 6-question quiz", open: () => setHeartPulseOpen(true) },
        { id: "immune", kw: "محاكاة جهاز المناعة Immune System Simulation الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life مناعة فيروسات بكتيريا immune viruses", icon: ShieldPlus, title: lang === "ar" ? "محاكاة جهاز المناعة" : "Immune System Simulation", desc: lang === "ar" ? "جيش جسمك المنظم في موجات عدوى حقيقية الإيقاع: اختر فيروسًا أو بكتيريا أو فطرًا وجرعة البداية، وشغّل ١٤ يومًا كأول مواجهة أو بعد اللقاح أو موجة ثانية بذاكرة مناعية أو ضد متحور متغير — وعاء دموي مرسوم فيه خلايا حمراء وبيضاء وميكروبات وأجسام مضادة على شكل Y، ورسم بياني يقارن حمل الميكروب بالأجسام المضادة، فتشوف ليه الذاكرة بتخلي الذروة أقل والحسم أسرع وليه المتحور يهرب جزئيًا. وتعرّف على ٦ مدافعين (المتعادلة والبلعمية والمتغصنة والبائية والتائية المساعدة والقاتلة) والعب مطابقة الجسم المضاد مع مستضده، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس المناعة»" : "Your body's organised army in realistically paced infection waves: choose a virus, bacterium or fungus and the starting dose, then run 14 days as a first encounter, after vaccination, as a second wave with immune memory, or against a changed variant — a drawn blood vessel with red and white cells, microbes and Y-shaped antibodies, and a chart comparing pathogen load with antibodies, so you see why memory lowers the peak and clears sooner and why a variant partly escapes. Meet six defenders (neutrophil, macrophage, dendritic, B cell, helper and cytotoxic T cells), play antibody-to-antigen matching, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Immune Guardian badge for finishing all six challenges", open: () => setImmuneOpen(true) },
        { id: "osmosis", kw: "مختبر الانتشار والتناضح Diffusion & Osmosis Lab الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life انتشار تناضح اسموزية diffusion osmosis", icon: Droplets, title: lang === "ar" ? "مختبر الانتشار والتناضح" : "Diffusion & Osmosis Lab", desc: lang === "ar" ? "كيف تعبر المواد غشاء الخلية؟ شغّل خزان جسيمات يفصله غشاء ذو مسام: الصغيرة تنتشر مع منحدر التركيز حتى الاتزان الديناميكي والكبيرة (كحجم النشا) ترتد، والحرارة تسرّع كل شيء. وحرّك منزلق الملح حول خلية دم حمراء وخلية نباتية: ماء مقطر ينفجر به الدم ويمتلئ به النبات، ومحلول وريدي ٠٫٩٪ متعادل، وماء بحر ٣٫٥٪ يكمش الدم ويبلزم النبات — مع تجربة شرائح البطاطس الشهيرة ورسم نقطة التعادل، وتأثير الملح في الخيار المملح وحفظ الطعام، وبوّاب غشاء تصنّف عنده ٨ جزيئات بين انتشار بسيط وميسّر ونقل نشط بـATP ومحجوب، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس الغشاء الخلوي»" : "How do substances cross the cell membrane? Run a particle tank split by a porous membrane: small particles diffuse down the concentration gradient to dynamic equilibrium, large ones (starch-sized) bounce off, and heat speeds everything. Move the salt slider around a red blood cell and a plant cell: distilled water bursts the blood cell and makes the plant turgid, 0.9% IV saline is isotonic, and 3.5% seawater crenates blood and plasmolyses the plant — with the famous potato-strip practical and its zero-crossing graph, the salt effect in salted cucumber and food preservation, and a membrane gatekeeper classifying 8 molecules between simple and facilitated diffusion, ATP active transport and blocked, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Membrane Guardian badge for finishing all six challenges", open: () => setOsmosisOpen(true) },
        { id: "virtual-doctor", kw: "ميزات متقدمة advanced features جديدة new طبيب افتراضي تعليمي Virtual Doctor (Educational) الطبيعة والجسم والأرض Nature Body Earth جسم الإنسان Human Body طبيب تشخيص أعراض فحوصات نبض حرارة doctor diagnosis symptoms tests pulse temperature", icon: Stethoscope, title: lang === "ar" ? "طبيب افتراضي تعليمي" : "Virtual Doctor (Educational)", desc: lang === "ar" ? "شخّص أربع حالات تعليمية من الأعراض والفحوصات، وجرّب محاكي العلامات الحيوية (نبض وحرارة وأكسجين) — تعليم فقط وليس بديلًا عن الطبيب، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «طبيب المستقبل»" : "Diagnose four teaching cases from symptoms and tests, and try the vital-signs simulator (pulse, temperature, oxygen) — education only, never a substitute for a doctor, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Future Doctor badge", open: () => setLegendaryOpen("virtual-doctor") },
      ] },
      { id: "nature-life", icon: Leaf, title: lang === "ar" ? "الحياة والنبات والبيئة الحية" : "Life, Plants & Living World", desc: lang === "ar" ? "الانتخاب الطبيعي والنحل والنبات والبناء الضوئي ومكافحة الأوبئة" : "Natural selection, bees, plants, photosynthesis and epidemics", cards: [
        { id: "natural-selection", kw: "محاكاة الانتخاب الطبيعي Natural Selection Simulation الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life انتخاب طبيعي تطور natural selection evolution", icon: Bird, title: lang === "ar" ? "محاكاة الانتخاب الطبيعي" : "Natural Selection Simulation", desc: lang === "ar" ? "كيف تتغير الكائنات عبر الأجيال دون مخطط؟ سوّد جذوع الفراشات المنقّطة بالسخام فتنتشر الغامقة، ثم نظّف الهواء فتعود الفاتحة — ٣٠ جيلًا بأليل سائد وطيور تنتقي المكشوف. وغيّر غذاء عصافير داروين بين بذور صغيرة وكبيرة صلبة وحشرات فيزحف متوسط عمق المنقار بمعادلة المربّي، وأطفئ مكونات الانتخاب الثلاثة (التنوّع والوراثة والانتخاب) واحدًا واحدًا لتكتشف أن التطور لا يحدث إلا بها كلها، واصطد الفراشات مكشوفة التمويه بعين الطائر، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «راصد الانتخاب الطبيعي»" : "How do living things change across generations with no planner? Blacken the peppered moths' trunks with soot and the dark form spreads, then clean the air and the light form returns — 30 generations with a dominant allele and birds selecting the exposed. Change Darwin's finches' food between small seeds, large hard seeds and insects and the average beak depth creeps by the breeder's equation, switch off the three ingredients of selection (variation, inheritance, selection) one by one to discover evolution needs all of them, and hunt badly camouflaged moths with a bird's eye, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Natural Selection Observer badge for finishing all six challenges", open: () => setNaturalSelectionOpen(true) },
        { id: "bee-colony", kw: "خلية النحل والتلقيح Bee Colony & Pollination الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life نحل تلقيح عسل bees pollination honey", icon: Hexagon, title: lang === "ar" ? "خلية النحل والتلقيح" : "Bee Colony & Pollination", desc: lang === "ar" ? "مدينة من ٥٠ ألف أنثى بلا رئيس: تعرّف على الملكة والعاملات والذكور، وكبّر عاملة واحدة من منظّفة لممرّضة لبنّاءة لحارسة لجامعة رحيق، وارقص رقصة الاهتزاز فزاوية الخط عن العمودي هي زاوية الغذاء عن الشمس ومدته هي المسافة، وفكّ شفرة ٤ رقصات، وحرّك زيارات النحل لكل زهرة وشاهد عقد ثمار اللوز والتفاح والفراولة والخيار ينهار بلا نحل وينجو القمح بالرياح، وبخّر ماء الرحيق من ٨٠٪ إلى ١٧٫٥٪ لتصنع العسل، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس الخلية»" : "A city of 50,000 females with no boss: meet the queen, workers and drones, age one worker from cleaner to nurse to builder to guard to forager, dance the waggle dance where the run angle from vertical is the food angle from the sun and its duration is the distance, decode 4 dances, move bee visits per flower and watch almond, apple, strawberry and cucumber fruit set collapse with no bees while wheat survives by wind, and evaporate nectar water from 80% to 17.5% to make honey, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Hive Guardian badge for finishing all six challenges", open: () => setBeeColonyOpen(true) },
        { id: "plant", kw: "محاكاة زراعة ونمو النبات Plant Growing Simulation الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life نبات زراعة نمو plant growing", icon: Sprout, title: lang === "ar" ? "محاكاة زراعة ونمو النبات" : "Plant Growing Simulation", desc: lang === "ar" ? "ازرع طماطم أو عبّاد شمس أو نعناع وربّيه يوم بيوم: اتحكم في ماء الري وساعات الشمس ونوع التربة (طميية أو رملية أو طينية) وشاهد النبات بيكبر من بذرة لزهرة لثمرة — أو بيذبل ويموت لو أهملته أو غرّقته، مع يوميات علمية تشرح كل يوم" : "Plant tomato, sunflower or mint and raise it day by day: control watering, sun hours and soil type (loam, sand or clay) and watch the plant grow from seed to flower to fruit — or wilt and die if neglected or drowned, with a daily science diary", open: () => setPlantOpen(true) },
        { id: "photo", kw: "محاكاة البناء الضوئي Photosynthesis Simulation الطبيعة والجسم والأرض Nature, Body & Earth جسم الإنسان والحياة Human Body & Life بناء ضوئي نبات photosynthesis plant", icon: Sprout, title: lang === "ar" ? "محاكاة البناء الضوئي" : "Photosynthesis Simulation", desc: lang === "ar" ? "نبات حي بيصنع غذاءه قدامك بنموذج علمي حقيقي — قانون الحد الأدنى: اتحكم في أربعة عوامل (الضوء والماء وثاني أكسيد الكربون ٠–١٦٠٠ جزء/مليون والحرارة ٠–٤٥°) وكل عامل له منحنى إمكانية حقيقي (الضوء بيشبّع بسرعة، والماء بيشبّع عند رطوبة ٧٥٪، وثاني أكسيد الكربون بيشبّع ببطء، والحرارة على منحنى الإنزيمات بأمثل ٢٨° وبتنهار عند ٤٥° لما الإنزيمات تتمسخ) — والمعدل الحقيقي بيساوي أضعف عامل فيهم وبيتسمّى قدامك «العامل المحدد». فقاعات الأكسجين بتتصاعد من الورقة على قد المعدل (عدّ فقاعات نبات الماء لحد حوالي ١١٠ في الدقيقة)، وكل ثانية تشغيل = ساعة نباتية بينتج فيها الجلوكوز (لحد ٣٠ جم/ساعة) وبيكبر النبات في خمس مراحل لحد ما يزهّر. سيناريوهات جاهزة (يوم مشمس ويوم غائم وظهر صحراوي وبيت زجاجي مثالي)، ومحطة رسم خاصة بترسم منحنى العامل المحدد نفسه من النموذج: المعدل ضد الضوء بيطلع وبعدين بيثبت على سقف بيفرضه ثاني أكسيد الكربون — ورفع الغاز بيرفع السقف نفسه. ٦ تحديات اتأكدت قابليتها ضد النموذج (كفاءة قصوى ٨٥٪، اجعل ثاني أكسيد الكربون هو المحدد عند ٥١٪، عاصفة ٩٠ فقاعة، حصاد ٦٠ جم جلوكوز، سقف رسم ٩٠٪، وإنقاذ النبات من ٤٢° لمعدل فوق ٧٠٪) و٦ بطاقات تعلّم (المعادلة، الورقة المصنع والبلاستيدات، تشبّع الضوء، العامل المحدد، الحرارة والإنزيمات، أهمية العملية للأرض) واختبار ختامي من ٦ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات واكسب شارة «خبير البناء الضوئي»" : "A living plant making its food in front of you on a real scientific model — the law of the minimum: control four factors (light, water, carbon dioxide 0–1600 ppm and temperature 0–45°), each with its own honest potential curve (light saturating fast, water saturating at 75% moisture, carbon dioxide saturating slowly, and temperature on the enzyme curve with a 28° optimum collapsing at 45° as the enzymes denature) — and the real rate equals the weakest of them, named in front of you as “the limiting factor”. Oxygen bubbles rise off the leaf at the rate's own pace (the pondweed bubble count, up to about 110 a minute), and every second of running is one plant hour producing glucose (up to 30 g/h) while the plant grows through five stages until it flowers. Ready scenarios (a sunny day, a cloudy day, desert noon and a perfect greenhouse), and its own graph station drawing the limiting-factor curve from the model itself: the rate against light climbing then flattening onto a ceiling imposed by carbon dioxide — and raising the gas raises the ceiling itself. Six challenges verified against the model (85% peak efficiency, making CO₂ the limiter at 51%, a 90-bubble storm, a 60 g glucose harvest, a 90% graph ceiling, and rescuing the plant from 42° back above 70%), 6 learn cards (the equation, the leaf factory & chloroplasts, light saturation, the limiting factor, temperature & enzymes, why the process matters to Earth) and a 6-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Photosynthesis Expert” badge for finishing the stations", open: () => setPhotoOpen(true) },
        { id: "epidemic", kw: "مكافحة وباء في مدينة Epidemic Control الطبيعة والجسم والأرض Nature Body Earth جسم الإنسان والحياة Human Body Life وباء فيروس تطعيم إغلاق مستشفى انتشار epidemic virus vaccination lockdown hospital spread", icon: Biohazard, title: lang === "ar" ? "مكافحة وباء في مدينة" : "Epidemic Control", desc: lang === "ar" ? "مسؤول صحة مدينة ١٠٠ ألف: نموذج انتشار SIR حقيقي أسبوع بأسبوع، وإغلاق وكمامات وفحص وعزل وتطعيم بينزّلوا رقم R وبيكلفوا الاقتصاد وصبر الناس، ومستشفيات لازم ما تنهارش و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حامي المدينة»" : "Health chief of a city of 100,000: a real SIR spread model week by week, closures, masks, testing, isolation and vaccination pushing R down at economy and patience cost, with hospitals that must not collapse. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the City Guardian badge", open: () => setEpidemicOpen(true) },
        { id: "smart-farmer", kw: "ميزات متقدمة advanced features جديدة new مزارع ذكي Smart Farmer الطبيعة والجسم والأرض Nature Body Earth الحياة والنبات والبيئة الحية Life Plants Living World زراعة مزارع قمح قطن ري طقس موسم حصاد farming farmer wheat cotton irrigation weather season harvest", icon: Tractor, title: lang === "ar" ? "مزارع ذكي" : "Smart Farmer", desc: lang === "ar" ? "ازرع قمحًا وقطنًا وأرزًا وطماطم عبر موسم من ستة شهور: طقس متغير وري ومكافحة آفات وتسميد، وحصاد يحسب محصولك الحقيقي، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «المزارع الذكي»" : "Grow wheat, cotton, rice and tomatoes through a six-month season: changing weather, irrigation, pest control and fertiliser, with a harvest that computes your real yield, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Smart Farmer badge", open: () => setLegendaryOpen("smart-farmer") },
        { id: "nature-guardian", kw: "ميزات متقدمة advanced features جديدة new حارس الطبيعة Nature Guardian الطبيعة والجسم والأرض Nature Body Earth الحياة والنبات والبيئة الحية Life Plants Living World محمية طبيعة دوريات حرائق فيضانات صيد جائر تلوث reserve nature patrols fires floods poaching pollution", icon: Leaf, title: lang === "ar" ? "حارس الطبيعة" : "Nature Guardian", desc: lang === "ar" ? "احمِ محمية مصرية بأربع مناطق بدوريات محدودة: أراضٍ رطبة وصحراء وشعاب ومانجروف، وواجه حرائق وفيضانات وصيدًا جائرًا وتلوثًا موسمًا بعد موسم، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «حارس المحمية»" : "Guard an Egyptian reserve of four zones with limited patrols: wetlands, desert, reef and mangroves, facing fires, floods, poaching and pollution season after season, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Reserve Guardian badge", open: () => setLegendaryOpen("nature-guardian") },
      ] },
      { id: "nature-water", icon: Droplets, title: lang === "ar" ? "الماء والطقس والبيئة" : "Water, Weather & Environment", desc: lang === "ar" ? "المحيطات ودورة الماء والطقس والاحتباس والسكان" : "Oceans, water cycle, weather, greenhouse and population", cards: [
        { id: "ocean", kw: "رحلة أعماق المحيط Ocean Depths Journey الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather محيط بحر اعماق ocean sea deep", icon: Waves, title: lang === "ar" ? "رحلة أعماق المحيط" : "Ocean Depths Journey", desc: lang === "ar" ? "انزل بمركبة الأعماق من السطح المشمس لقاع خندق ماريانا عند ١٠٩٣٥ متر: خمس مناطق حقيقية — ضوء الشمس (حتى ٢٠٠ متر) والشفق (حتى ١٠٠٠) ومنتصف الليل (حتى ٤٠٠٠) والهاوية (حتى ٦٠٠٠) ومنطقة الخنادق — والضغط بيزيد ضغط جوي كامل كل ١٠ متر والنور بيختفي والحرارة بتنزل لقرب التجمد. ١٥ مخلوق حقيقي، تلاتة في كل منطقة، ما يتسجلوش إلا وإنت غايص في منطقتهم: من الدلفين وسمكة المهرج لسمكة الفانوس المضيئة وسمكة الصياد وأخطبوط دامبو لسمكة الحلزون أعمق سمكة مصوّرة. منضدة ضغط ببالونة ١٠ لتر وقانون بويل، و٦ بطاقات تعلّم (اختفاء الشمس، الضغط، الإضاءة الحيوية، الثلج البحري، الفتحات الحرارية، خندق ماريانا) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مستكشف الأعماق»" : "Take the submersible from the sunlit surface to the floor of the Mariana Trench at 10,935 m: five real zones — sunlight (to 200 m), twilight (to 1,000 m), midnight (to 4,000 m), abyssal (to 6,000 m) and the trench zone — with pressure climbing a whole atmosphere every 10 m, the light vanishing and the temperature falling toward freezing. Fifteen real creatures, three per zone, logged only while you are diving in their zone: from the dolphin and clownfish to the glowing lanternfish, the anglerfish, the dumbo octopus and the snailfish, the deepest fish ever filmed. A Boyle's-law pressure bench with a 10-litre balloon, six learn cards (why the sun disappears, pressure, bioluminescence, marine snow, hydrothermal vents, the Mariana Trench), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Deep-Sea Explorer' badge for finishing all six challenges", open: () => setOceanOpen(true) },
        { id: "water-cycle", kw: "محاكاة دورة الماء في الطبيعة The Water Cycle Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather دورة ماء مطر تبخر water cycle rain", icon: Droplets, title: lang === "ar" ? "محاكاة دورة الماء في الطبيعة" : "The Water Cycle Simulation", desc: lang === "ar" ? "شاهد دورة الماء وهي بتلف قدامك بشكل متحرك: الشمس تبخّر ماء البحر، والبخار يتكاثف سحابة، والرياح توديها فوق الجبل فتمطر — أو تتلج لو الجو بارد — والماء يتجمّع في النهر والمياه الجوفية وراجع للبحر. اتحكم في حرارة الشمس وسرعة الرياح وعدّ الدورات الكاملة واختبر نفسك" : "Watch the water cycle turn in front of you, fully animated: the sun evaporates the sea, the vapour condenses into a cloud, the wind carries it over the mountain to rain — or snow when the air is cold — and the water collects in the river and groundwater back to the sea. Control the sun's heat and the wind, count the full cycles and quiz yourself", open: () => setWaterCycleOpen(true) },
        { id: "weather", kw: "محاكاة الطقس المتقدمة Advanced Weather Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather طقس مناخ حرارة weather climate", icon: CloudSun, title: lang === "ar" ? "محاكاة الطقس المتقدمة" : "Advanced Weather Simulation", desc: lang === "ar" ? "شغّل محطة أرصاد كاملة بنفسك: غيّر الحرارة (من −٥ لـ٤٥°) والرياح (لحد ٧٠ كم/س) والمطر والرطوبة وغطاء الغيوم والضغط الجوي، وشاهد السما المتحركة وهي بتتغيّر قدامك — شمس وغيوم بتجري مع الريح ومطر وثلج وبرق وشبورة وشجر بيتمايل — والمحطة بتقرأ أجهزتها الخمسة (ترمومتر وأنيمومتر ومقياس مطر وبارومتر وهيجرومتر) وبتحسب الإحساس بالحرارة وقوة بوفورت وبتسمّي حالة الجو زي خبير الأرصاد (مشمس أو غائم أو ممطر أو عاصفة أو ثلجي…) مع نصيحة اليوم، و٦ أيام حقيقية من طقس مصر جاهزة (حر القاهرة وخماسين متربة وعاصفة إسكندرية وشبورة الدلتا وربيع الجيزة وثلج سانت كاترين)، ومحطة جبهات هوائية: مرّر جبهة باردة أو دافئة على الخريطة فوق مدينتك وشاهد القطاع الدافئ وخط العاصفة وسقوط الحرارة ١٣ درجة بعد عبور الجبهة الباردة، وتحدي تنبؤ من ٦ أيام مخفية بتقرأ أجهزتها بس وتخمّن جوها، و٦ تحديات خبير و٦ بطاقات تعلّم (الجبهات والمرتفع والمنخفض وأنواع الغيوم ونقطة الندى والنوات والخماسين) واختبار ختامي من ٨ أسئلة بنقاط حقيقية وشارة «خبير الطقس»" : "Run a complete weather station yourself: change the temperature (−5° to 45°), the wind (up to 70 km/h), the rain, humidity, cloud cover and air pressure, and watch the animated sky change in front of you — sun, clouds racing with the wind, rain, snow, lightning, fog and bending trees — while the station reads its five instruments (thermometer, anemometer, rain gauge, barometer and hygrometer), computes the feels-like temperature and the Beaufort force, and names the weather like a forecaster (sunny, cloudy, rainy, stormy, snowy…) with the day's advice; six real Egyptian weather days ready to load (Cairo heat, a dusty khamsin, an Alexandria storm, Delta fog, a Giza spring day and Saint Catherine snow), a pressure-front station that sweeps a cold or warm front across the map over your city — the warm sector, the squall line and the 13° temperature drop behind a cold front — a 6-day forecast challenge where you read only a hidden day's instruments and guess its weather, 6 expert challenges, 6 learn cards (fronts, highs & lows, cloud families, the dew point, nawwas & the khamsin), an 8-question final quiz paying real points and the “Weather Expert” badge", open: () => setWeatherOpen(true) },
        { id: "greenhouse", kw: "محاكاة الاحتباس الحراري Greenhouse Effect Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather احتباس حراري مناخ greenhouse warming climate", icon: ThermometerSun, title: lang === "ar" ? "محاكاة الاحتباس الحراري" : "Greenhouse Effect Simulation", desc: lang === "ar" ? "الأرض لابسة بطانية غازات بتحبس حرارتها وإحنا بنتخنها: منضدة غازات تحرّك فيها ثاني أكسيد الكربون (٢٨٠–١٠٠٠ جزء في المليون) والميثان (٧٠٠–٣٥٠٠ جزء في المليار) بمعادلات قوة احترار مبسطة من نماذج المناخ الحقيقية، مع الاحترار المتوقع وارتفاع البحر وجليد القطب الباقي على مشهد ساحلي مرسوم وإعدادات جاهزة (١٨٥٠، النهارده، ضعف ثاني أكسيد الكربون، أسوأ حالة). الحرارة عبر السنين من ١٨٥٠ ل٢١٠٠ في ثلاثة سيناريوهات (الطريق الأخضر، الطريق الأوسط، وقود أحفوري بلا حدود) بأرقام تاريخية حقيقية وتأخر المحيطات الحراري، ومحطة البحر والجليد (جرينلاند ٧٫٤ متر والقارة القطبية ٥٨ مترًا ودلتا النيل)، ومحطة «أنقذ الكوكب» بسبعة إجراءات حقيقية بتنزّل احترار ٢١٠٠، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس المناخ»" : "Earth wears a blanket of gases that traps its heat, and we are thickening it: a gas bench where you slide CO₂ (280–1,000 ppm) and methane (700–3,500 ppb) through simplified warming-power equations from real climate models, with expected warming, sea-level rise and remaining Arctic ice over a drawn coast and presets (1850, today, doubled CO₂, worst case). Temperature over the years from 1850 to 2100 in three scenarios (the green path, the middle road, fossil-heavy) on real historical numbers with the oceans' thermal lag, a sea-level & ice station (Greenland 7.4 m, Antarctica 58 m, the Nile Delta), a Save the Planet station of seven real actions pulling 2100 warming down, six learn cards, six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Climate Guardian' badge for finishing all six challenges", open: () => setGreenhouseOpen(true) },
        { id: "population", kw: "محاكاة نمو السكان Population Growth Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather سكان نمو population growth", icon: Users, title: lang === "ar" ? "محاكاة نمو السكان" : "Population Growth Simulation", desc: lang === "ar" ? "مدينة فيها ١٠٠ ألف نسمة ومصيرها في إيدك: ظبط معدل المواليد ومعدل الوفيات (لكل ألف نسمة) والهجرة الصافية والسعة التحملية — أقصى عدد تقدر مية المدينة وأكلها وسكنها يستحملوه — وشغّل الزمن ٥٠ سنة بنموذج فئات عمرية حقيقي (٥ فئات، ذكور وإناث لوحدهم، والمهاجرين بييجوا غالبًا شباب)، وشوف الهرم السكاني وهو بيتحول ومعدل النمو وزمن التضاعف بقاعدة ٧٠ ونسبة الإعالة، والزحام فوق السعة بيقلل المواليد ويزود الوفيات قدامك. إعدادات جاهزة (مدينة متوازنة وطفرة مواليد ومدينة بتشيخ ومغناطيس هجرة ومدينة مزدحمة)، ومحطة قراءة الهرم بأشكاله الثلاثة (متسع زي النيجر وثابت ومنكمش زي اليابان)، ومحطة سكان مصر والعالم بالأرقام (مصر من ١٠ ملايين سنة ١٩٠٠ لأكتر من ١١٠ ملايين، والعالم ٨ مليار سنة ٢٠٢٢)، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير السكان»" : "A city of 100,000 people and its fate in your hands: set the birth rate and death rate (per 1,000 people), net migration and the carrying capacity — the most people its water, food and housing can support — and run time 50 years forward on a real cohort model (five age groups, males and females tracked separately, migrants arriving mostly young), watching the population pyramid transform with the growth rate, rule-of-70 doubling time and dependency ratio, while crowding past capacity lowers births and raises deaths in front of you. Ready presets (balanced city, baby boom, ageing city, migration magnet, overcrowded city), a read-the-pyramid station with the three classic shapes (expansive like Niger, stationary, constrictive like Japan), an Egypt & the world station in numbers (Egypt from 10 million in 1900 to over 110 million, the world at 8 billion in 2022), six learn cards, six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the Population Expert badge for finishing all six challenges", open: () => setPopulationOpen(true) },
        { id: "deep-dive", kw: "ميزات متقدمة advanced features جديدة new غوص تحت البحر Deep-Sea Dive الطبيعة والجسم والأرض Nature Body Earth الماء والطقس والبيئة Water Weather Environment غوص بحر أحمر أعماق كائنات ضغط أكسجين dive red sea depths creatures pressure oxygen", icon: Waves, title: lang === "ar" ? "غوص تحت البحر" : "Deep-Sea Dive", desc: lang === "ar" ? "اغطس في البحر الأحمر والمحيطات: ضغط وحرارة وضوء حقيقيون مع العمق، وأكسجين محدود، واكتشف عشرة كائنات من السطح للهاوية، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «غواص الأعماق»" : "Dive the Red Sea and the oceans: real pressure, temperature and light with depth, limited oxygen, and ten creatures to discover from surface to abyss, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Deep-Sea Diver badge", open: () => setLegendaryOpen("deep-dive") },
      ] },
      { id: "life-world", icon: PawPrint, title: lang === "ar" ? "الرياضة والصحة والطبيعة" : "Sport, Health & Nature", desc: lang === "ar" ? "ادير فريق كرة وغرفة طوارئ ومحمية طبيعية واصمد على جزيرة مهجورة" : "Manage a football team, an emergency room and a nature reserve, and survive a desert island", cards: [
        { id: "football-manager", kw: "محاكاة إدارة فريق كرة قدم Football Team Manager مهارات الحياة والإبداع Life Skills الرياضة والصحة والطبيعة Sport Health Nature كرة قدم تشكيلة تكتيك تدريب انتقالات دوري مباراة football formation tactics training transfers league match", icon: Volleyball, title: lang === "ar" ? "محاكاة إدارة فريق كرة قدم" : "Football Team Manager", desc: lang === "ar" ? "إنت المدير الفني: تشكيلة على الملعب وتكتيك وضغط وإيقاع وتدريب أسبوعي ضد خطر الإصابات وسوق انتقالات بميزانية، ومباريات دقيقة بدقيقة وجدول دوري بيتحرك كل جولة و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مدير الفريق الأسطوري»" : "You are the manager: formations on the pitch, tactics, pressing and tempo, weekly training against injury risk, a transfer market on a budget, minute-by-minute matches and a moving league table. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Legendary Manager badge", open: () => setFootballOpen(true) },
        { id: "fish-farm", kw: "مزرعة سمكية Fish Farm Manager مزرعة سمكية بلطي أحواض علف أكسجين مهويات حصاد ربح fish farm tilapia ponds feed oxygen harvest", icon: Fish, title: lang === "ar" ? "مزرعة سمكية" : "Fish Farm Manager", desc: lang === "ar" ? "دير أحواض بلطي: علف قدام أكسجين ومهويات وحرارة مواسم ونمو لحجم السوق وحصاد بربح و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مربي الأسماك»" : "Run tilapia ponds: feed versus oxygen, aerators, seasonal temperature, growth to market size and profitable harvest. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Fish Farmer badge", open: () => setFishFarmOpen(true) },
        { id: "amusement-park", kw: "إدارة مدينة ملاهي Amusement Park Manager مدينة ملاهي أفعوانية فيزياء قوة جي تذاكر زوار صيانة سلامة ربح amusement park rollercoaster physics g-force tickets", icon: FerrisWheel, title: lang === "ar" ? "إدارة مدينة ملاهي" : "Amusement Park Manager", desc: lang === "ar" ? "صمّم أفعوانية بفيزياء حقيقية v=√(2gh) وقوى جي وإيرتايم وبعدين شغّل المدينة: تذاكر وزوار وصيانة وسلامة وربح و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مدير مدينة الملاهي»" : "Design a coaster with real physics v=√(2gh), g-forces and airtime, then run the park: tickets, visitors, maintenance, safety, profit. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Amusement Park Manager badge", open: () => setAmusementOpen(true) },
        { id: "emergency-room", kw: "محاكاة غرفة طوارئ وإسعافات أولية Emergency Room First Aid مهارات الحياة والإبداع Life Skills الرياضة والصحة والطبيعة Sport Health Nature طوارئ إسعافات فرز نزيف حرق اختناق نبض أكسجين emergency first aid triage bleeding burn choking pulse oxygen", icon: Ambulance, title: lang === "ar" ? "محاكاة غرفة طوارئ وإسعافات أولية" : "Emergency Room & First Aid", desc: lang === "ar" ? "وردية طوارئ: ٨ حالات بعلامات حيوية حقيقية، افرز أحمر أو أصفر أو أخضر ونفّذ خطوات الإسعاف الصح بالترتيب قبل ما استقرار المريض يقع و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «بطل الطوارئ»" : "An ER shift: 8 cases with real vital signs; triage red, yellow or green and perform the correct first-aid steps in order before patient stability falls. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the ER Hero badge", open: () => setEmergencyOpen(true) },
        { id: "nature-reserve", kw: "إدارة محمية طبيعية Nature Reserve Management مهارات الحياة والإبداع Life Skills الرياضة والصحة والطبيعة Sport Health Nature محمية حيوانات أسود أفيال غزلان صيد جائر جفاف توازن بيئي reserve animals lions elephants gazelles poaching drought balance", icon: PawPrint, title: lang === "ar" ? "إدارة محمية طبيعية" : "Nature Reserve Management", desc: lang === "ar" ? "مدير محمية حية: ٦ أنواع بتوازن مفترس وفريسة حقيقي، وميزانية موسم على الأكل والماء والحراس والبيطري، وجفاف وصيادون وأمراض كقرارات ودرجة توازن بيئي و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس المحمية»" : "Manage a living reserve: six species in real predator-prey balance, a seasonal budget over food, water, rangers and vets, drought, poacher and disease decisions, and a balance score. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Reserve Guardian badge", open: () => setReserveOpen(true) },
        { id: "island-survival", kw: "النجاة على جزيرة مهجورة Desert Island Survival مهارات الحياة والإبداع Life Skills الرياضة والصحة والطبيعة Sport Health Nature جزيرة نجاة ماء نار مأوى إشارة إنقاذ عطش جوع island survival water fire shelter rescue signal thirst hunger", icon: TreePalm, title: lang === "ar" ? "النجاة على جزيرة مهجورة" : "Desert-Island Survival", desc: lang === "ar" ? "غرقت سفينتك وصحيت لوحدك: كل يوم ٣ أفعال بس بين ماء وصيد وفاكهة وخشب ومأوى ونار وإشارة إنقاذ وراحة، قدام عطش وجوع وطقس وعواصف لحد ما سفينة تشوفك و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «الناجي الأسطوري»" : "Shipwrecked alone: only 3 actions a day among water, fishing, fruit, wood, shelter, fire, rescue signal and rest, against thirst, hunger, weather and storms until a ship spots you. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Legendary Survivor badge", open: () => setIslandOpen(true) },
        { id: "fitness-cam", kw: "ميزات متقدمة advanced features جديدة new مدرب رياضي بالكاميرا Camera Fitness Coach مهارات الحياة والإبداع Life Skills Creativity الرياضة والصحة والطبيعة Sport Health Nature رياضة لياقة كاميرا تمارين سكوات عدات خطة fitness camera exercise squats reps plan", icon: Heart, title: lang === "ar" ? "مدرب رياضي بالكاميرا" : "Camera Fitness Coach", desc: lang === "ar" ? "الكاميرا تعدّ تمارينك وتصحح حركتك على جهازك (سكوات ونط وحركات ذراع وضغط)، مع عدّاد يدوي وخطة لياقة أسبوعية وسجل تدريب، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «بطل اللياقة»" : "The camera counts your reps and corrects your form on-device (squats, jumping jacks, arm raises, push-ups), with a manual counter, weekly plan and training log, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Fitness Champion badge", open: () => setLegendaryOpen("fitness-cam") },
      ] },
    ] },
    { id: "earth-space", icon: Compass, tint: "earth-space", title: lang === "ar" ? "الأرض والفضاء والاستكشاف" : "Earth, Space & Exploration", desc: lang === "ar" ? "الأرض والبراكين والفضاء والطيران والخرائط والرحلات" : "Earth, volcanoes, space, flight, maps and journeys", subfolders: [
      { id: "nature-earth", icon: Mountain, title: lang === "ar" ? "الأرض والصخور والبراكين" : "Earth, Rocks & Volcanoes", desc: lang === "ar" ? "الحفريات والبراكين والمد والجزر والصخور وطبقات الأرض والتربة" : "Fossils, volcanoes, tides, rocks, Earth layers and soil", cards: [
        { id: "fossils", kw: "رحلة الحفريات والديناصورات Fossils & Dinosaurs Dig الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather حفريات ديناصورات fossils dinosaurs", icon: Bone, title: lang === "ar" ? "رحلة الحفريات والديناصورات" : "Fossils & Dinosaurs Dig", desc: lang === "ar" ? "تحت رجليك كتاب تاريخ: ٦ طبقات صخرية من العصر الجليدي (قبل ٢٫٦ مليون سنة) للكمبري (قبل ٥٤١ مليون سنة) — الأحدث فوق والأقدم تحت. اختار طبقة واحفر مربعاتها بالفرشاة والمجرفة: حفريتين مدفونين في كل طبقة، كل واحدة ٣ أجزاء عظمية بين الصخور، وأول جزء يطلع بيكشف أدلة صاحبها. طلّع الأجزاء الثلاثة وحدّد النوع من الأدلة وبعدين العصر من الطبقة، فتنضم الحفرية لمجموعتك: ١٢ حفرية حقيقية من الماموث والنمر سيفي الأسنان لسبينوصورس مصر من الواحات البحرية والتي ريكس وبراكيوصورس والأركيوبتركس وأوائل الديناصورات وتيكتاليك والتريلوبيت. ٦ بطاقات تعلّم (تكوّن الحفرية، مبدأ التراكب، التأريخ بالكربون-١٤ وحدوده، ديناصورات مصر ومنصوراصورس، انقراض الـ٦٦ مليون سنة، الحفريات الدالة) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك ومجموعتك محفوظين على جهازك وخلّص التحديات الستة واكسب شارة «عالم الحفريات»" : "Beneath your feet lies a history book: 6 rock layers from the Ice Age (2.6 million years ago) to the Cambrian (541 million years ago) — youngest on top, oldest below. Pick a layer and dig its squares with brush and shovel: two fossils buried in each layer, three bone parts each among the rocks, and the first part out reveals its owner's evidence. Unearth all three parts, identify the species from the clues and then the age from the layer, and the fossil joins your collection: 12 real fossils from the mammoth and sabre-toothed cat to Egypt's Spinosaurus from Bahariya, T. rex, Brachiosaurus, Archaeopteryx, the first dinosaurs, Tiktaalik and the trilobite. Six learn cards (how fossils form, superposition, carbon-14 dating and its limits, Egypt's dinosaurs and Mansourasaurus, the 66-million-year extinction, index fossils), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress and collection saved on your device and the 'Paleontologist' badge for finishing all six challenges", open: () => setFossilsOpen(true) },
        { id: "volcano", kw: "محاكاة البراكين والزلازل المتقدمة Advanced Volcano & Earthquake Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather براكين زلازل volcano earthquake", icon: Mountain, title: lang === "ar" ? "محاكاة البراكين والزلازل المتقدمة" : "Advanced Volcano & Earthquake Simulation", desc: lang === "ar" ? "استكشف طبقات الأرض من القشرة لقلبها، وحرّك الصفائح التكتونية بنفسك (تقاربي وتباعدي وانزلاقي) عبر ملايين السنين وشاهد الجبال والخنادق والفوالق وهي بتتكوّن، وبعدين فجّر بركان بتركيبتك (سيليكا وغازات وضغط) وجرّب زلازل بريختر لحد ٩.٥ في مدينة أو بحر أو صحراء — بنتائجها الحقيقية وخطر التسونامي وخطوات الأمان، وبعدين ستة تحديات عملية وست بطاقات تعلّم واختبار ختامي من ٨ أسئلة بنقاط حقيقية وشارة «خبير البراكين والزلازل»" : "Explore Earth's layers from crust to core, move the tectonic plates yourself (convergent, divergent and transform) across millions of years and watch mountains, trenches and faults form, then erupt a volcano with your own recipe (silica, gases and pressure) and trigger earthquakes up to Richter 9.5 in a city, at sea or in a desert — with their real effects, tsunami risk and safety steps, then six hands-on challenges, six learn cards, an 8-question final quiz paying real points and the “Volcano & Quake Expert” badge", open: () => setVolcanoOpen(true) },
        { id: "tides", kw: "محاكاة المد والجزر Tides Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather مد جزر بحر tides sea", icon: Waves, title: lang === "ar" ? "محاكاة المد والجزر" : "Tides Simulation", desc: lang === "ar" ? "البحر بيتنفس مرتين في اليوم والقمر بيقود الرقصة: حرّك القمر في مداره حوالين الأرض والشمس ثابتة، وشوف انتفاخ المية وهو بيرد على شد القمر والشمس مع بعض (شد الشمس ٤٦٪ من شد القمر) — لما يصطفوا عند المحاق والبدر المد بيكبر ويسمى مد ربيعي، ولما القمر يبقى تربيع الشدين بيتعارضوا والمد بيصغر ويسمى مد محاقي، والربيعي أكبر من المحاقي بحوالي ٢٫٧ مرة. وبعدين عيش يوم المية الكامل على شاطئ حقيقي (إسكندرية حوالي ٤٠ سم، والغردقة حوالي ٨٠ سم، وخليج فندي في كندا حوالي ١٦ مترًا أعلى مد في العالم): حرّك الوقت أو شغّله وشوف المية بتطلع وتنزل مرتين في اليوم القمري (٢٤ ساعة و٥٠ دقيقة) كل ١٢ ساعة و٢٥ دقيقة، وقارب بيطفو مع المستوى ومنحنى المية مرسوم، ومدى اليوم بيكبر ويصغر حسب المحاذاة اللي ظبطتها. و٦ بطاقات تعلّم (ليه انتفاخين، الربيعي والمحاقي، دورة ١٢ ساعة و٢٥ دقيقة، شد الشمس ٤٦٪، ليه المتوسط هادي وفندي عنيف، المد والحياة والطاقة) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير المد والجزر»" : "The sea breathes twice a day and the Moon leads the dance: move the Moon around its orbit with the Sun fixed and watch the ocean bulge answer both pulls at once (the Sun's is 46% of the Moon's) — aligned at new and full moon the tide swells into a spring tide, at the quarters the pulls fight and it shrinks to a neap, the spring about 2.7 times the neap. Then live the water's full day on a real shore (Alexandria about 40 cm, Hurghada about 80 cm, Canada's Bay of Fundy about 16 m, the world's highest tide): scrub or play the time and watch the water rise and fall twice in the lunar day (24 h 50 min), every 12 h 25 min, a boat floating with the level and the level curve charted, the day's range growing and shrinking with the alignment you set. Six learn cards (why two bulges, spring & neap, the 12 h 25 min cycle, the Sun's 46%, why the Mediterranean is calm and Fundy extreme, tides & life and energy), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Tides Expert' badge for finishing all six challenges", open: () => setTidesOpen(true) },
        { id: "rock-cycle", kw: "محاكاة دورة الصخور Rock Cycle Simulation الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather صخور دورة rocks cycle", icon: Layers, title: lang === "ar" ? "محاكاة دورة الصخور" : "Rock Cycle Simulation", desc: lang === "ar" ? "الصخرة اللي تحت رجليك ممكن تكون كانت صهارة في بركان وبعدين رمل في قاع بحر وبعدين رخام في معبد: ابدأ كجرانيت أو حجر جيري أو أردواز وطبّق عمليات الأرض بنفسك — تجوية وتعرية لرواسب، وضغط وتلحيم لصخر رسوبي، وحرارة وضغط لصخر متحول بأزواجه الحقيقية (حجر جيري لرخام ورملي لكوارتزيت وشيل لأردواز)، وانصهار لصهارة وتبريد بطيء لجرانيت أو سريع لبازلت — على قطاع مرسوم للأرض بساعة جيولوجية بملايين السنين. ومحطة حرارة وضغط (لحد ١٢٠٠ درجة و٤٠ كم عمق) و٩ عينات صخور بملمسها الحقيقي ولعبة تصنيفها، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير الصخور»" : "The rock under your feet may once have been magma in a volcano, then sand on a sea floor, then marble in a temple: start as granite, limestone or slate and apply Earth's processes yourself — weathering and erosion into sediments, compaction and cementation into sedimentary rock, heat and pressure into metamorphic rock along the real pairs (limestone to marble, sandstone to quartzite, shale to slate), melting into magma and slow cooling to granite or fast to basalt — on a drawn cross-section of the Earth with a geological clock counting millions of years. A heat & pressure station (up to 1,200 °C and 40 km deep), nine rock specimens with their real textures and a classify game, six learn cards, six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Rock Expert' badge for finishing all six challenges", open: () => setRockCycleOpen(true) },
        { id: "earth-layers", kw: "رحلة طبقات الأرض Earth Layers Journey الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather طبقات ارض قشرة لب earth layers core", icon: Globe, title: lang === "ar" ? "رحلة طبقات الأرض" : "Earth Layers Journey", desc: lang === "ar" ? "انزل بمسبار من سطح الأرض لمركزها على عمق ٦٣٧١ كم: قشرة رقيقة (نحو ٣٥ كم) ووشاح صلب ينساب ببطء حتى ٢٨٩٠ كم ولب خارجي سائل من الحديد يولّد المجال المغناطيسي ولب داخلي صلب حرارته نحو ٦٠٠٠°م أسخن من سطح الشمس — قراءات حية للحرارة والضغط والكثافة وشريط سمك بالمقياس الحقيقي، ثم محطة الدليل الزلزالي: حرّك محطة الرصد حول الأرض واكتشف ظل موجات S الذي أثبت سيولة اللب الخارجي وظل موجات P ووصولها عبر اللب، والعب خمّن الطبقة من الدليل، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «رحّالة باطن الأرض»" : "Descend with a probe from Earth's surface to its centre 6,371 km down: a thin crust (about 35 km), a solid slowly creeping mantle to 2,890 km, a liquid iron outer core generating the magnetic field and a solid inner core at about 6,000°C, hotter than the Sun's surface — live temperature, pressure and density readouts and a true-scale thickness bar, then the seismic evidence station: move the recording station around the Earth and discover the S-wave shadow that proved the outer core is liquid, the P-wave shadow and P arriving through the core, and play guess-the-layer from clues, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Earth Interior Explorer badge for finishing all six challenges", open: () => setEarthLayersOpen(true) },
        { id: "soil", kw: "مختبر التربة والزراعة Soil & Agriculture Lab الطبيعة والجسم والأرض Nature, Body & Earth الأرض والبيئة والطقس Earth, Environment & Weather تربة زراعة soil agriculture farming", icon: Sprout, title: lang === "ar" ? "مختبر التربة والزراعة" : "Soil & Agriculture Lab", desc: lang === "ar" ? "من حبيبة رمل إلى حصاد فدان: اصنع التربة بمنزلقات الرمل والطين والغرين وشاهد صنفها من الرملية إلى الطميية المتوازنة إلى الطينية الثقيلة وسعتها الحقلية ونقطة ذبولها وماءها المتاح وصرفها وتهويتها، وظبط حموضة pH وشاهد توفر النيتروجين والفوسفور والبوتاسيوم والحديد يبلغ ذروته حول ٦٫٥ ويُحبس الفوسفور في الطرفين ويختفي الحديد في القلوية ويصبح الألومنيوم سامًا في الحموضة القوية مع جرعة الجير أو الكبريت للفدان، وسمّد واسقِ القمح والذرة والطماطم والبطاطس والقطن والفول البلدي بعناصر NPK وري غمر ورش وتنقيط وشاهد قانون ليبج يجعل العنصر الأندر سقف المحصول بالطن للفدان وشخّص نقص العناصر من أعراض الأوراق، ووازِن دلو الري ثمانية أسابيع بين العطش والتصريف، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «خبير التربة والزراعة»" : "From a grain of sand to a feddan's harvest: build soil with sand, clay and silt sliders and watch its class run from sand through balanced loam to heavy clay with field capacity, wilting point, plant-available water, drainage and aeration, tune pH and watch nitrogen, phosphorus, potassium and iron availability peak near 6.5 while phosphorus locks at both extremes, iron vanishes in alkali and aluminium turns toxic in strong acid, with the lime or sulfur dose per feddan, fertilise and irrigate wheat, maize, tomato, potato, cotton and faba bean with NPK and flood, sprinkler and drip irrigation and watch Liebig's law make the scarcest factor cap the yield in tonnes per feddan while you diagnose nutrient deficiencies from leaf symptoms, and balance the irrigation bucket for eight weeks between thirst and drainage, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Soil & Agriculture Expert badge for finishing all six challenges", open: () => setSoilOpen(true) },
      ] },
      { id: "explore-space", icon: Rocket, title: lang === "ar" ? "الفضاء والكون" : "Space & the Universe", desc: lang === "ar" ? "الفصول والقمر والنجوم ورحلة المريخ وأطلس الكون" : "Seasons, moon, stars, the Mars voyage and the universe atlas", cards: [
        { id: "seasons", kw: "محاكاة الفصول والظلال Seasons & Shadows Simulation الفضاء والاستكشاف والتاريخ Space, Explore & History الفضاء والكون Space & the Universe فصول ظلال شمس seasons shadows", icon: Sun, title: lang === "ar" ? "محاكاة الفصول والظلال" : "Seasons & Shadows Simulation", desc: lang === "ar" ? "شاهد الأرض وهي بتلف حول الشمس ومحورها مائل ٢٣٫٥° في اتجاه ثابت نحو النجم القطبي: حرّك شهر السنة وشوف الفصل في مصر وعكسه في نصف الكرة الجنوبي وطول النهار وارتفاع الشمس ظهرًا وبُعد الأرض الحقيقي عن الشمس (الأصغر في يناير!) — وبعدين انزل لمختبر الظلال: عصا طولها متر وظلها بيتحسب بمعادلات الشمس الحقيقية على خط عرض القاهرة، جرّب الفصول والساعات وقارن، مع بطاقات الفصول الأربعة واختبار سريع" : "Watch the Earth orbit the sun with its axis tilted a fixed 23.5° toward the pole star: drive the month of the year and see Egypt's season and its southern-hemisphere opposite, the day length, the noon sun altitude and the real Earth–sun distance (smallest in January!) — then go down to the shadow lab, where a one-metre stick's shadow is computed with the real solar formulas for Cairo's latitude across seasons and hours, with the four season cards and a quick quiz", open: () => setSeasonsOpen(true) },
        { id: "moon-phases", kw: "محاكاة أطوار القمر Moon Phases Simulation الفضاء والاستكشاف والتاريخ Space, Explore & History الفضاء والكون Space & the Universe قمر اطوار هلال بدر moon phases", icon: Moon, title: lang === "ar" ? "محاكاة أطوار القمر" : "Moon Phases Simulation", desc: lang === "ar" ? "ليه القمر بيبان هلال وبعدين بدر وبعدين يرجع هلال؟ شاهد القمر وهو بيلف حول الأرض من فوق في شهر قمري كامل (٢٩٫٥ يوم): نصفه المواجه للشمس مضيء دائمًا، واللي بيتغير هو زاوية نظرنا له — مع القمر زي ما بيبان من الأرض بالضبط بهندسة حقيقية ونسبة إضاءة حية، والأطوار الثمانية بمواعيد ظهورها في السما، والفرق بين الأطوار وخسوف القمر، وعلاقة القمر بالتقويم الهجري، واختبار سريع" : "Why does the moon look like a crescent, then a full disc, then a crescent again? Watch the moon orbit the Earth from above over one full lunar month (29.5 days): its sunward half is always lit, and what changes is our viewing angle — with the moon drawn exactly as it appears from Earth, real terminator geometry and a live illuminated fraction, the eight phases with when to watch each in the sky, the difference between phases and a lunar eclipse, the moon's link to the Hijri calendar, and a quick quiz", open: () => setMoonPhasesOpen(true) },
        { id: "star-map", kw: "خريطة النجوم والكوكبات Star Map & Constellations الفضاء والاستكشاف والتاريخ Space, Explore & History الفضاء والكون Space & the Universe نجوم كوكبات سماء stars constellations sky", icon: MoonStar, title: lang === "ar" ? "خريطة النجوم والكوكبات" : "Star Map & Constellations", desc: lang === "ar" ? "أطلس نجوم حقيقي من ١٢ كوكبة مرسومة بإحداثيات نجومها الفعلية (المطلع المستقيم والميل) باتجاه السما الحقيقي وكل نجم بحجمه على قدّ لمعانه الحقيقي: الدب الأكبر بمغرفته والدليلان اللي بيشاوروا للنجم القطبي، والدب الأصغر وحارسه القطبي، وذات الكرسي بحرف W، والجبار بحزامه الثلاثي وقصته مع العقرب اللي لدغه، والثور بعينه الدبران، والتوأمان، وحامل رأس الغول بنجمه الغمّاز، والأسد بمنجله وقلبه، والعقرب بقلبه الأحمر ولسعته، والقيثارة بالنسر الواقع، والدجاجة (الصليب الشمالي) بذنبها، والعقاب بالنسر الطائر — وكل كوكبة بحكايتها ومعلومة حقيقية عنها وألمع نجومها (وأغلبها أسماء عربية بيستخدمها العالم كله) وأحسن موسم تشوفها فيه من مصر. وبعده التحدي الحقيقي: ٤ لوحات سما من غير خطوط ولا أسماء (سما القطب بإسقاط قطبي حقيقي حول النجم القطبي، وسما الشتاء، والعقرب، وسما مثلث الصيف) فيها ١١ مهمة بحث عن نجوم وكوكبات بعينك، والغلط بيعلّمك اسم النجم اللي ضغطته وكوكبته، وخلّص اللوحة وأشكالها بتترسم مكافأة — ومحطة فصول بتوضح مين بيحكم سما كل فصل وليه الطاقم بيتبدّل والقطبيين ما بيغيبوش، و٦ بطاقات تعلّم (يعني إيه كوكبة، وإيجاد الشمال بالدليلين، وليه الكوكبات بتتغير، وأسماء النجوم العربية، والقدر الظاهري المقلوب، والرصد من مصر) و٦ تحديات واختبار ختامي من ٨ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات واكسب شارة «مرشد النجوم»" : "A real star atlas of 12 constellations drawn from their stars' actual coordinates (right ascension and declination) in true sky orientation, each star sized by its real brightness: Ursa Major with its Dipper and the Pointers that aim at the Pole Star, Ursa Minor with its polar guard, Cassiopeia's letter W, Orion with its three-star belt and its story with the scorpion that stung it, Taurus with Aldebaran its eye, the Twins, Perseus with his winking Ghoul's Head, Leo with its Sickle and heart, Scorpius with its red heart and sting, Lyra with Vega, Cygnus (the Northern Cross) with Deneb, and Aquila with Altair — every constellation with its story, one true fact, its brightest star (most of them Arabic names the whole world still uses) and its best season from Egypt. Then the real challenge: 4 sky panels with no lines and no labels (the polar sky in a true polar projection around the Pole Star, the winter sky, the scorpion, and the Summer Triangle sky) holding 11 find-the-star missions hunted with your own eyes, where a wrong tap teaches you the tapped star's name and constellation, and finishing a panel draws its shapes in as a reward — plus a seasons station explaining who rules each season's sky, why the cast changes and why the polar stars never set, 6 learn cards (what a constellation is, finding north by the Pointers, why constellations change, the Arabic star names, backwards magnitude, and stargazing from Egypt), 6 challenges and an 8-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Star Guide” badge for finishing the stations", open: () => setStarMapOpen(true) },
        { id: "space", kw: "مغامرة الفضاء العميق Deep Space Adventure الفضاء والاستكشاف والتاريخ Space, Explore & History الفضاء والكون Space & the Universe فضاء كواكب صاروخ space planets rocket", icon: Rocket, title: lang === "ar" ? "مغامرة الفضاء العميق" : "Deep Space Adventure", desc: lang === "ar" ? "مهمة كاملة على متن محطة فضائية في ٤ محطات: (١) مختبر الجاذبية والوزن — كتلتك ثابتة في كل مكان ووزنك = كتلتك × جاذبية العالم (القمر ١٫٦ والمريخ ٣٫٧ والأرض ٩٫٨ والمشتري ٢٤٫٨)، وفي المحطة وزنك المحسوس صفر لأنك بتقع معاها حوالين الأرض، وقفزتك بنفس قوة رجليك بتطول كل ما الجاذبية ضعفت (من ٠٫٤٥ م على الأرض لـ٢٫٧ م على القمر) — والتحدي قفزة ٢٫٥ م بعيدًا عن الأرض؛ (٢) ضبط المدار بقوانين المدار الحقيقية: السرعة = √(ثابت الجذب ÷ نصف القطر) والفترة من السرعة — مدار المحطة على ٤٠٠ كم فعلًا ٩٣ دقيقة بسرعة ٧٫٧ كم/ث، وكل ما تعلى تبطأ وتطول فترتك لحد المدار الثابت على ٣٥٬٧٨٦ كم بفترة يوم كامل (وهو التحدي)؛ (٣) الأكسجين ودعم الحياة: كل رائد بيستهلك ٠٫٨٤ كجم أكسجين في اليوم والمحطة بتصنّعه بالتحليل الكهربي للماء — اختر طاقمك (٢–٦) ومولّدك (١٫٨ أو ٣٫٦ أو ٦ كجم/يوم) وخلّي خزان الـ١٢٠ كجم يعيش ٣٠ يوم من غير ما يفضى؛ (٤) مركبة الإنقاذ والالتحام: قود مركبة من ١٢٠ م بدفعك انت (تسريع وفرملة وانجراف) ووقود محدود، والمس المحطة بسرعة نسبية ١ م/ث أو أقل — أسرع من كده اصطدام، وبوقود خلصان وانت واقف بعيد يعني مركبة عالقة. مع ٦ بطاقات علم (الكتلة والوزن، المدار سقوط لا ينتهي، انعدام الوزن، التنفس في الفضاء، الالتحام، المحطة الدولية بالأرقام) واختبار سريع من ٦ أسئلة" : "A full mission aboard a space station in 4 stations: (1) the gravity & weight lab — your mass is the same everywhere and your weight = mass × the world's gravity (Moon 1.6, Mars 3.7, Earth 9.8, Jupiter 24.8), aboard the station your felt weight is zero because you fall with it around the Earth, and your jump with the same leg power grows as gravity weakens (from 0.45 m on Earth to 2.7 m on the Moon) — the challenge is a 2.5 m jump away from Earth; (2) orbit tuning with the real orbital laws: speed = √(the gravitational parameter ÷ the radius) and the period from the speed — the station's 400 km orbit really is 93 minutes at 7.7 km/s, and the higher you go the slower and longer your lap until the geostationary orbit at 35,786 km with a full-day period (the challenge); (3) oxygen & life support: every astronaut uses 0.84 kg of oxygen a day and the station makes it by electrolysing water — pick your crew (2–6) and generator (1.8, 3.6 or 6 kg/day) and keep the 120 kg tank alive for 30 days without emptying; (4) rescue craft docking: fly a craft in from 120 m with your own thrust (accelerate, brake, drift) and finite fuel, and touch the station at a relative speed of 1 m/s or less — faster is a collision, and running dry while stopped short leaves the craft stranded. With 6 science cards (mass vs weight, orbits as endless falling, weightlessness, breathing in space, docking, the ISS in numbers) and a quick 6-question quiz", open: () => setSpaceOpen(true) },
        { id: "mars-colony", kw: "بناء مستعمرة على المريخ Mars Colony الفضاء والاستكشاف والتاريخ Space Explore History الفضاء والكون Space Flight مريخ مستعمرة أكسجين ماء طاقة عاصفة ترابية mars colony oxygen water energy dust storm", icon: Orbit, title: lang === "ar" ? "بناء مستعمرة على المريخ" : "Mars Colony Builder", desc: lang === "ar" ? "هبطت على المريخ: ابنِ ألواحًا شمسية ومولدات أكسجين ومعالجات ماء وصوبًا ووحدات سكن ووازن الطاقة والأكسجين والماء والغذاء سول بعد سول قدام عواصف ترابية وأعطال وسفن إمداد و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «قائد مستعمرة المريخ»" : "You landed on Mars: build solar arrays, oxygen generators, water processors, greenhouses and habitats and balance energy, oxygen, water and food sol after sol against dust storms, breakdowns and supply ships. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Mars Colony Commander badge", open: () => setMarsOpen(true) },
        { id: "space-voyage", kw: "ميزات متقدمة advanced features جديدة new رحلة فضائية حقيقية Real Space Voyage الفضاء والاستكشاف والتاريخ Space Explore History الفضاء والكون Space Universe مريخ صاروخ وقود مسار هوهمان عاصفة شمسية mars rocket fuel hohmann trajectory solar storm", icon: Rocket, title: lang === "ar" ? "رحلة فضائية حقيقية" : "Real Space Voyage", desc: lang === "ar" ? "سافر من الأرض للمريخ ببيانات حقيقية: احسب مسار هوهمان والوقود بمعادلة تسيولكوفسكي، وواجه عواصف شمسية وأعطالًا في الطريق لحد الهبوط، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «قائد رحلة المريخ»" : "Fly Earth to Mars on real data: compute the Hohmann trajectory and propellant with the Tsiolkovsky equation, and face solar storms and faults until landing, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Mars Mission Commander badge", open: () => setLegendaryOpen("space-voyage") },
        { id: "universe-atlas", kw: "ميزات متقدمة advanced features جديدة new أطلس الكون Universe Atlas الفضاء والاستكشاف والتاريخ Space Explore History الفضاء والكون Space Universe كون مجرات نجوم ثقوب سوداء مسافات ضوء universe galaxies stars black holes distances light", icon: Orbit, title: lang === "ar" ? "أطلس الكون" : "Universe Atlas", desc: lang === "ar" ? "طِر من الأرض لحافة الكون المرئي في ثماني محطات: أحجام ومسافات حقيقية، وزمن وصول الضوء من الشمس لأبعد المجرات والثقوب السوداء، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «رحّالة الكون»" : "Fly from Earth to the edge of the observable universe in eight stops: real sizes and distances, and light-travel time from the Sun to the farthest galaxies and black holes, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Universe Voyager badge", open: () => setLegendaryOpen("universe-atlas") },
      ] },
      { id: "explore-flight", icon: Plane, title: lang === "ar" ? "الطيران" : "Flight", desc: lang === "ar" ? "مراقبة جوية وبالونات طقس ومحاكاة طيران وفيزياء المقاتلات" : "Air traffic, weather balloons, flight simulation and fighter physics", cards: [
        { id: "air-traffic", kw: "برج مراقبة جوية Air Traffic Control Tower برج مراقبة جوية طيارات رادار إقلاع هبوط ارتفاعات فصل آمن air traffic control radar takeoff landing separation", icon: Plane, title: lang === "ar" ? "برج مراقبة جوية" : "Air Traffic Control Tower", desc: lang === "ar" ? "إنت المراقب الجوي: وجّه الطيارات بارتفاعات واتجاهات وسرعات وحافظ على مسافة الأمان وهبّط الواصلة وصّرح للمغادرة و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مراقب جوي محترف»" : "You are the controller: instruct altitudes, headings and speeds, keep safe separation, land arrivals and release departures. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Professional Controller badge", open: () => setAtcOpen(true) },
        { id: "weather-balloon", kw: "إطلاق بالون طقس Weather Balloon Launch بالون طقس راديوسوند ستراتوسفير حرارة ضغط رطوبة GPS باراشوت weather balloon radiosonde stratosphere telemetry", icon: Wind, title: lang === "ar" ? "إطلاق بالون طقس" : "Weather Balloon Launch", desc: lang === "ar" ? "جهّز حساسات واطلق بالونًا للستراتوسفير وتابع الحرارة والضغط والانجراف لحد الانفجار وهبوط الباراشوت و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «راصد الغلاف الجوي»" : "Equip sensors and launch a balloon to the stratosphere, following temperature, pressure and drift to burst and parachute landing. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Atmosphere Observer badge", open: () => setWeatherBalloonOpen(true) },
        { id: "flight", kw: "محاكاة الطيران Flight Simulation الفضاء والاستكشاف والتاريخ Space, Explore & History الطيران Flight طيران طيارة flight airplane", icon: Plane, title: lang === "ar" ? "محاكاة الطيران" : "Flight Simulation", desc: lang === "ar" ? "انت الطيّار: طيارة مرسومة ومدرج قدامك، وانت بتتحكم في قوة المحرك وميل المقدمة والقلابات (٣ أوضاع) وعجلات الهبوط وبتطير بفيزياء حقيقية مبسطة — الرفع بيزيد مع مربع السرعة (ضعف السرعة = ٤ أضعاف الرفع)، والصعود بيهدّي سرعتك والنزول بيزوّدها، ولو بطّأت قوي في الجو الجناح «بينهار» والرفع بيقع والطيارة بتنزل بسرعة لحد ما تخفض المقدمة وتزوّد القوة. أقلع لما توصل لسرعة الإقلاع المناسبة لقلاباتك (١٢٨ من غير قلابات، ١١٤ بإقلاع، ١٠٠ بهبوط) وارفع المقدمة +٥ درجات، واصعد ونفّذ ٤ مهام حية (الإقلاع الأول، الصعود لـ٥٠٠ متر، طيران سريع ٢٠٠ كم/س فوق ٨٠٠ متر، وهبوط آمن) — والهبوط نفسه امتحان: عجلات منزّلة وسرعة أقل من ١٩٥ ونزول ناعم أبطأ من ٧ م/ث، وإلا هبوط على البطن أو هبوط عنيف أو تجاوز للمدرج وكل واحد بسبب حقيقي مكتوب. مع عدادات حية (سرعة وارتفاع وسرعة صعود وشريط رفع مقابل الوزن ومسافة مقطوعة) وحالة طيران بتعلّق على كل مرحلة، وقسم «ليه الطيارة بتطير؟» فيه رسم جناح بالهواء اللي بيجري فوقه أسرع فيقلّ ضغطه، ومنزلق تجربة سرعة→رفع، و٦ بطاقات (الرفع، شكل الجناح وبرنولي، الدفع، الوزن والمقاومة، القلابات والعجلات، زاوية الهجوم والانهيار) بأمثلة محلولة، واختبار سريع من ٦ أسئلة" : "You are the pilot: a drawn plane and a runway in front of you, and you control the engine power, the nose angle, the flaps (3 settings) and the landing gear, flying with honest simplified physics — lift grows with the square of the speed (double the speed = four times the lift), climbing bleeds your speed and diving gains it, and if you slow down too much in the air the wing “stalls”, lift collapses and the plane drops fast until you lower the nose and add power. Take off when you reach the rotate speed for your flaps (128 with no flaps, 114 at takeoff, 100 at landing) and lift the nose +5°, climb and fly 4 live missions (first takeoff, climb to 500 m, fast cruise at 200 km/h above 800 m, and a safe landing) — and the landing itself is a test: gear down, speed below 195 and a gentle descent slower than 7 m/s, or else a belly landing, a hard slam or a runway overshoot, each with its real reason written out. With live instruments (speed, altitude, climb rate, a lift-vs-weight bar and distance flown) and a flight status commenting on every phase, a “Why planes fly” section with a wing drawing whose air runs faster over the curve so its pressure drops, a speed→lift try-it slider, 6 concept cards (lift, the wing's shape & Bernoulli, thrust, weight & drag, flaps & gear, angle of attack & the stall) with worked examples, and a quick 6-question quiz", open: () => setFlightOpen(true) },
        { id: "fighter-pilot", kw: "ميزات متقدمة advanced features جديدة new طيار مقاتل تعليمي Fighter Pilot (Educational) الفضاء والاستكشاف والتاريخ Space Explore History الطيران Flight طيار مقاتلة طيران رفع انهيار إقلاع هبوط pilot fighter flight lift stall takeoff landing", icon: Plane, title: lang === "ar" ? "طيار مقاتل تعليمي" : "Fighter Pilot (Educational)", desc: lang === "ar" ? "فيزياء طيران حقيقية لطائرة مقاتلة: معادلة الرفع وسرعة الانهيار والإقلاع والمناورات وقوى الجاذبية والهبوط الآمن، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «طيار المقاتلات»" : "Real flight physics of a fighter jet: the lift equation, stall speed, takeoff, manoeuvres, G-forces and safe landing, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Fighter Pilot badge", open: () => setLegendaryOpen("fighter-pilot") },
      ] },
      { id: "explore-maps", icon: MapIcon, title: lang === "ar" ? "الخرائط والرحلات" : "Maps & Trips", desc: lang === "ar" ? "ورشة الخرائط والقطب الجنوبي والمترو والغواصة وخريطة الكنز والرحلات" : "Maps workshop, Antarctica, metro, submarine, treasure map and trips", cards: [
        { id: "maps", kw: "ورشة الخرائط وخطوط الطول والعرض Maps & Coordinates Workshop الفضاء والاستكشاف والتاريخ Space, Explore & History الخرائط والرحلات والمجتمع Maps, Trips & Society خرائط خطوط طول عرض maps latitude longitude", icon: Compass, title: lang === "ar" ? "ورشة الخرائط وخطوط الطول والعرض" : "Maps & Coordinates Workshop", desc: lang === "ar" ? "كل مكان على الأرض ليه عنوان من رقمين: خريطة عالم تخطيطية بخطوط طول وعرض حقيقية و١٦ مدينة في أماكنها الصحيحة — القاهرة والإسكندرية والقدس في فلسطين والرياض ودبي ولندن وطوكيو وسيدني ونيويورك — اضغط أي مدينة واعرف إحداثياتها وأنصاف الكرة اللي هي فيها وتوقيتها، وحرّك علامة تصويب لأي نقطة على الكوكب واعرف أقرب مدينة وبعدها الحقيقي. لعبة «أي مدينة دي؟» من الإحداثيات بس، ومحطة فروق التوقيت: مدينتين قدام ساعة القاهرة وقاعدة ١٥ درجة بساعة وكل درجة بأربع دقائق شمسية، ومحطة مقياس الرسم: المسافة الحقيقية بين أي مدينتين بالكيلومتر وطولها بالسنتيمتر على أربع مقاييس ومسائل مسطرة محلولة خطوة بخطوة، و٦ بطاقات تعلّم (الإحداثيات، خط الاستواء، جرينتش، المناطق الزمنية، مقياس الرسم، الإسقاطات وGPS) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «رسّام الخرائط»" : "Every place on Earth has an address of two numbers: a schematic world map on a true latitude/longitude graticule with 16 cities at their exact real places — Cairo, Alexandria, Jerusalem in Palestine, Riyadh, Dubai, London, Tokyo, Sydney and New York — tap any city for its coordinates, hemispheres and time offset, and move a crosshair to any point on the planet to read the nearest city and its real distance. A Which City Is This game from coordinates alone, a time-zones station with two cities against a Cairo clock and the 15-degrees-per-hour, four-minutes-per-degree solar rule, a map-scale station with the real kilometre distance between any two cities, its centimetres at four scales and ruler problems worked step by step, six learn cards (coordinates, the equator, Greenwich, time zones, map scale, projections & GPS), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the Cartographer badge for finishing all six challenges", open: () => setMapsOpen(true) },
        { id: "antarctic", kw: "بعثة قطبية جنوبية Antarctic Expedition بعثة قطبية جنوبية أنتاركتيكا ثلج عاصفة إمدادات خيمة وقود antarctic expedition blizzard supplies tent", icon: Snowflake, title: lang === "ar" ? "بعثة قطبية جنوبية" : "Antarctic Expedition", desc: lang === "ar" ? "قود بعثة زلاجات ٣٠٠ كم لنقطة بحث وارجع: أكل ووقود وصحة فريق قدام عواصف ثلجية وبرد قاتل و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مستكشف القطب»" : "Lead a sled expedition 300 km to a research point and back: food, fuel and team health through blizzards and lethal cold. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Polar Explorer badge", open: () => setAntarcticOpen(true) },
        { id: "cairo-metro", kw: "قيادة مترو القاهرة Cairo Metro Driver مترو القاهرة الخط الأول حلوان المرج محطات إشارات ركاب زحمة فرامل cairo metro line 1 stations signals passengers braking", icon: TrainFront, title: lang === "ar" ? "قيادة مترو القاهرة" : "Cairo Metro Driver", desc: lang === "ar" ? "سوق قطر الخط الأول من حلوان للمرج الجديدة: سرعة وفرامل وإشارات خضراء وصفراء وحمراء ووقوف في الرصيف وفتح أبواب لزحمة الركاب وأعطال ومواعيد و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «سائق مترو القاهرة»" : "Drive a Line 1 train from Helwan to New El-Marg: speed, braking, green/yellow/red signals, platform stops, doors for crowds, breakdowns and timetable. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Cairo Metro Driver badge", open: () => setCairoMetroOpen(true) },
        { id: "red-sea-sub", kw: "غواصة البحر الأحمر Red Sea Submarine غواصة البحر الأحمر شعاب مرجانية قرش حوت حطام كنز ثقب أزرق أكسجين ضغط submarine red sea coral whale shark wreck treasure", icon: Fish, title: lang === "ar" ? "غواصة البحر الأحمر" : "Red Sea Submarine", desc: lang === "ar" ? "قود غواصة أبحاث: عمق وأكسجين وبطارية وضغط جسم بين الشعاب وسلحفاة وقرش حوت وحطام كنز والثقب الأزرق و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «قبطان الغواصة»" : "Pilot a research sub: depth, oxygen, battery and hull pressure among reefs, a turtle, whale shark, treasure wreck and Blue Hole. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Submarine Captain badge", open: () => setRedSeaOpen(true) },
        { id: "treasure", kw: "خريطة الكنز والإحداثيات Treasure Map & Coordinates الفضاء والاستكشاف والتاريخ Space, Explore & History الخرائط والرحلات والمجتمع Maps, Trips & Society كنز احداثيات خريطة treasure coordinates map", icon: Gem, title: lang === "ar" ? "خريطة الكنز والإحداثيات" : "Treasure Map & Coordinates", desc: lang === "ar" ? "كنز مدفون في جزيرة صحراوية — ومفتاحه إنك تتعلم تقرأ الخريطة بجد: بوصلة تفاعلية بالاتجاهات الثمانية ودرجاتها الحقيقية (الشمال صفر والشرق ٩٠ والجنوب ١٨٠ والغرب ٢٧٠) وعكس كل اتجاه ومعلومة حقيقية عنه، وشبكة إحداثيات ٨×٨ أعمدتها حروف (أ–ح) وصفوفها أرقام (١–٨) بتتعد من تحت، والإحداثي بيتقرأ العمود الأول وبعده الصف — امشِ على الخريطة بأزرار الاتجاهات وشاهد إحداثيك بيتحرك معاك، وبعدين اصطاد الكنز مرتين: مرة باتباع وصفة خطوات اتجاهات مكتوبة، ومرة من دليل إحداثيات واحد بتضغط خليته — والغلطة بترد عليك باتجاه الكنز من مكان ما ضغطت، مع اختبار سريع من ٦ أسئلة" : "A treasure is buried on a desert island — and the key is learning to read a map for real: an interactive compass with the eight directions and their true degrees (north 0°, east 90°, south 180°, west 270°), each direction's opposite and a true fact about it; an 8×8 coordinate grid whose columns are letters (A–H) and whose rows are numbers (1–8) counted from the bottom, read column first then row — walk the map with the direction pad and watch your coordinate move with you, then hunt the treasure twice: once by following a written route of direction steps, and once from a single coordinate clue whose cell you tap — a miss answers with the treasure's compass direction from where you tapped — plus a quick 6-question quiz", open: () => setTreasureOpen(true) },
        { id: "explore", kw: "استكشف وتعلّم Explore & Learn الفضاء والاستكشاف والتاريخ Space, Explore & History الخرائط والرحلات والمجتمع Maps, Trips & Society استكشف تعلم explore learn", icon: Compass, title: lang === "ar" ? "استكشف وتعلّم" : "Explore & Learn", desc: lang === "ar" ? "خريطة مصر الحقيقية وجسم الإنسان الحقيقي والجدول الدوري — اضغط واتعلم والعب اختبارات سريعة" : "The real map of Egypt, the real human body and the periodic table — tap, learn and play quick quizzes", open: () => setExploreOpen(true) },
        { id: "trips", kw: "رحلات افتراضية تعليمية Virtual Educational Trips الفضاء والاستكشاف والتاريخ Space, Explore & History الخرائط والرحلات والمجتمع Maps, Trips & Society رحلات افتراضية trips virtual tours", icon: Compass, title: t(lang, "tripTitle"), desc: t(lang, "tripCardDesc"), open: () => setTripsOpen(true) },
      ] },
    ] },
    { id: "egypt-society", icon: Landmark, tint: "egypt-society", title: lang === "ar" ? "مصر والتاريخ والمجتمع" : "Egypt, History & Society", desc: lang === "ar" ? "النيل والفراعنة والتاريخ والمجتمع والطلاب" : "The Nile, the pharaohs, history, society and students", subfolders: [
      { id: "explore-egypt", icon: Landmark, title: lang === "ar" ? "مصر والنيل والرحلات" : "Egypt, the Nile & Journeys", desc: lang === "ar" ? "رحلة النيل والمنطاد والسد وقناة السويس وقطار مصر وأطلسها" : "Nile journey, balloon, dam, Suez Canal, Egypt train and atlas", cards: [
        { id: "nile", kw: "رحلة في نهر النيل A Journey Along the Nile الفضاء والاستكشاف والتاريخ Space, Explore & History مصر والتاريخ Egypt & History نيل نهر مصر nile river egypt", icon: Waves, title: lang === "ar" ? "رحلة في نهر النيل" : "A Journey Along the Nile", desc: lang === "ar" ? "اركب فلوكة وأبحر على خريطة مرسومة للنيل كله من المنبع للمصب: ١٠ محطات — بحيرة فيكتوريا منبع النيل الأبيض، وبحيرة ألبرت وشلالات مورشيسون، وجوبا ومستنقعات السد في جنوب السودان، والخرطوم حيث يلتقي النيل الأزرق الجاي من بحيرة تانا بالأبيض، ونهر عطبرة آخر رافد، ولفّة النوبة ومعبدا أبو سمبل اللي أنقذتهما اليونسكو، وبعدين مصر: السد العالي وبحيرة ناصر، وأسوان والشلال الأول، والأقصر عاصمة الفراعنة، والقاهرة وفرعا الدلتا رشيد ودمياط لحد البحر المتوسط — وكل محطة ليها حكايتها ومعلومة حقيقية ومسافتها من المنبع (الرحلة كلها نحو ٦٬٦٥٠ كم) وسؤال سريع، مع ٦ بطاقات تعلّم (النيلان الأبيض والأزرق، دول الحوض الإحداشر، الفيضان والسد العالي، الدلتا، «مصر هبة النيل»، والنيل بالأرقام) واختبار سريع من ٦ أسئلة ومحطاتك المزارة بتتحفظ على جهازك" : "Board a felucca and sail a drawn map of the whole Nile from source to mouth: 10 stations — Lake Victoria, the White Nile's source; Lake Albert and Murchison Falls; Juba and the Sudd swamps in South Sudan; Khartoum, where the Blue Nile from Lake Tana meets the White; the Atbara, the last tributary; the Nubian bend and the Abu Simbel temples UNESCO rescued; then Egypt: the High Dam and Lake Nasser, Aswan and the First Cataract, Luxor the pharaohs' capital, and Cairo with the Delta's two branches, Rosetta and Damietta, to the Mediterranean — every station with its story, one true fact, its river distance from the source (the whole journey is about 6,650 km) and a quick question, plus 6 learn cards (the White & Blue Niles, the 11 basin countries, the flood and the High Dam, the Delta, “Egypt is the gift of the Nile”, and the Nile in numbers), a quick 6-question quiz, and your visited stations saved on your device", open: () => setNileOpen(true) },
        { id: "hot-air-balloon", kw: "رحلة منطاد حول مصر Balloon Journey over Egypt منطاد مصر أهرامات نيل أقصر أسوان شعلة صمام رياح هبوط hot air balloon egypt pyramids luxor aswan", icon: Compass, title: lang === "ar" ? "رحلة منطاد حول مصر" : "Balloon Journey over Egypt", desc: lang === "ar" ? "طير من الجيزة فوق النيل للأقصر وأسوان: شعلة وصمام وطبقات رياح للتوجيه ووقود وهبوط ناعم كل محطة و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «طيّار المنطاد»" : "Fly from Giza over the Nile to Luxor and Aswan: burner, vent, wind layers to steer, fuel and gentle landings. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Balloon Pilot badge", open: () => setHotAirOpen(true) },
        { id: "nile-dam", kw: "إدارة سد ومياه النيل Nile Dam & Water Manager سد النيل مياه فيضان ري كهرباء توربينات بحيرة ناصر dam nile flood irrigation hydroelectricity", icon: Dam, title: lang === "ar" ? "إدارة سد ومياه النيل" : "Nile Dam & Water Manager", desc: lang === "ar" ? "شغّل سدًا على النيل سنة كاملة: فيضان وتصريف للري والمدن وكهرباء توربينات من غير فيضان ولا جفاف و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس مياه النيل»" : "Run a Nile dam for a full year: flood inflow, releases for farms and cities, turbine electricity, no flood or drought. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Guardian of Nile Water badge", open: () => setDamOpen(true) },
        { id: "suez-canal", kw: "عبور قناة السويس Suez Canal Transit قناة السويس سفينة عبور بورسعيد إسماعيلية قافلة عقدة ضفة suez canal ship transit convoy knots", icon: Ship, title: lang === "ar" ? "عبور قناة السويس" : "Suez Canal Transit", desc: lang === "ar" ? "ربّان سفينة حاويات عملاقة من السويس لبورسعيد: سرعة بالعقدة ودفة ضد الرياح ومناطق بطيئة ومن غير جنوح و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «ربّان قناة السويس»" : "Captain a giant container ship from Suez to Port Said: knots, rudder against wind, slow zones, no grounding. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Suez Canal Captain badge", open: () => setSuezOpen(true) },
        { id: "egypt-train", kw: "رحلة قطار مصر التاريخي Historic Egypt Train Journey الفضاء والاستكشاف والتاريخ Space, Explore & History مصر والتاريخ Egypt & History قطار مصر تاريخ train egypt history", icon: TrainFront, title: lang === "ar" ? "رحلة قطار مصر التاريخي" : "Historic Egypt Train Journey", desc: lang === "ar" ? "اركب قطار الصعيد من محطة رمسيس في القاهرة لحد أسوان: ٨٧٩ كم على ضفة النيل و١٠ محطات بمسافاتها الحقيقية — بني سويف ١٢٤ كم، والمنيا ٢٤٨، وأسيوط ٣٧٥، وسوهاج ٤٦٧، وقنا ٦٠٤، والأقصر ٦٧١، وإدفو ٧٦٤، وكوم أمبو ٨١٢، وأسوان ٨٧٩ — سافر محطة محطة على خريطة مرسومة جنب النيل، وكل محطة ليها حكايتها ومعلومة حقيقية (هرم ميدوم، مقابر بني حسن، أبيدوس وقائمة الملوك، ثنية قنا ودندرة، الكرنك ووادي الملوك، معبد حورس في إدفو، معبد كوم أمبو المزدوج، الشلال الأول والسد العالي) وسجلّ محطات بتزورها. ومحطة المسافة والوقت: اختار أي محطتين وسرعة القطار وساعة التحرك واحسب المسافة وزمن الرحلة وساعة الوصول بقانون الزمن = المسافة ÷ السرعة، و٦ بطاقات تعلّم (سكك حديد مصر من ١٨٥٤، إزاي القطار بيتحرك، الإشارات والسلامة، قانون المسافة والسرعة والزمن، ليه الخط جنب النيل، القطار السريع الجديد) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «رحّالة الصعيد»" : "Ride the Upper Egypt train from Ramses Station in Cairo to Aswan: 879 km along the Nile and 10 stations at their real distances — Beni Suef 124 km, Minya 248, Asyut 375, Sohag 467, Qena 604, Luxor 671, Edfu 764, Kom Ombo 812, Aswan 879 — travelling station by station on a drawn map beside the Nile, every station with its story and one true fact (the Meidum pyramid, Beni Hasan tombs, Abydos and the King List, the Qena Bend and Dendera, Karnak and the Valley of the Kings, Horus at Edfu, Kom Ombo's double temple, the First Cataract and the High Dam) and a log of the stations you visit. A distance & time station: pick any two stations, the train's speed and the departure hour, and compute the distance, journey time and arrival by time = distance ÷ speed, plus six learn cards (Egypt's railways since 1854, how a train moves, signals & safety, the distance–speed–time law, why the line follows the Nile, the new high-speed rail), six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the 'Upper Egypt Traveller' badge for finishing all six challenges", open: () => setEgyptTrainOpen(true) },
        { id: "atlas", kw: "أطلس حيوانات ونباتات مصر Atlas of Egypt's Animals & Plants الفضاء والاستكشاف والتاريخ Space, Explore & History مصر والتاريخ Egypt & History اطلس حيوانات نباتات مصر atlas animals plants egypt", icon: Binoculars, title: lang === "ar" ? "أطلس حيوانات ونباتات مصر" : "Atlas of Egypt's Animals & Plants", desc: lang === "ar" ? "دليل ميداني لكائنات مصر الحقيقية في بيئاتها الخمس: الصحراء ووادي النيل والدلتا والبحر الأحمر وساحل المتوسط والواحات — ٢٠ كائنًا من الفنك والأطوم وتمساح النيل لحد البردي واللوتس والمانجروف، كل واحد باسمه العلمي وقصته وحالة حمايته ومعلومة حقيقية وسؤال سريع، مع سجلّ مستكشف بيجمع اللي شفته وتحدي أطلس من ٨ أسئلة" : "A field guide to Egypt's real creatures across its five habitats — the deserts, the Nile Valley & Delta, the Red Sea, the Mediterranean coast and the oases: 20 species from the fennec, dugong and Nile crocodile to papyrus, lotus and mangrove, each with its scientific name, its story, its conservation status, one true fact and a quick question, plus an explorer's log of what you have seen and an 8-question Atlas Challenge", open: () => setAtlasOpen(true) },
        { id: "time-travel", kw: "ميزات متقدمة advanced features جديدة new سفر عبر الزمن التعليمي Educational Time Travel مصر والتاريخ والمجتمع Egypt History Society مصر والنيل والرحلات هرم عين جالوت قناة السويس ثورة 1919 قرارات pyramid ain jalut suez revolution decisions", icon: History, title: lang === "ar" ? "سفر عبر الزمن التعليمي" : "Educational Time Travel", desc: lang === "ar" ? "عيش أحداث التاريخ من جوه وأنت صاحب القرار: بناء الهرم وعين جالوت وحفر قناة السويس وثورة ١٩١٩، وقارن قراراتك بما حدث فعلًا، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مسافر الزمن»" : "Live history from inside as the decision-maker: the Pyramid, Ain Jalut, digging Suez and the 1919 revolution, compared with what really happened, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Time Traveller badge", open: () => setLegendaryOpen("time-travel") },
      ] },
      { id: "explore-history", icon: History, title: lang === "ar" ? "التاريخ والآثار الفرعونية" : "History & Pharaonic Monuments", desc: lang === "ar" ? "مصر عبر العصور ومحاكمة تاريخية وتنقيب مقبرة ومتحف وهيروغليفية وهرم" : "Egypt through the ages, history trial, tomb dig, museum, hieroglyphs and pyramid", cards: [
        { id: "restoration", kw: "ترميم آثار فرعونية Pharaonic Restoration Lab ترميم آثار فرعونية شظايا تنظيف أشعة سينية أوزيريس جعران قناع restoration pharaonic fragments xray cleaning osiris scarab", icon: Landmark, title: lang === "ar" ? "ترميم آثار فرعونية" : "Pharaonic Restoration Lab", desc: lang === "ar" ? "أربع قطع أثرية مكسورة: جمّع الشظايا ونضّف بحرص وافحص بالأشعة واكتشف العلامات المخفية وحدّد عمر كل قطعة وقصتها و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مرمّم الآثار»" : "Four broken artifacts: reassemble fragments, clean gently, X-ray hidden marks, and identify each piece's age and story. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Artifact Conservator badge", open: () => setRestorationOpen(true) },
        { id: "museum", kw: "متحف الفراعنة الافتراضي The Pharaohs' Virtual Museum الفضاء والاستكشاف والتاريخ Space, Explore & History مصر والتاريخ Egypt & History فراعنة متحف اثار pharaohs museum", icon: Landmark, title: lang === "ar" ? "متحف الفراعنة الافتراضي" : "The Pharaohs' Virtual Museum", desc: lang === "ar" ? "اتجوّل في متحف كامل للفراعنة من ٣ قاعات و١٨ قطعة: قاعة الملوك (خوفو صاحب الهرم الأكبر، وخفرع وأبو الهول، وحتشبسوت ورحلة بونت، وتحتمس الثالث ومعركة مجدو، ورمسيس الثاني وقادش وأول معاهدة سلام، وتوت عنخ آمون واكتشاف كارتر ١٩٢٢)، وقاعة المعابد (الكرنك وبهو أعمدته الـ١٣٤ وآمون-رع، والأقصر وعيد الأوبت وطريق الكباش، وأبو سمبل وتعامد الشمس ونقله باليونسكو، وفيلة إيزيس، وإدفو حورس أكمل معبد محفوظ، والدير البحري وسننموت)، وقاعة الكنوز (القناع الذهبي ١٠ كجم، وحجر رشيد وشامبليون ١٨٢٢، ومركب خوفو الشمسية ١٩٥٤، وصلاية نعرمر وتوحيد القطرين، ونفرتيتي وأخناتون، والكاتب الجالس) — وكل قطعة ليها شرحها الكامل ومعلومة حقيقية وسؤال سريع بجوابه المفسَّر، مع عدّاد قطع بتشوفها واختبار متحف من ٦ أسئلة بيتحفظ على جهازك" : "Wander a complete pharaohs' museum of 3 halls and 18 exhibits: the Kings' Hall (Khufu of the Great Pyramid, Khafre and the Sphinx, Hatshepsut and the Punt expedition, Thutmose III and Megiddo, Ramses II, Kadesh and the first peace treaty, and Tutankhamun with Carter's 1922 discovery), the Temples' Hall (Karnak with its 134-column hall and Amun-Ra, Luxor with the Opet Festival and the Avenue of Sphinxes, Abu Simbel with its sun alignment and UNESCO rescue, Philae of Isis, Edfu of Horus the best-preserved temple, and Deir el-Bahari with Senenmut), and the Treasures' Hall (the 10 kg golden mask, the Rosetta Stone and Champollion 1822, Khufu's solar ship of 1954, the Narmer Palette and the unification, Nefertiti and Akhenaten, and the Seated Scribe) — every exhibit with its full explanation, one true fact and a quick question with an explained answer, plus a viewed-exhibits counter and a 6-question museum quiz saved on your device", open: () => setMuseumOpen(true) },
        { id: "hieroglyphs", kw: "ورشة الهيروغليفية Hieroglyphs Workshop الفضاء والاستكشاف والتاريخ Space, Explore & History مصر والتاريخ Egypt & History هيروغليفية فرعوني hieroglyphs pharaohs", icon: ScrollText, title: lang === "ar" ? "ورشة الهيروغليفية" : "Hieroglyphs Workshop", desc: lang === "ar" ? "بومة تعني «م» وفم يعني «ر» وتموّج ماء يعني «ن»: تعلّم علامات الأصوات الأحادية الحقيقية الـ٢٤ بصورها وأصواتها وأكوادها في قائمة جاردنر، وفكّ كلمات مصرية قديمة حقيقية علامةً علامة (رن = اسم، بر = بيت، رع = الشمس، موت = أم، حتب = سلام) واكتشف المخصِّص الصامت في آخر الكلمة، واكتب اسمك بأصواته داخل خرطوش الملك — بالعربي أو الإنجليزي، مع سرّ غياب صوت «ل» من المصرية القديمة — والعب لعبة المخصِّصات الصامتة وتعرّف على العلامات المشهورة (العنخ وعين حورس والجعران وريشة ماعت)، مع ٦ بطاقات تعلّم (حجر رشيد وشامبليون، اتجاه القراءة، الخرطوش) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «كاتب الفراعنة»" : "An owl means m, a mouth means r, a water ripple means n: learn the 24 real uniliteral one-sound signs with their pictures, sounds and Gardiner codes, decode real ancient Egyptian words sign by sign (rn = name, pr = house, rꜥ = sun, mwt = mother, ḥtp = peace) and discover the silent determinative at a word's end, write your name by its sounds inside a king's cartouche — in Arabic or English, with the secret of why ancient Egyptian had no l — play the silent-determinative game and meet the famous signs (ankh, Eye of Horus, scarab, Maat's feather), with six learn cards (the Rosetta Stone and Champollion, reading direction, the cartouche), six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Scribe of the Pharaohs badge for finishing all six challenges", open: () => setHieroglyphsOpen(true) },
        { id: "timeline", kw: "خط زمني تاريخي تفاعلي Interactive History Timeline الفضاء والاستكشاف والتاريخ Space, Explore & History مصر والتاريخ Egypt & History خط زمني تاريخ timeline history", icon: History, title: lang === "ar" ? "خط زمني تاريخي تفاعلي" : "Interactive History Timeline", desc: lang === "ar" ? "أحداث الحضارات والعصور مرتبة على خط زمني واحد من توحيد الملك مينا حتى ثورة 25 يناير — اضغط على أي حدث لقراءة قصته ومعلومة عنه وجواب على سؤاله" : "The events of civilisations and eras on one timeline, from King Menes uniting Egypt to the January 25 Revolution — tap any event to read its story, a fact about it, and answer its question", open: () => setTimelineOpen(true) },
        { id: "pyramid", kw: "بناء الهرم الأكبر Great Pyramid Builder الفضاء والاستكشاف والتاريخ Space Explore History مصر والتاريخ Egypt History هرم خوفو حجر محجر نيل فيضان منحدر زاوية pyramid khufu stone quarry nile flood ramp angle", icon: Pyramid, title: lang === "ar" ? "بناء الهرم الأكبر" : "Great Pyramid Builder", desc: lang === "ar" ? "مهندس الملك خوفو: قاعدة وارتفاع وزاوية ميل حقيقية حوالي ٥١٫٨ درجة، وعمال على المحجر ونقل النيل ومنحدرات الرفع، وأكل ومعنويات وموسم فيضان، طبقة فوق طبقة لحد حجر القمة و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس الهرم الأكبر»" : "King Khufu engineer: base, height and the real 51.8-degree slope, crews over quarry, Nile transport and hauling ramps, rations, morale and flood seasons, layer by layer to the capstone. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Great Pyramid Engineer badge", open: () => setPyramidOpen(true) },
        { id: "egypt-ages", kw: "ميزات متقدمة advanced features جديدة new مصر عبر العصور Egypt Through the Ages الفضاء والاستكشاف والتاريخ Space Explore History التاريخ والآثار الفرعونية History Pharaonic Monuments سفر زمن قاهرة فرعونية مملوكية تاريخ آثار time travel cairo pharaonic mamluk history", icon: ScrollText, title: lang === "ar" ? "مصر عبر العصور" : "Egypt Through the Ages", desc: lang === "ar" ? "سافر بالزمن في القاهرة الفرعونية والمملوكية والحديثة: قابل ناسًا من كل عصر، اسمع حكاياتهم، واجمع آثارًا من كل محطة، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «رحّالة العصور»" : "Time-travel through Pharaonic, Mamluk and modern Cairo: meet people of each era, hear their stories, and collect artefacts at every station, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Time Traveller of Egypt badge", open: () => setLegendaryOpen("egypt-ages") },
        { id: "history-trial", kw: "ميزات متقدمة advanced features جديدة new محاكمة تاريخية History Trial الفضاء والاستكشاف والتاريخ Space Explore History التاريخ والآثار الفرعونية History Pharaonic Monuments محاكمة قاضي محامي أدلة نابليون كليوباترا trial judge lawyer evidence napoleon cleopatra", icon: Gavel, title: lang === "ar" ? "محاكمة تاريخية" : "History Trial", desc: lang === "ar" ? "حاكِم نابليون وكليوباترا ومحمد علي ورمسيس الثاني كمحامي دفاع أو اتهام أو قاضٍ، بأدلة من المنهج بعضها مضلّل، وقارن حكمك بحكم التاريخ، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «قاضي التاريخ»" : "Try Napoleon, Cleopatra, Muhammad Ali and Ramesses II as defence, prosecution or judge, with curriculum evidence — some of it misleading — then compare your verdict with history, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Judge of History badge", open: () => setLegendaryOpen("history-trial") },
        { id: "archaeo-dig", kw: "ميزات متقدمة advanced features جديدة new عالم آثار Archaeologist الفضاء والاستكشاف والتاريخ Space Explore History التاريخ والآثار الفرعونية History Pharaonic Monuments آثار تنقيب مقبرة فرعونية حفر كنز archaeology excavation tomb pharaonic dig treasure", icon: Pyramid, title: lang === "ar" ? "عالم آثار" : "Archaeologist", desc: lang === "ar" ? "نقّب في مقبرة فرعونية من ٢٤ مربعًا وثلاث طبقات: فرشاة ومسطرين وفأس لكل منها ثمنه، واكتشف ست قطع أثرية من غير ما تكسّرها، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مكتشف المقبرة»" : "Excavate a pharaonic tomb of 24 squares and three layers: brush, trowel and pickaxe each with a trade-off, and uncover six artefacts without breaking them, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Tomb Discoverer badge", open: () => setLegendaryOpen("archaeo-dig") },
      ] },
      { id: "explore-society", icon: Vote, title: lang === "ar" ? "المجتمع والعوالم" : "Society & Worlds", desc: lang === "ar" ? "التصويت والانتخابات والسوق وبناء العوالم الخيالية" : "Voting and elections, the market and fantasy worlds", cards: [
        { id: "voting", kw: "محاكاة التصويت والانتخابات Voting & Elections Simulation الفضاء والاستكشاف والتاريخ Space, Explore & History الخرائط والرحلات والمجتمع Maps, Trips & Society تصويت انتخابات voting elections", icon: Vote, title: lang === "ar" ? "محاكاة التصويت والانتخابات" : "Voting & Elections Simulation", desc: lang === "ar" ? "البطاقات نفسها قد تنتخب أشخاصًا مختلفين: عدّ ١٠٠ بطاقة خيالية بخمس طرق — الأغلبية النسبية وجولة الإعادة والتصويت التفضيلي بنقل الأصوات ونقاط بوردا والتصويت بالقبول — في سباق متقارب وتقسيم أصوات وإجماع ومعسكرين، واكتشف فائز المواجهات المباشرة، ثم قارن ١٢ دائرة فردية بالتمثيل النسبي بطريقة دونت على الأصوات نفسها مع مؤشر غالاغر والأصوات الضائعة والأغلبية المصنوعة، وارسم حدود خمس دوائر على خريطة ناخبين ثابتة فتشاهد الحشد والتفتيت وفجوة الكفاءة تقلب المقاعد، وحرّك عتبة الحسم من صفر إلى ١٠٪ وابنِ ائتلاف أغلبية متماسكًا، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «حارس صندوق الاقتراع»" : "The same ballots can elect different people: count 100 fictional ballots five ways — plurality, a two-round runoff, ranked choice with transfers, Borda points and approval voting — across a close race, vote splitting, a consensus favourite and two polarised camps, and discover the head-to-head Condorcet winner; then compare 12 single-member districts with D'Hondt proportional representation on the same votes, with the Gallagher index, wasted votes and a manufactured majority; redraw five district boundaries on a fixed voter map and watch packing, cracking and the efficiency gap flip the seats; and move the electoral threshold from 0% to 10% and build a cohesive majority coalition, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Ballot Box Guardian badge for finishing all six challenges", open: () => setVotingOpen(true) },
        { id: "market", kw: "محاكاة السوق والعرض والطلب Market: Supply & Demand Simulation الفضاء والاستكشاف والتاريخ Space, Explore & History الخرائط والرحلات والمجتمع Maps, Trips & Society سوق عرض طلب اقتصاد market supply demand economy", icon: BarChart3, title: lang === "ar" ? "محاكاة السوق والعرض والطلب" : "Market: Supply & Demand Simulation", desc: lang === "ar" ? "شغّل محل ليوم واحد: اختر منتجك (تفاح أو عيش بلدي أو آيس كريم أو تيشرتات)، وحدّد سعره والكمية اللي هتنتجها — وشاهد منحنى الطلب والعرض ونقطة التوازن قدامك، والبيع والفاقد والنقص والإيراد والتكلفة والربح بيتحسبوا لحظيًا بقوانين السوق الحقيقية، مع أحداث اليوم اللي بتحرّك الطلب (إجازة أو منافس خفّض سعره) وأوضاع الكتاب الجاهزة وتحدي السوق الذهبي واختبار سريع" : "Run a shop for one day: pick your product (apples, baladi bread, ice cream or T-shirts), set its price and how much to stock — and watch the demand and supply curves and the equilibrium point in front of you, with sales, waste, shortage, revenue, cost and profit computed live by the real laws of the market, plus day events that shift demand (a holiday, or a competitor cutting prices), ready textbook positions, a golden-market challenge and a quick quiz", open: () => setMarketOpen(true) },
        { id: "fantasy-world", kw: "بناء عالم خيالي وخرائطه Fantasy World Builder الفضاء والاستكشاف والتاريخ Space Explore History الخرائط والرحلات والمجتمع Maps Trips Society خريطة عالم خيالي مملكة قلعة مدينة نهر جبال fantasy map world kingdom castle city river mountains", icon: MapIcon, title: lang === "ar" ? "بناء عالم خيالي وخرائطه" : "Fantasy World Builder", desc: lang === "ar" ? "ارسم عالمك: بحار وسهول وغابات وجبال وأنهار وصحاري ومدن وقلاع ومواني وبركان على خريطة ١٨ في ١٢ أو ولّد قارة بنرد، وسمِّ الأماكن واقرأ مفتاح الخريطة وأسطورة عالمك وأبطاله واحفظ عوالمك و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «رسّام العوالم»" : "Paint your world: seas, plains, forests, mountains, rivers, deserts, cities, castles, ports and a volcano on an 18 by 12 map or generate a continent by dice, name places, read the legend and your world legend and heroes, and save worlds. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the World Painter badge", open: () => setFantasyOpen(true) },
      ] },
      { id: "comm-people", icon: MessagesSquare, title: lang === "ar" ? "المجتمع والطلاب" : "Community & Students", desc: lang === "ar" ? "اسأل وجاوب مع طلاب زيك" : "Ask and answer with students like you", cards: [
        { id: "community", kw: "مجتمع الأسئلة Questions Community المجتمع وحسابي Community & My Account المجتمع والطلاب Community & Students مجتمع اسئلة طلاب community questions students", icon: Users, title: t(lang, "commTitle"), desc: t(lang, "commDesc"), open: () => setCommunityOpen(true) },
      ] },
    ] },
    { id: "tech-creative", icon: Cpu, tint: "tech-creative", title: lang === "ar" ? "التقنية والهندسة والإبداع" : "Tech, Engineering & Creativity", desc: lang === "ar" ? "البرمجة والمدن والهندسة والإعلام والحرف" : "Coding, cities, engineering, media and crafts", subfolders: [
      { id: "tech-computers", icon: Cpu, title: lang === "ar" ? "الحواسيب والبرمجة" : "Computers & Programming", desc: lang === "ar" ? "تعلّم البرمجة وداخل الكمبيوتر والأمن السيبراني والشفرات" : "Learn programming, inside the computer, cyber safety and codes", cards: [
        { id: "coding", kw: "تعلّم البرمجة Learn Programming التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming برمجة كود coding programming code", icon: Code2, title: lang === "ar" ? "تعلّم البرمجة" : "Learn Programming", desc: lang === "ar" ? "8 دروس مرتبة بأساسيات البرمجة الحقيقية — متغيرات وشروط وحلقات ودوال، بكود فعلي وأسئلة سريعة" : "8 ordered lessons in real programming basics — variables, conditions, loops and functions, with real code and quick questions", open: () => setCodingOpen(true) },
        { id: "computer", kw: "رحلة داخل الكمبيوتر Journey Inside the Computer التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming كمبيوتر حاسوب computer pc", icon: Cpu, title: lang === "ar" ? "رحلة داخل الكمبيوتر" : "Journey Inside the Computer", desc: lang === "ar" ? "ادخل جوه صندوق الكمبيوتر نفسه: لوحة أم مرسومة قدامك وكل جزء عليها (المعالج والذاكرة العشوائية ووحدة التخزين وكرت الشاشة ومزوّد الطاقة والمروحة والمنافذ…) بتضغط عليه في مكانه فتتعرف على وظيفته ولقبه ومعلومة عنه و«ماذا لو غاب؟» — مع جولة موجّهة جزء جزء، و«رحلة بيانات» متحركة بتتبع صورة وهي مسافرة من زرار التشغيل لحد الشاشة (طاقة ← تخزين ← ذاكرة ← معالج ← كرت شاشة ← الشاشة)، وعدّاد اكتشاف لـ٨ أجزاء، وتحدي تسمية بيخفي الأسماء ويطلب منك تضغط الجزء الصح على الرسم، واختبار سريع من ٦ أسئلة" : "Step inside the computer case itself: a drawn motherboard in front of you, and every part on it (the processor, RAM, the storage drive, the graphics card, the power supply, the fan, the ports…) is tapped in its place to reveal its job, its nickname, a fact about it and “what if it were missing?” — with a guided part-by-part tour, an animated “data journey” following one photo from the power button to the screen (power → storage → memory → processor → graphics card → screen), a discovery counter for 8 parts, a label challenge that hides the names and asks you to tap the right part on the drawing, and a quick 6-question quiz", open: () => setComputerOpen(true) },
        { id: "robot-lab", kw: "مختبر الروبوت المتحرك Robot Lab التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming روبوت متحرك robot", icon: Bot, title: lang === "ar" ? "مختبر الروبوت المتحرك" : "Robot Lab", desc: lang === "ar" ? "انت المبرمج: روبوت مرسوم قدامك في متاهة، وانت بتكتب له برنامج حقيقي من أوامر بسيطة — للأمام، لف شمال، لف يمين — وحلقات تكرار (Loop) بتكرر مجموعة أوامر عشان تختصر برنامجك. اضغط «شغّل» وشاهد الروبوت بينفّذ برنامجك خطوة خطوة (كل لفة ٩٠ درجة)، بيجمع النجوم اللي في طريقه، ولو خبط في جدار بيقف عند الخطوة الغلط بالظبط عشان تراجعها وتصلّحها — ده «تصحيح الأخطاء» (Debugging) اللي المبرمجين الحقيقيين بيعملوه. ٦ مستويات متدرجة (مشية مستقيمة، أول لفة، الحائط الأفقي، نجمتان وعمود مسدود، ممر الحلقة، المتاهة الكبيرة المتعرجة) وكل مستوى ليه ٣ نجوم: نجمة للوصول للعلم، ونجمة لجمع كل نجومه، ونجمة للكفاءة لو وصلت بـ«الأكفأ» عدد أوامر أو أقل — زائد ٦ بطاقات تعلّم برمجة (الخوارزمية، التسلسل، الاتجاه والدوران، الحلقات، الجدران والحدود، تصحيح الأخطاء) بأمثلة محلولة، واختبار سريع من ٦ أسئلة" : "You are the programmer: a drawn robot in a maze in front of you, and you write it a real program from simple commands — forward, turn left, turn right — plus loop blocks that repeat a group of commands to shorten your program. Press “Run” and watch the robot execute your program step by step (every turn is 90°), collecting the stars on its way; if it bumps into a wall it stops at exactly the faulty step so you can review and fix it — that is “debugging”, what real programmers do. Six graduated levels (a straight walk, the first turn, the long wall, two stars and a blocked column, the loop corridor, and the big winding maze), each with 3 stars: one for reaching the flag, one for collecting all its stars, and one for efficiency if you arrive within the most efficient block count — plus 6 programming concept cards (algorithm, sequence, direction & turning, loops, walls & bounds, debugging) with worked examples, and a quick 6-question quiz", open: () => setRobotLabOpen(true) },
        { id: "cyber", kw: "الأمن السيبراني للأطفال Cyber Safety for Kids التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming امن سيبراني انترنت حماية cyber safety internet", icon: ShieldCheck, title: lang === "ar" ? "الأمن السيبراني للأطفال" : "Cyber Safety for Kids", desc: lang === "ar" ? "دورة أمان كاملة على الإنترنت في خمس محطات: ٦ دروس قصيرة (كلمة المرور القوية، والروابط المشبوهة، ومعلوماتك الشخصية سرّك، والغرباء على الإنترنت، والخصوصية وأذونات التطبيقات، والتنمر الإلكتروني وطلب المساعدة) وكل درس بمثال وقاعدة ذهبية — ومختبر كلمة مرور بتجرّب فيه كلمة تدريبية بتتقيم على جهازك بس (طول وتنوع وكلمات مشهورة وتسلسلات ووقت كسر حقيقي محسوب) مع صانع عبارات قوية من ٣ كلمات ورقم ورمز — ولعبة صيّاد الروابط: ٨ رسائل نصها آمن ونصها احتيالي، احكم على كل واحدة واتعلم العلامات اللي فضحتها (أسماء شبيهة بحروف مبدّلة وخدعة النطاق الفرعي وhttp والجوائز الوهمية والاستعجال) — و٦ مواقف «هتعمل إيه؟» من الحياة اليومية بإجابات مفسَّرة — واختبار ختامي من ٦ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات الخمس واكسب شارة «حارس الإنترنت»" : "A complete online-safety course in five stations: 6 short lessons (strong passwords, suspicious links, your personal information is private, strangers online, privacy & app permissions, and cyberbullying & asking for help), each with an example and a golden rule — a password lab where a practice password is judged on your device only (length, variety, famous passwords, sequences and a computed real crack time) with a strong-phrase builder of 3 words, a number and a symbol — the Link Hunter game: 8 messages, half safe and half phishing, judge each one and learn the signs that gave it away (look-alike names with swapped letters, the subdomain trick, http, fake prizes and rushing) — 6 everyday “what would you do?” situations with explained answers — and a 6-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Internet Guardian” badge for finishing all five stations", open: () => setCyberOpen(true) },
        { id: "logic-gates", kw: "ورشة البوابات المنطقية Logic Gates Workshop التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming بوابات منطقية logic gates and or not", icon: CircuitBoard, title: lang === "ar" ? "ورشة البوابات المنطقية" : "Logic Gates Workshop", desc: lang === "ar" ? "إزاي الكمبيوتر بيقرر ويجمع وهو بيتعامل مع صفر وواحد بس؟ جرّب البوابات الست AND وOR وNOT وXOR وNAND وNOR برموزها المرسومة ومداخل بتتبدل ومصباح مخرج وجدول حقيقة حي بيظلّل حالتك الحالية، ثم ابنِ آلة قرارات من بوابتين وثلاثة مداخل وحل ٤ مهام (مصباح الغرفة وخزنة المدرسة ولعبة لاعب واحد ومصباح الهدوء) بتتفحص على الاحتمالات الثمانية كلها، واكتشف الجامع النصفي اللي بيجمع رقمين ثنائيين بـXOR للمجموع وAND للمُرحَّل زي المعالج بالضبط، والعب لعبة توقّع المخرج، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس البوابات المنطقية»" : "How does a computer decide and add while dealing only in 0 and 1? Try the six gates AND, OR, NOT, XOR, NAND and NOR with their drawn symbols, toggleable inputs, an output lamp and a live truth table highlighting your current row, then build a two-gate, three-input decision machine and solve 4 missions (the room lamp, the school safe, the one-player game and the quiet light) tested on all eight combinations, discover the half adder that adds two binary digits with XOR for the sum and AND for the carry exactly like a processor, and play predict-the-output, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Logic Gates Engineer badge for finishing all six challenges", open: () => setLogicGatesOpen(true) },
        { id: "internet", kw: "محاكاة شبكة الإنترنت Internet Network Simulation التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming شبكة انترنت internet network web", icon: Network, title: lang === "ar" ? "محاكاة شبكة الإنترنت" : "Internet Network Simulation", desc: lang === "ar" ? "إزاي رسالتك بتسافر فعلًا؟ تتقطّع لحزم مرقّمة تسافر من راوتر لراوتر عبر كابلات تحت البحر وتتجمّع عند الخادم حتى لو وصلت بغير ترتيبها، وقبلها DNS بيترجم اسم الموقع لعنوان IP خطوة خطوة (ذاكرة مؤقتة ومحلّل وجذر ونطاق وخادم رسمي)، واستكشف عنوان IPv4 بأرقامه الأربعة ونظامها الثنائي وفرّق بين الخاص والعام والمحلي، واقطع كابلًا على خريطة التوجيه وشاهد الحزم تعيد التوجيه من طريق بديل، واخنق الخط بالمستخدمين في مختبر الازدحام لترى الفرق بين عرض النطاق والبينج وطابور الحزم، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس شبكة الإنترنت»" : "How does your message really travel? It is chopped into numbered packets that hop router to router through undersea cables and are reassembled at the server even if they arrive out of order, after DNS translates the site name into an IP address step by step (cache, resolver, root, TLD, authoritative server); explore an IPv4 address with its four numbers in binary and tell private from public from loopback, cut a cable on the routing map and watch packets reroute another way, and crowd the line with users in the congestion lab to see bandwidth versus ping and the packet queue, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Internet Network Engineer badge for finishing all six challenges", open: () => setInternetOpen(true) },
        { id: "cryptography", kw: "ورشة الشفرات والتشفير Codes & Cryptography Workshop التقنية والهندسة والمدن Tech, Engineering & Cities الحواسيب والبرمجة Computers & Programming شفرات تشفير اكواد سرية cryptography codes cipher", icon: KeyRound, title: lang === "ar" ? "ورشة الشفرات والتشفير" : "Codes & Cryptography Workshop", desc: lang === "ar" ? "من رسائل قيصر الحربية إلى قفل متصفحك: شفّر رسائلك بشفرة قيصر بالعربي (٢٨ حرفًا) والإنجليزي (٢٦) وحرّك مفتاح الإزاحة وشاهد كل حرف ينزلق مع خريطة حروف حية وROT13، ثم اكسر رسالتين مجهولتي المفتاح بتحليل التكرار كما فعل الكندي قبل ألف سنة — أعمدة تكرار الحروف وقوة غاشمة بكل المفاتيح ومحقق آلي يرتب الفكوك بمربع كاي — وفكّ ٤ رسائل سرية عربي وإنجليزي، وقِس قوة مفتاحك التجريبي بالبتات ووقت الكسر عند مليار تخمين في الثانية وقارن فضاءات المفاتيح من قيصر (٢٥) إلى الاستبدال ٢٦! إلى AES-256، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «فاكّ الشفرات»" : "From Caesar's war messages to your browser's padlock: encrypt your messages with the Caesar cipher in Arabic (28 letters) and English (26), slide the shift key and watch every letter move with a live letter map and ROT13, then crack two unknown-key messages with frequency analysis as al-Kindi did a thousand years ago — letter-frequency bars, brute force over every key, and an automated detective ranking decryptions by chi-squared — decode 4 secret messages in Arabic and English, and measure your practice key's strength in bits and crack time at a billion guesses a second, comparing keyspaces from Caesar (25) to substitution 26! to AES-256, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Code Breaker badge for finishing all six challenges", open: () => setCryptographyOpen(true) },
        { id: "game-maker", kw: "ورشة صناعة ألعاب فيديو Video Game Maker التقنية والهندسة والمدن Tech Engineering Cities الحواسيب والبرمجة Computers Programming لعبة منصات مرحلة تصميم عملات أعداء قفز game platformer level design coins enemies jump", icon: Gamepad2, title: lang === "ar" ? "ورشة صناعة ألعاب فيديو" : "Video Game Maker Workshop", desc: lang === "ar" ? "صمّم لعبة منصات حقيقية: ارسم أرضًا ومنصات وعملات وأعداء وأشواك ونطّاطات وعلم هدف، وبعدين العب مرحلتك بجاذبية وقفز وجمع عملات ودوس على الأعداء و٣ قلوب، واحفظ مراحل في مكتبتك و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «صانع الألعاب»" : "Design a real platformer: paint ground, platforms, coins, enemies, spikes, springs and a goal flag, then play your level with gravity, jumping, coin collecting, enemy stomping and 3 hearts, saving levels to your library. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Game Maker badge", open: () => setGameMakerOpen(true) },
      ] },
      { id: "tech-cities", icon: Building2, title: lang === "ar" ? "المدن والطاقة" : "Cities & Energy", desc: lang === "ar" ? "مدن ذكية وطاقة ومرور وتحلية ماء ومدينة المستقبل ٢٠٥٠" : "Smart cities, energy, traffic, desalination and the 2050 future city", cards: [
        { id: "engineering-city", kw: "بناء مدينة هندسية Engineering City Builder التقنية والهندسة والمدن Tech, Engineering & Cities المدن والطاقة Cities & Energy مدينة هندسية بناء engineering city building", icon: Building2, title: lang === "ar" ? "بناء مدينة هندسية" : "Engineering City Builder", desc: lang === "ar" ? "انت مهندس المدينة: معاك ميزانية ١٥٠٠٠٠ وأرض ٦×٥ قطع (كل قطعة ٢٠م×٢٠م = ٤٠٠م²) وطريق رئيسي جاهز هدية في النص — ابنِ بيوت وعمارات سكنية ومدرسة ومستشفى وحديقة وسوق ومحطة طاقة شمسية وتوربين رياح ومحطة مياه ومصنع، وكل مبنى ليه تكلفة حقيقية واستهلاك أو إنتاج كهرباء ومياه وعدد سكان وتأثير على السعادة، ولوحة أرقام حية بتحسب الميزانية الباقية وميزان الكهرباء وميزان المياه والسكان والسعادة لحظة بلحظة — والمبنى مش بيشتغل ولا بيسكّن حد إلا لو طريق بيوصله (قاعدة الاتصال الحقيقية في تخطيط المدن)، وعجز الكهرباء أو المياه بيخصم ٢٥ من السعادة لكل واحد. خلّص ٣ مهام متدرجة (قرية صغيرة: ٥٠ ساكن وسعادة ٦٠٪ وموازنة كهرباء ومياه — بلدة نامية: ١٥٠ ساكن ومدرسة وحديقة — مدينة ذكية: ٣٠٠ ساكن وسعادة ٨٠٪ وفائض كهرباء ١٠ وفائض مياه ٨ ومستشفى وسوق وطاقة متجددة)، مع أرقام مدينتك الهندسية الحية (طول الطرق بالمتر ومساحة البناء ومساحة الأرض)، و٥ تحديات حسابية تطبيقية (مساحة ومحيط وسور وميزانية وميزان كهرباء وأطوال طرق)، و٦ بطاقات تعلّم هندسة (المساحة والمحيط والميزانية وميزان الكهرباء وميزان المياه وشبكات الطرق والسعادة والمفاضلات) بأمثلة محلولة، واختبار سريع من ٦ أسئلة — وهدم أي مبنى بيرجّع نص تكلفته" : "You are the city's engineer: a budget of 150,000, a 6×5 land of plots (each 20 m × 20 m = 400 m²) and a free ready main road across the middle — build houses, apartment blocks, a school, a hospital, a park, a market, a solar plant, a wind turbine, a water station and a factory, every building with a real cost and electricity/water consumption or production, a population and a happiness effect, and a live dashboard computing the remaining budget, the power balance, the water balance, the population and happiness moment by moment — and a building only works and houses people when a road reaches it (the real connectivity rule of city planning), while a power or water deficit subtracts 25 happiness each. Complete 3 graduated missions (Small Village: 50 people, 60% happiness, balanced power & water — Growing Town: 150 people with a school and a park — Smart City: 300 people, 80% happiness, a power surplus of 10, a water surplus of 8, a hospital, a market and renewable power), with your city's live engineering numbers (road length in metres, built area and total land), 5 applied maths challenges (area, perimeter & fencing, budget, power balance and road lengths), 6 engineering concept cards (area & perimeter, budget, power balance, water balance, road networks, and happiness & trade-offs) with worked examples, and a quick 6-question quiz — demolishing any building refunds half its cost", open: () => setEngineeringCityOpen(true) },
        { id: "energy-city", kw: "مدينة الطاقة The Energy City التقنية والهندسة والمدن Tech, Engineering & Cities المدن والطاقة Cities & Energy مدينة طاقة كهرباء energy city power", icon: Zap, title: lang === "ar" ? "مدينة الطاقة" : "The Energy City", desc: lang === "ar" ? "انت مهندس شبكة الكهرباء لمدينة كاملة: معاك منحة بناء ٨٠٠٠ عملة تبني بيها محطات طاقة شمسية (٤٠ ميجاوات بتتبع الشمس ساعة بساعة وبتنام بالليل خالص) ومزارع رياح (٣٥ ميجاوات على قدّ قوة الهوا — أهدى الصبح وأقوى العصر والليل) وسدًّا مائيًّا (٦٠ ميجاوات بيشتغل وقت ما تطلب منه بالضبط زي السد العالي) ومحطات غاز (٨٠ ميجاوات قوية وموثوقة لكن كل ميجاوات ساعة منها بـ٠٫٤٩ طن CO₂) وبطاريات تخزين (١٢٠ ميجاوات ساعة بتشحن من الفائض وبتفرّغ في الذروة وبكفاءة ٩٠٪) — وبعدين بتشغّل المدينة يومًا كاملًا ٢٤ ساعة قدام منحنى طلب حقيقي (هادي بالليل ٢٨ ميجاوات وبيعلى الظهر وذروته ٩٥ ميجاوات الساعة ٧ مساءً ومجموعه ١٤٩٢ ميجاوات ساعة)، والشبكة بتوازن بترتيبها الحقيقي: المتجددة الأول، والفائض يشحّن البطاريات، وبعدين البطاريات والسد والغاز — وأي طلب يفضل من غير تغطية بيبقى ساعة انقطاع والبيوت بتضلم قدامك في المشهد والرسم البياني. مع مشهد مدينة مرسوم بيتغيّر مع الساعة (شمس وقمر وشبابيك منوّرة أو مظلمة وقت الانقطاع)، ومنزلق ساعة معاينة يورّيك إنتاج الشمس والرياح في أي وقت قبل ما تصرف عملة واحدة، و٣ مهام متدرجة (أول إضاءة بلا انقطاع — مدينة نظيفة بانبعاثات ٢٠٠ طن وطاقة نظيفة ٦٠٪ على الأقل — مدينة الطاقة الخضراء بانبعاثات ٦٠ طن وبطاريات اشتغلت وميزانية متبقية)، و٦ تحديات عملية (يوم مضيء كامل وبطارية ممتلئة وذروة بلا غاز ويوم نظيف مضيء والمزيج الكامل ومهندس مقتصد)، و٦ بطاقات تعلّم (المتجددة وغير المتجددة، الشمسية والليل، الرياح والماء، الغاز وCO₂، التخزين والبطاريات، الشبكة والطلب والانقطاع) بمعلومات مصرية حقيقية (بنبان والسد العالي والزعفرانة)، واختبار ختامي من ٨ أسئلة بنقاط حقيقية وشارة «مهندس مدينة الطاقة» — وهدم أي منشأة بيرجّع نص تكلفتها" : "You are the electricity-grid engineer of a whole city: with a building grant of 8,000 coins you build solar farms (40 MW following the sun hour by hour and fast asleep at night), wind farms (35 MW with the wind's strength — calmer in the morning, stronger in the afternoon and night), a hydro dam (60 MW that runs exactly when you ask, like the High Dam), gas plants (80 MW, strong and reliable, but every MWh costs 0.49 t of CO₂) and battery stores (120 MWh charging from surplus and discharging at the peak, at 90% efficiency) — then you run the city for a full 24-hour day against a real demand curve (quiet 28 MW at night, rising at noon, peaking at 95 MW at 7 PM, 1,492 MWh in total), and the grid balances in its real order: renewables first, surplus charges the batteries, then the batteries, the dam and gas — and any demand left uncovered is a blackout hour and the houses go dark in front of you in the scene and the chart. With a drawn city scene that changes with the hour (sun and moon, windows lit or dark in a blackout), a preview-hour slider showing the sun and wind output at any time before you spend a single coin, 3 graduated missions (First Light with no blackout — a Clean City at 200 t of emissions and at least 60% clean energy — the Green Energy City at 60 t with the batteries working and budget to spare), 6 hands-on challenges (a fully lit day, a full battery, a peak without gas, a clean lit day, the full mix and a thrifty engineer), 6 learn cards (renewable & non-renewable, solar & the night, wind & water, gas & CO₂, storage & batteries, the grid, demand & blackouts) with real Egyptian facts (Benban, the High Dam and Zafarana), an 8-question final quiz paying real points and the “Energy City Engineer” badge — demolishing any facility refunds half its cost", open: () => setEnergyCityOpen(true) },
        { id: "traffic", kw: "مدينة المرور Traffic City التقنية والهندسة والمدن Tech, Engineering & Cities المدن والطاقة Cities & Energy مرور اشارات سيارات traffic cars signals", icon: TrafficCone, title: lang === "ar" ? "مدينة المرور" : "Traffic City", desc: lang === "ar" ? "مدينة صغيرة شغالة قدامك بإشاراتها وعربياتها: تقاطع حي بدورة إشارة حقيقية (أخضر وأصفر ولحظة الكل أحمر) وعربيات بتقف في طابور عند الخط الأبيض، وزر عبور مشاة بيحجزلك دورك الآمن وتعدّي على الخطوط البيضاء — و١٢ علامة مرور حقيقية مرسومة زي ما هي في الشارع (قف وافسح الطريق وممنوع الدخول والسرعة القصوى وممر المشاة ومنطقة المدارس وأعمال الطريق والطريق الزلق والدوار) بعائلاتها ومعانيها ولعبة «خمّن العلامة» — ومحطة قيادة آمنة بفيزياء حقيقية: مسافة رد الفعل ومسافة الفرملة حسب السرعة وحالة السائق (منتبه أو تعبان أو بيبص في الموبايل) والطريق الناشف أو المبلول، لحد ما مسافة التوقف تعدّي ٩٠ مترًا. و٦ بطاقات تعلّم (ألوان الإشارة، العبور الآمن، عائلات العلامات، حزام الأمان، الموبايل والسرعة، العجل والليل) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «بطل السلامة المرورية»" : "A little city running in front of you with its signals and cars: a living intersection on the real signal cycle (green, amber and the all-red pause) with cars queuing at the white line, and a pedestrian button that books your safe turn across the zebra — 12 real road signs drawn as they look on the street (stop, give way, no entry, speed limit, pedestrian crossing, school zone, roadworks, slippery road, roundabout) with their families and meanings plus the Guess the Sign game — and a safe-driving station on real physics: reaction and braking distance by speed, driver state (alert, tired or on the phone) and dry or wet road, until the stopping distance passes 90 metres. Six learn cards (signal colours, safe crossing, sign families, seatbelts, phones & speed, bikes & night) six challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the Road Safety Champion badge for finishing all six challenges", open: () => setTrafficOpen(true) },
        { id: "desalination", kw: "محطة تحلية المياه Water Desalination Station التقنية والهندسة والمدن Tech, Engineering & Cities المدن والطاقة Cities & Energy تحلية مياه بحر desalination water sea", icon: Droplets, title: lang === "ar" ? "محطة تحلية المياه" : "Water Desalination Station", desc: lang === "ar" ? "من ماء بحر ملوحته ٣٥ ألف ملجم/لتر إلى ماء شرب أقل من ٥٠٠: استكشف مراحل الترشيح والمعالجة السبع — مصفاة المأخذ والترويب والترشيح الدقيق والمرشح الخرطوشي ٥ ميكرومتر وإزالة الكلور ومضاد الترسب ومضخة الضغط العالي مع استرجاع الطاقة وغشاء التناضح العكسي وإعادة الأملاح والتطهير — ثم رتّبها بنفسك من بطاقات مخلوطة، وشغّل غرفة تحكم التناضح: ظبط ملوحة المصدر (بئر وبحر ومتوسط وبحر أحمر) والضغط والاسترداد والحرارة وحالة الغشاء واسترجاع الطاقة وشاهد الضغط الأسموزي والدفع الصافي وملوحة الماء العذب والمحلول المركز والطاقة بالكيلوواط·ساعة لكل متر مكعب، وتتبّع المحلول الملحي المركز بموازنة ملح دقيقة وأطنان ملح يوميًا وخفّفه بموزّع بحري، ووازِن الماء النهائي بالحموضة والقلوية والكالسيوم والكلور المتبقي، مع ٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس تحلية المياه»" : "From 35,000 mg/L seawater to drinking water under 500: explore the seven filtration and treatment stages — intake screens, coagulation and fine filtration, the 5 µm cartridge filter, dechlorination and antiscalant, the high-pressure pump with energy recovery, the reverse-osmosis membrane, and remineralisation and disinfection — then rebuild them in order from shuffled cards, and run the RO control room: set source salinity (brackish well, sea, Mediterranean, Red Sea), pressure, recovery, temperature, membrane state and energy recovery and watch osmotic pressure, net driving pressure, permeate and brine salinity and kWh per cubic metre, track the brine with exact salt mass balance and tonnes of salt per day and dilute it through an offshore diffuser, and balance the finished water by pH, alkalinity, calcium and chlorine residual, with six learn cards, six challenges and an 8-question final quiz, 2 real account points per correct answer, your progress saved on your device and the Water Desalination Engineer badge for finishing all six challenges", open: () => setDesalinationOpen(true) },
        { id: "future-city", kw: "ميزات متقدمة advanced features جديدة new مهندس مدن مستقبلية ٢٠٥٠ Future City Engineer 2050 التقنية والهندسة والمدن Tech Engineering Cities المدن والطاقة Cities Energy مدينة مستقبل 2050 طاقة نظيفة انبعاثات تخطيط future city 2050 clean energy emissions planning", icon: Building2, title: lang === "ar" ? "مهندس مدن مستقبلية ٢٠٥٠" : "Future City Engineer 2050", desc: lang === "ar" ? "صمّم مدينة ٢٠٥٠ بميزانية محدودة: طاقة نظيفة ونقل ومساحات خضراء وماء وسكن، وشاهد الانبعاثات والحرارة والسعادة تتغير لحد ٢٠٥٠، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مهندس مدينة المستقبل»" : "Design a 2050 city on a limited budget: clean energy, transport, green space, water and housing, and watch emissions, heat and happiness evolve to 2050, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Future City Engineer badge", open: () => setLegendaryOpen("future-city") },
      ] },
      { id: "tech-engineering", icon: Building2, title: lang === "ar" ? "الهندسة والبناء" : "Engineering & Building", desc: lang === "ar" ? "مدينة هندسية ومدينة الطاقة والمرور وتحلية المياه والجسور" : "Engineering, energy and traffic cities, desalination and bridges", cards: [
        { id: "robot-race", kw: "سباق روبوتات Robot Race سباق روبوتات بناء برمجة موتور عجلات جيروسكوب بطارية مضمار عقبات robot race build program motor gyro battery obstacles", icon: Bot, title: lang === "ar" ? "سباق روبوتات" : "Robot Race", desc: lang === "ar" ? "ابنِ روبوتك في حدود الميزانية وبرمج أوامره وسابق ٣ منافسين على مطبّات ومنحنى ورمل ومنحدر وحاجز و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس الروبوتات»" : "Build your robot within budget, program its commands and race three rivals over bumps, curve, sand, slope and barrier. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Robot Engineer badge", open: () => setRobotRaceOpen(true) },
        { id: "bridge", kw: "بناء الجسور Bridge Building التقنية والهندسة والمدن Tech, Engineering & Cities الهندسة والبناء Engineering & Building جسور كوبري bridge", icon: Landmark, title: lang === "ar" ? "بناء الجسور" : "Bridge Building", desc: lang === "ar" ? "ابنِ جسرًا جمالونيًا فوق نهر عرضه ٦٠ متر: وصّل أعضاء بين العقد على شبكة ٧×٣ (تكلفة العضو طوله بالمتر وسعته ٢٠٠ كيلونيوتن) واختبره بشاحنة حقيقية — المحاكاة بتحلّ المنشأة بطريقة العناصر المحدودة فعليًا (مصفوفة صلابة للعقد الفعالة وحل غاوسي): الشكل من غير مثلثات آلية بتنهار فورًا، والعضو اللي يعدّي ١٠٠٪ من إجهاده بينكسر والجسر بيقع قدامك، وكل عضو بيتلوّن بإجهاده الحقيقي وهو الشاحنة بتعدي (أخضر وأصفر وبرتقالي وأحمر)، والجسر الأعلى أقوى بجد لأن قوة الوتر = العزم ÷ الارتفاع. ٦ مهام (وزن شاحنة × ميزانية) اتأكدت قابليتها للحل ضد المحلّل نفسه: النهر الهادئ ٧٠ ك.ن بميزانية ٢١٠ بيعدّيها برات الطابق الواحد (أخطر عضو ١٥٠)، والجسر الأسطوري ٢١٠ ك.ن محتاج التصميم ذا الطبقتين وحده (١٨٤ من ٢٠٠)، مع ٣ تصميمات جاهزة للدراسة (برات أساسي وشاهق وذو طبقتين) ولعب حر بوزن شاحنة من اختيارك، و٦ بطاقات تعلّم (المثلث أقوى شكل، الشد والضغط، تشريح الجمالون، ليه الأعلى أقوى، الهندسة بأقل تكلفة، معامل الأمان) واختبار ختامي من ٦ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك محفوظ على جهازك وخلّص المحطات التلات واكسب شارة «مهندس الجسور»" : "Build a truss bridge over a 60 m river: connect members between nodes on a 7×3 grid (a member costs its length in metres, capacity 200 kN) and load-test it with a real truck — the simulation solves your structure with the actual finite-element method (a stiffness matrix over the active nodes, Gaussian elimination): a shape without triangles is a mechanism and collapses at once, a member past 100% stress snaps and the bridge falls in front of you, every member is coloured by its true stress as the truck crosses (green, yellow, orange, red), and a taller bridge is genuinely stronger because chord force = moment ÷ height. Six missions (truck weight × budget) verified solvable against the solver itself: the Calm River (70 kN, budget 210) is crossed by the one-storey Pratt (worst member 150), while the Legendary Bridge (210 kN) needs the two-tier design alone (184 of 200) — with 3 ready designs to study (basic Pratt, tall Pratt, two-tier), free play with a truck weight of your choice, 6 learn cards (the triangle as the strongest shape, tension & compression, truss anatomy, why taller is stronger, engineering at the least cost, the safety factor) and a 6-question final quiz paying 2 real points per correct answer, with your progress saved on your device and the “Bridge Engineer” badge for finishing all three stations", open: () => setBridgeOpen(true) },
        { id: "race-car", kw: "هندسة سيارة سباق Race Car Engineering التقنية والهندسة والمدن Tech Engineering Cities الهندسة والبناء Engineering City Building سيارة سباق محرك إطارات جناح سرعة تماسك وقود race car engine tyres wing speed grip fuel", icon: Car, title: lang === "ar" ? "هندسة سيارة سباق" : "Race-Car Engineering", desc: lang === "ar" ? "مهندس سباقات بميزانية نقاط: قوة محرك وليونة إطارات وقوة ضاغطة مقابل سحب ووزن ونسب تروس، ولفات موقوتة على ٣ حلبات بفيزياء سرعة قصوى وتسارع وتماسك منعطفات واستهلاك وقود و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس السرعة»" : "A race engineer on a points budget: engine power, tyre softness, downforce versus drag, weight and gearing, with timed laps on 3 tracks and physics for top speed, acceleration, cornering grip and fuel burn. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Speed Engineer badge", open: () => setRaceCarOpen(true) },
        { id: "invention-lab", kw: "ميزات متقدمة advanced features جديدة new مختبر الاختراعات Invention Lab التقنية والهندسة والمدن Tech Engineering Cities الهندسة والبناء Engineering Building اختراع جهاز قطع محرك بطارية تروس فيزياء invention device parts motor battery gears physics", icon: Lightbulb, title: lang === "ar" ? "مختبر الاختراعات" : "Invention Lab", desc: lang === "ar" ? "ابنِ جهازك من قطع حقيقية بمحرك وبطارية وتروس، واختبره بقوانين فيزياء حقيقية، ولو نجح سجّله باسمك في سجل المخترعين، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «المخترع الصغير»" : "Build your device from real parts — motor, battery and gears — test it with real physics, and register it under your name if it works, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Young Inventor badge", open: () => setLegendaryOpen("invention-lab") },
      ] },
      { id: "life-media", icon: Podcast, title: lang === "ar" ? "الإبداع والإعلام" : "Creativity & Media", desc: lang === "ar" ? "بودكاست وإنتاج صوتي وصناعة محتوى بصوتك" : "Podcasts, audio production and making content with your voice", cards: [
        { id: "podcast-workshop", kw: "ورشة إنتاج بودكاست Podcast Production Workshop مهارات الحياة والإبداع Life Skills & Creativity الإبداع والإعلام Creativity & Media بودكاست تسجيل ميكروفون سكربت مقدمة مؤثرات صوتية حلقة ملقن podcast recording microphone script intro jingle sound effects episode teleprompter", icon: Podcast, title: lang === "ar" ? "ورشة إنتاج بودكاست" : "Podcast Production Workshop", desc: lang === "ar" ? "استوديو بودكاست كامل في جيبك: خطّط حلقتك (اسم برنامج وعنوان وتصنيف و٥ فقرات بدقايقها تتقارن بالطول المستهدف ونرد أفكار لو محتار)، واكتب السكربت بقوالب جاهزة وعدّاد كلمات ووقت كلام تقريبي (١٣٠ كلمة ≈ دقيقة) ومراجعة افتتاحية وملقّن بيتمرّر لوحده، وبعدين سجّل بصوتك الحقيقي بالميكروفون مع مقياس مستوى صوت وإيقاف مؤقت — و٤ مقدمات موسيقية و٦ مؤثرات صوتية بتتسجل جوه الحلقة نفسها. ولو الميكروفون مقفول أو مش متاح، فيه شرح واضح ومؤقّت تدريب ورفع تسجيل جاهز. حلقاتك بتتحفظ بصوتها في مكتبة على جهازك: اسمع ونزّل وعلّم منشورة. و٦ بطاقات تعلّم (أول ٣٠ ثانية والكتابة للأذن وسر الميكروفون والأوضة الهادية وبصمة المقدمة والنشر والحقوق) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وخلّص التحديات الستة واكسب شارة «صانع البودكاست»" : "A full podcast studio in your pocket: plan your episode (show name, title, category and 5 segments with minutes checked against your target length, plus an idea dice when you're stuck), write the script with ready templates, a word counter, speaking-time estimate (130 words ≈ 1 minute), hook checks and an auto-scrolling teleprompter, then record with your real voice through the microphone with a level meter and pause — with 4 intro jingles and 6 sound effects captured inside the episode itself. If the microphone is blocked or unavailable, you get a clear explanation, a practice timer and an upload path. Episodes save with their audio to a library on your device: play, download and mark published. Plus 6 learn cards (the first 30 seconds, writing for the ear, the microphone secret, the quiet room, your intro fingerprint, publishing & rights), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer and the “Podcast Creator” badge for finishing all six challenges", open: () => setPodcastOpen(true) },
        { id: "animation-studio", kw: "أستوديو رسوم متحركة إطار بإطار Frame Animation Studio رسوم متحركة إطار بإطار رسم قشرة بصل فيلم كرتون animation frame by frame onion skin cartoon film", icon: Clapperboard, title: lang === "ar" ? "أستوديو رسوم متحركة إطار بإطار" : "Frame Animation Studio", desc: lang === "ar" ? "ارسم كل إطار بإيدك مع قشرة البصل وشغّل فيلمك بسرعات مختلفة واحفظه، وجرّب قالب الكرة النطاطة و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «صانع الرسوم المتحركة»" : "Draw each frame by hand with onion skinning, play your film at different speeds, save it, and try the bouncing-ball template. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Animator badge", open: () => setAnimationOpen(true) },
        { id: "short-film", kw: "ورشة صناعة فيلم قصير Short Film Workshop مهارات الحياة والإبداع Life Skills & Creativity الإبداع والإعلام Creativity & Media فيلم سينما مخرج سيناريو ستوري بورد لقطات زوايا كاميرا تصوير موبايل مونتاج مؤثرات انتقالات تدرج لوني ترجمة short film cinema director script storyboard shots camera angles phone shooting editing effects transitions colour grade subtitles", icon: Clapperboard, title: lang === "ar" ? "ورشة صناعة فيلم قصير" : "Short Film Workshop", desc: lang === "ar" ? "اصنع فيلمك من أول فكرة لحد التصدير: سيناريو بثلاثة فصول وستوري بورد مشهد مشهد — كل مشهد بنوع لقطته ومدته وحوارُه ومدة الفيلم المتوقعة ووقت الحوار — وكادر تفاعلي تتعلم فيه ٧ أنواع لقطات (واسعة جدًا وواسعة ومتوسطة وقريبة وقريبة جدًا وفوق الكتف ووجهة نظر) و٥ زوايا كاميرا وقاعدة الأثلاث، ومحطة تصوير بالموبايل: قائمة تحضير من ١٠ بنود ومحاكاة اتجاهات النور على الوش وحاسبة جودة وإطارات ومساحة، ومحطة مونتاج بخط زمن متناسب مع مشاهدك وانتقالات وتدرّج لوني بمعاينة حية وموسيقى وترجمة وجودة تصدير وحجم ملف متوقع. و٦ بطاقات تعلّم (الفصول الثلاثة وورّي ما تحكيش ولغة اللقطات وقاعدة الـ١٨٠ درجة والصوت نصف الفيلم والأمان والحقوق) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وخطة فيلمك وتقدّمك محفوظين على جهازك وخلّص التحديات الستة واكسب شارة «المخرج الصغير»" : "Make your film from first idea to export: a three-act script and a scene-by-scene storyboard — every scene with its shot type, duration and dialogue, plus estimated runtime and dialogue time — an interactive frame teaching 7 shot types (extreme wide, wide, medium, close-up, extreme close-up, over-the-shoulder, POV) and 5 camera angles with the rule of thirds, a phone-shooting station with a 10-point prep checklist, a lighting-direction simulator and a quality/frame-rate/storage calculator, and an editing station with a proportional timeline of your scenes, transitions, a live-previewed colour grade, music, subtitles, export quality and expected file size. Plus 6 learn cards (the three acts, show don't tell, shot language, the 180-degree rule, sound is half the film, safety & rights), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your film plan and progress saved on your device and the “Little Director” badge for finishing all six challenges", open: () => setShortFilmOpen(true) },
        { id: "music-studio", kw: "أستوديو تأليف موسيقى Music Composition Studio مهارات الحياة والإبداع Life Skills & Creativity الإبداع والإعلام Creativity & Media موسيقى تلحين لحن نغمات مقام حجاز إيقاع طبول باص music composing melody notes maqam hijaz rhythm drums bass sequencer", icon: AudioLines, title: lang === "ar" ? "أستوديو تأليف موسيقى" : "Music Composition Studio", desc: lang === "ar" ? "استوديو تلحين حقيقي: شبكة نغمات ١٦ خطوة و٣ طبقات (لحن وباص وطبول) بتتسمع فورًا، وسلالم منها مقام الحجاز، وآلات وسرعة وسوينج ونرد تلحين ومكتبة أغاني على جهازك و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «ملحّن النجوم»" : "A real composing studio: a 16-step note grid with melody, bass and drum layers you hear instantly, scales including maqam Hijaz, instruments, tempo, swing, a composing dice and a device song library. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Star Composer badge for finishing all six challenges", open: () => setMusicStudioOpen(true) },
        { id: "photography", kw: "ورشة تصوير فوتوغرافي Photography Workshop مهارات الحياة والإبداع Life Skills & Creativity الإبداع والإعلام Creativity & Media تصوير كاميرا عدسة فتحة غالق ايزو تعريض بورتريه ساعة ذهبية photography camera lens aperture shutter iso exposure portrait golden hour", icon: Camera, title: lang === "ar" ? "ورشة تصوير فوتوغرافي" : "Photography Workshop", desc: lang === "ar" ? "كاميرا بمثلث تعريض حقيقي: فتحة بتضبب الخلفية وغالق بيجمّد الحركة وISO بيشوّش في الضلمة وبعد بؤري ووقت يوم وزاوية وقاعدة أثلاث على ٣ مشاهد، و٤ مهام تصوير ومعرض لقطات و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «عين المصوّر»" : "A camera with the real exposure triangle: aperture blurring backgrounds, shutter freezing motion, ISO noise in the dark, focal length, time of day, angle and rule of thirds across 3 scenes, with 4 photo missions and a capture gallery. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Photographer Eye badge", open: () => setPhotographyOpen(true) },
        { id: "dubbing", kw: "أستوديو دبلجة كرتون Cartoon Dubbing Studio مهارات الحياة والإبداع Life Skills & Creativity الإبداع والإعلام Creativity & Media دبلجة كرتون صوت تمثيل صوتي ميكروفون تسجيل شخصيات dubbing cartoon voice acting microphone recording characters", icon: Drama, title: lang === "ar" ? "أستوديو دبلجة كرتون" : "Cartoon Dubbing Studio", desc: lang === "ar" ? "مشاهد كرتون صامتة بتتحرك وجملها بتظهر بتوقيتها وانت الممثل الصوتي: سجّل بصوتك الحقيقي بالميكروفون، وجرّب مؤثرات سنجاب وعملاق، واحفظ دبلجاتك في مكتبة على جهازك واسمعها مع المشهد و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «نجم الدبلجة»" : "Silent cartoon scenes animate with timed dialogue and you are the voice actor: record your real voice with the microphone, try chipmunk and giant effects, and save dubs to a device library to replay with the scene. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Dubbing Star badge", open: () => setDubbingOpen(true) },
        { id: "orchestra-cam", kw: "ميزات متقدمة advanced features جديدة new قائد أوركسترا بالكاميرا Camera Orchestra Conductor مهارات الحياة والإبداع Life Skills Creativity الإبداع والإعلام Creativity Media أوركسترا موسيقى قائد إيقاع كاميرا كمان طبول orchestra music conductor tempo camera violins drums", icon: Music, title: lang === "ar" ? "قائد أوركسترا بالكاميرا" : "Camera Orchestra Conductor", desc: lang === "ar" ? "قُد أوركسترا من أربع فرق (كمان ونحاس وفلوت وطبول) بتلويح يدك قدام الكاميرا فيتغير الإيقاع مع حركتك، أو بالمنزلق، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مايسترو الأوركسترا»" : "Conduct an orchestra of four sections (violins, brass, flutes, drums) by waving your hand to the camera so the tempo follows your motion, or use the slider, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Orchestra Maestro badge", open: () => setLegendaryOpen("orchestra-cam") },
        { id: "theatre-director", kw: "ميزات متقدمة advanced features جديدة new مخرج مسرحي Theatre Director مهارات الحياة والإبداع Life Skills Creativity الإبداع والإعلام Creativity Media مسرح مخرج تمثيل بروفة جمهور مسرحية theatre director acting rehearsal audience play", icon: Drama, title: lang === "ar" ? "مخرج مسرحي" : "Theatre Director", desc: lang === "ar" ? "أخرج مسرحية من منهجك (دورة الماء، مملكة الكسور، هدية النيل): وزّع الممثلين على الخشبة واعمل بروفة بصوت طبيعي لحد تصفيق الجمهور، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «مخرج المسرح المدرسي»" : "Direct a play from your curriculum (water cycle, fractions kingdom, gift of the Nile): block the actors on stage and rehearse in natural voice until the audience applauds, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the School Theatre Director badge", open: () => setLegendaryOpen("theatre-director") },
      ] },
      { id: "life-craft", icon: Sparkles, title: lang === "ar" ? "الحرف والإبداع اليدوي" : "Crafts & Handmade Creativity", desc: lang === "ar" ? "اصنع حاجات بإيدك: عطور وخلطات وحرف تعيش معاك" : "Make things with your own hands: perfumes, blends and crafts that stay with you", cards: [
        { id: "perfume-lab", kw: "مختبر تركيب العطور Perfume Blending Lab مهارات الحياة والإبداع Life Skills & Creativity الحرف والإبداع اليدوي Crafts & Handmade Creativity عطر عطور زيوت عطرية نوتات عليا قلب قاعدية هرم النوتات مثبتات ثبات فوحان تطاير تركيز برغموت ورد ياسمين عود مسك فانيليا صندل perfume blending essential oils top heart base notes pyramid fixatives longevity sillage evaporation concentration bergamot rose jasmine oud musk vanilla sandalwood", icon: FlaskConical, title: lang === "ar" ? "مختبر تركيب العطور" : "Perfume Blending Lab", desc: lang === "ar" ? "اخلط ١٢ زيتًا عطريًا بالنقط على هرم النوتات: ٤ عليا منعشة (برغموت وليمون ونعناع وبرتقال) بتطير في دقايق، و٤ قلب زهري (ورد وياسمين ولافندر وجيرانيوم) هو شخصية العطر، و٤ قاعدية تقيلة (صندل وفانيليا ومسك أبيض وعود) بتثبّت الريحة ساعات — وراقب نسب الطبقات قدام قاعدة ٣٠/٥٠/٢٠ ودرجة التناسق وبصمة العائلات العطرية، مع ٤ وصفات جاهزة. وبعدين محاكاة تطاير كاملة: كل زيت بيتبخر بنصف عمره، فتشوف منحنيات الطبقات عبر ١٢ ساعة والريحة بتتغير من الافتتاحية للقلب للذيل، مع ثبات متوقع بالساعات ودرجة فوحان. واختار تركيزك (كولونيا وتواليت وبرفان ومركز) واحسب زجاجة ٥٠ مل: زيت وكحول ونقط وتكلفة تقريبية، وسمّي عطرك واحفظه على رف إبداعاتك. و٦ بطاقات تعلّم (هرم النوتات والتطاير والتركيزات والمثبتات والفوحان مقابل الثبات والأمان والتخفيف) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وخلطتك وإبداعاتك وتقدّمك محفوظين على جهازك وخلّص التحديات الستة واكسب شارة «صانع العطور المحترف»" : "Blend 12 essential oils by drops across the note pyramid: 4 fresh top notes (bergamot, lemon, mint, orange) that fly off in minutes, 4 floral heart notes (rose, jasmine, lavender, geranium) that are the perfume's character, and 4 heavy base notes (sandalwood, vanilla, white musk, oud) that fix the scent for hours — watching the layer ratios against the 30/50/20 guideline, a harmony score and the scent-family fingerprint, with 4 ready recipes. Then a full evaporation simulation: every oil decays at its own half-life, so you see the layer curves across 12 hours and the smell change from opening to heart to dry-down, with expected longevity in hours and a sillage score. Pick your concentration (cologne, toilette, parfum, extrait) and price a 50 ml bottle — oil, alcohol, drops and illustrative cost — then name your perfume and save it to your creations shelf. Plus 6 learn cards (the note pyramid, evaporation, concentrations, fixatives, sillage vs longevity, safety & dilution), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your blend, creations and progress saved on your device and the “Master Perfumer” badge for finishing all six challenges", open: () => setPerfumeOpen(true) },
        { id: "glassblowing", kw: "ورشة نفخ الزجاج Glassblowing Workshop نفخ زجاج فرن أنبوب نفخ ألوان تلدين سمك جدار glassblowing furnace blowpipe colours annealing", icon: Flame, title: lang === "ar" ? "ورشة نفخ الزجاج" : "Glassblowing Workshop", desc: lang === "ar" ? "انفخ إناءً زجاجيًا: سخّن وانفخ ولفّ وضيف ألوان المعادن وشكّل الرقبة ولدّن ببطء عشان ما يتصدعش و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «نافخ الزجاج»" : "Blow a glass vessel: reheat, blow, rotate, add metal colours, shape the neck and anneal slowly so it does not crack. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer, progress saved on your device, and the Glassblower badge", open: () => setGlassOpen(true) },
        { id: "fashion", kw: "ورشة تصميم أزياء وخياطة Fashion Design Sewing مهارات الحياة والإبداع Life Skills & Creativity الحرف والإبداع اليدوي Crafts قماش قطن كتان حرير فستان قميص مقاسات باترون تكلفة fashion fabric cotton linen silk dress shirt sizes pattern cost", icon: Shirt, title: lang === "ar" ? "ورشة تصميم أزياء وخياطة" : "Fashion Design & Sewing", desc: lang === "ar" ? "أتيليه كامل: قطعة وقماش (قطن مصري وكتان وحرير وجينز وصوف) ولونان ونقشة وقصّة ومقاس على مانيكان حي، وحساب كمية القماش بالمتر مع هالك القص والتكلفة الكاملة وسعر بيع مقترح ومجموعة تصاميم و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مصمّم الأزياء»" : "A full atelier: garment, fabric (Egyptian cotton, linen, silk, denim, wool), two colours, pattern, cut and size on a live dress-form, with fabric-metres, full cost and suggested price calculations and a design collection. Plus 6 learn cards, 6 challenges and an 8-question final quiz with 2 real account points per correct answer and progress saved on your device and the Fashion Designer badge", open: () => setFashionOpen(true) },
      ] },
    ] },
    { id: "games-life", icon: Trophy, tint: "games-life", title: lang === "ar" ? "الألعاب والمنافسات ومهارات الحياة" : "Games, Contests & Life Skills", desc: lang === "ar" ? "الألعاب اللوحية والبطولات والألغاز والمهام والفلوس والأعمال والبيت" : "Board games, tournaments, puzzles, quests, money, business and home", subfolders: [
      { id: "comp-board", icon: Crown, title: lang === "ar" ? "ألعاب لوحية" : "Board Games", desc: lang === "ar" ? "١٢ لعبة لوحية كاملة: الشطرنج وإكس أو والسلم والتعبان والداما وأربع على التوالي وأوثيلو وخمسة على التوالي والمنقلة والنقاط والمربعات والاختراق وإكس أو الكبيرة وكوريدور — ضد الكمبيوتر أو أونلاين أو لاعبين على نفس الجهاز" : "All 12 board games: chess, tic-tac-toe, snakes & ladders, checkers, Connect Four, Othello, Five in a Row, Mancala, Dots & Boxes, Breakthrough, Ultimate Tic-Tac-Toe and Quoridor — vs computer, online, or two players on one device", cards: [
        boardGameCard("chess", "شطرنج chess كش ملك"),
        boardGameCard("tictactoe", "اكس او إكس أو xo tic tac toe"),
        boardGameCard("snakes", "السلم والتعبان السلم والثعبان سلم تعبان ثعبان زهر snakes ladders"),
        boardGameCard("checkers", "داما checkers draughts"),
        boardGameCard("connect4", "اربع على التوالي connect four"),
        boardGameCard("othello", "اوثيلو othello reversi"),
        boardGameCard("gomoku", "خمسة على التوالي gomoku five in a row"),
        boardGameCard("mancala", "منقلة mancala حصوات"),
        boardGameCard("dots", "النقاط والمربعات dots boxes"),
        boardGameCard("breakthrough", "الاختراق breakthrough بيادق"),
        boardGameCard("ultimate", "اكس او الكبيرة إكس أو الكبيرة ultimate tic tac toe"),
        boardGameCard("quoridor", "كوريدور quoridor حوائط"),
      ] },
      { id: "comp-official", icon: Trophy, title: lang === "ar" ? "البطولات والمسابقات الرسمية" : "Tournaments & Official Contests", desc: lang === "ar" ? "البطولة الأسبوعية والموسمية والإعلانات وتحدي صديق" : "Weekly and seasonal tournaments, announcements and friend challenges", cards: [
        { id: "exam-hall", kw: "ميزات متقدمة advanced features جديدة new لجنة امتحان حقيقية Real Exam Hall الألعاب والتحديات والمسابقات Games Challenges البطولات والمسابقات الرسمية رقم جلوس مراقب ورقة إجابة تظليل شهادة seat number invigilator answer sheet certificate", icon: ClipboardList, title: lang === "ar" ? "لجنة امتحان حقيقية" : "Real Exam Hall", desc: lang === "ar" ? "محاكاة لجنة كاملة: رقم جلوس ووقت رسمي بعدّاد ومراقب ينبّهك وورقة إجابة بالتظليل وتصحيح فوري وشهادة بنتيجتك، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «ابن اللجنة»" : "A full exam-hall simulation: seat number, official countdown, a warning invigilator, a bubble answer sheet, instant correction and a result certificate, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Exam Hall Veteran badge", open: () => setLegendaryOpen("exam-hall") },
        { id: "exam-studio", kw: "ميزات متقدمة advanced features جديدة new استوديو صناعة الامتحانات Exam Studio الألعاب والتحديات والمسابقات Games Challenges البطولات والمسابقات الرسمية اصنع امتحانك كود مشاركة تصحيح ترتيب create exam share code rankings", icon: PenLine, title: lang === "ar" ? "استوديو صناعة الامتحانات" : "Exam Studio", desc: lang === "ar" ? "اصنع امتحانك من بنك أي مادة أو بأسئلة تكتبها بنفسك وشاركه بكود واحد: صاحبك يمتحن نفس الأسئلة والمنصة تصحح وترتب النتائج، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «صانع الامتحانات»" : "Create your exam from any subject bank or your own questions and share one code: friends sit the same questions with auto-correction and rankings, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Exam Maker badge", open: () => setLegendaryOpen("exam-studio") },
        { id: "tournament", kw: "البطولة الأسبوعية Weekly Tournament الألعاب والتحديات والمسابقات Games, Challenges & Contests البطولات والمسابقات الرسمية Tournaments & Official Contests بطولة اسبوعية كاس tournament weekly cup", icon: Trophy, title: lang === "ar" ? "البطولة الأسبوعية" : "Weekly Tournament", desc: lang === "ar" ? "بطولة خروج مغلوب كل أسبوع: مباريات ١٠ أسئلة ضد طلاب تانيين، والبطل آخر واحد واقف ويكسب ٢٠٠ نقطة وشهادة البطل" : "A weekly knockout tournament: 10-question matches against other students — the last one standing is the champion and earns 200 points and a champion certificate", open: () => { setFeaturesOpen(false); setFeatureFolder(null); setFeatureSubfolder(null); setTournamentPage("tournament"); setTournamentOpen(true); } },
        { id: "season", kw: "التحديات الموسمية Seasonal Challenges الألعاب والتحديات والمسابقات Games, Challenges & Contests البطولات والمسابقات الرسمية Tournaments & Official Contests موسم تحديات موسمية season seasonal", icon: Medal, title: t(lang, "seasonTab"), desc: lang === "ar" ? "تحديات محدودة الوقت مرتبطة بالسنة الدراسية: مهام خاصة داخل الموسم بس، واللي يخلّصها يكسب شهادة الموسم" : "Time-limited challenges tied to the school year: special tasks inside the season only, and finishing them earns the season certificate", open: () => { setFeaturesOpen(false); setFeatureFolder(null); setFeatureSubfolder(null); setTournamentPage("season"); setTournamentOpen(true); } },
        { id: "announcements", kw: "الإعلانات والمسابقات الرسمية Official announcements & contests الألعاب والتحديات والمسابقات Games, Challenges & Contests البطولات والمسابقات الرسمية Tournaments & Official Contests اعلانات مسابقات رسمية announcements contests official", icon: Megaphone, title: t(lang, "annTitle"), desc: t(lang, "annDesc"), open: () => { setFeaturesOpen(false); setFeatureFolder(null); setFeatureSubfolder(null); if (user) setAnnouncementsOpen(true); else setAuthOpen(true); } },
        { id: "exam-challenge", kw: "تحدي صديق في امتحان Challenge a Friend to an Exam الألعاب والتحديات والمسابقات Games, Challenges & Contests البطولات والمسابقات الرسمية Tournaments & Official Contests تحدي صديق امتحان challenge friend exam", icon: ClipboardList, title: t(lang, "ecTitle"), desc: t(lang, "ecCardDesc"), open: () => setExamChallengeOpen(true) },
        { id: "global-debate", kw: "ميزات متقدمة advanced features جديدة new مناظرات عالمية Global Debates الألعاب والمنافسات ومهارات الحياة Games Contests البطولات والمسابقات الرسمية مناظرة محافظات دول حجج تقييم debate governorates countries arguments scoring", icon: Globe, title: lang === "ar" ? "مناظرات عالمية" : "Global Debates", desc: lang === "ar" ? "ناظر فرقًا من محافظات مصر ودول العالم ٣ جولات: حجتك تتقيم على الدليل والترتيب والرد والخصم يرد بأسلوبه، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «بطل المناظرات العالمية»" : "Debate teams from Egypt's governorates and world countries over 3 rounds, scored on evidence, structure and rebuttal, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Global Debate Champion badge", open: () => setLegendaryOpen("global-debate") },
      ] },
      { id: "comp-quick", icon: Gamepad2, title: lang === "ar" ? "تحديات سرعة وحساب" : "Speed & Number Challenges", desc: lang === "ar" ? "سباقات جداول ضرب وكسور وأعداد أولية وتحديات سرعة" : "Multiplication races, fractions, prime numbers and speed challenges", cards: [
        { id: "speed", kw: "تحديات سريعة Quick Challenges الألعاب والتحديات والمسابقات Games, Challenges & Contests تحديات سرعة وحساب Speed & Number Challenges تحديات سريعة سرعة speed quick challenges", icon: Timer, title: lang === "ar" ? "تحديات سريعة" : "Quick Challenges", desc: lang === "ar" ? "حساب ذهني وإملاء عربي وإنجليزي بمؤقّت — السرعة والدقة بنقاط حقيقية" : "Timed mental math and Arabic/English dictation — speed and accuracy earn real points", open: () => setSpeedOpen(true) },
        { id: "mult-race", kw: "سباق جداول الضرب Multiplication Tables Race الألعاب والتحديات والمسابقات Games, Challenges & Contests تحديات سرعة وحساب Speed & Number Challenges جداول ضرب سباق multiplication tables race", icon: Rocket, title: lang === "ar" ? "سباق جداول الضرب" : "Multiplication Tables Race", desc: lang === "ar" ? "سباق ٦٠ ثانية على مضمار مرسوم: كل إجابة صحيحة بتقرّب صاروخك من خط النهاية وبتعدّي نجوم المضمار الثلاثة عند أعدادهم الحقيقية — ٥ مستويات متدرجة بتوسّع الجداول من ٢–٥ وبعدين ٤–٧ وبعدين ٦–٩، وبعدها أسئلة العامل المفقود (؟ × ٨ = ٥٦) على جداول ٧–١٢، ومستوى أسطورة أخير على جداول ١١–١٥ مع ضرب عدد من رقمين × رقم واحد. سلسلة الإجابات الصح المتتالية بتولّع شارة اللهب، والغلط بيوريك الناتج الصح قبل السؤال اللي بعده، وكل إجابة صح بنقطتين حقيقيتين على حسابك، والنجمة الأولى في أي مستوى بتفتح اللي بعده — ونجومك وأحسن نتائجك محفوظة على جهازك" : "A 60-second race on a drawn track: every correct answer drives your rocket toward the finish line past the track's three stars at their real counts — 5 graduated levels widening the tables from 2–5 to 4–7 to 6–9, then missing-factor questions (? × 8 = 56) over tables 7–12, and a final legend level over tables 11–15 with two-digit × one-digit sprints. A correct streak lights the flame badge, a miss shows the right product before the next question, every correct answer earns 2 real account points, and the first star in a level unlocks the next — with your stars and best scores saved on your device", open: () => setMultRaceOpen(true) },
        { id: "fractions", kw: "لعبة الكسور البصرية Visual Fractions Game الألعاب والتحديات والمسابقات Games, Challenges & Contests تحديات سرعة وحساب Speed & Number Challenges كسور fractions", icon: Pizza, title: lang === "ar" ? "لعبة الكسور البصرية" : "Visual Fractions Game", desc: lang === "ar" ? "الكسور في صورتين بتلمسهم بعينك: بيتزا بتتقطع شرائح حقيقية وشريط بيتقسّم خلايا — ملعب حر بتصنع فيه كسرك بالبسط والمقام وتشاهد التكافؤ بيحصل قدامك (٤/٨ هي ١/٢ بنفس المساحة المظللة) والصورة المبسطة والنسبة المئوية والعدد الكسري لما تعدّي الواحد الصحيح وبيتزا تانية بتظهر، وبعده ٥ مستويات تحديات بتتفتح ورا بعض وأسئلتها بتتولّد لحظتها من حساب كسور حقيقي: قراءة الصورة، والكسور المتكافئة، والمقارنة (والمساواة في صورة مختلفة من ضمنها)، والجمع والطرح بمقامات مختلفة بخطوات المضاعف المشترك الأصغر الحقيقية، ومستوى أبطال بمقامات لحد ١٢ — و٧ بطاقات تعلّم (البسط والمقام، التكافؤ، التبسيط، المقارنة، الجمع بنفس المقام، توحيد المقامات، الكسور الأكبر من الواحد) و٦ تحديات واختبار ختامي من ٦ أسئلة بنقطتين حقيقيتين لكل إجابة صح، وتقدّمك ونجومك محفوظين على جهازك وخلّص المحطات واكسب شارة «بطل الكسور»" : "Fractions in two pictures you can see: a pizza sliced into real wedges and a bar divided into cells — a free playground where you build your own fraction with the numerator and denominator and watch equivalence happen in front of you (4/8 IS 1/2 with the very same shaded area), plus the simplified form, the percentage, the mixed number past one whole and a second pizza appearing — then 5 challenge levels unlocking in turn, their questions generated on the spot from real fraction arithmetic: reading the picture, equivalent fractions, comparing (equality in disguise included), adding and subtracting with unlike denominators through the real least-common-multiple steps, and a champions' level with denominators to 12 — with 7 learn cards (numerator & denominator, equivalence, simplifying, comparing, adding with one denominator, unifying denominators, fractions past one whole), 6 challenges and a 6-question final quiz paying 2 real points per correct answer, with your progress and stars saved on your device and the “Fraction Champion” badge for finishing the stations", open: () => setFractionsOpen(true) },
        { id: "primes", kw: "مغامرة الأعداد الأولية Prime Numbers Adventure الألعاب والتحديات والمسابقات Games, Challenges & Contests تحديات سرعة وحساب Speed & Number Challenges اعداد اولية prime numbers", icon: Sigma, title: lang === "ar" ? "مغامرة الأعداد الأولية" : "Prime Numbers Adventure", desc: lang === "ar" ? "الأعداد اللي مبتتقسمش غير على ١ ونفسها — ومنها بيتبني كل عدد تاني: غربال إراتوستينس تفاعلي على شبكة ١–١٠٠ بتخطو فيه بإيدك (اشطب مضاعفات ٢ وبعدين ٣ وبعدين ٥ وبعدين ٧ وشاهد الأعداد الأولية الـ٢٥ وهي بتفضل واقفة، مع شرح ليه بنبدأ الشطب من مربع العدد وليه أوّليات لحد ١٠ كفاية) — ولعبة «أوّلي أم مركّب؟» ٦٠ ثانية بأعداد بتكبر مع نتيجتك والواحد الصحيح فخ «لا ده ولا ده» وكل غلطة بتوريك التحليل الأولي — وشجرة تحليل تفاعلية بتقسّم فيها العدد المركّب بأزواج عوامل حقيقية لحد ما كل الأوراق تبقى أولية وبتقرأ التحليل بالأسس (٧٢ = ٢³×٣²) وبتكتشف إن الأوراق هي هي مهما اختلفت التقسيمة — و٦ بطاقات تعلّم (ليه ١ مش أوّلي، فكرة الغربال، المبرهنة الأساسية، توائم الأوليات وحدسية جولدباخ، حيل القسمة على ٢ و٣ و٥ و٧ و١١) و٦ تحديات واختبار ختامي من ٨ أسئلة بتتولّد لحظتها، واللعبة والاختبار بيدفعوا نقطتين حقيقيتين لكل إجابة صح على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «صيّاد الأعداد الأولية»" : "The numbers that divide only by 1 and themselves — and every other number is built from them: an interactive Sieve of Eratosthenes on a 1–100 grid you step through by hand (cross the multiples of 2, then 3, then 5, then 7 and watch the 25 primes left standing, with why crossing starts at each prime's square and why primes up to 10 are enough) — a 60-second 'prime or composite?' game over numbers that grow with your score, with 1 as the 'neither' trap and every miss showing the prime factorisation — an interactive factorisation tree where you split a composite by real factor pairs until every leaf is prime, read the factorisation with exponents (72 = 2³ × 3²) and discover the leaves agree however you split — 6 learn cards (why 1 is not prime, the sieve idea, the fundamental theorem, twin primes & Goldbach's conjecture, divisibility tricks for 2, 3, 5, 7 and 11), 6 challenges and an 8-question final quiz generated on the spot, with the game and the quiz paying 2 real account points per correct answer, your progress saved on your device and the 'Prime Hunter' badge for finishing all six challenges", open: () => setPrimesOpen(true) },
      ] },
      { id: "comp-puzzles", icon: Dices, title: lang === "ar" ? "ألغاز وذكاء" : "Puzzles & Brain Teasers", desc: lang === "ar" ? "غرفة هروب وكلمات متقاطعة وتخمين دول وشطرنج وألغاز منطق" : "Escape room, crosswords, country guessing, chess and logic puzzles", cards: [
        { id: "escape", kw: "غرفة هروب تعليمية Educational Escape Room الألعاب والتحديات والمسابقات Games, Challenges & Contests ألغاز وذكاء Puzzles & Brain Teasers غرفة هروب الغاز escape room puzzles", icon: KeyRound, title: lang === "ar" ? "غرفة هروب تعليمية" : "Educational Escape Room", desc: lang === "ar" ? "اتحبس جوه مكتبة الأسرار أو معمل العلوم أو مقبرة الفرعون: ٥ أبواب مقفولة، وكل باب لغز أو سؤال من دروسك — الإجابة الصح تفتح الباب لحد ما تهرب، بمؤقّت ونقاط وتلميحات وشرح لكل باب" : "Get locked inside the Library of Secrets, the Science Lab or the Pharaoh's Tomb: 5 locked doors, each with a puzzle or question from your lessons — the correct answer opens the door until you escape, with a timer, points, hints and an explanation per door", open: () => setEscapeOpen(true) },
        { id: "crossword", kw: "كلمات متقاطعة تعليمية Educational Crossword الألعاب والتحديات والمسابقات Games, Challenges & Contests ألغاز وذكاء Puzzles & Brain Teasers كلمات متقاطعة crossword", icon: LayoutGrid, title: lang === "ar" ? "كلمات متقاطعة تعليمية" : "Educational Crossword", desc: lang === "ar" ? "شبكات كلمات متقاطعة من مصطلحات دروسك: علوم ونحو ولغة إنجليزية — كل تلميح هو تعريف الكلمة من الدرس، وكل حرف صح بنقاط، وكل كلمة بتخلصها بتفتح معلومة جديدة عنها" : "Crossword grids built from your lesson terms — science, grammar and English: every clue is the term's definition from the lesson, every correct letter earns points, and every solved word unlocks a new fact about it", open: () => setCrosswordOpen(true) },
        { id: "country-guess", kw: "لعبة تخمين الدولة Guess the Country الألعاب والتحديات والمسابقات Games, Challenges & Contests ألغاز وذكاء Puzzles & Brain Teasers تخمين دولة علم عاصمة country flag capital guess", icon: Globe, title: lang === "ar" ? "لعبة تخمين الدولة" : "Guess the Country", desc: lang === "ar" ? "خمّن الدولة من علمها أو عاصمتها أو مكانها على خريطة العالم (قارتها وجيرانها وبحارها): ١٠ جولات، وكل جولة ٢٠ ثانية — السرعة والسلسلة الصح بيزوّدوا نقاطك، وبعد كل جولة معلومة حقيقية عن الدولة، في ٤ أوضاع: علم وعاصمة وموقع وتحدي شامل" : "Guess the country from its flag, its capital, or its place on the world map (continent, neighbours and seas): 10 rounds at 20 seconds each — speed and correct streaks raise your score, with a real fact after every round, in 4 modes: flag, capital, location and a mixed challenge", open: () => setCountryGuessOpen(true) },
        { id: "chess-puzzles", kw: "ألغاز شطرنج تعليمية Educational Chess Puzzles الألعاب والتحديات والمسابقات Games, Challenges & Contests ألغاز وذكاء Puzzles & Brain Teasers شطرنج الغاز chess puzzles", icon: Crown, title: lang === "ar" ? "ألغاز شطرنج تعليمية" : "Educational Chess Puzzles", desc: lang === "ar" ? "١٧ لغز مات حقيقيًا على رقعة شطرنج كاملة بمحرك المنصة نفسه، في ٣ مستويات متدرجة: مات في حركة واحدة (الصف الأخير والمات العربي والمخنوق وقُبلة الموت والترقية ومات بودن)، ومات في حركتين بمفتاح قسري، ومات في حركتين بتضحية (تراث فيليدور ومات بيلسبري ومات لولي) — العب بالأبيض، وأي حركة مات حقيقية تُقبل، والحركة الخاطئة بتترفض مع السبب، مع تلميحات متدرجة وعرض للحل وشرح لكل نمط مات، و٥ نقاط لكل لغز تحلّه بنفسك" : "17 real mate puzzles on a full chess board driven by the platform's own engine, in 3 graduated levels: mate in one (back rank, Arabian, smothered, kiss of death, promotion, Boden's), mate in two with a forcing key, and mate in two with a sacrifice (Philidor's Legacy, Pillsbury's Mate, Lolli's Mate) — play White, any real mating move counts, wrong moves are rejected with the reason, with escalating hints, a solution playback, an explanation of every mating pattern, and 5 points for every puzzle you solve yourself", open: () => setChessPuzzlesOpen(true) },
        { id: "logic-puzzles", kw: "ألغاز المنطق والأنماط Logic Puzzles & Patterns الألعاب والتحديات والمسابقات Games, Challenges & Contests ألغاز وذكاء Puzzles & Brain Teasers الغاز منطق انماط logic puzzles patterns", icon: Brain, title: lang === "ar" ? "ألغاز المنطق والأنماط" : "Logic Puzzles & Patterns", desc: lang === "ar" ? "كل متتالية وراها قاعدة مخبية — اكتشفها وخمن اللي جاي: ٣ مستويات متدرجة × ٨ ألغاز، متتاليات عددية (زيادة ثابتة ومضاعفة ومربعات ومكعبات وأعداد أولية ومضروب وفيبوناتشي ومتتاليتان متداخلتان وفروق بتتغير وعمليتان بالتناوب) وأنماط شكلية مرسومة (أشكال بتتبدل ودورات من ثلاثة وألوان بتتعاقب وأعداد وأحجام بتكبر ونمط بقاعدتين للشكل واللون مع بعض) — كل لغز بـ٤ اختيارات وتلميح بيقولك عائلة القاعدة وشرح كامل للقاعدة بعد الإجابة، ونقاط بتزيد مع المستوى ومكافأة لسلسلة الإجابات الصح، ودليل أنماط من ٦ عائلات قواعد بأمثلة محلولة يعلمك الطريقة" : "Every sequence hides a rule — find it and predict what comes next: 3 graduated levels × 8 puzzles, number sequences (constant steps, doubling, squares, cubes, primes, factorials, Fibonacci, two interleaved sequences, changing differences and alternating operations) and drawn shape patterns (alternating kinds, cycles of three, taking-turn colours, growing counts and sizes, and a two-rule shape-and-colour pattern) — every puzzle with 4 choices, a hint naming the rule family and the full rule explained after answering, points that grow with the level and a bonus for a correct streak, plus a 6-family pattern guide with worked examples that teaches the method", open: () => setLogicPuzzlesOpen(true) },
      ] },
      { id: "comp-quests", icon: Gift, title: lang === "ar" ? "المهام والمكافآت" : "Quests & Rewards", desc: lang === "ar" ? "مهام يومية ومكافآت ونقاط" : "Daily quests, rewards and points", cards: [
        { id: "quests", kw: "المهام Quests الألعاب والتحديات والمسابقات Games, Challenges & Contests المهام والمكافآت Quests & Rewards مهام مكافات هدايا quests rewards gifts daily", icon: Gift, title: t(lang, "questsTitle"), desc: t(lang, "questsDesc"), open: () => { setFeaturesOpen(false); setFeatureFolder(null); setFeatureSubfolder(null); setQuestsOpen(true); } },
        { id: "platform-hero", kw: "ميزات متقدمة advanced features جديدة new بطل المنصة Hero of the Platform الألعاب والمنافسات ومهارات الحياة Games Contests المهام والمكافآت مغامرة عوالم منهج مستوى عرش adventure curriculum worlds level throne", icon: Crown, title: lang === "ar" ? "بطل المنصة" : "Hero of the Platform", desc: lang === "ar" ? "قصة مغامرة من ٦ عوالم منهج يفتح كل منها اللي بعده بمستواك، ومتوسط امتحاناتك الحقيقي يفتح عوالم مبكرة لحد عرش بطل المنصة، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «بطل المنصة الأسطوري»" : "An adventure of 6 curriculum worlds, each unlocking the next by your level, your real exam average opening early worlds to the hero's throne, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Legendary Platform Hero badge", open: () => setLegendaryOpen("platform-hero") },
      ] },
      { id: "life-money", icon: Wallet, title: lang === "ar" ? "الفلوس والأعمال" : "Money & Business", desc: lang === "ar" ? "الميزانية والبنك وسوق الأسهم وإدارة فلوسك بذكاء" : "Budgeting, banking, the stock market and managing your money wisely", cards: [
        { id: "budget-bank", kw: "محاكاة الميزانية والبنك Budget & Bank Simulation مهارات الحياة والإبداع Life Skills & Creativity الفلوس والأعمال Money & Business ميزانية بنك مرتب ادخار فائدة مركبة قرض بطاقة ائتمانية budget bank salary savings compound interest loan credit card", icon: Wallet, title: lang === "ar" ? "محاكاة الميزانية والبنك" : "Budget & Bank Simulation", desc: lang === "ar" ? "أول مرتب افتراضي في حياتك: وزّعه بمنزلقات على الإيجار والأكل والمواصلات والفواتير والخروجات والتسوق والادخار، وراقب قاعدة ٥٠/٣٠/٢٠ لحظة بلحظة — وبعدين محطة ادخار بمنحنى فائدة مركبة حقيقي قدام الفائدة البسيطة وقاعدة ٧٢، ومختبر قرض بيحسب القسط الشهري وإجمالي الفائدة بالمعادلة الحقيقية فتشوف تقصير المدة بيوفّر كام، ومحطة فخ البطاقة الائتمانية: الحد الأدنى بس قدام دفعة ثابتة، محاكاة شهر بشهر لحد آخر جنيه. و٦ بطاقات تعلّم (٥٠/٣٠/٢٠ وادفع لنفسك الأول والفائدة المركبة وصندوق الطوارئ وتكلفة القرض والبطاقة) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مدير الميزانية»" : "Your first virtual salary: split it with sliders over rent, food, transport, bills, outings, shopping and savings while watching the 50/30/20 rule live — then a savings station with a real compound-interest curve against simple interest and the rule of 72, a loan lab computing the monthly payment and total interest by the true formula so you see what shortening the term saves, and the credit-card trap station: minimum-only versus a fixed payment, simulated month by month to the last pound. Plus 6 learn cards (50/30/20, pay yourself first, compound interest, the emergency fund, loan cost and the card), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the “Budget Manager” badge for finishing all six challenges", open: () => setBudgetOpen(true) },
        { id: "stock-market", kw: "محاكاة سوق الأسهم Stock Market Simulation مهارات الحياة والإبداع Life Skills & Creativity الفلوس والأعمال Money & Business أسهم بورصة محفظة استثمار تنويع توزيعات أرباح مخاطرة شراء بيع stock market shares portfolio investing diversification dividends risk buy sell", icon: TrendingUp, title: lang === "ar" ? "محاكاة سوق الأسهم" : "Stock Market Simulation", desc: lang === "ar" ? "محفظة افتراضية ١٠٠٬٠٠٠ جنيه و٨ شركات وهمية من قطاعات مختلفة (تقنية وأكل وطاقة وأدوية ونقل وتجارة وزراعة وبنوك) لكل واحدة تذبذبها وتوزيعاتها: اشتري وبيع برسوم سمسرة حقيقية ٠٫٢٥٪، وعدّي الأيام وشوف الأخبار بتحرّك الأسعار والرسوم البيانية، واقبض توزيعات الأرباح كل ٣٠ يوم، وراقب متوسط سعر شرائك ومكسبك وخسارتك لحظة بلحظة. ودرجة تنويع بتحكم على محفظتك (قطاعات وتركيز) ومختبر انهيار بيوريك سهم واحد وقع ٤٠٪ قدام سلة موزعة، و٦ بطاقات تعلّم (السهم حتة من الشركة وليه الأسعار بتتحرك والتنويع والمخاطرة والعائد والتوزيعات والرسوم والوقت) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، ومحفظتك وتقدّمك محفوظين على جهازك وخلّص التحديات الستة واكسب شارة «مستثمر ذكي»" : "A virtual 100,000 EGP portfolio and 8 fictional companies across different sectors (tech, food, energy, pharma, transport, retail, agriculture and banking), each with its own volatility and dividends: buy and sell with a real 0.25% brokerage fee, advance the days and watch news move prices and charts, collect dividends every 30 days, and track your average buy price and profit/loss live. Plus a diversification score judging your portfolio (sectors and concentration), a crash lab showing one share falling 40% against a diversified basket, 6 learn cards (a share is a piece of the company, why prices move, diversification, risk & return, dividends, fees & time), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your portfolio and progress saved on your device and the “Smart Investor” badge for finishing all six challenges", open: () => setStockMarketOpen(true) },
        { id: "restaurant", kw: "محاكاة إدارة مطعم Restaurant Management Simulation مهارات الحياة والإبداع Life Skills & Creativity الفلوس والأعمال Money & Business مطعم منيو أسعار زباين رضا عمالة شيف ويتر مخزون هالك ربح تسويق نقطة تعادل restaurant menu prices customers satisfaction staff chef waiter inventory waste profit marketing break-even", icon: ChefHat, title: lang === "ar" ? "محاكاة إدارة مطعم" : "Restaurant Management Simulation", desc: lang === "ar" ? "افتح مطعمك المصري واديره يوم بيوم: منيو ٨ أطباق من الكشري والفول والطعمية للملوخية والمشويات والبيتزا والبرجر، كل طبق بتكلفة مكونات تقريبية وسعر مرجعي — ارفع ووطّي الأسعار وشوف الطلب ورضا الزباين بيتحركوا بمرونة كل طبق، وشيل أطباق من المنيو أو رجّعها. وظّف شيفات وويترز على قد الزحمة (طاقة مطبخ وسرعة خدمة قدام أجور)، اشتري مخزون المكونات بسعر الجملة وخلي بالك إن ٢٪ من اللي يفضل بيبوظ كل ليلة، وسوّق باعتدال لأن كل جنيه زيادة بيجيب أقل. كل يوم تقرير كامل: زباين وإيراد ومكونات وأجور وإيجار وتسويق وهالك ورضا، وأحداث حقيقية بتحرّك الطلب (يوم ماتش ومطرة ومطعم منافس وسعر مورّد)، وسمعتك بتتبني وبتجيب زباين بكرة، ونقطة تعادل محسوبة لحظة بلحظة. و٦ بطاقات تعلّم (تكلفة الأكل والتسعير والثابت والمتغير والمخزون والهالك والعمالة والسمعة) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، ومطعمك وتقدّمك محفوظين على جهازك وخلّص التحديات الستة واكسب شارة «مدير مطعم محترف»" : "Open your Egyptian restaurant and run it day by day: an 8-dish menu from koshary and foul & taameya to molokhia, mixed grill, pizza and burgers, each dish with an illustrative ingredient cost and a reference price — raise and lower prices and watch demand and satisfaction move with each dish's elasticity, and drop dishes from the menu or bring them back. Hire chefs and waiters to match the rush (kitchen capacity and service speed against wages), buy ingredient stock at wholesale prices knowing 2% of what's left spoils every night, and market in moderation because each extra pound brings less. Every day brings a full report — customers, revenue, ingredients, wages, rent, marketing, waste and satisfaction — with real events moving demand (match day, rain, a rival restaurant, supplier prices), a reputation that builds tomorrow's customers, and a live break-even calculation. Plus 6 learn cards (food cost, pricing, fixed vs variable costs, inventory & waste, staffing, reputation), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your restaurant and progress saved on your device and the “Master Restaurateur” badge for finishing all six challenges", open: () => setRestaurantOpen(true) },
        { id: "real-stock", kw: "ميزات متقدمة advanced features جديدة new بورصة حقيقية افتراضية Real-Market Virtual Exchange مهارات الحياة والإبداع Life Skills Creativity الفلوس والأعمال Money Business بورصة أسهم استثمار أسعار حية محفظة منافسة stocks shares investing live prices portfolio", icon: TrendingUp, title: lang === "ar" ? "بورصة حقيقية افتراضية" : "Real-Market Virtual Exchange", desc: lang === "ar" ? "استثمر محفظة افتراضية بأسعار سوق حقيقية حية من البورصة المصرية والعالمية، اشترِ وبع وتابع ربحك، ونافس أصحابك بكود تحدي، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «ذئب البورصة»" : "Invest a virtual portfolio at live real prices from the Egyptian and world exchanges, buy and sell, track your profit, and challenge friends with a code, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Wolf of the Exchange badge", open: () => setLegendaryOpen("real-stock") },
        { id: "entrepreneur", kw: "ميزات متقدمة advanced features جديدة new رائد أعمال Entrepreneur مهارات الحياة والإبداع Life Skills Creativity الفلوس والأعمال Money Business شركة مشروع ربح تسويق مستثمر تجارة company business profit marketing investor trade", icon: Briefcase, title: lang === "ar" ? "رائد أعمال" : "Entrepreneur", desc: lang === "ar" ? "أسّس شركتك من الصفر: فكرة وسعر وتكلفة وتسويق وجودة، وشغّل الشهور وشوف الربح والخسارة، ثم اعرض فكرتك على مستثمر ذكي، و٦ بطاقات تعلّم و٦ تحديات واختبار ختامي ٨ أسئلة بنقطتين لكل إجابة صح وشارة «رائد الأعمال الصغير»" : "Found your company from scratch: idea, price, cost, marketing and quality, run the months to see profit and loss, then pitch to a smart investor, plus 6 learn cards, 6 challenges and an 8-question final quiz at 2 points per correct answer and the Young Entrepreneur badge", open: () => setLegendaryOpen("entrepreneur") },
      ] },
      { id: "life-home", icon: Home, title: lang === "ar" ? "البيت والتصميم" : "Home & Design", desc: lang === "ar" ? "صمّم شقتك وفرّشها واحسب تكلفتها" : "Design your apartment, furnish it and price it", cards: [
        { id: "home-design", kw: "ورشة تصميم منزل Home Design Workshop مهارات الحياة والإبداع Life Skills & Creativity البيت والتصميم Home & Design تصميم منزل شقة مخطط غرف أثاث فرش مساحة تكلفة متر تشطيب شمس اتجاهات home design apartment floor plan rooms furniture area cost finishing sunlight", icon: Home, title: lang === "ar" ? "ورشة تصميم منزل" : "Home Design Workshop", desc: lang === "ar" ? "صمّم شقتك زي المهندسين: مخطط بالمتر الحقيقي — عرض الشقة وعمقها بمنزلقات و٧ غرف تشغّلها وتغيّر مقاس كل واحدة فتترسم لحظة بلحظة بمساحاتها ونسبة الاستغلال وتنبيه لو الغرف خرجت بره الحدود — وبعدين صالة ٥×٤ متر تفرّشها بالضغط على الأرضية بأثاث بمقاسات حقيقية (كنبة مترين وكرسي ٨٠ سم) مع تدوير ومنع تراكب ونسبة تغطية تحكم على مساحة المشي، ومحطة مساحة وتكلفة: المساحة × سعر المتر بثلاثة مستويات تشطيب وتوزيع التكلفة على الهيكل والتشطيبات والسباكة والكهرباء والتراخيص والادخار الشهري اللي يوصّلك، ومحطة شمس واتجاهات توجّه فيها كل غرفة شمالًا وشرقًا وجنوبًا وغربًا وتاخد درجة راحة من ١٠٠. و٦ بطاقات تعلّم (مقياس الرسم والمساحة والتهوية والفراغات الرطبة وممرات الحركة والتكلفة بالمتر) و٦ تحديات واختبار ختامي من ٨ أسئلة، وكل إجابة صح بنقطتين حقيقيتين على حسابك، وتقدّمك محفوظ على جهازك وخلّص التحديات الستة واكسب شارة «مهندس التصميم»" : "Design your apartment like an architect: a floor plan in real metres — apartment width and depth on sliders and 7 rooms you switch on and resize, redrawn live with their areas, the used percentage and a warning if rooms spill outside the bounds — then a 5×4 m living room you furnish by tapping the floor with real-sized pieces (a 2 m sofa, an 80 cm armchair), with rotation, overlap checks and a coverage percentage judging your walking space, an area & cost station (area × price per metre at three finishing levels, the cost split over structure, finishing, plumbing & electric and permits, and the monthly saving that gets you there), and a sun & directions station where you face each room north, east, south or west for a comfort score out of 100. Plus 6 learn cards (drawing scale, area, ventilation, wet rooms, walking paths and cost per metre), 6 challenges and an 8-question final quiz, with 2 real account points per correct answer, your progress saved on your device and the “Design Engineer” badge for finishing all six challenges", open: () => setHomeDesignOpen(true) },
      ] },
    ] },
  ];

  const allFeatureCards = featureGroups.flatMap((g) =>
    g.subfolders.flatMap((s) => s.cards.map((c) => ({ ...c, group: g, sub: s }))),
  );
  type FlatFeatureCard = (typeof allFeatureCards)[number];
  const featureById = new Map(allFeatureCards.map((c) => [c.id, c]));
  const groupToolCount = (g: FeatureGroup) => g.subfolders.reduce((n, s) => n + s.cards.length, 0);
  const favCards = favIds.flatMap((id) => { const c = featureById.get(id); return c ? [c] : []; });
  const recentCards = recentIds.flatMap((id) => { const c = featureById.get(id); return c ? [c] : []; });
  const pinnedCards = pinnedIds.flatMap((id) => { const c = featureById.get(id); return c ? [c] : []; });
  const togglePin = (id: string) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 8);
      lsSet(`emtehanak.pinned.${userId || "guest"}`, JSON.stringify(next));
      return next;
    });
  };
  const widgetStyle = (id: HomeWidgetId): CSSProperties => ({
    order: widgetOrder.indexOf(id),
    display: widgetHidden.includes(id) ? "none" : undefined,
  });
  const moveWidget = (id: HomeWidgetId, dir: -1 | 1) => {
    setWidgetOrder((prev) => {
      const i = prev.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(i, 1);
      if (item) next.splice(j, 0, item);
      lsSet(`emtehanak.widgets.${userId || "guest"}`, JSON.stringify(next));
      return next;
    });
  };
  const toggleWidget = (id: HomeWidgetId) => {
    setWidgetHidden((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      lsSet(`emtehanak.widgetsHidden.${userId || "guest"}`, JSON.stringify(next));
      return next;
    });
  };

  const toggleFav = (id: string) => {
    setFavIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      lsSet(`emtehanak.fav.${userId || "guest"}`, JSON.stringify(next));
      return next;
    });
  };
  // Every tool opening goes through here so «آخر ما استخدمته» stays
  // true whether the student came from Home, search, favourites or a
  // section page.
  const openFeature = (c: FeatureCard) => {
    setCommandOpen(false);
    setQuickOpen(false);
    setRecentIds((prev) => {
      const next = [c.id, ...prev.filter((x) => x !== c.id)].slice(0, 8);
      lsSet(`emtehanak.recent.${userId || "guest"}`, JSON.stringify(next));
      return next;
    });
    c.open();
  };
  const openSection = (groupId: string | null) => {
    setFeatureQuery("");
    setFeatureFolder(groupId);
    setFeatureSubfolder(null);
    setFeaturesOpen(true);
  };

  // Arabic-aware search: diacritics and letter variants (إ/ا، ة/ه،
  // ى/ي) are folded, every typed word must match somewhere in the
  // title / synonyms / description, and title matches rank first —
  // so «كيمياء» or "chem" or «شطرنج» all land on the right tool.
  const normSearch = (s: string) =>
    s.toLowerCase()
      .replace(/[\u064B-\u0652\u0670]/g, "")
      .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ").trim();
  // Synonyms (بحث بمرادفات): students type the word they know, not
  // the tool's official name — «حساب» must find maths, «فلوس» the
  // money tools, «انجليزي» the language tools. Each typed token
  // expands to its synonym group; matching any member counts.
  const SEARCH_SYNONYMS: Record<string, string[]> = {
    "حساب": ["رياضيات", "كسور", "احتمالات", "هندسه"],
    "انجليزي": ["انجليزيه", "english", "لغات"],
    "فيديو": ["فيديوهات", "مراجعات", "شرح"],
    "لعبه": ["العاب", "تحديات", "الغاز"],
    "امتحان": ["اختبار", "امتحانات", "لجنه"],
    "فلوس": ["مال", "بورصه", "ميزانيه", "اعمال", "بنك"],
    "برمجه": ["كود", "حاسوب", "كمبيوتر", "coding"],
    "فضاء": ["كون", "مريخ", "نجوم", "قمر"],
    "جسم": ["قلب", "خليه", "مناعه", "طبيب"],
    "تاريخ": ["فرعوني", "اثار", "هرم", "مصر"],
    "جغرافيا": ["خرائط", "مصر", "نيل", "دول"],
    "علوم": ["فيزياء", "كيمياء", "احياء", "مختبر"],
    "عربي": ["نحو", "بلاغه", "اعراب", "شعر", "خط"],
    "قران": ["تسميع", "حفظ", "تلاوه"],
    "رياضه": ["لياقه", "كره", "تمارين"],
    "موسيقي": ["اوركسترا", "الحان"],
    "طب": ["طبيب", "جسم", "طواري", "اسعافات"],
    "زراعه": ["مزارع", "نبات", "تربه", "محاصيل"],
    "بحر": ["محيط", "غوص", "اعماق"],
    "طيران": ["طائره", "طيار", "مطار"],
    "سياره": ["سباق", "عربيه"],
    "ترجمه": ["مترجم", "لغات"],
    "قصه": ["قصص", "حكايه", "روايه"],
    "رسم": ["تصميم", "الوان", "هندسي"],
    "ذكاء": ["مساعد", "روبوت"],
    "صوت": ["صوتي", "مسموع", "مكتبه صوتيه"],
    "كاميرا": ["تصوير", "صوره"],
    "مذاكره": ["دراسه", "مراجعه", "دروس", "خطه"],
    "واجب": ["واجبات", "مساعد", "حل"],
    "نتيجه": ["درجات", "تقدم", "تقرير"],
    "شهاده": ["شهادات", "انجاز", "تفوق"],
    "اصدقاء": ["صديق", "مبارزه", "تحدي", "فرق"],
    "نقاط": ["نقط", "مكافات", "متجر", "هدايا"],
    "دين": ["قران", "تسميع", "دينيه"],
    "فرنساوي": ["فرنسيه", "francais", "لغات"],
    "كلمات": ["قاموس", "مفردات", "لغات"],
    "نطق": ["صوت", "تحدث", "محادثه"],
    "خريطه": ["خرائط", "جغرافيا", "مصر"],
    "تجربه": ["مختبر", "معمل", "علوم"],
    "مساله": ["مسائل", "رياضيات", "حل"],
    "سوال": ["اسئله", "مساعد", "اجابه"],
    "شرح": ["درس", "فيديو", "مراجعه"],
    "math": ["maths", "fractions", "probability"],
    "game": ["games", "puzzle", "challenge"],
    "exam": ["test", "quiz"],
    "money": ["stock", "budget", "bank", "business"],
    "code": ["coding", "computer"],
    "space": ["mars", "universe", "stars"],
    "body": ["heart", "cell", "doctor"],
    "sea": ["ocean", "dive"],
    "fly": ["flight", "pilot", "plane"],
    "car": ["race", "racing"],
    "translate": ["translator", "languages"],
    "story": ["stories", "tale"],
    "music": ["orchestra", "songs"],
    "doctor": ["medical", "body", "emergency"],
    "video": ["videos", "lessons", "revisions"],
  };
  // Precomputed normalised index (title + keywords + description +
  // section names) so every keystroke is a cheap scan of ready
  // strings, never a re-normalisation of 195 long descriptions.
  const searchIndex = useMemo(
    () => new Map(allFeatureCards.map((c) => [c.id, {
      title: normSearch(c.title),
      hay: normSearch(`${c.kw} ${c.desc} ${c.group.title} ${c.sub.title}`),
    }])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );
  const searchFeatures = (q: string): FlatFeatureCard[] => {
    const nq = normSearch(q);
    if (!nq) return [];
    // Each token also matches with/without the definite article, so
    // «شطرنج» and «الشطرنج» (and «لعبة»/«اللعبة») find the same tool.
    const groups = nq.split(" ").map((tok) => {
      const bare = tok.startsWith("ال") && tok.length > 3 ? tok.slice(2) : tok;
      return [...new Set([tok, bare, `ال${bare}`,
        ...(SEARCH_SYNONYMS[tok] ?? []), ...(SEARCH_SYNONYMS[bare] ?? [])])];
    });
    return allFeatureCards
      .flatMap((c) => {
        const idx = searchIndex.get(c.id);
        if (!idx) return [];
        // The thing itself outranks things about it: an exact title
        // («إكس أو»), the same with «ال» («الشطرنج» for شطرنج), or a
        // title starting with the query («السلم والتعبان» for سلم)
        // beats a longer title merely containing the word («ألغاز
        // شطرنج تعليمية»), so searching a board game's name lands on
        // the game first, not on puzzles about it.
        let score = idx.title === nq || idx.title === `ال${nq}` ? 8
          : idx.title.startsWith(nq) || idx.title.startsWith(`ال${nq} `) ? 5 : 0;
        // Fuzzy subsequence: «كمياء» (a typo) still lands on كيمياء.
        const fuzzy = (tok: string, text: string) => {
          if (tok.length < 3) return false;
          let i = 0;
          for (const ch of text) { if (ch === tok[i]) i += 1; if (i >= tok.length) return true; }
          return false;
        };
        for (const group of groups) {
          if (group.some((tok) => idx.title.includes(tok))) score += 3;
          else if (group.some((tok) => idx.hay.includes(tok))) score += 1;
          else if (group.some((tok) => fuzzy(tok, idx.title))) score += 2;
          else if (group.some((tok) => fuzzy(tok, idx.hay))) score += 0.5;
          else return [];
        }
        return [{ c, score }];
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 24)
      .map((x) => x.c);
  };
  const featureResults = searchFeatures(featureQuery);
  // «ميزات متقدمة»: every advanced feature carries the marker in its
  // search keywords, so the hub, its count and global search can
  // never disagree about which tools are advanced.
  const advancedCards = allFeatureCards.filter((c) => c.kw.includes("ميزات متقدمة"));

  // ---- smart dashboard data (real account state only) ----
  const weakSubjects = (() => {
    const by = new Map<string, { sum: number; n: number }>();
    for (const a of attempts) {
      const cur = by.get(a.subject) ?? { sum: 0, n: 0 };
      cur.sum += a.scorePct; cur.n += 1;
      by.set(a.subject, cur);
    }
    return [...by.entries()]
      .map(([subject, v]) => ({ subject, avg: Math.round(v.sum / v.n), n: v.n }))
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 3);
  })();
  const examDaysLeft = (() => {
    if (!examDate) return null;
    const target = new Date(`${examDate}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  })();
  const levelInfo = gameStats ? levelOf(gameStats.totalPoints) : null;
  const levelPct = levelInfo && levelInfo.span ? Math.min(100, Math.round((levelInfo.into / levelInfo.span) * 100)) : 100;
  // Smart recommendations: weakness first, then a daily-rotating
  // advanced feature, then study essentials not used recently.
  const recommendations = (() => {
    const seen = new Set([...recentIds, ...pinnedIds]);
    const out: { card: FlatFeatureCard; reason: string }[] = [];
    const push = (id: string, reason: string) => {
      const c = featureById.get(id);
      if (c && !out.some((x) => x.card.id === id)) out.push({ card: c, reason });
    };
    if (weakSubjects[0] && weakSubjects[0].avg < 75) {
      push("videos", lang === "ar" ? `لتقوية ${subjectName(weakSubjects[0].subject, lang)} (${nf.format(weakSubjects[0].avg)}٪)` : `To strengthen ${subjectName(weakSubjects[0].subject, lang)} (${weakSubjects[0].avg}%)`);
      push("assistant", lang === "ar" ? "اسأله عن أصعب نقطة واقفة معاك" : "Ask it about your hardest point");
    }
    const dayIdx = Math.floor(Date.now() / 86400000);
    const adv = advancedCards[dayIdx % Math.max(1, advancedCards.length)];
    if (adv) push(adv.id, lang === "ar" ? "ميزة متقدمة مختارة لليوم" : "Today's advanced pick");
    for (const id of ["digital-twin", "path", "languages-home", "magic-camera", "night", "summary"]) {
      if (out.length >= 4) break;
      if (!seen.has(id)) push(id, lang === "ar" ? "من أقوى أدوات المذاكرة" : "A top study tool to try");
    }
    return out.slice(0, 4);
  })();
  const earnedBadges = gameStats ? BADGE_DEFS.filter((b) => gameStats.badges.includes(b.id)) : [];

  const favStar = (c: FeatureCard) => {
    const on = favIds.includes(c.id);
    return (
      <button type="button" onClick={() => toggleFav(c.id)} aria-pressed={on}
        aria-label={lang === "ar" ? (on ? `إزالة ${c.title} من المفضلة` : `إضافة ${c.title} إلى المفضلة`) : (on ? `Remove ${c.title} from favourites` : `Add ${c.title} to favourites`)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90"
        style={on ? { background: "var(--gold-soft)", color: "var(--gold)" } : { color: "var(--dim)" }}>
        <Star className="h-5 w-5" fill={on ? "currentColor" : "none"} />
      </button>
    );
  };
  const pinBtn = (c: FeatureCard) => {
    const on = pinnedIds.includes(c.id);
    return (
      <button type="button" onClick={() => togglePin(c.id)} aria-pressed={on}
        aria-label={lang === "ar" ? (on ? `إلغاء تثبيت ${c.title}` : `تثبيت ${c.title} في الرئيسية`) : (on ? `Unpin ${c.title}` : `Pin ${c.title} to Home`)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90"
        style={on ? { background: "var(--accent-soft)", color: "var(--accent)" } : { color: "var(--dim)" }}>
        <Pin className="h-4.5 w-4.5" fill={on ? "currentColor" : "none"} />
      </button>
    );
  };
  const secStyle = (tint: string) => ({
    background: `var(--sec-${tint}-bg, var(--accent-soft))`,
    color: `var(--sec-${tint}-fg, var(--accent))`,
  });
  const featureCardGrid = (cards: FeatureCard[], tint = "study") => (
    <div className="journey-path grid grid-cols-2 gap-3 ps-1">
      {cards.map((c, ci) => (
        <div key={c.id} className="level-node card-premium pressable relative flex flex-col overflow-hidden rounded-[2rem] border border-line" style={{transform:`translateY(${ci%2?10:0}px)`, background: `linear-gradient(150deg, var(--sec-${tint}-bg, var(--accent-soft)) 0%, var(--surface) 58%)` }}>
          <c.icon aria-hidden="true" className="tile-watermark h-20 w-20" style={{ color: `var(--sec-${tint}-fg, var(--accent))` }} />
          <button type="button" onClick={() => openFeature(c)}
            className={`relative flex flex-1 flex-col gap-2 text-start ${density === "compact" ? "p-3 pe-16" : "p-4 pe-16"}`}>
            <span className="island-orb icon-medallion h-14 w-14 rounded-full border-2 border-white" style={{ background: `linear-gradient(145deg, var(--sec-${tint}-fg, var(--accent)), #071331)` }}>
              <c.icon className="h-7 w-7" />
            </span>
            <span className="font-display text-base font-black leading-snug text-ink">{c.title}</span>
            <span className="line-clamp-3 text-xs leading-relaxed text-dim">{c.desc}</span>
            <span className="mt-auto flex items-center gap-1.5 pt-1">
              {c.kw.includes("ميزات متقدمة") && (
                <span className="chip-gold flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black">
                  <Sparkles className="h-3 w-3" />{lang === "ar" ? "متقدمة" : "Advanced"}
                </span>
              )}
              <span className="flex items-center gap-0.5 text-xs font-black" style={{ color: `var(--sec-${tint}-fg, var(--accent))` }}>
                {lang === "ar" ? "افتح" : "Open"}<FwdIcon className="h-3.5 w-3.5" />
              </span>
            </span>
          </button>
          <span className="absolute end-1 top-1.5 flex">{pinBtn(c)}{favStar(c)}</span>
        </div>
      ))}
    </div>
  );
  const featureRow = (c: FlatFeatureCard) => (
    <div key={c.id} className="level-node card-premium pressable flex items-center gap-0.5 overflow-hidden rounded-[1.8rem] border border-line bg-surface pe-1">
      <button type="button" onClick={() => openFeature(c)}
        className="flex min-w-0 flex-1 items-center gap-3 p-3.5 text-start transition active:scale-[0.99]">
        <span className="island-orb icon-medallion h-14 w-14 shrink-0 rounded-full border-2 border-white" style={{ background: `linear-gradient(145deg, var(--sec-${c.group.tint}-fg, var(--accent)), #071331)` }}>
          <c.icon className="h-7 w-7" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-display text-base font-black leading-snug text-ink">{c.title}</span>
            {c.kw.includes("ميزات متقدمة") && (
              <span className="chip-gold flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black">
                <Sparkles className="h-2.5 w-2.5" />{lang === "ar" ? "متقدمة" : "Advanced"}
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-xs font-bold" style={{ color: `var(--sec-${c.group.tint}-fg, var(--accent))` }}>{c.group.title} · {c.sub.title}</span>
          <span className="mt-0.5 line-clamp-1 block text-xs text-dim">{c.desc}</span>
        </span>
      </button>
      {pinBtn(c)}
      {favStar(c)}
    </div>
  );
  const featureSearchBox = (
    <div className="relative">
      <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-dim" />
      <input type="text" inputMode="search" value={featureQuery} onChange={(e) => setFeatureQuery(e.target.value)}
        aria-label={lang === "ar" ? "ابحث عن أي ميزة" : "Search for any feature"}
        placeholder={lang === "ar" ? "ابحث عن أي ميزة… كيمياء، شطرنج، لغات" : "Search any feature… chemistry, chess, languages"}
        className="w-full rounded-2xl border border-line bg-surface py-3 pe-11 ps-11 text-base text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />
      {featureQuery && (
        <button type="button" onClick={() => setFeatureQuery("")}
          aria-label={lang === "ar" ? "مسح البحث" : "Clear search"}
          className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-dim">
          <X className="h-4.5 w-4.5" />
        </button>
      )}
    </div>
  );
  const featureResultsList = (
    featureResults.length > 0 ? (
      <div className="flex flex-col gap-2.5">{featureResults.map(featureRow)}</div>
    ) : (
      <div className="card-premium rounded-3xl border border-line bg-surface p-5 text-center">
        <img src={robotWaveImg} alt="" className="anim-mascot mx-auto h-20 w-auto" />
        <p className="mt-2 text-sm leading-relaxed text-dim">
          {lang === "ar"
            ? `مفيش ميزة مطابقة لـ«${featureQuery}» — جرّب كلمة أقصر أو اسم المادة، زي: كيمياء، فيزياء، شطرنج، لغات.`
            : `No feature matches “${featureQuery}” — try a shorter word or a subject name, like chemistry, physics, chess, languages.`}
        </p>
      </div>
    )
  );

  if (token && meQ.isPending) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="relative flex min-h-dvh flex-col items-center justify-center gap-4 overflow-hidden bg-bg font-sans text-ink">
        <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050b2b]/90 to-transparent" aria-hidden="true" />
        <img src={logoImg} alt={t(lang, "appName")} className="anim-mascot relative h-20 w-20 rounded-[24%] shadow-2xl ring-2 ring-white/60" />
        <p className="world-glass relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-black text-white">
          <Loader2 className="h-4.5 w-4.5 animate-spin" /> {t(lang, "restoringSession")}
        </p>
      </div>
    );
  }
  if (!user) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AuthScreen gate lang={lang} theme={theme} onToggleTheme={toggleTheme} onDone={handleAuthDone} onClose={() => { /* gate: no exit */ }} />
        {/* Certificate verification lives on the gate too: a parent or
            teacher holding a printed certificate usually has no
            account, and `verifyCertificate` needs none. */}
        <div className="mx-auto w-full max-w-2xl px-4 pb-10">
          <CertificateVerifyBox lang={lang} />
        </div>
      </div>
    );
  }

  // ================= full-screen states =================
  if (session) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <ExamScreen
          session={session}
          lang={lang}
          theme={theme}
          token={token}
          onToggleTheme={toggleTheme}
          onAnswer={(choice) => {
            const cur = sessionRef.current;
            if (!cur) return;
            if (cur.mode === "practice" && cur.answers[cur.idx] !== null) return;
            const answers = [...cur.answers];
            answers[cur.idx] = choice;
            updateSession({ answers });
          }}
          onNavigate={(idx) => updateSession({ idx })}
          onFinish={finishExam}
          onQuit={quitExam}
          onCheatAttempt={(kind) => {
            cheatCountRef.current += 1;
            const s = sessionRef.current;
            const tk = tokenRef.current;
            if (s && tk) {
              reportCheatM.mutate({
                token: tk, bankId: s.bankId, stage: s.stage, grade: s.grade,
                subject: s.subject, examKind: "standard", kind,
              });
            }
          }}
        />
      </div>
    );
  }

  if (interactiveLaunch) {
    const l = interactiveLaunch;
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <InteractiveExamScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          bankId={l.bankId} stage={l.stage} grade={l.grade} subject={l.subject} topic={l.topic}
          mode={l.mode} count={l.count} minutes={l.minutes}
          onQuit={() => setInteractiveLaunch(null)}
          onComplete={(r: IxResult) => {
            setInteractiveLaunch(null);
            setResult(r);
            void queryClient.invalidateQueries({ queryKey: ["attempts"] });
          }} />
      </div>
    );
  }

  if (labOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setLabOpen(false)} />
      </div>
    );
  }

  if (exploreOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ExploreScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setExploreOpen(false)} />
      </div>
    );
  }

  if (codingOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CodingScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setCodingOpen(false)} />
      </div>
    );
  }

  if (speedOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SpeedScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setSpeedOpen(false)} />
      </div>
    );
  }

  // Multiplication tables race (سباق جداول الضرب): five graduated
  // 60-second races on a drawn track — every correct answer drives
  // the rocket toward the finish flag past the three star
  // checkpoints; tables widen 2–5 → 4–7 → 6–9, then missing-factor
  // questions over 7–12, then a legend level over 11–15 with
  // two-digit sprints. Stars, best scores and unlocks persist on
  // the device; finished races pay real points server-side through
  // recordChallengeResult (kind "multirace"). Opened from the
  // quick-challenges sub-folder. (Fifth of the seven newly chosen
  // features, 2026-12-05.)
  if (multRaceOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MultiplicationRaceScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setMultRaceOpen(false)} />
      </div>
    );
  }

  if (cityOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CityScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setCityOpen(false)} />
      </div>
    );
  }

  if (companionStudioOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CompanionStudio lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setCompanionStudioOpen(false)} />
      </div>
    );
  }

  if (assistantOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AssistantScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          seed={assistantSeed}
          onClose={() => { setAssistantOpen(false); setAssistantSeed(null); }} />
      </div>
    );
  }

  if (pathOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LearningPathScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setPathOpen(false)}
          onStartStage={(bankId, topic) => {
            setPathOpen(false);
            goToSetup(bankId, topic);
          }} />
      </div>
    );
  }

  if (nightOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ExamNightScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setNightOpen(false)} />
      </div>
    );
  }

  if (summaryOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LessonSummaryScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setSummaryOpen(false)} />
      </div>
    );
  }

  if (mindMapOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MindMapScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setMindMapOpen(false)}
          onPractice={(bankId, topic) => { setMindMapOpen(false); setFeaturesOpen(false); goToSetup(bankId, topic); }} />
      </div>
    );
  }

  if (storiesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <StoriesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} userGrade={user?.grade ?? null}
          onClose={() => setStoriesOpen(false)} />
      </div>
    );
  }

  if (studyRoomsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <StudyRoomsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setStudyRoomsOpen(false)} />
      </div>
    );
  }

  if (examChallengeOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ExamChallengeScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setExamChallengeOpen(false)} />
      </div>
    );
  }

  if (homeworkOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HomeworkHelperScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setHomeworkOpen(false)} />
      </div>
    );
  }

  if (essayOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EssayCorrectionScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setEssayOpen(false)} />
      </div>
    );
  }

  // Arabic i'rab helper (مساعد إعراب عربي): the student types any
  // Arabic sentence and every word comes back parsed the school way —
  // its full grammatical role and case marker, plus why it holds that
  // role in this sentence. Opened from the homework & writing folder.
  if (irabOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <IrabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setIrabOpen(false)} />
      </div>
    );
  }

  // Word-problem helper (مساعد المسائل اللفظية): the student pastes
  // or photographs a math word problem and the helper takes it apart
  // — givens, the required unknown, the signal words and a solving
  // plan — then walks the student through the plan one step at a
  // time, checking each step's answer before the next, with the full
  // solution locked until every step is solved by the student.
  // Opened from the homework & writing folder.
  if (wordProblemOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <WordProblemScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setWordProblemOpen(false)} />
      </div>
    );
  }

  if (handwritingOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HandwritingScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setHandwritingOpen(false)} />
      </div>
    );
  }

  if (photoTranslateOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PhotoTranslateScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setPhotoTranslateOpen(false)} />
      </div>
    );
  }

  if (tripsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <VirtualTripsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setTripsOpen(false)} />
      </div>
    );
  }

  if (termsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <TermsBankScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setTermsOpen(false)} />
      </div>
    );
  }

  if (lawsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LawsBankScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setLawsOpen(false)} />
      </div>
    );
  }

  if (chemLabOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ChemLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setChemLabOpen(false)} />
      </div>
    );
  }

  if (circuitOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CircuitBuilderScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setCircuitOpen(false)} />
      </div>
    );
  }

  // Interactive history timeline (خط زمني تاريخي تفاعلي): Egypt's
  // great events from the unification of the Two Lands to the 2011
  // revolution on one chronological line, each with its story, a
  // fact and a quick question. Opened from the lab/explore folder.
  if (timelineOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HistoryTimelineScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setTimelineOpen(false)} />
      </div>
    );
  }

  // Interactive geometric drawing (رسم هندسي تفاعلي): ruler-and-compass
  // constructions step by step with instant correction. Opened from
  // the lab/explore folder.
  if (geometryOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <GeometryDrawingScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setGeometryOpen(false)} />
      </div>
    );
  }

  // Educational escape room (غرفة هروب تعليمية): five locked doors
  // per themed room, every door a puzzle or question from the
  // lessons — a correct answer opens the door until the student
  // escapes, with a timer, points, hints and a why-it-is-right
  // explanation per door. Opened from the competitions & challenges
  // folder.
  if (escapeOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EscapeRoomScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setEscapeOpen(false)} />
      </div>
    );
  }

  // Plant growing simulation (محاكاة زراعة ونمو النبات): plant a seed
  // and raise it day by day by controlling water, sunlight and soil —
  // the drawn plant grows through its real life stages to harvest, or
  // wilts and dies when its needs are missed, with a daily science
  // diary. Opened from the lab/explore folder.
  if (plantOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PlantSimScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setPlantOpen(false)} />
      </div>
    );
  }

  // Educational crossword (كلمات متقاطعة تعليمية): three hand-built
  // grids of curriculum terms — science, Arabic grammar and English
  // vocabulary — where every clue is the term's definition from the
  // lessons, correct letters lock in for points, and every solved
  // word reveals a fact about the term. Opened from the competitions
  // & challenges folder.
  if (crosswordOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CrosswordScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setCrosswordOpen(false)} />
      </div>
    );
  }

  // Advanced volcano & earthquake simulation (محاكاة البراكين
  // والزلازل المتقدمة): the Earth's layers on a tappable
  // cross-section, the three plate boundaries evolving over
  // millions of years, a build-your-own volcanic eruption
  // (silica / gas / pressure → eruption type and VEI), an
  // earthquake lab (Richter magnitude, depth and place → shaking
  // city, real effects, tsunami risk and safety steps), six
  // hands-on challenges and six learn cards, and an 8-question
  // final quiz paying real points server-side through
  // recordChallengeResult (kind "volcano"). Opened from the
  // lab/explore folder.
  if (volcanoOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <VolcanoQuakeScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setVolcanoOpen(false)} />
      </div>
    );
  }

  // Water cycle simulation (محاكاة دورة الماء في الطبيعة): an
  // animated sea–sun–cloud–mountain–river scene where the student
  // steers the sun's heat and the wind while the four stages
  // (evaporation, condensation, precipitation, collection) light up
  // in turn — rain or snow depending on the cold — with a full-cycle
  // counter, per-stage explanations and a quick quiz. Opened from
  // the lab/explore folder.
  if (waterCycleOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <WaterCycleScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setWaterCycleOpen(false)} />
      </div>
    );
  }

  // Buoyancy & diving experiment (تجربة الطفو والغوص): a glass
  // tank the student fills with one of four real liquids (olive
  // oil 0.91, fresh water 1.00, sea water 1.03, Dead Sea 1.24
  // g/cm³) and drops one of nine real-density objects into —
  // floating with the true submerged share, hovering when the
  // densities match (the egg in sea water), or sinking, with the
  // weight-vs-Archimedes-push force bars, a predict-before-you-
  // drop mode and a 36-combination discovery counter; then a
  // ballast submarine whose average density (0.82–1.20) the
  // student steers to rise, hover or dive, with a depth meter and
  // a captain's hover badge. Six learn cards and a 6-question
  // quiz. Opened from the lab folder's hands-on labs sub-folder.
  // (Fourth of the seven newly chosen features, 2026-12-05; the
  // remaining three land one by one in later edits.)
  if (buoyancyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <BuoyancyLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setBuoyancyOpen(false)} />
      </div>
    );
  }

  // Projectile motion simulation (محاكاة حركة المقذوفات): a
  // cannon the student aims with the real equations — angle
  // (10–80°) and speed (10–60 m/s) sliders, three real gravities
  // (Earth 9.8, Moon 1.62, Mars 3.71 m/s²) in free play, the true
  // parabola drawn dashed before the shot and flown animated, the
  // range / peak height / flight time from their real formulas,
  // six target challenges (four on the ground, two on 12 m and
  // 18 m towers, all on Earth gravity and all solvable inside the
  // slider ranges), six learn cards, and a 6-question final quiz
  // paying real points through recordChallengeResult (kind
  // "projectile"). Progress persists on the device; finishing
  // every station earns the Sharpshooter badge. Opened from the
  // lab folder's hands-on labs sub-folder. (First of the seven
  // newly chosen features, 2026-12-05; the remaining six land one
  // by one in later edits.)
  if (projectileOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ProjectileLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setProjectileOpen(false)} />
      </div>
    );
  }

  // Magnet & compass lab (مختبر المغناطيس والبوصلة): three
  // stations on the real two-pole field model — field lines
  // integrated out of the north pole with a compass whose needle
  // settles along the field vector at its point (plus two
  // guess-the-needle challenges whose answers are the model's own
  // dominant directions), two free bar magnets the student flips
  // and releases (unlike poles attract and stick, like poles
  // repel, force on the real inverse-square law), and an
  // electromagnet whose lifted paper clips follow
  // round(turns × current × core ÷ 6) with the iron core at ×5 —
  // six learn cards, and a 6-question final quiz paying real
  // points through recordChallengeResult (kind "magnet").
  // Progress persists on the device; finishing every station
  // earns the Magnet Master badge. Opened from the lab folder's
  // hands-on labs sub-folder. (Second of the seven newly chosen
  // features, 2026-12-05; the remaining five land one by one in
  // later edits.)
  if (magnetOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MagnetLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setMagnetOpen(false)} />
      </div>
    );
  }

  // Bridge building (بناء الجسور): a truss builder over a 60 m
  // river — the student connects beams between neighbouring nodes
  // on a 7×3 grid (cost = length in metres, capacity 200 kN per
  // beam) and load-tests the design with a truck, while a REAL
  // finite-element truss solver (stiffness matrix of the active
  // nodes, Gaussian elimination) computes every member's force:
  // untriangulated shapes are mechanisms and collapse at once,
  // members past 100% stress snap and the bridge falls, and taller
  // trusses genuinely halve the chord forces. Six missions (truck
  // weight × budget, all verified solvable against the solver),
  // ready designs to study, six learn cards, and a 6-question
  // final quiz paying real points through recordChallengeResult
  // (kind "bridge"). Progress persists on the device; finishing
  // every station earns the Bridge Engineer badge. Opened from
  // the lab folder's hands-on labs sub-folder. (Third of the
  // seven newly chosen features, 2026-12-06; the remaining four
  // land one by one in later edits.)
  if (bridgeOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <BridgeLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setBridgeOpen(false)} />
      </div>
    );
  }

  // Photosynthesis simulation (محاكاة البناء الضوئي): a living
  // plant on the real law-of-the-minimum model — four controls
  // (light, water, CO₂, temperature), each with its own honest
  // potential curve, the smallest potential IS the rate and is
  // named as the limiting factor; oxygen bubbles follow the rate
  // (the pondweed count), glucose accumulates per simulated hour
  // and grows the plant through five stages, and a second station
  // draws the limiting-factor graph (rate vs light flattening
  // onto the CO₂ plateau). Six challenges, six learn cards, and
  // a 6-question final quiz paying real points through
  // recordChallengeResult (kind "photosynthesis"). Progress
  // persists on the device; finishing every station earns the
  // Photosynthesis Expert badge. Opened from the lab folder's
  // hands-on labs sub-folder. (Fourth of the seven newly chosen
  // features, 2026-12-06; the remaining three land one by one in
  // later edits.)
  if (photoOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PhotosynthesisLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPhotoOpen(false)} />
      </div>
    );
  }

  // Visual fractions game (لعبة الكسور البصرية): fractions you
  // can see and touch on the two classic school models — a pizza
  // (circle) cut into real SVG wedges and a divided bar. A free
  // playground (numerator/denominator steppers redrawing both
  // models at once, with the simplified form, the percentage,
  // equivalent ×2/×3 costumes and a second pizza past one whole),
  // five generated challenge levels (read the picture, equivalent
  // fractions, compare — equivalence in disguise included, add &
  // subtract with unlike denominators through real LCM steps,
  // and a champions' mix), seven learn cards, six challenges and
  // a 6-question final quiz paying real points through
  // recordChallengeResult (kind "fractions"). Progress persists
  // on the device; finishing every station earns the Fraction
  // Champion badge. Opened from the competitions folder's
  // quick-challenges sub-folder, beside the multiplication race.
  // (Fifth of the seven newly chosen features, 2026-12-06; the
  // remaining two land one by one in later edits.)
  if (fractionsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FractionsGameScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFractionsOpen(false)} />
      </div>
    );
  }

  // Star map & constellations (خريطة النجوم والكوكبات): a real
  // star atlas of twelve famous constellations drawn from their
  // bright stars' actual equatorial coordinates (RA/Dec, J2000)
  // in true sky orientation, each star sized by its real
  // apparent magnitude, every constellation with its Arabic &
  // English names, its story, one true fact, its brightest star
  // (many carrying the Arabic names the whole world still uses —
  // Aldebaran, Vega, Altair, Algol) and its best season from
  // Egypt; a find-the-star challenge over four label-free sky
  // panels (the polar sky in a true polar projection around
  // Polaris, the winter sky, the scorpion, and the Summer
  // Triangle sky — a wrong tap names the star that was tapped),
  // a seasons station (who rules each season's evening sky and
  // why the cast changes), six learn cards, six challenges and
  // an 8-question final quiz paying real points through
  // recordChallengeResult (kind "starmap"). Progress persists
  // on the device; finishing every station earns the Star Guide
  // badge. Opened from the lab folder's seasons, moon, flight,
  // space & market simulations sub-folder, beside the moon
  // phases. (Sixth of the seven newly chosen features,
  // 2026-12-06; the poetry & rhyme workshop has since landed
  // as the seventh and last of the fourteen.)
  if (starMapOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <StarMapScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setStarMapOpen(false)} />
      </div>
    );
  }

  // Cyber safety for kids (الأمن السيبراني للأطفال): six short
  // safety lessons (strong passwords, suspicious links, personal
  // information, strangers online, privacy & app permissions,
  // cyberbullying & asking for help), a password lab whose practice
  // password is judged on the device only, an eight-card link-hunter
  // game (safe vs phishing, with the red flags explained), six
  // "what would you do?" situations, and a six-question final quiz
  // paying real points through recordChallengeResult (kind
  // "cyber"). Progress persists on the device; finishing every
  // station earns the Internet Guardian badge. Opened from the
  // lab folder's technology & computers sub-folder. (Sixth of the
  // seven newly chosen features, 2026-12-05; the Arabic rhetoric
  // workshop has since landed as the seventh.)
  if (cyberOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CyberSafetyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setCyberOpen(false)} />
      </div>
    );
  }

  // Arabic rhetoric workshop (ورشة البلاغة العربية): five lessons —
  // the simile with its four pillars and kinds, the metaphor
  // (explicit and implicit), metonymy in its three kinds, a
  // three-step method for telling the three apart, and a badi'
  // bonus — then a "guess the figure" game over twelve analysed
  // examples, a build-your-own-simile bench that labels the four
  // pillars under the assembled sentence, and an eight-question
  // final quiz paying real points through recordChallengeResult
  // (kind "rhetoric"). Progress persists on the device; finishing
  // every station earns the Rhetoric Star badge. Opened from the
  // homework folder's language & translation sub-folder, beside
  // the i'rab helper. (Seventh of the seven newly chosen features,
  // 2026-12-05 — the last of the round.)
  if (rhetoricOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RhetoricWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRhetoricOpen(false)} />
      </div>
    );
  }

  // Poetry & rhyme workshop (ورشة الشعر والقافية): a ديوان of
  // twelve of the most famous verses in Arabic — the Mu'allaqa
  // openers of Imru' al-Qays, Tarafa and Zuhayr, Antara, the two
  // al-Mutanabbi verses, Abu Tammam, Abu Firas, Ibn Zaydun,
  // al-Shafi'i, Shawqi and Hafiz Ibrahim — every verse with its
  // poet, meter, rhyme letter (الروي) and a plain-language
  // meaning; then three ear-training games over the real canon:
  // complete-the-verse (the poet's own missing word, which must
  // keep the meaning AND the rhyme), rhyme matching (same rawī,
  // same closing music) and guess-the-meter over a board of the
  // eight school meters drawn as تفعيلة beat strips (◡ short,
  // ▬ long). Six learn cards (the verse's anatomy, the rhyme &
  // rawī, absolute vs bound rhymes and التصريع, what a بحر is,
  // the famous meters, memorising poetry), six challenges and
  // an 8-question final quiz paying real points through
  // recordChallengeResult (kind "poetry"). Progress persists
  // on the device; finishing all six challenges earns the
  // Poetry Star badge. Opened from the homework folder's
  // language & translation sub-folder, beside the rhetoric
  // workshop. (Seventh of the seven newly chosen features,
  // 2026-12-06 — the last of the fourteen in the current queue;
  // the daily-reward double-claim fix stays queued after it.)
  if (poetryOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PoetryWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPoetryOpen(false)} />
      </div>
    );
  }

  // Arabic calligraphy workshop (ورشة الخط العربي): the same
  // phrase «العلم نور» written in the four great scripts —
  // naskh, ruqaa, thuluth and diwani — in a comparison gallery
  // with each script's story, master and features; a stroke-
  // order station that builds ten letters in the pen's real
  // order (body first, dots last) with a playable tour; a real
  // tracing canvas on ruled practice paper whose grade measures
  // guide coverage against stray ink; a guess-the-script game
  // over eight phrases; six learn cards (Ibn Muqla's dot & alif
  // proportion system, the four scripts, the calligrapher's
  // tools); six challenges and an 8-question final quiz paying
  // real points through recordChallengeResult (kind
  // "calligraphy"). Progress persists on the device; finishing
  // all six challenges earns the Young Calligrapher badge.
  // Opened from the homework folder's writing & handwriting
  // sub-folder, beside the handwriting trainer. (Thirteenth of
  // the fourteen newly chosen features, 2026-12-07.)
  if (calligraphyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CalligraphyWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setCalligraphyOpen(false)} />
      </div>
    );
  }

  // Prime numbers adventure (مغامرة الأعداد الأولية): the sieve of
  // Eratosthenes stepped by hand over a 1–100 grid (cross the
  // multiples of 2, 3, 5 and 7 and watch the 25 primes survive), a
  // 60-second prime-or-composite classification game (the number 1
  // is the "neither" trap), an interactive factorisation tree whose
  // prime leaves always agree however you split, six learn cards
  // (why 1 is neither, twin primes, Goldbach, divisibility tricks),
  // six challenges and an 8-question generated final quiz — the
  // game and the quiz pay real points server-side through
  // recordChallengeResult (kind "primes"). Progress persists on the
  // device; finishing all six challenges earns the Prime Hunter
  // badge. Opened from the quick-challenges folder beside the
  // fractions game. (Fourteenth of the fourteen newly chosen
  // features, 2026-12-07 — closing the round of fourteen.)
  if (primesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PrimeNumbersScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPrimesOpen(false)} />
      </div>
    );
  }

  // Genetics & heredity lab (مختبر الوراثة والجينات): six traits
  // (Mendel's pea seed colour, flower colour and height, plus three
  // simplified human traits), each parent's genotype set by hand,
  // the Punnett square computed cell by cell with genotype and
  // phenotype ratios, an offspring simulation breeding batches of
  // 10/50/100 from the same cross so the real counts drift toward
  // the square's percentages, six learn cards (Mendel, alleles,
  // dominant/recessive, genotype vs phenotype, carriers), six
  // challenges and an 8-question generated final quiz — the quiz
  // pays real points server-side through recordChallengeResult
  // (kind "genetics"). Progress persists on the device; finishing
  // all six challenges earns the Gene Expert badge. Opened from
  // the nature & earth simulations folder beside the cell journey.
  // (First of the seven newly chosen features, 2026-12-07.)
  if (geneticsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <GeneticsLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setGeneticsOpen(false)} />
      </div>
    );
  }

  // Fossils & dinosaurs dig (رحلة الحفريات والديناصورات): six real
  // geological layers stacked youngest-on-top (Pleistocene ice age
  // down to the Cambrian), each a 4x3 excavation grid hiding two
  // fossils in three bone parts apiece among plain rock. The first
  // part out reveals the evidence clue; with all three parts the
  // student identifies the species, then its age/period, before it
  // joins the 12-fossil collection (mammoth, Smilodon, Egypt's
  // Spinosaurus, T. rex, Brachiosaurus, Archaeopteryx, Eoraptor,
  // Coelophysis, Tiktaalik, Dunkleosteus, trilobite,
  // Anomalocaris). Six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "fossils"). Progress persists on
  // the device; finishing all six challenges earns the
  // Paleontologist badge. Opened from the nature & earth folder
  // beside the genetics lab. (Second of the newly chosen
  // features, 2026-12-07.)
  if (fossilsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FossilDigScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFossilsOpen(false)} />
      </div>
    );
  }

  // Ocean depths journey (رحلة أعماق المحيط): a submersible dive
  // through the ocean's five real zones — sunlight (0–200 m),
  // twilight (200–1,000 m), midnight (1,000–4,000 m), abyssal
  // (4,000–6,000 m) and the hadal trench zone down to Challenger
  // Deep (≈10,935 m) — with computed pressure (≈1 atm per 10 m),
  // fading light and falling temperature, fifteen real creatures
  // (three per zone, logged only while diving in their zone), a
  // Boyle's-law balloon pressure bench, six learn cards, six
  // challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind
  // "oceandepths"). Progress persists on the device; finishing
  // all six challenges earns the Deep-Sea Explorer badge. Opened
  // from the nature & earth folder beside the fossils dig.
  // (Third of the newly chosen features, 2026-12-07.)
  if (oceanOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <OceanDepthsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setOceanOpen(false)} />
      </div>
    );
  }

  // Pendulum lab (مختبر البندول): a live swinging bench on the real
  // period law T = 2π√(L/g) — string length 0.2–3 m, bob mass
  // 0.1–5 kg (visibly irrelevant to the period), release angle and
  // the gravity of six worlds (Moon, Mars, Mercury, Venus, Earth,
  // Jupiter) — with computed frequency, swings per minute and top
  // speed, a one-metre-pendulum comparison across all six worlds,
  // a stopwatch timing experiment (count five full swings, compare
  // with theory, derive g = 4π²L/T²), six learn cards, six
  // challenges and an 8-question generated final quiz paying real
  // points server-side through recordChallengeResult (kind
  // "pendulum"). Progress persists on the device; finishing all
  // six challenges earns the Timekeeper badge. Opened from the
  // hands-on labs folder beside the magnet lab. (Fourth of the
  // newly chosen features, 2026-12-07.)
  if (pendulumOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PendulumLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPendulumOpen(false)} />
      </div>
    );
  }

// Greenhouse effect simulation (محاكاة الاحتباس الحراري): a gas
  // bench (CO₂ 280–1,000 ppm, methane 700–3,500 ppb) on the
  // IPCC-style simplified forcing formulas ΔF = 5.35·ln(C/280) +
  // 0.036·(√M−√700) with equilibrium warming, rough sea-level and
  // Arctic-ice readouts over a drawn coast; three emission
  // scenarios (green path / middle road / fossil-heavy) running
  // 1850→2100 on real historical gas anchors with the ocean's
  // thermal lag integrated year by year; a sea-level & ice
  // station (Greenland ≈7.4 m, Antarctica ≈58 m stakes, Egypt's
  // delta); a save-the-planet station of seven mitigation actions
  // pulling the middle scenario's 2100 warming down; six learn
  // cards, six challenges and an 8-question generated final quiz
  // paying real points server-side through recordChallengeResult
  // (kind "greenhouse"). Progress persists on the device;
  // finishing all six challenges earns the Climate Guardian
  // badge. Opened from the nature & earth folder beside the
  // weather simulation. (Fifth of the newly chosen features,
  // 2026-12-07.)
  if (greenhouseOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <GreenhouseSimScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setGreenhouseOpen(false)} />
      </div>
    );
  }

  // Maps & coordinates workshop (ورشة الخرائط وخطوط الطول والعرض):
  // a schematic world map on a true graticule with 16 real cities
  // at their real coordinates (Jerusalem labelled Palestine, the
  // platform standard), a latitude/longitude crosshair with the
  // nearest city and its great-circle distance, a find-the-city
  // game from coordinates alone, a time-zone station (two cities
  // against a Cairo clock, the 15° = 1 hour solar rule computed
  // from the cities' own longitudes), a scale & distance station
  // (haversine kilometres, centimetres at four real scales, a
  // ruler exercise), six learn cards, six challenges and an
  // 8-question generated final quiz paying real points server-side
  // through recordChallengeResult (kind "mapscoords"). Progress
  // persists on the device; finishing all six challenges earns
  // the Cartographer badge. Opened from the explore folder beside
  // the treasure map. (Sixth of the newly chosen features,
  // 2026-12-07.)
  if (mapsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MapsWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setMapsOpen(false)} />
      </div>
    );
  }

  // Population growth simulation (محاكاة نمو السكان): a city of
  // 100,000 in five age groups, males and females tracked
  // separately, run 50 years forward on the student's birth rate,
  // death rate, net migration and carrying capacity — crowding
  // past capacity lowers births and raises deaths, so the curve
  // bends instead of growing forever — beside a live population
  // pyramid, growth rate, rule-of-70 doubling time and dependency
  // ratio; the three classic pyramid shapes (expansive like
  // Niger, stationary, constrictive like Japan); Egypt and world
  // population in numbers; six learn cards, six challenges and an
  // 8-question generated final quiz paying real points server-side
  // through recordChallengeResult (kind "population"). Progress
  // persists on the device; finishing all six challenges earns
  // the Population Expert badge. Opened from the nature & earth
  // folder beside the greenhouse simulation. (Seventh of the
  // newly chosen features, 2026-12-07.)
  if (populationOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PopulationSimScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPopulationOpen(false)} />
      </div>
    );
  }

  // Friction & inclines lab (مختبر الاحتكاك والمنحدرات): an
  // incline bench on six real surface pairs with their static and
  // kinetic coefficients (ice 0.10/0.03 to rubber on asphalt
  // 0.90/0.70), angle 0-45 degrees and block mass 0.5-10 kg — the
  // block sticks while tan(angle) <= mu_s and slides past the
  // critical angle atan(mu_s) with a = g(sin - mu_k cos),
  // integrated live down the drawn slope, with weight, normal
  // force, downslope pull and both friction forces computed; a
  // stopping-distance station braking from 18-108 km/h over
  // d = v^2/(2 mu_k g) with all six surfaces compared as bars;
  // six learn cards, six challenges and an 8-question generated
  // final quiz paying real points server-side through
  // recordChallengeResult (kind "friction"). Progress persists on
  // the device; finishing all six challenges earns the Friction
  // Expert badge. Opened from the hands-on labs folder beside the
  // pendulum lab. (Eighth of the newly chosen features,
  // 2026-12-07.)
  if (frictionOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FrictionLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFrictionOpen(false)} />
      </div>
    );
  }

// Historic Egypt train journey (رحلة قطار مصر التاريخي): the
  // Cairo-Aswan line's ten stations at their real rail distances
  // (Beni Suef 124 km to Aswan 879 km), each with its story and
  // one true fact, travelled station by station on a drawn route
  // map beside the Nile with a visited-stations log; a distance
  // & time station computing any station pair on time =
  // distance / speed with an arrival clock; six learn cards
  // (railways since 1854, how a train moves, signals, the
  // distance-speed-time law, the Nile valley route, high-speed
  // rail), six challenges and an 8-question generated final quiz
  // paying real points server-side through recordChallengeResult
  // (kind "egypttrain"). Progress persists on the device;
  // finishing all six challenges earns the Upper Egypt Traveller
  // badge. Opened from the explore folder beside the Nile
  // journey. (Ninth of the newly chosen features, 2026-12-07.)
  if (egyptTrainOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EgyptTrainScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setEgyptTrainOpen(false)} />
      </div>
    );
  }

  // Tides simulation (محاكاة المد والجزر): the alignment bench —
  // drag the Moon around Earth with the Sun fixed and the ocean
  // bulge answers the combined lunar + solar pull (solar = 46%
  // of lunar), swelling to a spring tide at new/full moon
  // (amplitude 1.46) and shrinking to a neap at the quarters
  // (0.54); then the water-level day on real coasts (Alexandria
  // ~0.4 m, Hurghada ~0.8 m, Bay of Fundy ~16 m spring range)
  // riding the 12 h 25 min semidiurnal cycle through the
  // 24 h 50 min lunar day, scaled by the chosen alignment, six
  // learn cards, six challenges and an 8-question generated
  // final quiz paying real points server-side through
  // recordChallengeResult (kind "tides"). Progress persists on
  // the device; finishing all six challenges earns the Tides
  // Expert badge. Opened from the nature folder beside the
  // population simulation. (Tenth of the newly chosen features,
  // 2026-12-07.)
  if (tidesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <TidesSimScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setTidesOpen(false)} />
      </div>
    );
  }

  // Hamza & spelling workshop (ورشة الهمزات والإملاء): the seat
  // lab computing the hamza's seat live by the classical rules —
  // initial qat'/wasl lists, the middle hamza by the strongest of
  // the two vowels (kasra > damma > fatha > sukun, seats
  // nabra/waw/alif/line) with a real example per combination and
  // the alif-madd exceptions, the final hamza by the preceding
  // vowel only; the correction game (8 sentences a round from a
  // 16-sentence bank, إن شاء الله vs إنشاء and friends, each with
  // its rule explained); six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "hamza"). Progress persists on the
  // device; finishing all six challenges earns the Hamza Champion
  // badge. Opened from the writing & handwriting folder beside the
  // calligraphy workshop. (Eleventh of the newly chosen features,
  // 2026-12-07.)
  if (hamzaOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HamzaWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setHamzaOpen(false)} />
      </div>
    );
  }

  // Air pressure & balloon lab (مختبر ضغط الهواء والبالون): the
  // altitude balloon on the standard-atmosphere barometric
  // formula (sea level to 10,000 m, Everest and airliner
  // presets, the balloon swelling ~3x by the summit), Boyle's
  // piston (50-300 kPa, P1V1 = P2V2 exact), Charles's heater
  // (-50 to 150 C, volume following kelvin), six learn cards,
  // six challenges and an 8-question generated final quiz paying
  // real points server-side through recordChallengeResult (kind
  // "airpressure"). Progress persists on the device; finishing
  // all six challenges earns the Pressure Expert badge. Opened
  // from the hands-on labs folder beside the friction lab.
  // (Twelfth of the newly chosen features, 2026-12-07.)
  if (airPressureOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AirPressureLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setAirPressureOpen(false)} />
      </div>
    );
  }

  // Traffic city (مدينة المرور): a living intersection on the real
  // signal cycle (green, amber, all-red safety pause, the other
  // direction) with right-hand traffic, queuing cars and a
  // pedestrian request button that books a dedicated all-red walk
  // phase across the zebra; twelve real road signs drawn as they
  // look on the street with their families and meanings plus a
  // guess-the-sign game; the safe-driving stopping-distance
  // station on the real physics (reaction v*t + braking
  // v^2/(2*mu*g), alert/tired/phone, dry/wet); six learn cards,
  // six challenges and an 8-question final quiz paying real
  // points server-side through recordChallengeResult (kind
  // "traffic"). Progress persists on the device; finishing all
  // six challenges earns the Road Safety Champion badge. Opened
  // from the engineering & city-building folder beside the
  // energy city. (Thirteenth of the newly chosen features,
  // 2026-12-07.)
  if (trafficOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <TrafficCityScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setTrafficOpen(false)} />
      </div>
    );
  }

  // Rock cycle simulation (محاكاة دورة الصخور): the transformation
  // machine (start as a named rock and drive it around the cycle —
  // weathering to sediments, lithification to sedimentary, heat &
  // pressure to the real metamorphic pairs, melting to magma,
  // slow/fast cooling to granite/basalt) on a cross-section scene
  // with a journey trail and geological clock; the heat & pressure
  // lab (25-1,200 C, 0-40 km at ~27 MPa/km, weathering to partial
  // melting zones); nine textured specimens with a classify game;
  // six learn cards, six challenges and an 8-question final quiz
  // paying real points server-side through recordChallengeResult
  // (kind "rockcycle"). Progress persists on the device; finishing
  // all six challenges earns the Rock Expert badge. Opened from
  // the nature & earth simulations folder beside the tides.
  // (Fourteenth and last of the newly chosen features, 2026-12-07.)
  if (rockCycleOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RockCycleScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRockCycleOpen(false)} />
      </div>
    );
  }

  // Immune system simulation (محاكاة جهاز المناعة): 14-day infection
  // waves for a virus, bacterium or fungus at a chosen starting dose,
  // run as a first encounter, after vaccination, as a second encounter
  // with memory, or against a changed variant, on a drawn blood vessel
  // with white blood cells, pathogens and Y-shaped antibodies plus a
  // pathogen-load/antibody chart; six defender cells to meet, an
  // antibody lock-and-key antigen game, six learn cards, six
  // challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind "immune").
  // Progress persists on the device; finishing all six challenges
  // earns the Immune Guardian badge. Opened from the nature & earth
  // simulations folder beside the cell, heart and genetics features.
  // (Batch queue #1 of 7, 2026-12-07; held for the batch publish.)
  if (immuneOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ImmuneSystemScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setImmuneOpen(false)} />
      </div>
    );
  }

  // Probability lab (مختبر الاحتمالات): coin flips, one die and the
  // two-dice sum distribution against exact theoretical probabilities;
  // the law of large numbers as a cumulative relative-frequency curve;
  // Monty Hall played door by door and simulated in bulk (stay ~1/3,
  // switch ~2/3); and biased samples from a school survey whose true
  // support is 52%, where sports-only and library-only samples stay
  // wrong at any size. Six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "probability"). Progress persists on
  // the device; finishing all six challenges earns the Probability
  // Expert badge. Opened from the hands-on labs & experiments folder.
  // (Batch queue #2 of 14, 2026-12-07; held for the batch publish.)
  if (probabilityOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ProbabilityLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setProbabilityOpen(false)} />
      </div>
    );
  }

  // Logic gates workshop (ورشة البوابات المنطقية): the six gates
  // AND / OR / NOT / XOR / NAND / NOR with drawn symbols, toggleable
  // inputs and live truth tables; a two-gate decision-machine
  // builder checked against four missions over all 8 combinations;
  // the half adder (SUM = XOR, CARRY = AND); a predict-the-output
  // game; six learn cards, six challenges and an 8-question final
  // quiz paying real points server-side through
  // recordChallengeResult (kind "logicgates"). Progress persists on
  // the device; finishing all six challenges earns the Logic Gates
  // Engineer badge. Opened from the technology & computers folder.
  // (Batch queue #3 of 14, 2026-12-07; held for the batch publish.)
  if (logicGatesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LogicGatesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setLogicGatesOpen(false)} />
      </div>
    );
  }

  // Earth layers journey (رحلة طبقات الأرض): a descent probe from
  // the surface to the centre (6,371 km) over a drawn cross-section
  // with layer / temperature / pressure / density readouts and a
  // true-thickness scale bar; the seismic-evidence station (S-wave
  // shadow proving the liquid outer core, P-wave shadow and
  // through-core arrivals); a guess-the-layer clue game; six learn
  // cards, six challenges and an 8-question final quiz paying real
  // points server-side through recordChallengeResult (kind
  // "earthlayers"). Progress persists on the device; finishing all
  // six challenges earns the Earth Interior Explorer badge. Opened
  // from the nature & earth simulations folder.
  // (Batch queue #4 of 14, 2026-12-07; held for the batch publish.)
  if (earthLayersOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EarthLayersScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setEarthLayersOpen(false)} />
      </div>
    );
  }

  // Forensic science lab (مختبر الطب الشرعي): fingerprint pattern
  // identification and minutiae matching, fibres under the
  // microscope, ink chromatography with Rf values, and two
  // deduction cases; six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "forensic"). Progress persists on
  // the device; finishing all six challenges earns the Scientific
  // Detective badge. Opened from the hands-on labs folder.
  // (Batch queue #5 of 14, 2026-12-07; held for the batch publish.)
  if (forensicOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ForensicLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setForensicOpen(false)} />
      </div>
    );
  }

  // Hieroglyphs workshop (ورشة الهيروغليفية): the real uniliteral
  // one-sound signs with Gardiner codes, decode-the-word over real
  // Middle Egyptian words, writing your name by sound in a
  // cartouche, the silent-determinative game, famous whole-word
  // signs, six learn cards, six challenges and an 8-question final
  // quiz paying real points server-side through
  // recordChallengeResult (kind "hieroglyphs"). Progress persists on
  // the device; finishing all six challenges earns the Scribe of
  // the Pharaohs badge. Opened from the explore/trips/history folder.
  // (Batch queue #6 of 14, 2026-12-07; held for the batch publish.)
  if (hieroglyphsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HieroglyphsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setHieroglyphsOpen(false)} />
      </div>
    );
  }

  // Internet network simulation (محاكاة شبكة الإنترنت): packets
  // chopped, routed and reassembled, the DNS lookup chain, an IPv4
  // explorer with private/public classification, a routing map where
  // cutting a cable forces rerouting, and a bandwidth / latency /
  // congestion lab; six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "internet"). Progress persists on
  // the device; finishing all six challenges earns the Internet
  // Network Engineer badge. Opened from the technology & computers
  // folder. (Batch queue #7 of 14, 2026-12-07; held for the batch
  // publish.)
  if (internetOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <InternetNetworkScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setInternetOpen(false)} />
      </div>
    );
  }

  // Natural selection simulation (محاكاة الانتخاب الطبيعي):
  // peppered moths under soot and clean-air recovery, finch beaks
  // responding to food by the breeder's equation, the three
  // ingredients (variation / inheritance / selection) switched
  // on and off, and a camouflage hunt; six learn cards, six
  // challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind
  // "naturalselection"). Progress persists on the device;
  // finishing all six challenges earns the Natural Selection
  // Observer badge. Opened from the nature & Earth folder.
  // (Batch queue #8 of 14, 2026-12-07; held for the batch publish.)
  if (naturalSelectionOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <NaturalSelectionScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setNaturalSelectionOpen(false)} />
      </div>
    );
  }

  // Diffusion & osmosis lab (مختبر الانتشار والتناضح): a particle
  // tank diffusing through a porous membrane to dynamic
  // equilibrium, red-blood and plant cells in hypotonic / isotonic
  // / hypertonic salt solutions (burst, crenation, turgor,
  // plasmolysis), the potato-strip practical with the salt effect
  // in daily life, and the membrane gatekeeper classifying
  // molecules by route; six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "osmosis"). Progress persists on
  // the device; finishing all six challenges earns the Membrane
  // Guardian badge. Opened from the nature & Earth folder.
  // (Batch queue #9 of 14, 2026-12-07; held for the batch publish.)
  if (osmosisOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <DiffusionOsmosisScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setOsmosisOpen(false)} />
      </div>
    );
  }

  // Bee colony & pollination (خلية النحل والتلقيح): the three
  // castes and a worker's age jobs, the waggle dance encoding sun
  // angle and distance with a decode game, pollination and crop
  // fruit set per crop dependence, and nectar evaporating into
  // honey; six learn cards, six challenges and an 8-question final
  // quiz paying real points server-side through
  // recordChallengeResult (kind "beecolony"). Progress persists on
  // the device; finishing all six challenges earns the Hive
  // Guardian badge. Opened from the nature & Earth folder.
  // (Batch queue #10 of 14, 2026-12-07; held for the batch publish.)
  if (beeColonyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <BeeColonyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setBeeColonyOpen(false)} />
      </div>
    );
  }

  // Codes & cryptography workshop (ورشة الشفرات والتشفير): the
  // Caesar cipher bench in Arabic and English, frequency analysis
  // (al-Kindi's break) with brute force and a chi-squared
  // detective, secret messages to decode, and a key-strength lab
  // (entropy bits, crack time, keyspace sizes); six learn cards,
  // six challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind
  // "cryptography"). Progress persists on the device; finishing
  // all six challenges earns the Code Breaker badge. Opened from
  // the technology & computers folder.
  // (Batch queue #11 of 14, 2026-12-07; held for the batch publish.)
  if (cryptographyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CryptographyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setCryptographyOpen(false)} />
      </div>
    );
  }

  // Water desalination station (محطة تحلية المياه): the seven-stage
  // treatment train (intake screens, coagulation + fine filtration,
  // 5 µm cartridge, dechlorination + antiscalant, high-pressure
  // pump with energy recovery, RO membrane, remineralisation +
  // disinfection) explored and rebuilt in order, the RO control
  // room (feed salinity / applied pressure / recovery / temperature
  // / membrane state / energy recovery driving osmotic pressure,
  // flux, permeate and brine salinity and kWh/m³), the brine stream
  // with exact salt mass balance and diffuser dilution, and
  // post-treatment balancing; six learn cards, six challenges and
  // an 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "desalination"). Progress persists
  // on the device; finishing all six challenges earns the Water
  // Desalination Engineer badge. Opened from the engineering &
  // city-building folder.
  // (Batch queue #12 of 14, 2026-12-07; held for the batch publish.)
  if (desalinationOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <WaterDesalinationScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setDesalinationOpen(false)} />
      </div>
    );
  }

  // Soil & agriculture lab (مختبر التربة والزراعة): soil texture
  // (sand/silt/clay sliders driving the USDA-style class, field
  // capacity, wilting point, plant-available water, drainage,
  // aeration and nutrient holding), soil pH with N/P/K/iron
  // availability, aluminium toxicity and lime/sulfur correction
  // doses, the crop field (six Egyptian crops, NPK fertiliser,
  // pH and flood/sprinkler/drip irrigation efficiency driving
  // Liebig-limited yield per feddan, plus a deficiency-symptom
  // diagnosis game), and the eight-week irrigation bucket water
  // balance; six learn cards, six challenges and an 8-question
  // final quiz paying real points server-side through
  // recordChallengeResult (kind "soil"). Progress persists on the
  // device; finishing all six challenges earns the Soil &
  // Agriculture Expert badge. Opened from the nature & Earth
  // folder.
  // (Batch queue #13 of 14, 2026-12-07; held for the batch publish.)
  if (soilOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SoilLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setSoilOpen(false)} />
      </div>
    );
  }

  // Voting & elections simulation (محاكاة التصويت والانتخابات):
  // the same 100 fictional ballots counted five ways (plurality,
  // two-round runoff, instant runoff / ranked choice, Borda count,
  // approval voting) across close-race, vote-splitting, consensus
  // and polarised scenarios with the Condorcet winner named; 12
  // equal districts under first-past-the-post vs national
  // proportional representation by D'Hondt (vote/seat shares,
  // Gallagher index, wasted votes, manufactured majority); a fixed
  // 5x5 precinct map under three equal contiguous boundary plans
  // (packing, cracking, efficiency gap); and a 0-10% threshold
  // reallocating 100 D'Hondt seats with majority-coalition building
  // by seats, party count and policy span. Six learn cards, six
  // challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind "voting").
  // Progress persists on the device; finishing all six challenges
  // earns the Ballot Box Guardian badge. Opened from the explore,
  // trips & history folder. All candidates and parties are
  // fictional; no system is presented as best.
  // (Batch queue #14 of 14, 2026-12-08; held for the batch publish.)
  // Languages section (تعليم اللغات, Batch 1 foundation 2026-12-08):
  // eleven languages with script charts, a searchable dictionary,
  // real neural-voice pronunciation for every word, finger-tracing
  // writing practice, listening practice and points-paying exams
  // (per-language + mixed). Japanese is deliberately excluded.
  // المراجعات والفيديوهات (2026-12-27): curated free YouTube
  // lessons — final revisions, lesson explanations for every grade,
  // the 11 languages, programming, and language-school subjects.
  // Lazy youtube-nocookie embeds on tap; both editions.
  if (videosOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <Suspense fallback={<div className="flex min-h-dvh items-center justify-center text-dim">{lang === "ar" ? "جارٍ تحميل الفيديوهات…" : "Loading videos…"}</div>}>
          <VideosScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
            onClose={() => setVideosOpen(false)} />
        </Suspense>
      </div>
    );
  }

  if (languagesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <Suspense fallback={<div className="flex min-h-dvh items-center justify-center text-dim">{lang === "ar" ? "جارٍ تحميل اللغات…" : "Loading languages…"}</div>}>
          <LanguagesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
            initialView={languagesView}
            onClose={() => setLanguagesOpen(false)} />
        </Suspense>
      </div>
    );
  }

  if (votingOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <VotingElectionsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setVotingOpen(false)} />
      </div>
    );
  }

  // Budget & bank simulation (محاكاة الميزانية والبنك): a virtual
  // first salary split by sliders against the 50/30/20 rule, a
  // compound-vs-simple savings curve with the rule of 72, a loan
  // lab with the true amortising payment and total interest, and
  // the credit-card minimum-payment trap simulated month by
  // month. Six learn cards, six challenges and an 8-question
  // final quiz paying real points server-side through
  // recordChallengeResult (kind "budget"). Progress persists on
  // the device; finishing all six challenges earns the Budget
  // Manager badge. Opened from the new life-skills section's
  // money & business sub-folder. (Life-skills queue #1 of 7,
  // 2026-12-11; held for the batch publish.)
  if (budgetOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <BudgetBankScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setBudgetOpen(false)} />
      </div>
    );
  }

  // Home design workshop (ورشة تصميم منزل): a floor plan in real
  // metres with resizable rooms shelf-packed live into the apartment
  // rectangle, a 5x4 m living room furnished by tapping the floor
  // with real-sized pieces (rotation, overlap checks, coverage
  // verdict), an area x price-per-metre cost station with finishing
  // levels and a monthly-saving horizon, and a sunlight/orientation
  // station scoring each room's compass direction. Six learn cards,
  // six challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind "homedesign").
  // Progress persists on the device; finishing all six challenges
  // earns the Design Engineer badge. Opened from the life-skills
  // section's home & design sub-folder. (Life-skills queue #2 of 7,
  // 2026-12-11; held for the batch publish.)
  if (homeDesignOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HomeDesignScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setHomeDesignOpen(false)} />
      </div>
    );
  }

  // Stock-market simulation (محاكاة سوق الأسهم): a virtual
  // 100,000 EGP portfolio and eight fictional companies across
  // eight sectors, each with its own drift, volatility and
  // dividend yield — live ticks, day-by-day news shocks, quarterly
  // dividends every 30 days, a real 0.25% brokerage fee, average
  // cost and P/L per holding, a diversification score and a crash
  // lab. Six learn cards, six challenges and an 8-question final
  // quiz paying real points server-side through
  // recordChallengeResult (kind "stockmarket"). Portfolio and
  // progress persist on the device; finishing all six challenges
  // earns the Smart Investor badge. Opened from the life-skills
  // section's money & business sub-folder. (Life-skills queue #3
  // of 7, 2026-12-11; held for the batch publish.)
  if (stockMarketOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <StockMarketScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setStockMarketOpen(false)} />
      </div>
    );
  }

  // Podcast production workshop (ورشة إنتاج بودكاست): plan an
  // episode (show, title, category, segment rundown checked
  // against the target length, idea dice), write the script
  // (templates, word count, 130-wpm speaking time, hook checks,
  // auto-scrolling teleprompter), then record with the real
  // microphone through MediaRecorder — level meter, pause/resume,
  // and synthesized intro jingles + sound effects mixed into the
  // recording itself. Graceful fallback (explanation, practice
  // timer, upload) when the mic is unavailable. Episodes persist
  // on the device (metadata in localStorage, audio in IndexedDB)
  // in a playable/downloadable library. Six learn cards, six
  // challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind "podcast");
  // finishing all six challenges earns the Podcast Creator badge.
  // Opened from the life-skills section's creativity & media
  // sub-folder. (Life-skills queue #4 of 7, 2026-12-11; held for
  // the batch publish.)
  if (podcastOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PodcastWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPodcastOpen(false)} />
      </div>
    );
  }

  // Restaurant management simulation (محاكاة إدارة مطعم): an
  // 8-dish Egyptian menu with illustrative ingredient costs, reference
  // prices and per-dish demand elasticity; chefs/waiters with
  // capacity vs wages, perishable wholesale stock (2% nightly
  // spoilage), diminishing-returns marketing, daily events,
  // satisfaction feeding reputation and tomorrow's demand, a full
  // daily P&L report and a live break-even. Six learn cards, six
  // challenges and an 8-question final quiz paying real points
  // server-side through recordChallengeResult (kind "restaurant");
  // finishing all six challenges earns the Master Restaurateur
  // badge. Opened from the life-skills section's money & business
  // sub-folder. (Life-skills queue #5 of 7, 2026-12-11; held for
  // the batch publish.)
  if (restaurantOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RestaurantScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRestaurantOpen(false)} />
      </div>
    );
  }


  // Perfume blending lab (مختبر تركيب العطور): 12 essential oils
  // blended by drops across the top/heart/base note pyramid with
  // layer ratios against the 30/50/20 guideline, a harmony score
  // and a scent-family fingerprint; an evaporation simulation
  // decaying every oil at its own half-life across 12 hours with
  // longevity and sillage readouts; concentration choice with the
  // 50 ml bottle maths and illustrative cost; named creations on a
  // device shelf. Six learn cards, six challenges and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "perfume"); finishing all six
  // challenges earns the Master Perfumer badge. Opened from the
  // life-skills section's crafts & handmade creativity sub-folder.
  // (Life-skills queue #6 of 7, 2026-12-11; held for the batch
  // publish.)
  if (perfumeOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PerfumeLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPerfumeOpen(false)} />
      </div>
    );
  }

  // Short film workshop (ورشة صناعة فيلم قصير): a three-act script
  // and scene-by-scene storyboard with shot types, durations,
  // dialogue and estimated runtime; an interactive frame teaching
  // 7 shot types and 5 camera angles with the rule-of-thirds grid;
  // a phone-shooting station (10-point checklist, lighting-direction
  // simulator, resolution/frame-rate storage calculator); and an
  // editing station with a proportional timeline, transitions, a
  // live-previewed colour grade, music, subtitles and export size.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points server-side through recordChallengeResult
  // (kind "shortfilm"); finishing all six challenges earns the
  // Little Director badge. Opened from the life-skills section's
  // creativity & media sub-folder. (Life-skills queue #7 of 7,
  // 2026-12-11; held for the batch publish.)
  if (shortFilmOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ShortFilmWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setShortFilmOpen(false)} />
      </div>
    );
  }


  // Football manager simulation (محاكاة إدارة فريق كرة قدم): formations on a live pitch, tactics/pressing/tempo, weekly training vs injury risk, transfer market, minute-by-minute matches and a moving league table. Kind "football", badge Legendary Manager.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (footballOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FootballManagerScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFootballOpen(false)} />
      </div>
    );
  }

  // Music composition studio (أستوديو تأليف موسيقى): 16-step sequencer, melody/bass/drums layers, scales incl. maqam Hijaz, instruments, tempo/swing, composing dice, device song library. Kind "musicstudio", badge Star Composer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (musicStudioOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MusicStudioScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setMusicStudioOpen(false)} />
      </div>
    );
  }

  // Video game maker (ورشة صناعة ألعاب فيديو): paint a platformer level (ground, coins, enemies, spikes, springs, goal) and play it with gravity/jumping/stomping/hearts; levels save on device. Kind "gamemaker", badge Game Maker.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (gameMakerOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <GameMakerScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setGameMakerOpen(false)} />
      </div>
    );
  }

  // Emergency room & first aid (محاكاة غرفة طوارئ وإسعافات أولية): 8 cases with vital signs, red/yellow/green triage, ordered first-aid steps against the clock. Kind "emergency", badge ER Hero.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (emergencyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EmergencyRoomScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setEmergencyOpen(false)} />
      </div>
    );
  }

  // Photography workshop (ورشة تصوير فوتوغرافي): exposure-triangle camera simulator (aperture/shutter/ISO/focal/time/angle) on three scenes, four missions, capture gallery. Kind "photography", badge Photographer's Eye.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (photographyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PhotographyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPhotographyOpen(false)} />
      </div>
    );
  }

  // Fashion design & sewing (ورشة تصميم أزياء وخياطة): garment/fabric/colours/pattern/cut/size on a live dress-form, fabric-metres and full cost calculation, runway collection. Kind "fashion", badge Fashion Designer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (fashionOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FashionDesignScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFashionOpen(false)} />
      </div>
    );
  }

  // Nature reserve management (إدارة محمية طبيعية): six species in predator-prey logistic dynamics, seasonal budget over food/water/rangers/vets, drought/poacher/disease decisions, balance score. Kind "reserve", badge Reserve Guardian.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (reserveOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <NatureReserveScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setReserveOpen(false)} />
      </div>
    );
  }

  // Mars colony builder (بناء مستعمرة على المريخ): modules with real resource flows (energy/oxygen/water/food), dust storms, breakdowns, supply ships, colony growth. Kind "mars", badge Mars Colony Commander.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (marsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MarsColonyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setMarsOpen(false)} />
      </div>
    );
  }

  // Great Pyramid builder (بناء الهرم الأكبر): base/height/slope angle, crew allocation over quarry/Nile transport/ramps, rations and morale, flood seasons, layer-by-layer rise to the capstone. Kind "pyramid", badge Great Pyramid Engineer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (pyramidOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PyramidBuilderScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setPyramidOpen(false)} />
      </div>
    );
  }

  // Desert-island survival (النجاة على جزيرة مهجورة): pick 3 actions a day (water/fish/fruit/wood/shelter/fire/signal/rest) against thirst, hunger, weather and storms until rescue. Kind "island", badge Legendary Survivor.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (islandOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <IslandSurvivalScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setIslandOpen(false)} />
      </div>
    );
  }

  // Epidemic control (مكافحة وباء في مدينة): SIR model over 100,000 people; closures/masks/testing/vaccination push R down at economy/patience cost; hospital capacity and district map. Kind "epidemic", badge City Guardian.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (epidemicOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EpidemicControlScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setEpidemicOpen(false)} />
      </div>
    );
  }

  // Cartoon dubbing studio (أستوديو دبلجة كرتون): silent animated scenes with timed lines, real microphone recording with graceful fallback, voice effects, device dub library. Kind "dubbing", badge Dubbing Star.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (dubbingOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <DubbingStudioScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setDubbingOpen(false)} />
      </div>
    );
  }

  // Race-car engineering (هندسة سيارة سباق): points-budget tuning (power/tyres/downforce/weight/gearing) and timed laps on three tracks with physics for speed/grip/fuel. Kind "racecar", badge Speed Engineer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (raceCarOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RaceCarScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRaceCarOpen(false)} />
      </div>
    );
  }

  // Fantasy world builder (بناء عالم خيالي وخرائطه): paint an 18x12 world or generate a continent, name places, auto legend and world legend/heroes, saved world library. Kind "fantasyworld", badge World Painter.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue, 2026-12-11; held
  // for the one-approval batch publish.)
  if (fantasyOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FantasyWorldScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFantasyOpen(false)} />
      </div>
    );
  }

  // Cairo Metro Driver (قيادة مترو القاهرة): Drive a Line 1 train from Helwan to New El-Marg: speed, braking, green/yellow/red signals, platform stops, doors for crowds, breakdowns and timetable. Kind "cairometro", badge Cairo Metro Driver.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (cairoMetroOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CairoMetroScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setCairoMetroOpen(false)} />
      </div>
    );
  }

  // Pharaonic Restoration Lab (ترميم آثار فرعونية): Four broken artifacts: reassemble fragments, clean gently, X-ray hidden marks, and identify each piece's age and story. Kind "restoration", badge Artifact Conservator.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (restorationOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RestorationScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRestorationOpen(false)} />
      </div>
    );
  }

  // Air Traffic Control Tower (برج مراقبة جوية): You are the controller: instruct altitudes, headings and speeds, keep safe separation, land arrivals and release departures. Kind "atc", badge Professional Controller.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (atcOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AirTrafficScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setAtcOpen(false)} />
      </div>
    );
  }

  // Robot Race (سباق روبوتات): Build your robot within budget, program its commands and race three rivals over bumps, curve, sand, slope and barrier. Kind "robotrace", badge Robot Engineer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (robotRaceOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RobotRaceScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRobotRaceOpen(false)} />
      </div>
    );
  }

  // Red Sea Submarine (غواصة البحر الأحمر): Pilot a research sub: depth, oxygen, battery and hull pressure among reefs, a turtle, whale shark, treasure wreck and Blue Hole. Kind "redsea", badge Submarine Captain.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (redSeaOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RedSeaSubScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRedSeaOpen(false)} />
      </div>
    );
  }

  // Amusement Park Manager (إدارة مدينة ملاهي): Design a coaster with real physics v=√(2gh), g-forces and airtime, then run the park: tickets, visitors, maintenance, safety, profit. Kind "amusement", badge Amusement Park Manager.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (amusementOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AmusementParkScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setAmusementOpen(false)} />
      </div>
    );
  }

  // Antarctic Expedition (بعثة قطبية جنوبية): Lead a sled expedition 300 km to a research point and back: food, fuel and team health through blizzards and lethal cold. Kind "antarctic", badge Polar Explorer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (antarcticOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AntarcticScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setAntarcticOpen(false)} />
      </div>
    );
  }

  // Frame Animation Studio (أستوديو رسوم متحركة إطار بإطار): Draw each frame by hand with onion skinning, play your film at different speeds, save it, and try the bouncing-ball template. Kind "animationstudio", badge Animator.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (animationOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AnimationStudioScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setAnimationOpen(false)} />
      </div>
    );
  }

  // Suez Canal Transit (عبور قناة السويس): Captain a giant container ship from Suez to Port Said: knots, rudder against wind, slow zones, no grounding. Kind "suez", badge Suez Canal Captain.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (suezOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SuezCanalScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setSuezOpen(false)} />
      </div>
    );
  }

  // Nile Dam & Water Manager (إدارة سد ومياه النيل): Run a Nile dam for a full year: flood inflow, releases for farms and cities, turbine electricity, no flood or drought. Kind "dam", badge Guardian of Nile Water.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (damOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <NileDamScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setDamOpen(false)} />
      </div>
    );
  }

  // Weather Balloon Launch (إطلاق بالون طقس): Equip sensors and launch a balloon to the stratosphere, following temperature, pressure and drift to burst and parachute landing. Kind "weatherballoon", badge Atmosphere Observer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (weatherBalloonOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <WeatherBalloonScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setWeatherBalloonOpen(false)} />
      </div>
    );
  }

  // Glassblowing Workshop (ورشة نفخ الزجاج): Blow a glass vessel: reheat, blow, rotate, add metal colours, shape the neck and anneal slowly so it does not crack. Kind "glassblowing", badge Glassblower.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (glassOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <GlassblowingScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setGlassOpen(false)} />
      </div>
    );
  }

  // Fish Farm Manager (مزرعة سمكية): Run tilapia ponds: feed versus oxygen, aerators, seasonal temperature, growth to market size and profitable harvest. Kind "fishfarm", badge Fish Farmer.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (fishFarmOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FishFarmScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setFishFarmOpen(false)} />
      </div>
    );
  }

  // Balloon Journey over Egypt (رحلة منطاد حول مصر): Fly from Giza over the Nile to Luxor and Aswan: burner, vent, wind layers to steer, fuel and gentle landings. Kind "hotairballoon", badge Balloon Pilot.
  // Six learn cards, six challenges and an 8-question final quiz
  // paying real points through recordChallengeResult in both the
  // hosted and static Pages editions. (Wow queue wave 2, 2026-12-12;
  // held for the one-approval batch publish.)
  if (hotAirOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HotAirBalloonScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setHotAirOpen(false)} />
      </div>
    );
  }

  // Advanced sound & waves lab (مختبر الصوت والموجات المتقدم): the
  // wave bench (frequency / amplitude / waveform on an oscilloscope
  // with real sound, pitch & loudness readouts, the hearing-range
  // strip and the golden-wave match), a vibrating-strings station
  // on the real string law f = (1/2L)·√(T/μ) with harmonics, an echo
  // station timing the true round trip t = 2d/343, a Doppler
  // pass-by station, six hands-on challenges and six learn cards,
  // and an 8-question final quiz paying real points server-side
  // through recordChallengeResult (kind "soundwaves"). Opened from
  // the lab/explore folder.
  if (soundLabOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SoundLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setSoundLabOpen(false)} />
      </div>
    );
  }

  // Energy city (مدينة الطاقة): a power-grid simulation — with a
  // building grant of 8,000 coins the student builds solar farms
  // (following the sun factor, asleep at night), wind farms
  // (following the wind factor), a dispatchable hydro dam, gas
  // plants (dispatchable, ≈0.49 t CO₂ per MWh) and battery stores
  // (120 MWh, 90% efficiency), then runs the city through a
  // 24-hour playback against the real demand curve (28 MW night
  // low, 95 MW evening peak at 19:00): renewables dispatch first,
  // surplus charges the batteries, then batteries, dam and gas —
  // whatever is left unmet is a blackout hour and the houses go
  // dark. Three graduated missions, six challenges measured
  // against the sim's own runs, six learn cards, and an
  // 8-question final quiz paying real points server-side through
  // recordChallengeResult (kind "energycity"). Opened from the
  // lab folder's engineering & city building sub-folder.
  if (energyCityOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EnergyCityScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setEnergyCityOpen(false)} />
      </div>
    );
  }

  // Light, lenses & mirrors lab (مختبر الضوء والعدسات والمرايا): four
  // optics stations — convex lens, concave lens, concave mirror,
  // convex mirror — where the student drags the object distance, the
  // focal length and the object height and watches the image form
  // live, traced by the three principal rays under the real thin-lens
  // / mirror equations, with live image-distance and magnification
  // readouts, an image identity card, textbook presets, a golden-image
  // challenge and a quick quiz. Opened from the lab/explore folder.
  if (opticsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <OpticsLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setOpticsOpen(false)} />
      </div>
    );
  }

  // Interactive function grapher (رسم بياني تفاعلي للدوال): a live
  // coordinate plane where the student steers a function's
  // coefficients (linear, quadratic, absolute value, sine) with
  // sliders and watches the curve reshape itself instantly — with
  // the equation, key points dotted on the plane, a live identity
  // card (vertex, roots, discriminant, amplitude, period), a trace
  // point sliding along the curve, a match-the-golden-curve
  // challenge and a quick quiz. Opened from the lab/explore folder.
  if (funcGraphOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FuncGraphScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setFuncGraphOpen(false)} />
      </div>
    );
  }

  // Seasons & shadows simulation (محاكاة الفصول والظلال): the Earth
  // orbits the sun with its axis tilted a fixed 23.5° toward the
  // pole star while the student drives the month of the year — live
  // season in Egypt and its southern opposite, Cairo day length,
  // noon sun altitude and the real Earth–sun distance (smallest in
  // January) — plus a shadow lab where a one-metre stick's shadow is
  // computed with the real solar formulas per season and time of
  // day, four season cards and a quick quiz. Opened from the
  // lab/explore folder.
  if (seasonsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SeasonsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setSeasonsOpen(false)} />
      </div>
    );
  }

  // Moon phases simulation (محاكاة أطوار القمر): the moon travels
  // its orbit around the Earth over one synodic month (29.53 days)
  // in a top-down scene — its sunward half always lit — while the
  // view-from-Earth panel draws the disc exactly as it appears,
  // with the real terminator geometry and illuminated fraction;
  // eight tappable phase cards, concept cards separating phases
  // from a lunar eclipse and tying the month to the Hijri
  // calendar, and a quick quiz. Opened from the lab/explore folder.
  if (moonPhasesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MoonPhasesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setMoonPhasesOpen(false)} />
      </div>
    );
  }

  // Market supply & demand simulation (محاكاة السوق والعرض والطلب):
  // the student runs a one-day shop — picks a product (apples,
  // bread, ice cream, T-shirts), sets its price and the quantity to
  // stock, and watches the real market laws answer live on the
  // supply/demand chart: demand falls as price rises, sales are the
  // smaller of stock and demand, unsold stock is a surplus that eats
  // profit and turned-away customers are a shortage of lost sales,
  // with the day's revenue / cost / profit accounts, day events that
  // shift the demand curve, textbook presets, a golden-market
  // challenge and a quick quiz. Opened from the lab/explore folder.
  if (marketOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MarketSimScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setMarketOpen(false)} />
      </div>
    );
  }

  // Measurement & tools lab (مختبر القياس والأدوات): five hands-on
  // measuring benches — a centimetre ruler with true-size objects
  // to measure, a protractor with a golden-angle challenge, a beam
  // balance balanced with gram weights, a thermometer with the
  // curriculum landmarks and set-the-scene challenges, and an
  // analogue clock to set and read — plus a units conversion board
  // and a quick quiz. Opened from the lab folder's hands-on labs
  // sub-folder. (First of the seven newly chosen features,
  // 2026-12-03; the other six land one by one in later edits.)
  if (measureOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <MeasureLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setMeasureOpen(false)} />
      </div>
    );
  }

  // Journey inside the living cell (رحلة داخل الخلية الحية): the
  // student steps inside a drawn animal or plant cell and taps
  // each organelle in place to learn its job — with a guided tour,
  // a discovery counter across both cells, a label challenge on
  // the drawing itself and a quick quiz. Opened from the lab
  // folder's nature & earth simulations sub-folder. (Second of
  // the seven newly chosen features, 2026-12-03; the other five
  // land one by one in later edits. Queue #11 completion,
  // 2026-12-06: a protein journey tab — one protein travelling
  // nucleus → ribosome → ER → Golgi → membrane on the drawing —
  // and the final quiz paying real points, kind "celljourney".)
  if (cellOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CellJourneyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setCellOpen(false)} />
      </div>
    );
  }

  // Journey inside the computer (رحلة داخل الكمبيوتر): the student
  // steps inside a drawn computer case and taps each part on the
  // motherboard (power supply, processor, RAM, storage, graphics
  // card, motherboard, cooling fan, ports) to learn its job — with
  // a guided tour, an animated data journey that follows one photo
  // from the power button to the screen, a discovery counter for
  // the 8 parts, a label challenge on the drawing itself and a
  // quick quiz. Opened from the lab folder's new technology &
  // computers sub-folder. (First of the seven newly chosen
  // features, 2026-12-05; the other six land one by one in later
  // edits.)
  if (computerOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ComputerJourneyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setComputerOpen(false)} />
      </div>
    );
  }

  // Heart & pulse simulation (محاكاة القلب والنبض): a living heart
  // that really beats at the chosen rate with a live ECG trace
  // (true P-QRS-T waveform, speed follows the BPM), a full vitals
  // board (rate, SpO2 oxygen, breathing, cardiac output, pressure)
  // driven by six effort levels (sleep → maximum effort) plus a
  // free effort slider, a tappable heart cross-section (8 parts),
  // an animated blood journey through both circuits, and a quick
  // quiz. Opened from the lab folder's nature & earth simulations
  // sub-folder. (Second of the seven newly chosen features,
  // 2026-12-05; the other five land one by one in later edits.)
  if (heartPulseOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <HeartPulseScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setHeartPulseOpen(false)} />
      </div>
    );
  }

  // Engineering city builder (بناء مدينة هندسية): the student
  // engineers a city on a 6×5 plot grid (20 m × 20 m plots) with a
  // 150,000 budget — houses, apartments, school, hospital, park,
  // market, solar plant, wind turbine, water station and factory,
  // each with a real cost and electricity/water/population/
  // happiness figures, a live budget/power/water/population/
  // happiness dashboard, the road-connectivity rule (a building
  // only counts when a road touches it; the main road is free),
  // three missions (village → town → smart city), applied maths
  // challenges (area, perimeter, budget, power balance, road
  // lengths), six engineering concept cards and a quick quiz.
  // Opened from the lab folder's new engineering & city building
  // sub-folder. (Third of the seven newly chosen features,
  // 2026-12-05; the other four land one by one in later edits.)
  if (engineeringCityOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EngineeringCityScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setEngineeringCityOpen(false)} />
      </div>
    );
  }

  // Robot lab (مختبر الروبوت المتحرك): the student programs a
  // robot with simple command blocks (forward, turn left, turn
  // right, and loop blocks that repeat a group of commands) and
  // watches it execute the program step by step through drawn
  // mazes — collecting stars, bumping into walls at the faulty
  // step (debugging taught by doing), and earning up to 3 stars
  // per level (arrive / collect every star / finish within the
  // most efficient block count) across 6 graduated levels from a
  // straight walk to a big serpentine maze, plus six programming
  // concept cards (algorithm, sequence, turning, loops, walls,
  // debugging) and a quick quiz. Opened from the lab folder's
  // technology & computers sub-folder, beside the computer
  // journey. (Fourth of the seven newly chosen features,
  // 2026-12-05; the other three land one by one in later edits.)
  if (robotLabOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RobotLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setRobotLabOpen(false)} />
      </div>
    );
  }

  // Flight simulation (محاكاة الطيران): the student pilots a
  // drawn plane with throttle, nose angle, three flap stages and
  // a landing-gear switch driving an honest simplified flight
  // model — lift grows with the square of the speed, climbing
  // bleeds speed, too slow in the air stalls the wing — through
  // takeoff, a 500 m climb, a fast 200 km/h cruise above 800 m
  // and a safe landing (four live-checked missions; belly, hard
  // and overshoot landings end the flight with the real reason),
  // plus a why-planes-fly learn tab (the four forces, the curved
  // wing and Bernoulli, flaps & gear, angle of attack and the
  // stall, with a speed→lift try-it) and a quick quiz. Opened
  // from the lab folder's seasons, moon & market simulations
  // sub-folder, whose title now names flight too. (Fifth of the
  // seven newly chosen features, 2026-12-05; the other two land
  // one by one in later edits.)
  if (flightOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <FlightSimScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setFlightOpen(false)} />
      </div>
    );
  }

  // Chemistry kitchen (مطبخ الكيمياء): safe food experiments —
  // the student ferments dough with living yeast (water
  // temperature, sugar and time drive an honest activity model:
  // cold slows it, warmth around body temperature peaks it, too
  // hot kills it), dissolves sugar in 100 ml of water against
  // the real temperature-dependent solubility limit (stirring
  // and crystal size change only the speed, never the limit —
  // past it the solution is saturated), and makes a red-cabbage
  // indicator that reads acidity by colour (pink in acids,
  // purple neutral, blue/green in alkalis) with a pH scale and
  // a mystery-liquid identification challenge — plus six
  // food-science concept cards (fermentation, enzymes &
  // temperature, dissolving, saturation, indicators, kitchen
  // safety) and a quick quiz. Opened from the lab folder's
  // hands-on labs & experiments sub-folder, beside the virtual
  // chemistry lab. (Sixth of the seven newly chosen features,
  // 2026-12-05; the last one lands in a later edit.)
  if (kitchenChemOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <KitchenChemistryScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setKitchenChemOpen(false)} />
      </div>
    );
  }

  // Deep space adventure (مغامرة الفضاء العميق): a mission
  // aboard a space station in four stations — a gravity & weight
  // lab (mass constant, weight = m×g on the Moon, Mars, Earth and
  // Jupiter, felt weight zero aboard the falling station, and a
  // jump whose height grows as gravity shrinks, with a 2.5 m
  // off-Earth jump challenge), orbit tuning with the real
  // circular-orbit formulas (v = √(GM/r), T = 2πr/v: the 400 km
  // station orbit really is ~93 minutes at 7.67 km/s and the
  // 35,786 km geostationary orbit a full day — the challenge),
  // a 30-day oxygen & life-support balance (0.84 kg per astronaut
  // per day against the electrolysis generator the student sizes,
  // a 120 kg tank that must never empty), and a rescue-craft
  // docking flown by the student's own thrust (distance closes by
  // the relative speed, fuel is finite, contact above 1 m/s is a
  // collision) — plus six space-science concept cards (mass vs
  // weight, orbits as endless falling, weightlessness, breathing
  // in space, docking, the ISS in numbers) and a quick quiz.
  // Opened from the lab folder's seasons, moon, flight & market
  // simulations sub-folder, whose title now names space too.
  // (Seventh of the seven newly chosen features, 2026-12-05 —
  // the set is complete with this one.)
  if (spaceOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SpaceAdventureScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setSpaceOpen(false)} />
      </div>
    );
  }

  // Treasure map & coordinates (خريطة الكنز والإحداثيات): the
  // student hunts a buried treasure on a drawn desert-island map
  // and learns real navigation by using it — a tappable compass
  // rose with the eight directions and their true degrees, an
  // 8×8 letter/number coordinate grid read column-first with the
  // rows counted from the bottom, a free walk with a live
  // coordinate readout, and two hunts (follow written direction
  // steps with the pad / tap the cell a coordinate clue names,
  // with compass-direction hints on a miss), plus a quick quiz.
  // Opened from the lab folder's explore, trips & history
  // sub-folder. (Third of the seven newly chosen features,
  // 2026-12-03; the other four land one by one in later edits.)
  if (treasureOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <TreasureMapScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setTreasureOpen(false)} />
      </div>
    );
  }

  // Nile journey (رحلة في نهر النيل): the student sails a drawn
  // felucca down a drawn map of the whole river from source to
  // mouth — Lake Victoria and the White Nile's birth, Lake Albert
  // and Murchison Falls, the Sudd swamps at Juba, Khartoum where
  // the Blue Nile joins from Lake Tana, the Atbara (the river's
  // last tributary), the Nubian bend and the rescued Abu Simbel
  // temples, then into Egypt at the High Dam and Lake Nasser,
  // Aswan's first cataract, Luxor the pharaohs' capital, Cairo
  // and the two Delta branches to the Mediterranean — ten
  // stations, each with its story, one true fact, its river
  // distance from the source and a quick question, plus six
  // learn cards (the two Niles, the 11 basin countries, the
  // flood and the High Dam, the Delta, «Egypt is the gift of the
  // Nile», the Nile in numbers) and a quick quiz. Opened from
  // the lab folder's explore, trips & history sub-folder.
  // (First of the seven newly chosen features, 2026-12-05; the
  // other six land one by one in later edits.)
  if (nileOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <NileJourneyScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setNileOpen(false)} />
      </div>
    );
  }

  // Pharaohs virtual museum (متحف الفراعنة الافتراضي): the
  // student walks three halls — the Kings' Hall (Khufu, Khafre
  // and the Sphinx, Hatshepsut, Thutmose III, Ramses II,
  // Tutankhamun), the Temples' Hall (Karnak, Luxor, Abu Simbel,
  // Philae, Edfu, Deir el-Bahari) and the Treasures' Hall (the
  // golden mask, the Rosetta Stone, Khufu's solar ship, the
  // Narmer Palette, Nefertiti, the Seated Scribe) — eighteen
  // exhibits, each with its full story, one true fact and one
  // quick question with an explained answer, plus a 6-question
  // museum quiz; viewed exhibits and the best quiz score persist
  // device-locally. Opened from the lab folder's explore, trips
  // & history sub-folder. (Second of the seven newly chosen
  // features, 2026-12-05; the other five land one by one in
  // later edits.)
  if (museumOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PharaohsMuseumScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setMuseumOpen(false)} />
      </div>
    );
  }

  // Advanced weather simulation (محاكاة الطقس المتقدمة): the
  // student runs a complete weather station — temperature, wind,
  // rain, humidity, cloud cover and pressure sliders drive one
  // animated sky scene and the full instrument readouts
  // (feels-like, Beaufort force, pressure state), the station
  // names the resulting condition by a forecaster's logic, six
  // real Egyptian preset days load (Cairo summer noon, a khamsin
  // dust wind, an Alexandria winter storm, Delta fog, a Giza
  // spring day, snow over Saint Catherine), a pressure-front
  // station sweeps a cold or warm front across the map over the
  // student's city (warm sector, squall line, the temperature
  // drop behind it), a forecast challenge shows only a hidden
  // day's instruments and asks for its weather, six expert
  // challenges and six learn cards lead to the «خبير الطقس»
  // badge, the five instruments are explained, and an 8-question
  // final quiz paying real points (kind "weathersim") closes the
  // screen. Opened from the lab folder's nature & earth
  // simulations sub-folder. (The station landed 2026-12-03 as the
  // fourth of that week's seven features; the advanced upgrade —
  // fronts, challenges, cards, badge and real points — is queue
  // #12 of 14, 2026-12-06.)
  if (weatherOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <WeatherStationScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setWeatherOpen(false)} />
      </div>
    );
  }

  // Logic puzzles & patterns (ألغاز المنطق والأنماط): the student
  // plays detective on sequences — three graduated levels of
  // eight puzzles each, mixing number sequences (constant steps,
  // doubling, squares, cubes, primes, factorials, Fibonacci,
  // interleaved pairs, shrinking differences, alternating
  // operations) with drawn shape patterns (alternating kinds,
  // cycles of three, colour turns, growing counts and sizes, and
  // a two-rule shape+colour pattern). Every puzzle has four
  // options, a hint naming the rule family, and the full rule
  // explained after answering; points grow with the level and a
  // correct streak pays a bonus, the best session score is kept
  // on the device, and a six-family pattern guide at the bottom
  // teaches the method. Opened from the competitions folder's
  // quick challenges & mind games sub-folder. (Fifth of the seven
  // newly chosen features, 2026-12-03; the remaining two land
  // one by one in later edits.)
  if (logicPuzzlesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LogicPuzzlesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setLogicPuzzlesOpen(false)} />
      </div>
    );
  }

  // Interactive story workshop (ورشة قصة تفاعلية): the student
  // steers three built-in branching adventures — every scene ends
  // with a real choice, the choices lead down different paths to
  // three different endings per story, and every scene teaches two
  // new English vocabulary words in context (tap the word's card
  // for its Arabic meaning, English meaning and an example; the
  // word is saved as learned). An ending shows the path taken,
  // that ending's moral and the run's words, and a vocabulary
  // quiz over the learned words closes the loop; discovered
  // endings, learned words and the best score stay on the device.
  // Opened from the study folder's knowledge & skills banks
  // sub-folder, beside the curriculum stories. (Sixth of the
  // seven newly chosen features, 2026-12-03; the last one lands
  // in a later edit.)
  if (storyWorkshopOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <StoryWorkshopScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setStoryWorkshopOpen(false)} />
      </div>
    );
  }

  // Colour mixing lab (مختبر خلط الألوان): the student mixes the
  // three paint primaries (red, yellow, blue) drop by drop — with
  // white and black beside them — and watches the new colour being
  // computed and named live, logs every newly discovered colour
  // family, climbs a seven-step shades & tints ladder for one base
  // colour (black shades, pure colour, white tints) with free
  // white/black sliders, mixes LIGHT in the other primary system
  // (red + green + blue lamps adding up to white), reproduces
  // target colours in a challenge checked by real colour distance,
  // and closes with a quick quiz. Opened from the lab folder's
  // hands-on labs & experiments sub-folder, beside the chemistry
  // lab. (Seventh and last of the seven newly chosen features,
  // 2026-12-03.)
  if (colorMixOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ColorMixLabScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setColorMixOpen(false)} />
      </div>
    );
  }

  // Speed-reading training (تدريب القراءة السريعة): the student
  // reads a real curriculum-style passage either against a stopwatch
  // (full text on screen) or in flash mode (words streaming one at a
  // time at a chosen 150–600 wpm), then answers 4 comprehension
  // questions; the result is the real words-per-minute, the
  // comprehension percentage and the effective speed (WPM ×
  // comprehension), with points paid server-side per correct answer
  // and the per-passage best kept on the device. Opened from the
  // study folder's knowledge & skills banks sub-folder.
  if (speedReadOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SpeedReadingScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setSpeedReadOpen(false)} />
      </div>
    );
  }

  // Arabic sign language (تعلم لغة الإشارة العربية): the unified
  // Arabic manual alphabet (28 letters) with a hand-pose
  // illustration and a step-by-step hand description per letter,
  // the numbers 0–10 as finger counting, 16 everyday words broken
  // into hand place / movement / numbered steps, and a 10-round
  // interactive training that shows a hand shape and asks the
  // student to name it — with a streak, a score and a device best.
  // Opened from the study folder's knowledge & skills banks
  // sub-folder, beside speed-reading training.
  if (signLangOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SignLanguageScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setSignLangOpen(false)} />
      </div>
    );
  }

  // English sentence builder (بناء جمل إنجليزية): the student taps
  // shuffled English word chips into the correct order for a given
  // Arabic meaning — every word is spoken as it is placed, a check
  // marks each word sitting in its right place, and a solved sentence
  // is spoken in full with its grammar rule and its parts (subject /
  // verb / object) explained. Three packs: present simple, past &
  // future, questions & negatives. Opened from the homework & writing
  // folder, beside the Arabic i'rab helper.
  if (sentenceBuilderOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SentenceBuilderScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setSentenceBuilderOpen(false)} />
      </div>
    );
  }

  // Guess the country (لعبة تخمين الدولة): ten countries, each with
  // one clue — its flag, its capital, or its place on the world map
  // (continent, region, neighbours and coasts) — against a 20-second
  // clock per round, with speed and streak bonuses, a real fact
  // after every round and the best score per mode on the device.
  // Opened from the competitions & challenges folder.
  if (countryGuessOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CountryGuessScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setCountryGuessOpen(false)} />
      </div>
    );
  }

  // Arabic word builder (لعبة بناء الكلمات العربية): the student
  // gets one set of 7–8 letter tiles and a countdown (90–150s) and
  // builds as many real Arabic words as possible by tapping tiles —
  // each tile once per word — checked against the set's own
  // hand-built, machine-verified dictionary (231 words across 5
  // sets). Points grow with word length, a hint reveals a missing
  // word's first and last letters for 5 points, and the review lists
  // every found and missed word with its meaning; finished rounds
  // pay account points server-side (recordChallengeResult,
  // kind "wordbuild"). Opened from the competitions & challenges
  // folder, beside the crossword and Guess the Country.
  if (wordBuildOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <WordBuilderScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setWordBuildOpen(false)} />
      </div>
    );
  }

  // Educational chess puzzles (ألغاز شطرنج تعليمية): seventeen
  // composed positions in three graduated levels — mate in one
  // (back rank, Arabian, smothered, kiss of death, promotion, corner
  // knight, epaulette, corridor, Boden's), mate in two with a forcing
  // key, and mate in two with a sacrifice or a forcing rook check
  // (Philidor's legacy, Pillsbury, epaulette sacrifice, Lolli's pawn
  // finish). The student plays White on a real board driven by the
  // platform's own chess engine; grading is by the engine (any real
  // mating move / any true key counts — every position was
  // machine-verified at build time), wrong moves are rejected with
  // feedback, hints escalate from text to a highlighted piece, the
  // solution can be played back move by move, and an unassisted
  // solve pays 5 account points once per puzzle per day
  // (recordChallengeResult, kind "chesspuzzle"). Opened from the
  // competitions & challenges folder, beside the crossword and the
  // word builder.
  if (chessPuzzlesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ChessPuzzlesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setChessPuzzlesOpen(false)} />
      </div>
    );
  }

  // Atlas of Egypt's animals & plants (أطلس حيوانات ونباتات مصر):
  // nineteen real species across Egypt's five habitats — deserts,
  // Nile Valley & Delta, Red Sea, Mediterranean coast and oases —
  // each with its scientific name, story, conservation status, one
  // true fact and a quick question, an explorer's log of the species
  // seen, and a mixed eight-question Atlas Challenge. Opened from
  // the lab/explore folder.
  if (atlasOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EgyptAtlasScreen lang={lang} theme={theme} onToggleTheme={toggleTheme}
          onClose={() => setAtlasOpen(false)} />
      </div>
    );
  }

  // Unified voice search: a picked lesson or subject lands on its exam
  // setup (topic preselected for a lesson), and a picked question opens
  // in the review view with its answer and explanation.
  if (voiceSearchOpen && user && token) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <VoiceSearchScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setVoiceSearchOpen(false)}
          onOpenLesson={(bankId, topic) => { setVoiceSearchOpen(false); goToSetup(bankId, topic); }}
          onOpenSubject={(bankId) => { setVoiceSearchOpen(false); goToSetup(bankId, null); }}
          onOpenQuestion={(hit: VoiceQuestionHit) => {
            const [g = ""] = hit.bankId.split("-");
            const subject = hit.bankId.slice(hit.bankId.indexOf("-") + 1);
            setVoiceSearchOpen(false);
            setReviewLocal({
              title: `${t(lang, "vsQuestionFound", { subject: subjectName(subject, lang) })} · ${gradeName(g, lang)}`,
              grade: g,
              items: [{ q: hit.q, options: hit.options, answer: hit.answer, why: hit.why, chosen: hit.answer }],
            });
          }} />
      </div>
    );
  }

  // English voice conversation with the robot (محادثة إنجليزية
  // صوتية مع الروبوت): the student holds a spoken English
  // conversation with the robot in an everyday scene (restaurant,
  // clothes shop, a new school friend, airport, doctor, asking for
  // directions) — the robot speaks its lines in the natural voice,
  // the student answers by voice or typing, and every answer is
  // scored on the scene's key words + a model reply, with a
  // pronunciation coach note. (Third of the seven newly chosen
  // features, 2026-12-05; the other four land one by one in later
  // edits.)
  if (enChatOpen && user && token) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <EnglishChatScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setEnChatOpen(false)} />
      </div>
    );
  }

  // Oral exam with the robot (امتحان شفوي مع الروبوت): the robot asks
  // bank questions aloud in the platform voice, the student answers
  // with their voice, and the platform grades and corrects each answer.
  if (oralExamOpen && user && token) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <OralExamScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setOralExamOpen(false)} />
      </div>
    );
  }

  // Smart notebook (دفتر ملاحظات ذكي): the student writes or
  // photographs their notes and the platform summarizes them and
  // turns them into a self-check quiz and review flashcards, saved
  // on their account.
  if (smartNotesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SmartNotesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setSmartNotesOpen(false)} />
      </div>
    );
  }

  // Memorisation recitation (تسميع الحفظ بالصوت): the student
  // recites a short surah — or their own pasted text — aloud from
  // memory, and the platform follows the words live and marks every
  // wrong or forgotten spot in the report.
  if (recitationOpen && user && token) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RecitationScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          onClose={() => setRecitationOpen(false)} />
      </div>
    );
  }

  // Lesson audio dialogue (تحويل الدرس لحوار صوتي): the lesson
  // becomes a fun spoken dialogue between Nour the teacher and Omar
  // the curious student, voiced by the platform voice, saved on the
  // student's account.
  if (dialogueOpen && user && token) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <LessonDialogueScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setDialogueOpen(false)} />
      </div>
    );
  }

  if (achievementOpen && user) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AchievementProfileScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          user={user} rank={myRank} onClose={() => setAchievementOpen(false)} />
      </div>
    );
  }

  if (reportOpen && user) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <ProgressReportScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token}
          user={user} rank={myRank} onClose={() => setReportOpen(false)} />
      </div>
    );
  }

  if (communityOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <CommunityScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setCommunityOpen(false)} />
      </div>
    );
  }

  // Advanced features (ميزات متقدمة): the first ten (2026-12-28)
  // plus twenty more in two waves (2026-12-29, owner: «كله والمزيد»
  // twice) — each placed in its natural taxonomy sub-folder and
  // opened by card id; closing returns to wherever it was opened
  // from (advanced hub, sections, search or home).
  if (legendaryOpen) {
    const lp = {
      lang, theme, onToggleTheme: toggleTheme, token,
      grade: user?.grade ?? null, userName: user?.name ?? "",
      onClose: () => setLegendaryOpen(null),
    };
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <Suspense fallback={(
          <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm font-bold text-dim">{lang === "ar" ? "جاري فتح الميزة…" : "Opening the feature…"}</p>
          </main>
        )}>
        {legendaryOpen === "voice-tutor" && <VoiceTutorScreen {...lp} />}
        {legendaryOpen === "exam-hall" && <ExamHallScreen {...lp} />}
        {legendaryOpen === "digital-twin" && <DigitalTwinScreen {...lp} />}
        {legendaryOpen === "city-3d" && <City3DScreen {...lp} />}
        {legendaryOpen === "body-journey" && <BodyJourneyScreen {...lp} />}
        {legendaryOpen === "magic-camera" && <MagicCameraScreen {...lp} />}
        {legendaryOpen === "debate-ai" && <DebateScreen {...lp} />}
        {legendaryOpen === "exam-studio" && <ExamStudioScreen {...lp} />}
        {legendaryOpen === "audio-library" && <AudioLibraryScreen {...lp} />}
        {legendaryOpen === "sign-camera" && <SignCameraScreen {...lp} />}
        {legendaryOpen === "space-voyage" && <SpaceVoyageScreen {...lp} />}
        {legendaryOpen === "invention-lab" && <InventionLabScreen {...lp} />}
        {legendaryOpen === "egypt-ages" && <EgyptAgesScreen {...lp} />}
        {legendaryOpen === "lesson-film" && <LessonFilmScreen {...lp} />}
        {legendaryOpen === "voice-translate" && <VoiceTranslateScreen {...lp} />}
        {legendaryOpen === "fitness-cam" && <FitnessCamScreen {...lp} />}
        {legendaryOpen === "history-trial" && <HistoryTrialScreen {...lp} />}
        {legendaryOpen === "real-stock" && <RealStockScreen {...lp} />}
        {legendaryOpen === "deep-dive" && <DeepDiveScreen {...lp} />}
        {legendaryOpen === "universe-atlas" && <UniverseAtlasScreen {...lp} />}
        {legendaryOpen === "virtual-doctor" && <VirtualDoctorScreen {...lp} />}
        {legendaryOpen === "future-city" && <FutureCityScreen {...lp} />}
        {legendaryOpen === "science-detective" && <ScienceDetectiveScreen {...lp} />}
        {legendaryOpen === "orchestra-cam" && <OrchestraCamScreen {...lp} />}
        {legendaryOpen === "smart-farmer" && <SmartFarmerScreen {...lp} />}
        {legendaryOpen === "fighter-pilot" && <FighterPilotScreen {...lp} />}
        {legendaryOpen === "archaeo-dig" && <ArchaeodigScreen {...lp} />}
        {legendaryOpen === "theatre-director" && <TheatreDirectorScreen {...lp} />}
        {legendaryOpen === "entrepreneur" && <EntrepreneurScreen {...lp} />}
        {legendaryOpen === "nature-guardian" && <NatureGuardianScreen {...lp} />}
        {legendaryOpen === "live-teacher" && <LiveTeacherScreen {...lp} />}
        {legendaryOpen === "virtual-school" && <VirtualSchoolScreen {...lp} />}
        {legendaryOpen === "voice-exam" && <VoiceExamScreen {...lp} />}
        {legendaryOpen === "talking-book" && <TalkingBookScreen {...lp} />}
        {legendaryOpen === "time-travel" && <TimeTravelScreen {...lp} />}
        {legendaryOpen === "limitless-lab" && <LimitlessLabScreen {...lp} />}
        {legendaryOpen === "thanaweya-coach" && <ThanaweyaCoachScreen {...lp} />}
        {legendaryOpen === "global-debate" && <GlobalDebateScreen {...lp} />}
        {legendaryOpen === "draw-lesson" && <DrawLessonScreen {...lp} />}
        {legendaryOpen === "platform-hero" && <PlatformHeroScreen {...lp} />}
        </Suspense>
      </div>
    );
  }


  // Advanced features hub (ميزات متقدمة, reorganised 2026-12-29):
  // all advanced features in one place, sub-grouped by their
  // taxonomy section with real counts, its own search, and
  // favourites/recents first. Rendered above the sections hub so
  // closing a feature opened from here returns to this page.
  if (advancedOpen) {
    const advShown = advancedQuery
      ? searchFeatures(advancedQuery).filter((c) => c.kw.includes("ميزات متقدمة"))
      : advancedCards;
    const advIds = new Set(advancedCards.map((c) => c.id));
    const favAdvanced = favCards.filter((c) => advIds.has(c.id));
    const recentAdvanced = recentCards.filter((c) => advIds.has(c.id));
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
          <header className="flex items-center gap-2 py-3">
            <button type="button" onClick={() => {
              if (advancedQuery) setAdvancedQuery("");
              else setAdvancedOpen(false);
            }} aria-label={t(lang, "back")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
              <BackIcon className="h-5 w-5" />
            </button>
            <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
              <Sparkles className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              <span className="truncate">{lang === "ar" ? "ميزات متقدمة" : "Advanced Features"}</span>
              <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                {advancedCards.length} {lang === "ar" ? "ميزة" : "features"}
              </span>
            </h1>
            <ThemeToggleButton theme={theme} lang={lang} onToggle={toggleTheme} />
          </header>
          <section className="interior-hero world-hero mb-5 min-h-56">
            <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"50% 58%"}} />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/92 via-[#071331]/35 to-transparent" aria-hidden="true" />
            <span className="hero-orb" style={{ width: 120, height: 120, top: -50, insetInlineStart: -30, background: "rgba(255,214,120,.4)" }} aria-hidden="true" />
            {[20, 52, 82].map((x, i) => (
              <span key={x} className="hero-sparkle" style={{ width: 5, height: 5, top: `${16 + i * 30}%`, insetInlineStart: `${x}%`, animationDelay: `${i * 0.45}s` }} aria-hidden="true" />
            ))}
            <div className="relative flex items-center gap-3 p-5">
              <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg,#f3c95c,var(--gold))" }}>
                <Sparkles className="h-7 w-7" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-black leading-tight">{lang === "ar" ? "ميزات متقدمة" : "Advanced Features"}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/85">
                  {lang === "ar"
                    ? "أقوى ميزات المنصة مرتبة في مجموعات — كل واحدة فيها محطة تفاعلية و٦ بطاقات تعلّم و٦ تحديات واختبار بنقاط حقيقية وشارة، وكلها تشتغل عادي من غير مفتاح."
                    : "The platform's strongest features, grouped — each with an interactive station, 6 learn cards, 6 challenges, a real-points quiz and a badge, all working with no key."}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{advancedCards.length} {lang === "ar" ? "ميزة" : "features"}</span>
                  <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{lang === "ar" ? "من غير مفتاح" : "No key needed"}</span>
                  <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{lang === "ar" ? "نقاط وشارات حقيقية" : "Real points & badges"}</span>
                </div>
              </div>
            </div>
          </section>
          <div className="relative mb-5">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-dim" />
            <input type="text" inputMode="search" value={advancedQuery} onChange={(e) => setAdvancedQuery(e.target.value)}
              aria-label={lang === "ar" ? "ابحث في الميزات المتقدمة" : "Search advanced features"}
              placeholder={lang === "ar" ? "ابحث في الميزات المتقدمة… مريخ، بورصة، كاميرا" : "Search advanced features… Mars, stocks, camera"}
              className="w-full rounded-2xl border border-line bg-surface py-3 pe-11 ps-11 text-base text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />
            {advancedQuery && (
              <button type="button" onClick={() => setAdvancedQuery("")}
                aria-label={lang === "ar" ? "مسح البحث" : "Clear search"}
                className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-dim">
                <X className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
          {!advancedQuery && favAdvanced.length > 0 && (
            <section className="mb-5" aria-label={lang === "ar" ? "المفضلة" : "Favourites"}>
              <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
                <Star className="h-5 w-5" style={{ color: "var(--gold)" }} fill="currentColor" />
                {lang === "ar" ? "المفضلة" : "Favourites"}
              </h2>
              <div className="flex flex-col gap-2.5">{favAdvanced.slice(0, 4).map(featureRow)}</div>
            </section>
          )}
          {!advancedQuery && recentAdvanced.length > 0 && (
            <section className="mb-5" aria-label={lang === "ar" ? "آخر ما استخدمته" : "Recently used"}>
              <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
                <Clock className="h-5 w-5 text-accent" />
                {lang === "ar" ? "آخر ما استخدمته" : "Recently used"}
              </h2>
              <div className="flex flex-col gap-2.5">{recentAdvanced.slice(0, 4).map(featureRow)}</div>
            </section>
          )}
          {/* One section open at a time: eight tidy rows instead of
              a 30-row wall; search shows its matches directly. */}
          {advancedQuery ? (
            <div className="flex flex-col gap-2.5">{advShown.map(featureRow)}</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {featureGroups.map((g) => {
                const inGroup = advancedCards.filter((c) => c.group.id === g.id);
                if (inGroup.length === 0) return null;
                const open = advancedGroup === g.id;
                return (
                  <section key={g.id} aria-label={g.title}>
                    <button type="button" aria-expanded={open}
                      onClick={() => setAdvancedGroup(open ? null : g.id)}
                      className="lift-hover flex w-full items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={secStyle(g.tint)}>
                        <g.icon className="h-6 w-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-base font-bold leading-snug text-ink">{g.title}</span>
                        <span className="mt-0.5 block truncate text-xs leading-relaxed text-dim">
                          {inGroup.map((c) => c.title).join(" · ")}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" style={secStyle(g.tint)}>
                        {inGroup.length} {lang === "ar" ? "ميزات" : "features"}
                      </span>
                      <ChevronDown className={`h-5 w-5 shrink-0 text-dim transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open && (
                      <div className="screen-in mt-2.5 flex flex-col gap-2.5 ps-2">
                        {inGroup.map(featureRow)}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
          {advShown.length === 0 && (
            <p className="rounded-3xl border border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
              {lang === "ar"
                ? `مفيش ميزة متقدمة مطابقة لـ«${advancedQuery}» — جرّب: مريخ، بورصة، كاميرا، طبيب، مسرح.`
                : `No advanced feature matches “${advancedQuery}” — try Mars, stocks, camera, doctor, theatre.`}
            </p>
          )}
        </main>
      </div>
    );
  }

  // Sections hub (أقسام المنصة): eight balanced sections, each split
  // into small sub-folders — no page lists more than 8 choices, and
  // the search box sits at the top of every level. Sub-screens opened
  // from here keep featuresOpen set, so closing one returns to this
  // page; back steps back one level at a time (search → sub-folder →
  // section → sections → home). Tournament / season / quests /
  // announcements render after this block, so their cards close the
  // hub first (the same pattern the notifications screen uses).
  if (featuresOpen) {
    const activeGroup = featureGroups.find((g) => g.id === featureFolder) ?? null;
    const activeSubfolder = activeGroup?.subfolders.find((s) => s.id === featureSubfolder) ?? null;
    const headerEntry = activeSubfolder ?? activeGroup;
    const folderRow = (
      entry: { id: string; icon: typeof Bot; title: string; desc: string; tint?: string },
      count: number,
      onOpen: () => void,
    ) => (
      <button key={entry.id} type="button" onClick={onOpen}
        className="level-node card-premium pressable relative flex min-h-24 items-center gap-3 overflow-hidden rounded-[2rem] border border-line p-4 text-start"
        style={{ background: `linear-gradient(120deg, var(--sec-${entry.tint ?? activeGroup?.tint ?? "study"}-bg, var(--accent-soft)), var(--surface) 55%)` }}>
        <entry.icon aria-hidden="true" className="tile-watermark h-20 w-20" style={{ color: `var(--sec-${entry.tint ?? activeGroup?.tint ?? "study"}-fg, var(--accent))` }} />
        <span className="island-orb icon-medallion relative shrink-0 rounded-full border-2 border-white" style={{ height: 60, width: 60, background: `linear-gradient(145deg, var(--sec-${entry.tint ?? activeGroup?.tint ?? "study"}-fg, var(--accent)), #071331)` }}>
          <entry.icon className="h-6.5 w-6.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="relative block font-display text-base font-black leading-snug text-ink">{entry.title}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-dim">{entry.desc}</span>
        </span>
        <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold"
          style={secStyle(entry.tint ?? activeGroup?.tint ?? "study")}>
          {count} {lang === "ar" ? "أدوات" : "tools"}
        </span>
        <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
      </button>
    );
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main key={activeSubfolder?.id ?? activeGroup?.id ?? "sections"} className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
          <header className="flex items-center gap-2 py-3">
            <button type="button" onClick={() => {
              if (featureQuery) setFeatureQuery("");
              else if (activeSubfolder) setFeatureSubfolder(null);
              else if (activeGroup) setFeatureFolder(null);
              else setFeaturesOpen(false);
            }} aria-label={t(lang, "back")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
              <BackIcon className="h-5 w-5" />
            </button>
            <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
              {headerEntry ? (
                <>
                  <headerEntry.icon className="h-5 w-5 shrink-0 text-accent" />
                  <span className="truncate">{headerEntry.title}</span>
                </>
              ) : (
                <>
                  <LayoutGrid className="h-5 w-5 shrink-0 text-accent" />
                  <span className="truncate">{lang === "ar" ? "أقسام المنصة" : "Platform Sections"}</span>
                </>
              )}
            </h1>
            <ThemeToggleButton theme={theme} lang={lang} onToggle={toggleTheme} />
          </header>
          <div className="mb-4">{featureSearchBox}</div>
          {featureQuery ? (
            <>
              <p className="mb-3 text-sm font-bold text-dim">
                {lang === "ar" ? `نتائج البحث (${featureResults.length})` : `Search results (${featureResults.length})`}
              </p>
              {featureResultsList}
            </>
          ) : (
            <>
              {activeGroup && (
                <p className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-bold text-dim" aria-label={lang === "ar" ? "مسار التنقل" : "Navigation path"}>
                  <button type="button" onClick={() => { setFeatureFolder(null); setFeatureSubfolder(null); }} className="min-h-0">
                    {lang === "ar" ? "أقسام المنصة" : "Sections"}
                  </button>
                  <FwdIcon className="h-3.5 w-3.5 shrink-0" />
                  {activeSubfolder ? (
                    <>
                      <button type="button" onClick={() => setFeatureSubfolder(null)} className="min-h-0">{activeGroup.title}</button>
                      <FwdIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-accent">{activeSubfolder.title}</span>
                    </>
                  ) : (
                    <span className="text-accent">{activeGroup.title}</span>
                  )}
                </p>
              )}
              {activeGroup && (
                <section className="world-hero relative mb-4 min-h-44 overflow-hidden rounded-[2.2rem] border border-white/40 p-5 text-white">
                  <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"50% 45%"}} />
                  <span className="absolute inset-0" style={{background:`linear-gradient(115deg,color-mix(in srgb,var(--sec-${activeGroup.tint}-fg) 84%,#071331),rgba(7,19,49,.25) 70%)`}} aria-hidden="true" />
                  <activeGroup.icon aria-hidden="true" className="tile-watermark h-24 w-24" style={{ color: `var(--sec-${activeGroup.tint}-fg, var(--accent))` }} />
                  <div className="relative flex items-center gap-3">
                    <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: `linear-gradient(135deg, var(--sec-${activeGroup.tint}-fg, var(--accent)), color-mix(in srgb, var(--sec-${activeGroup.tint}-fg, var(--accent)) 55%, var(--gold)))` }}>
                      <activeGroup.icon className="h-7 w-7" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-2xl font-black leading-snug">{(activeSubfolder ?? activeGroup).title}</p>
                      <p className="mt-1 text-sm font-bold leading-relaxed text-white/88">{(activeSubfolder ?? activeGroup).desc}</p>
                    </div>
                    <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-black" style={secStyle(activeGroup.tint)}>
                      {activeSubfolder ? activeSubfolder.cards.length : groupToolCount(activeGroup)} {lang === "ar" ? "أدوات" : "tools"}
                    </span>
                  </div>
                </section>
              )}
              {activeSubfolder ? (
                featureCardGrid(activeSubfolder.cards, activeGroup?.tint ?? "study")
              ) : activeGroup ? (
                <div className="flex flex-col gap-2.5">
                  {activeGroup.subfolders.map((s) => folderRow(s, s.cards.length, () => setFeatureSubfolder(s.id)))}
                </div>
              ) : (
                <>
                  <section className="interior-hero world-hero mb-5 min-h-64">
                    <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/94 via-[#071331]/32 to-transparent" aria-hidden="true" />
                    <span className="hero-orb" style={{ width: 120, height: 120, top: -50, insetInlineEnd: -30, background: "rgba(255,214,120,.35)" }} aria-hidden="true" />
                    {[14, 42, 72].map((x, i) => (
                      <span key={x} className="hero-sparkle" style={{ width: 5, height: 5, top: `${18 + i * 28}%`, insetInlineStart: `${x}%`, animationDelay: `${i * 0.5}s` }} aria-hidden="true" />
                    ))}
                    <div className="relative flex items-center gap-3 p-5">
                      <img src={robotWaveImg} alt="" className="anim-mascot h-24 w-auto shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-2xl font-black leading-tight">{lang === "ar" ? "كل أدواتك في مكان واحد" : "Every tool in one place"}</p>
                        <p className="mt-1 text-sm leading-relaxed text-white/85">{lang === "ar" ? "اختار قسم أو ابحث فوق وتوصل لأي ميزة على طول." : "Pick a section or search above to land on any feature at once."}</p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{allFeatureCards.length} {lang === "ar" ? "أداة" : "tools"}</span>
                          <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{featureGroups.length} {lang === "ar" ? "أقسام" : "sections"}</span>
                          <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{advancedCards.length} {lang === "ar" ? "ميزة متقدمة" : "advanced"}</span>
                        </div>
                      </div>
                    </div>
                  </section>
                  {favCards.length > 0 && (
                    <section className="mb-5" aria-label={lang === "ar" ? "المفضلة" : "Favourites"}>
                      <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
                        <Star className="h-5 w-5" style={{ color: "var(--gold)" }} fill="currentColor" />
                        {lang === "ar" ? "المفضلة" : "Favourites"}
                      </h2>
                      <div className="flex flex-col gap-2.5">{favCards.map(featureRow)}</div>
                    </section>
                  )}
                  {recentCards.length > 0 && (
                    <section className="mb-5" aria-label={lang === "ar" ? "آخر ما استخدمته" : "Recently used"}>
                      <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
                        <Clock className="h-5 w-5 text-accent" />
                        {lang === "ar" ? "آخر ما استخدمته" : "Recently used"}
                      </h2>
                      <div className="flex flex-col gap-2.5">{recentCards.slice(0, 4).map(featureRow)}</div>
                    </section>
                  )}
                  <button type="button" onClick={() => { setAdvancedQuery(""); setAdvancedOpen(true); }}
                    className="card-premium pressable relative mb-2.5 flex w-full items-center gap-3 overflow-hidden rounded-3xl border p-4 text-start"
                    style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                    <span className="icon-medallion h-12 w-12 shrink-0" style={{ background: "linear-gradient(135deg,#f3c95c,var(--gold))" }}>
                      <Sparkles className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-base font-bold leading-snug text-ink">
                        {lang === "ar" ? "ميزات متقدمة" : "Advanced Features"}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-dim">
                        {lang === "ar"
                          ? "أقوى ميزات المنصة مرتبة في مجموعات، وكل واحدة موجودة كمان في قسمها الطبيعي تحت"
                          : "The platform's strongest features, grouped — each also lives in its natural section below"}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-bold" style={{ color: "var(--gold)" }}>
                      {advancedCards.length} {lang === "ar" ? "ميزة" : "features"}
                    </span>
                    <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
                  </button>
                  <div className="flex flex-col gap-2.5">
                    {featureGroups.map((g) => folderRow(g, groupToolCount(g), () => { setFeatureFolder(g.id); setFeatureSubfolder(null); }))}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>
    );
  }

  if (reviewLocal) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
          <header className="flex items-center gap-2 py-3">
            <button type="button" onClick={() => setReviewLocal(null)} aria-label={t(lang, "back")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
              <BackIcon className="h-5 w-5" />
            </button>
            <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">{reviewLocal.title}</h1>
            <ThemeToggleButton theme={theme} lang={lang} onToggle={toggleTheme} />
          </header>
          <ReviewList items={reviewLocal.items} grade={reviewLocal.grade} lang={lang}
            onAskAssistant={(item) => askAssistantAbout(item)} />
        </main>
      </div>
    );
  }

  if (reviewAttemptId !== null) {
    const att = attemptQ.data?.attempt;
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
          <header className="flex items-center gap-2 py-3">
            <button type="button" onClick={() => setReviewAttemptId(null)} aria-label={t(lang, "back")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
              <BackIcon className="h-5 w-5" />
            </button>
            <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">{t(lang, "reviewTitle")}</h1>
            <ThemeToggleButton theme={theme} lang={lang} onToggle={toggleTheme} />
          </header>
          {attemptQ.isPending && <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {attemptQ.error && <p className="py-10 text-center" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>}
          {att && (
            <>
              <p className="mb-4 text-sm text-dim">
                {subjectName(att.subject, lang)} · {gradeName(att.grade, lang)} · {att.topic ?? t(lang, "scopeComprehensive")} · {att.correct}/{att.total} ({Math.round(att.scorePct)}%)
              </p>
              <ReviewList items={att.detail} grade={att.grade} lang={lang}
                onAskAssistant={(item) => askAssistantAbout(item, subjectName(att.subject, lang))} />
            </>
          )}
        </main>
      </div>
    );
  }

  if (result) {
    const pct = Math.round((result.correct / result.detail.length) * 100);
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <main className="celebration screen-in mx-auto flex w-full max-w-3xl flex-col items-center px-4 pb-10 pt-safe">
          <div className="flex w-full items-center justify-end py-3">
            <ThemeToggleButton theme={theme} lang={lang} onToggle={toggleTheme} />
          </div>
          <div className="icon-medallion anim-mascot mt-8 h-28 w-28 border-4 border-white shadow-2xl" style={{ background: "linear-gradient(135deg,#f3c95c,var(--gold))", borderRadius: "9999px" }}>
            <Trophy className="h-14 w-14" />
          </div>
          <h1 className="mt-4 font-display text-4xl font-black">
            {result.mode === "exam" ? t(lang, "resultTitle") : t(lang, "practiceResultTitle")}
          </h1>
          <p className="mt-1 text-sm text-dim">{subjectName(result.subject, lang)} · {gradeName(result.grade, lang)}</p>
          <p className="mt-1.5 rounded-full bg-accentsoft px-3 py-1 text-xs font-bold text-accent">
            {result.topic ?? t(lang, "scopeComprehensive")}
          </p>
          {result.timedOut && (
            <p className="mt-2 rounded-full px-3 py-1 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "timeUp")}
            </p>
          )}
          {result.cheatCount > 0 && (
            <p className="mt-2 flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {t(lang, "cheatResultLine", { n: result.cheatCount })}
            </p>
          )}
          {resultSyncPending && (
            <p className="mt-2 max-w-md rounded-2xl px-3 py-2 text-center text-sm font-bold leading-6" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              {t(lang, "attemptSyncPending")}
            </p>
          )}
          <div className="mt-6">
            <ScoreRing pct={pct} size={150} />
          </div>
          <p className="mt-4 text-center font-display text-lg font-bold">{gradeMessage(pct, lang)}</p>
          <div className="mt-5 grid w-full grid-cols-3 gap-2.5">
            {[
              { label: lang === "ar" ? "إجابات صحيحة" : "Correct answers", value: `${result.correct}` },
              { label: lang === "ar" ? "إجمالي الأسئلة" : "Total questions", value: `${result.detail.length}` },
              { label: t(lang, "duration"), value: fmtDuration(result.durationSec, lang) },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-surface px-2 py-3 text-center shadow-sm">
                <p className="font-display text-lg font-bold text-ink">{s.value}</p>
                <p className="text-xs text-dim">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex w-full flex-col gap-2.5">
            <button type="button"
              onClick={() => setReviewLocal({
                title: `${subjectName(result.subject, lang)} · ${gradeName(result.grade, lang)}`,
                grade: result.grade, items: result.detail,
              })}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm">
              <ListChecks className="h-5 w-5" /> {t(lang, "reviewAnswers")}
            </button>
            <div className="flex gap-2.5">
              <button type="button"
                onClick={() => { setResult(null); setFlow({ step: "setup", stage: result.stage, grade: result.grade, subject: result.subject }); setTab("exams"); }}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                <RotateCcw className="h-5 w-5" /> {t(lang, "retake")}
              </button>
              <button type="button"
                onClick={() => { setResult(null); setFlow({ step: "stages" }); setTab("exams"); }}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                <Play className="h-5 w-5" /> {t(lang, "newExam")}
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (announcementsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AnnouncementsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setAnnouncementsOpen(false)} />
      </div>
    );
  }

  if (notificationsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <NotificationsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setNotificationsOpen(false)}
          onOpenQuests={() => { setNotificationsOpen(false); setQuestsOpen(true); }}
          onOpenTournament={() => { setNotificationsOpen(false); setTournamentPage("tournament"); setTournamentOpen(true); }}
          onOpenSocial={() => { setNotificationsOpen(false); setSocialOpen(true); }}
          onOpenSeason={() => { setNotificationsOpen(false); setTournamentPage("season"); setTournamentOpen(true); }}
          onOpenCertificates={() => { setNotificationsOpen(false); setTab("progress"); }}
          onOpenAnnouncements={() => { setNotificationsOpen(false); setAnnouncementsOpen(true); }} />
      </div>
    );
  }

  if (questsOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <QuestsScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setQuestsOpen(false)} />
      </div>
    );
  }

  if (tournamentOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <TournamentScreen key={tournamentPage} lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          initialPage={tournamentPage}
          onClose={() => setTournamentOpen(false)} />
      </div>
    );
  }

  if (socialOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <SocialScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setSocialOpen(false)}
          onOpenDuel={(duelId) => {
            setSocialOpen(false);
            setGamesLaunch({ duelId });
            setGamesOpen(true);
          }}
          onOpenBoardMatch={(matchId, game) => {
            setSocialOpen(false);
            setGamesLaunch({ matchId, matchGame: game });
            setGamesOpen(true);
          }}
          onOpenWordRace={(raceId) => {
            setSocialOpen(false);
            setGamesLaunch({ raceId });
            setGamesOpen(true);
          }} />
      </div>
    );
  }

  if (gamesOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <GamesScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          initialDuelId={gamesLaunch?.duelId}
          initialRaceId={gamesLaunch?.raceId}
          initialMatchId={gamesLaunch?.matchId}
          initialMatchGame={gamesLaunch?.matchGame}
          initialArcadeGame={gamesLaunch?.arcadeGame}
          onOpenSocial={() => { setGamesOpen(false); setSocialOpen(true); }}
          onClose={() => { setGamesOpen(false); setGamesLaunch(null); }} />
      </div>
    );
  }

  if (placementOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <PlacementScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} token={token} user={user}
          onClose={() => setPlacementOpen(false)}
          onPractice={(bankId, topic) => {
            setPlacementOpen(false);
            goToSetup(bankId, topic);
          }} />
      </div>
    );
  }

  if (authOpen) {
    return (
      <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <AuthScreen lang={lang} theme={theme} onToggleTheme={toggleTheme} onDone={handleAuthDone} onClose={() => setAuthOpen(false)} />
      </div>
    );
  }

  // ================= tab screens =================
  const navItems: { id: Tab; icon: typeof Home; label: string }[] = [
    { id: "home", icon: Home, label: t(lang, "home") },
    { id: "exams", icon: ClipboardList, label: t(lang, "exams") },
    { id: "curricula", icon: BookOpen, label: t(lang, "curricula") },
    { id: "progress", icon: TrendingUp, label: t(lang, "progress") },
    { id: "settings", icon: SettingsIcon, label: t(lang, "settings") },
    ...(user?.role === "admin"
      ? [{ id: "admin" as Tab, icon: ShieldCheck, label: t(lang, "admin") }]
      : []),
  ];

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-dvh bg-bg font-sans text-ink">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-safe">
        <header className="sticky top-2 z-30 mb-3 rounded-[1.8rem] border border-white/35 bg-[rgba(7,19,49,.78)] px-3 py-2.5 text-white shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2.5">
          <ThemeToggleButton theme={theme} lang={lang} onToggle={toggleTheme} />
          {/* Platform branding (owner's layout, 2026-12-02): the
              tagline text that used to sit squeezed in this top row
              is removed; the platform image sits in the center of
              the row in its place, with the platform name directly
              under the image. */}
          <div className="flex min-w-0 shrink items-center gap-2">
            <img src={logoImg} alt={t(lang, "appName")} className="h-11 w-11 shrink-0 rounded-[28%] shadow-xl ring-2 ring-white/45" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-black leading-tight">{t(lang, "appName")}</span>
              <span className="hidden truncate text-[11px] font-black text-cyan-100/85 sm:block">{lang === "ar" ? "عالم التعلم والمغامرة" : "Learning adventure world"}</span>
            </span>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {user ? (
              <button type="button" onClick={() => setTab("settings")} aria-label={t(lang, "profile")}
                className="flex max-w-[9rem] shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface py-1 pe-2.5 ps-1 shadow-sm"
                style={profileStyleOf(user.profileStyle) ? { background: profileStyleOf(user.profileStyle)!.gradient, borderColor: "transparent" } : undefined}>
                <UserAvatar source={user} size={32} />
                <span className="max-w-16 truncate text-sm font-bold" style={profileStyleOf(user.profileStyle) ? { color: "#fff" } : undefined}>{user.name}</span>
                {user.role === "admin" && <AdminBadge lang={lang} />}
                {myRank && <RankBadge tier={myRank.tier} lang={lang} withLabel={false} />}
              </button>
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-sm font-bold text-white shadow-sm">
                <LogIn className="h-4 w-4" /> {t(lang, "signIn")}
              </button>
            )}
            {/* Header shortcut icons (owner's layout, 2026-12-02): a
                row under the account button in the spot the owner
                marked — gift = quests page, trophy = tournament page,
                people = friends & teams. DOM order is reversed so
                that in RTL the gift stays at the far end-side edge
                where the owner drew it, with the trophy beside it and
                the people icon beside them. */}
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setSocialOpen(true)} aria-label={t(lang, "socialTitle")}
                className="island-orb flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white shadow-lg transition active:scale-95" style={{background:"linear-gradient(145deg,#38bdf8,#1d4ed8)"}}>
                <Users className="h-5.5 w-5.5" />
              </button>
              <button type="button" onClick={() => { setTournamentPage("tournament"); setTournamentOpen(true); }} aria-label={t(lang, "socialTabTournament")}
                className="island-orb flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white shadow-lg transition active:scale-95"
                style={{ background:"linear-gradient(145deg,#fbbf24,#b45309)" }}>
                <Trophy className="h-5.5 w-5.5" />
              </button>
              <button type="button" onClick={() => setQuestsOpen(true)} aria-label={t(lang, "questsTitle")}
                className="island-orb flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white shadow-lg transition active:scale-95"
                style={{ background:"linear-gradient(145deg,#fb7185,#be123c)" }}>
                <Gift className="h-5.5 w-5.5" />
              </button>
              {/* Notification bell (owner's placement, 2026-12-02): in
                  the same shortcuts row as the gift / trophy / friends
                  icons, with the unread count as a badge. Guests get
                  the sign-in prompt inside the center. */}
              <button type="button" onClick={() => (user ? setNotificationsOpen(true) : setAuthOpen(true))} aria-label={t(lang, "notifTitle")}
                className="island-orb relative flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white shadow-lg transition active:scale-95" style={{background:"linear-gradient(145deg,#a78bfa,#6d28d9)"}}>
                <Bell className="h-5.5 w-5.5" />
                {notifUnread > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-black text-white"
                    style={{ background: "var(--bad)" }}>
                    {nf.format(Math.min(notifUnread, 99))}
                  </span>
                )}
              </button>
              {/* Unified voice search (owner's pick, 2026-12-02): in the
                  same shortcuts row, so the student can say a lesson
                  name or a question from any tab and land on it at
                  once. Guests get the sign-in prompt first. */}
              <button type="button" onClick={() => (user ? setVoiceSearchOpen(true) : setAuthOpen(true))} aria-label={t(lang, "vsTitle")}
                className="island-orb flex h-10 w-10 items-center justify-center rounded-full border border-white/35 text-white shadow-lg transition active:scale-95" style={{background:"linear-gradient(145deg,#2fe0bd,#047857)"}}>
                <Mic className="h-5.5 w-5.5" />
              </button>
            </div>
          </div>
          </div>
        </header>
        {claimedMsg > 0 && (
          <p className="pop-in mt-2 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-bold"
            style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
            <span>{t(lang, "claimedNotice", { n: claimedMsg })}</span>
            <button type="button" onClick={() => setClaimedMsg(0)} aria-label={t(lang, "discard")}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface/60">
              <X className="h-4 w-4" />
            </button>
          </p>
        )}
        {tab === "home" && (
          <div className="screen-in" key="home">
            {/* WORLD home: immersive floating-islands map, glass HUD,
                today's journey nodes and the eight section islands. */}
            <section className="world-hero relative -mx-4 -mt-2 min-h-[42rem] overflow-hidden text-white sm:mx-0 sm:rounded-[2.6rem]">
              <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#040927]/97 via-[#071331]/30 to-[#071331]/10" aria-hidden="true" />
              <div className="relative flex min-h-[42rem] flex-col justify-end px-5 pb-6 pt-24">
                <span className="glass-chip mb-3 w-fit rounded-full px-3 py-1.5 text-xs font-black">
                  {lang === "ar" ? "خريطة رحلتك التعليمية" : "Your learning journey map"}
                </span>
                <h1 className="max-w-xl font-display text-[2.65rem] font-black leading-[1.12]" style={{textShadow:"0 5px 28px rgba(0,0,0,.65)"}}>
                  {name ? t(lang, "helloName", { name }) : t(lang, "hello")}
                </h1>
                <p className="mt-2 max-w-lg text-base font-bold leading-relaxed text-white/92">
                  {user?.grade ? `${gradeName(user.grade, lang)} · ` : ""}{lang === "ar" ? "اختار جزيرة، كمّل مهمة النهاردة، واجمع النجوم لحد ما توصل لقمة العالم." : "Choose an island, finish today's mission, and collect stars to the top of the world."}
                </p>

                <div className="world-glass mt-5 rounded-[1.8rem] p-4">
                  <div className="flex items-center gap-3">
                    <img src={robotWaveImg} alt="" className="anim-mascot h-20 w-auto shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-black">{lang === "ar" ? "لوحة قيادة البطل" : "Hero dashboard"}</p>
                      {gameStats && levelInfo ? (
                        <>
                          <div className="mt-2 flex items-center justify-between text-xs font-black">
                            <span className="flex items-center gap-1"><Medal className="h-4 w-4" /> {lang === "ar" ? "المستوى" : "Level"} {nf.format(gameStats.levelOverride ?? levelInfo.level)}</span>
                            <span>{levelInfo.span ? `${nf.format(levelInfo.into)} / ${nf.format(levelInfo.span)}` : (lang === "ar" ? "أعلى مستوى" : "Max level")}</span>
                          </div>
                          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-black/40 ring-1 ring-white/35" role="progressbar" aria-valuenow={levelPct} aria-valuemin={0} aria-valuemax={100} aria-label={lang === "ar" ? "تقدم المستوى" : "Level progress"}>
                            <div className="progress-shine h-full rounded-full transition-all duration-700" style={{ width: `${levelPct}%`, background: "linear-gradient(90deg,#2fe0bd,#ffd678,#fb7185)" }} />
                          </div>
                        </>
                      ) : <p className="mt-1 text-sm font-bold text-white/85">{t(lang, "appTagline")}</p>}
                      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-black">
                        {gameStats && <><span className="glass-chip flex items-center gap-1 rounded-full px-2.5 py-1"><Star className="h-3.5 w-3.5" />{nf.format(gameStats.totalPoints)} {t(lang, "pointsUnit")}</span><span className="glass-chip flex items-center gap-1 rounded-full px-2.5 py-1"><Flame className="h-3.5 w-3.5" />{nf.format(gameStats.streakDays)} {t(lang, "dayStreak")}</span></>}
                        {stats && stats.exams > 0 && <span className="glass-chip rounded-full px-2.5 py-1">{lang === "ar" ? "متوسطك" : "Average"} {nf.format(Math.round(stats.avgPct))}٪</span>}
                        {examDaysLeft !== null && examDaysLeft >= 0 && <span className="glass-chip flex items-center gap-1 rounded-full px-2.5 py-1"><CalendarClock className="h-3.5 w-3.5" />{examDaysLeft === 0 ? (lang === "ar" ? "الامتحان النهاردة!" : "Exam day!") : (lang === "ar" ? `باقي ${nf.format(examDaysLeft)} يوم` : `${examDaysLeft} days left`)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => (resumable ? resumeSaved() : recentCards[0] ? openFeature(recentCards[0]) : setTab("exams"))}
                      className="pressable flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-white px-3 font-display text-sm font-black shadow-xl" style={{color:"#075e50"}}>
                      <Play className="h-5 w-5" />{resumable ? (lang === "ar" ? "أكمل امتحانك" : "Continue exam") : recentCards[0] ? (lang === "ar" ? "أكمل رحلتك" : "Continue journey") : (lang === "ar" ? "ابدأ المغامرة" : "Start adventure")}
                    </button>
                    <button type="button" onClick={() => { setCmdQuery(""); setCommandOpen(true); }}
                      className="glass-chip pressable flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-3 font-display text-sm font-black text-white">
                      <Command className="h-5 w-5" />{lang === "ar" ? "بحث سريع" : "Quick search"}
                    </button>
                  </div>
                </div>

                <nav className="mt-5" aria-label={lang === "ar" ? "جزر أقسام المنصة" : "Platform section islands"}>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="font-display text-base font-black">{lang === "ar" ? "اختر جزيرتك" : "Choose your island"}</p>
                    <span className="glass-chip rounded-full px-2.5 py-1 text-[11px] font-black">{allFeatureCards.length} {lang === "ar" ? "أداة" : "tools"}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2.5">
                    {featureGroups.map((g, i) => (
                      <button key={g.id} type="button" onClick={() => openSection(g.id)}
                        className="island-orb flex min-h-[5.4rem] flex-col items-center justify-center gap-1 rounded-[1.5rem] border border-white/45 px-1 py-2 text-center shadow-xl backdrop-blur-md"
                        style={{background:`linear-gradient(155deg,var(--sec-${g.tint}-fg),rgba(7,19,49,.88))`,transform:`translateY(${i%2?6:0}px)`}}>
                        <g.icon className="h-6 w-6" />
                        <span className="line-clamp-2 font-display text-[11px] font-black leading-tight">{g.title}</span>
                        <span className="text-[10px] font-black text-white/80">{groupToolCount(g)}</span>
                      </button>
                    ))}
                  </div>
                </nav>
              </div>
            </section>

            {(attemptsQ.isPending || gameStatsQ.isPending) && (
              <div className="mt-4 grid grid-cols-4 gap-2.5" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-20" />)}
              </div>
            )}
            {!attemptsQ.isPending && !gameStatsQ.isPending && (
              <div className="mt-4 grid grid-cols-4 gap-2.5">
                {[
                  { icon: Star, tint: "egypt-society", value: gameStats ? nf.format(gameStats.totalPoints) : "٠", label: t(lang, "pointsUnit") },
                  { icon: Flame, tint: "games-life", value: gameStats ? nf.format(gameStats.streakDays) : "٠", label: t(lang, "dayStreak") },
                  { icon: ClipboardList, tint: "sciences", value: stats ? nf.format(stats.exams) : "٠", label: lang === "ar" ? "امتحانات" : "Exams" },
                  { icon: Trophy, tint: "study", value: stats && stats.exams > 0 ? `${nf.format(Math.round(stats.bestPct))}٪` : "—", label: lang === "ar" ? "أفضل نتيجة" : "Best score" },
                ].map((tile, i) => (
                  <div key={tile.label} className="card-premium rise-in rounded-3xl border border-line bg-surface px-2 py-3 text-center" style={{ animationDelay: `${i * 60}ms` }}>
                    <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl" style={secStyle(tile.tint)}>
                      <tile.icon className="h-4.5 w-4.5" />
                    </span>
                    <p className="mt-1.5 font-display text-lg font-black leading-none text-ink">{tile.value}</p>
                    <p className="mt-1 truncate text-[11px] font-bold text-dim">{tile.label}</p>
                  </div>
                ))}
              </div>
            )}
            {weakSubjects.length > 0 && weakSubjects[0] && weakSubjects[0].avg < 85 && (
              <div className="card-premium mt-3 flex flex-wrap items-center gap-2 rounded-3xl border border-line bg-surface p-3.5">
                <span className="flex items-center gap-1.5 font-display text-sm font-black text-ink">
                  <Target className="h-4.5 w-4.5" style={{ color: "var(--bad)" }} />
                  {lang === "ar" ? "ركّز على:" : "Focus on:"}
                </span>
                {weakSubjects.map((w) => (
                  <button key={w.subject} type="button" onClick={() => setTab("exams")}
                    className="pressable rounded-full px-3 py-1.5 text-xs font-black"
                    style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                    {subjectName(w.subject, lang)} · {nf.format(w.avg)}٪
                  </button>
                ))}
              </div>
            )}

            <button type="button" onClick={() => { setCmdQuery(""); setCommandOpen(true); }}
              aria-label={lang === "ar" ? "ابحث عن أي ميزة" : "Search for any feature"}
              className="card-premium pressable mt-4 flex w-full items-center gap-3 rounded-3xl border border-line bg-surface px-4 py-3.5 text-start">
              <Search className="h-5 w-5 shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate text-base text-dim">
                {lang === "ar" ? "ابحث عن أي ميزة… كيمياء، شطرنج، لغات" : "Search any feature… chemistry, chess, languages"}
              </span>
              <span className="hidden shrink-0 rounded-lg bg-surface2 px-2 py-1 text-[11px] font-black text-dim sm:block" dir="ltr">Ctrl K</span>
              <Mic className="h-5 w-5 shrink-0 text-dim" />
            </button>
            {featureQuery ? (
              <div className="mt-3">{featureResultsList}</div>
            ) : (
              <div className="flex flex-col">
                {/* Four quick actions: the things students open daily. */}
                <nav className="mt-4 grid grid-cols-4 gap-2.5" style={{ order: -1 }} aria-label={lang === "ar" ? "إجراءات سريعة" : "Quick actions"}>
                  {[
                    { id: "qa-exams", icon: ClipboardList, tint: "study", label: lang === "ar" ? "امتحان" : "Exam", go: () => setTab("exams") },
                    { id: "qa-videos", icon: Clapperboard, tint: "egypt-society", label: lang === "ar" ? "فيديوهات" : "Videos", go: () => { const c = featureById.get("videos"); if (c) openFeature(c); } },
                    { id: "qa-languages", icon: Languages, tint: "languages-world", label: lang === "ar" ? "لغات" : "Languages", go: () => { const c = featureById.get("languages-home"); if (c) openFeature(c); } },
                    { id: "qa-assistant", icon: Bot, tint: "tech-creative", label: lang === "ar" ? "المساعد" : "Assistant", go: () => { const c = featureById.get("assistant"); if (c) openFeature(c); } },
                  ].map((a) => (
                    <button key={a.id} type="button" onClick={a.go}
                      className="card-premium pressable flex flex-col items-center gap-2 rounded-3xl border border-line px-1 py-3.5" style={{ background: `linear-gradient(160deg, var(--sec-${a.tint}-bg, var(--accent-soft)), var(--surface) 70%)` }}>
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={secStyle(a.tint)}>
                        <a.icon className="h-5.5 w-5.5" />
                      </span>
                      <span className="font-display text-sm font-bold leading-none text-ink">{a.label}</span>
                    </button>
                  ))}
                </nav>

                {pinnedCards.length > 0 && (
                  <section className="mt-6" style={widgetStyle("pinned")} aria-label={lang === "ar" ? "أدواتك المثبتة" : "Your pinned tools"}>
                    <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
                      <Pin className="h-5 w-5 shrink-0 text-accent" fill="currentColor" />
                      {lang === "ar" ? "أدواتك المثبتة" : "Your pinned tools"}
                    </h2>
                    <div className="grid grid-cols-4 gap-2.5">
                      {pinnedCards.slice(0, 8).map((c) => (
                        <button key={c.id} type="button" onClick={() => openFeature(c)}
                          className="card-premium pressable flex flex-col items-center gap-1.5 rounded-3xl border border-line px-1 py-3"
                          style={{ background: `linear-gradient(160deg, var(--sec-${c.group.tint}-bg, var(--accent-soft)), var(--surface) 72%)` }}>
                          <span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={secStyle(c.group.tint)}>
                            <c.icon className="h-5 w-5" />
                          </span>
                          <span className="line-clamp-2 text-center font-display text-xs font-bold leading-tight text-ink">{c.title}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Continue where you left off: resumable exam first,
                    then recent tools, then favourites — capped so the
                    home never becomes a wall again. */}
                {(resumable || recentCards.length > 0 || favCards.length > 0) && (
                  <section className="mt-6" style={widgetStyle("continue")} aria-label={lang === "ar" ? "أكمل من حيث وقفت" : "Continue where you left off"}>
                    <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
                      <Clock className="h-5 w-5 shrink-0 text-accent" />
                      {lang === "ar" ? "أكمل من حيث وقفت" : "Continue where you left off"}
                    </h2>
                    <div className="flex flex-col gap-2.5">
                      {resumable && (
                        <div className="flex items-center gap-3 rounded-3xl border p-4" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                          <Clock className="h-6 w-6 shrink-0" style={{ color: "var(--gold)" }} />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-ink">{t(lang, "resumeTitle")}</p>
                            <p className="truncate text-sm text-dim">
                              {subjectName(resumable.subject, lang)} · {gradeName(resumable.grade, lang)} · {t(lang, "questionOf", { a: resumable.idx + 1, b: resumable.questions.length })}
                            </p>
                          </div>
                          <button type="button" onClick={resumeSaved} className="shrink-0 rounded-xl bg-accent px-3.5 py-2 font-bold text-white">
                            {t(lang, "resume")}
                          </button>
                          <button type="button" onClick={() => { setResumable(null); saveSession(null); }} aria-label={t(lang, "discard")}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-dim">
                            <X className="h-4.5 w-4.5" />
                          </button>
                        </div>
                      )}
                      {recentCards.slice(0, resumable ? 2 : 3).map(featureRow)}
                      {favCards
                        .filter((c) => !recentCards.some((r) => r.id === c.id))
                        .slice(0, 2)
                        .map(featureRow)}
                    </div>
                  </section>
                )}

                {/* Today's plan: three real-state items, each one tap
                    from done. Nothing here is invented — placement,
                    today's game and today's exam read live account
                    state and tick themselves when finished. */}
                <section className="mt-6" style={widgetStyle("mission")} aria-label={lang === "ar" ? "مهمة النهاردة" : "Today's mission"}>
                  <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
                    <Target className="h-5 w-5 shrink-0 text-accent" />
                    {lang === "ar" ? "مهمة النهاردة" : "Today's mission"}
                    <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-black text-accent">
                      {nf.format([attempts.some((a) => new Date(a.createdAt).toDateString() === new Date().toDateString()), Boolean(gameStats?.playedToday), placementAllDone].filter(Boolean).length)} / {nf.format(3)}
                    </span>
                  </h2>
                  <div className="journey-path card-premium overflow-hidden rounded-[2rem] border border-line bg-surface ps-3">
                    {[
                      {
                        id: "plan-exam",
                        done: attempts.some((a) => new Date(a.createdAt).toDateString() === new Date().toDateString()),
                        icon: ClipboardList,
                        label: lang === "ar" ? "امتحان النهاردة" : "Today's exam",
                        desc: lang === "ar" ? "امتحان واحد يثبّت المعلومة ويرفع متوسطك" : "One exam locks in learning and lifts your average",
                        go: () => setTab("exams"),
                      },
                      {
                        id: "plan-game",
                        done: Boolean(gameStats?.playedToday),
                        icon: Gamepad2,
                        label: lang === "ar" ? "لعبة النهاردة" : "Today's game",
                        desc: lang === "ar" ? "شطرنج وإكس أو والسلم والتعبان وكل الألعاب اللوحية — العب واكسب نقاط" : "Chess, tic-tac-toe, snakes & ladders and all the board games — play and earn points",
                        go: () => setGamesOpen(true),
                      },
                      {
                        id: "plan-placement",
                        done: placementAllDone,
                        icon: Compass,
                        label: t(lang, "placementTitle"),
                        desc: placementAllDone ? t(lang, "placementDoneDesc") : t(lang, "placementBannerDesc"),
                        go: () => (user ? setPlacementOpen(true) : setAuthOpen(true)),
                      },
                    ].map((item, i) => (
                      <button key={item.id} type="button" onClick={item.go}
                        className={`relative flex w-full items-center gap-3 p-4 ps-12 text-start transition active:scale-[0.99] ${i > 0 ? "border-t border-line" : ""}`}>
                        <span className="island-orb absolute start-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-lg"
                          style={item.done
                            ? { background: "var(--good-soft)", color: "var(--good)" }
                            : { background: "var(--accent-soft)", color: "var(--accent)" }}>
                          {item.done ? <Check className="h-5 w-5" /> : <item.icon className="h-5 w-5" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block font-display text-base font-bold leading-snug ${item.done ? "text-dim line-through" : "text-ink"}`}>
                            {item.label}
                          </span>
                          <span className="mt-0.5 block truncate text-xs leading-relaxed text-dim">{item.desc}</span>
                        </span>
                        <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
                      </button>
                    ))}
                    <div className="flex flex-wrap items-center gap-2 border-t border-line p-4">
                      <CalendarClock className="h-5 w-5 shrink-0 text-accent" />
                      <span className="min-w-0 flex-1 text-sm font-bold text-ink">
                        {examDaysLeft !== null && examDaysLeft >= 0
                          ? (lang === "ar" ? `العد التنازلي: باقي ${nf.format(examDaysLeft)} يوم على امتحانك` : `Countdown: ${examDaysLeft} days to your exam`)
                          : (lang === "ar" ? "حدّد تاريخ امتحانك وهنعدّ معاك" : "Set your exam date and we'll count down")}
                      </span>
                      <input type="date" value={examDate} aria-label={lang === "ar" ? "تاريخ الامتحان" : "Exam date"}
                        onChange={(e) => { setExamDate(e.target.value); lsSet(`emtehanak.examDate.${userId || "guest"}`, e.target.value); }}
                        className="rounded-xl border border-line bg-bg px-2.5 py-2 text-sm font-bold text-ink outline-none focus:border-accent" />
                    </div>
                  </div>
                </section>

                {recommendations.length > 0 && (
                  <section className="mt-6" style={widgetStyle("recommend")} aria-label={lang === "ar" ? "مقترح لك" : "Recommended for you"}>
                    <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
                      <Wand2 className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
                      {lang === "ar" ? "مقترح لك النهاردة" : "Recommended for you today"}
                    </h2>
                    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
                      {recommendations.map(({ card: c, reason }) => (
                        <button key={c.id} type="button" onClick={() => openFeature(c)}
                          className="level-node card-premium pressable relative flex min-h-44 w-[72%] shrink-0 snap-center flex-col gap-2 overflow-hidden rounded-[2rem] border border-line p-5 text-start sm:w-[46%]"
                          style={{ background: `linear-gradient(150deg, var(--sec-${c.group.tint}-bg, var(--accent-soft)), var(--surface) 62%)` }}>
                          <c.icon aria-hidden="true" className="tile-watermark h-16 w-16" style={{ color: `var(--sec-${c.group.tint}-fg, var(--accent))` }} />
                          <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl" style={secStyle(c.group.tint)}>
                            <c.icon className="h-5 w-5" />
                          </span>
                          <span className="relative font-display text-base font-bold leading-snug text-ink">{c.title}</span>
                          <span className="relative text-xs font-bold leading-relaxed text-dim">{reason}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Eight illustrated section worlds. */}
                <section className="mt-8" style={widgetStyle("sections")} aria-label={lang === "ar" ? "عوالم المنصة" : "Platform worlds"}>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 font-display text-2xl font-black">
                      <LayoutGrid className="h-6 w-6 shrink-0 text-accent" />
                      {lang === "ar" ? "عوالم المنصة" : "Platform Worlds"}
                      <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-black text-accent">{allFeatureCards.length} {lang === "ar" ? "أداة" : "tools"}</span>
                    </h2>
                    <button type="button" onClick={() => openSection(null)} className="flex items-center gap-1 text-sm font-black text-accent">{lang === "ar" ? "الخريطة كاملة" : "Full map"}<FwdIcon className="h-4 w-4" /></button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {featureGroups.map((g, i) => (
                      <button key={g.id} type="button" onClick={() => openSection(g.id)}
                        className="world-tile pressable relative overflow-hidden rounded-[2rem] border border-white/40 text-start text-white shadow-2xl"
                        style={{transform:`translateY(${i%2?8:0}px)`}}>
                        <img src={worldMapImg} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover"
                          style={{objectPosition:["18% 8%","82% 8%","15% 42%","84% 42%","50% 28%","84% 88%","16% 86%","84% 66%"][i] ?? "50% 50%"}} />
                        <span className="absolute inset-0" style={{background:`linear-gradient(115deg,color-mix(in srgb,var(--sec-${g.tint}-fg) 82%,#071331),rgba(7,19,49,.18) 68%,rgba(7,19,49,.55))`}} aria-hidden="true" />
                        <span className="relative flex min-h-[10.5rem] flex-col p-4">
                          <span className="flex items-start justify-between gap-2">
                            <span className="island-orb icon-medallion h-14 w-14 rounded-full border border-white/50" style={{background:`linear-gradient(145deg,var(--sec-${g.tint}-fg),#071331)`}}><g.icon className="h-7 w-7" /></span>
                            <span className="glass-chip rounded-full px-2.5 py-1 text-xs font-black">{groupToolCount(g)} {lang === "ar" ? "أدوات" : "tools"}</span>
                          </span>
                          <span className="mt-auto font-display text-xl font-black leading-snug" style={{textShadow:"0 3px 16px rgba(0,0,0,.6)"}}>{g.title}</span>
                          <span className="mt-1 line-clamp-2 text-xs font-bold leading-relaxed text-white/88">{g.desc}</span>
                          <span className="mt-2 flex flex-wrap gap-1">
                            {g.subfolders.slice(0,2).map((sf)=><span key={sf.id} className="glass-chip rounded-full px-2 py-0.5 text-[11px] font-black">{sf.title}</span>)}
                            <span className="ms-auto flex items-center gap-0.5 text-xs font-black">{lang === "ar" ? "ادخل العالم" : "Enter world"}<FwdIcon className="h-4 w-4" /></span>
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="mt-6" style={widgetStyle("achieve")} aria-label={lang === "ar" ? "إنجازاتك" : "Your achievements"}>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                      <Trophy className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
                      {lang === "ar" ? "إنجازاتك" : "Your achievements"}
                    </h2>
                    <button type="button" onClick={() => setTab("progress")} className="flex items-center gap-1 text-sm font-bold text-accent">
                      {lang === "ar" ? "كل التقدم" : "All progress"} <FwdIcon className="h-4 w-4" />
                    </button>
                  </div>
                  {earnedBadges.length > 0 ? (
                    <div className="card-premium flex flex-wrap gap-2 rounded-3xl border border-line bg-surface p-4">
                      {earnedBadges.slice(0, 8).map((b) => (
                        <span key={b.id} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black"
                          style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                          <b.icon className="h-4 w-4" /> {t(lang, b.nameKey)}
                        </span>
                      ))}
                      {myRank && <span className="flex items-center"><RankBadge tier={myRank.tier} lang={lang} /></span>}
                    </div>
                  ) : (
                    <div className="card-premium flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
                      <img src={robotWaveImg} alt="" className="anim-mascot h-14 w-auto shrink-0" />
                      <p className="text-sm leading-relaxed text-dim">
                        {lang === "ar" ? "أول شارة قريبة: العب لعبة أو اخلص امتحان وهتظهر إنجازاتك هنا." : "Your first badge is close: play a game or finish an exam and your achievements will shine here."}
                      </p>
                    </div>
                  )}
                </section>

                <div style={widgetStyle("extra")}>
                <button type="button"
                  onClick={() => { setAdvancedQuery(""); setAdvancedOpen(true); }}
                  className="lift-hover mt-4 flex w-full items-center gap-3 rounded-3xl border p-4 text-start shadow-sm transition active:scale-[0.99]"
                  style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--gold)" }}>
                    <Sparkles className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-bold leading-snug text-ink">
                      {lang === "ar" ? "ميزات متقدمة" : "Advanced Features"}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-dim">
                      {lang === "ar"
                        ? `${advancedCards.length} ميزة قوية مرتبة في مجموعات: رحلة للمريخ، بورصة حقيقية، مدرب بالكاميرا، مصر عبر العصور، طبيب افتراضي، مدينة ٢٠٥٠ والمزيد — كل واحدة بنقاط وشارة`
                        : `${advancedCards.length} powerful features in groups: Mars voyage, real exchange, camera coach, Egypt through the ages, virtual doctor, 2050 city and more — each with points and a badge`}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-bold" style={{ color: "var(--gold)" }}>
                    {advancedCards.length} {lang === "ar" ? "ميزة" : "features"}
                  </span>
                  <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
                </button>

                {user && homeAnnouncements.length > 0 && (
                  <section className="mt-5" aria-label={t(lang, "annTitle")}>
                    <div className="mb-2.5 flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                        <Megaphone className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} /> {t(lang, "annTitle")}
                      </h2>
                      <button type="button" onClick={() => setAnnouncementsOpen(true)} className="flex items-center gap-1 text-sm font-bold text-accent">
                        {t(lang, "annViewAll")} <FwdIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-col gap-3">
                      {homeAnnouncements.slice(0, 2).map((a) => (
                        <AnnouncementCard key={a.id} lang={lang} a={a} token={token} compact />
                      ))}
                    </div>
                  </section>
                )}

                {user && gameStats && (
                  <div className="mt-4">
                    <CompanionCard lang={lang}
                      level={gameStats.levelOverride ?? levelOf(gameStats.totalPoints).level}
                      streakDays={gameStats.streakDays}
                      playedToday={gameStats.playedToday}
                      avatarPreset={user.avatarPreset}
                      hat={user.companionHat}
                      outfit={user.companionOutfit}
                      accessory={user.companionAccessory}
                      onCustomize={() => setCompanionStudioOpen(true)} />
                  </div>
                )}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "exams" && (
          <div className="screen-in" key={`exams-${flow.step}`}>
            {/* Predictable path: stage → grade → subject → setup,
                each finished step tappable to jump back. */}
            <nav className="mt-3 flex items-center gap-1" aria-label={lang === "ar" ? "خطوات الامتحان" : "Exam steps"}>
              {[
                { id: "stages", label: lang === "ar" ? "المرحلة" : "Stage", go: () => setFlow({ step: "stages" }) },
                { id: "grades", label: lang === "ar" ? "الصف" : "Grade", go: () => { if (flow.step !== "stages") setFlow({ step: "grades", stage: flow.stage }); } },
                { id: "subjects", label: lang === "ar" ? "المادة" : "Subject", go: () => { if (flow.step === "setup") setFlow({ step: "subjects", stage: flow.stage, grade: flow.grade }); } },
                { id: "setup", label: lang === "ar" ? "الإعداد" : "Setup", go: () => { /* current step */ } },
              ].map((step, i, arr) => {
                const order = ["stages", "grades", "subjects", "setup"];
                const cur = order.indexOf(flow.step);
                const mine = order.indexOf(step.id);
                return (
                  <span key={step.id} className="flex flex-1 items-center gap-1 last:flex-none">
                    <button type="button" onClick={step.go} disabled={mine > cur}
                      aria-current={mine === cur ? "step" : undefined}
                      className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold transition active:scale-95 disabled:opacity-50"
                      style={mine === cur
                        ? { background: "var(--accent)", color: "var(--on-accent)" }
                        : mine < cur
                          ? { background: "var(--accent-soft)", color: "var(--accent)" }
                          : { background: "var(--surface-2)", color: "var(--dim)" }}>
                      {mine < cur ? <Check className="h-3.5 w-3.5" /> : <span>{nf.format(i + 1)}</span>}
                      {step.label}
                    </button>
                    {i < arr.length - 1 && <span className="h-px flex-1 bg-line" aria-hidden="true" />}
                  </span>
                );
              })}
            </nav>
            {flow.step === "stages" && (
              <>
                <section className="interior-hero world-hero mb-4 mt-2 min-h-52">
                  <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"50% 62%"}} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/94 via-[#071331]/35 to-transparent" aria-hidden="true" />
                  <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(255,214,120,.35)" }} aria-hidden="true" />
                  <div className="relative flex items-center gap-3 p-5">
                    <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><ClipboardList className="h-7 w-7" /></span>
                    <div className="min-w-0 flex-1">
                      <h1 className="font-display text-2xl font-black leading-tight">{t(lang, "pickStage")}</h1>
                      <p className="mt-1 text-sm leading-relaxed text-white/85">{lang === "ar" ? "امتحانات وتدريب بشرح فوري لكل إجابة، في كل المواد والصفوف." : "Exams and practice with instant explanations, every subject and grade."}</p>
                    </div>
                  </div>
                </section>
                <div className="flex flex-col gap-3.5">
                  {STAGES.map((s) => (
                    <StageCard key={s.id} stage={s.id} lang={lang}
                      onPick={() => setFlow({ step: "grades", stage: s.id })} />
                  ))}
                </div>
              </>
            )}

            {flow.step === "grades" && (
              <>
                <header className="mb-3 mt-2 flex items-center gap-2">
                  <button type="button" onClick={() => setFlow({ step: "stages" })} aria-label={t(lang, "back")}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface">
                    <BackIcon className="h-5 w-5" />
                  </button>
                  <div>
                    <h1 className="font-display text-xl font-bold">{stageName(flow.stage, lang)}</h1>
                    <p className="text-xs text-dim">{t(lang, "pickGrade")}</p>
                  </div>
                </header>
                <div className="journey-path grid grid-cols-2 gap-3 ps-1">
                  {(STAGES.find((s) => s.id === flow.stage)?.grades ?? []).map((g) => (
                    <button key={g} type="button"
                      onClick={() => setFlow({ step: "subjects", stage: flow.stage, grade: g })}
                      className="level-node flex min-h-32 flex-col items-start justify-between rounded-[2rem] border border-line bg-surface p-4 text-start shadow-xl transition active:scale-[0.98]">
                      <span className="flex flex-col items-start gap-3">
                        <span className="island-orb flex h-14 w-14 items-center justify-center rounded-full border-2 border-white font-display text-xl font-black text-white shadow-xl" style={{background:"linear-gradient(145deg,#2fe0bd,#123a8f)"}}>
                          {g.replace(/^(prim|prep|sec)/, "")}
                        </span>
                        <span className="font-bold">{gradeName(g, lang)}</span>
                      </span>
                      <span className="flex items-center gap-1 text-sm text-dim">
                        {t(lang, "subjectsCount", { n: GRADE_SUBJECTS[g]?.length ?? 0 })}
                        <FwdIcon className="h-4.5 w-4.5 text-accent" />
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {flow.step === "subjects" && (
              <>
                <header className="mb-3 mt-2 flex items-center gap-2">
                  <button type="button" onClick={() => setFlow({ step: "grades", stage: flow.stage })} aria-label={t(lang, "back")}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface">
                    <BackIcon className="h-5 w-5" />
                  </button>
                  <div>
                    <h1 className="font-display text-xl font-bold">{gradeName(flow.grade, lang)}</h1>
                    <p className="text-xs text-dim">{t(lang, "pickSubject")}</p>
                  </div>
                </header>
                <div className="grid grid-cols-2 gap-2.5">
                  {(GRADE_SUBJECTS[flow.grade] ?? []).map((sub) => {
                    const Icon = SUBJECT_ICONS[sub] ?? BookOpen;
                    return (
                      <button key={sub} type="button"
                        onClick={() => setFlow({ step: "setup", stage: flow.stage, grade: flow.grade, subject: sub })}
                        className="level-node flex min-h-40 flex-col items-start justify-between gap-3 overflow-hidden rounded-[2rem] border border-line bg-surface p-5 text-start shadow-xl transition active:scale-[0.98]">
                        <span className="island-orb flex h-16 w-16 items-center justify-center rounded-full border-2 border-white text-white shadow-xl" style={{background:"linear-gradient(145deg,var(--accent),#5b21b6)"}}>
                          <Icon className="h-8 w-8" />
                        </span>
                        <span>
                          <span className="block font-bold leading-snug">{subjectName(sub, lang)}</span>
                          <span className="block text-xs text-dim">{t(lang, "questionsCount", { n: nf.format(bankSizeOf(`${flow.grade}-${sub}`)) })}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {flow.step === "setup" && (
              <>
                <header className="mb-3 mt-2 flex items-center gap-2">
                  <button type="button" onClick={() => setFlow({ step: "subjects", stage: flow.stage, grade: flow.grade })} aria-label={t(lang, "back")}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface">
                    <BackIcon className="h-5 w-5" />
                  </button>
                  <h1 className="font-display text-xl font-bold">{t(lang, "examSetup")}</h1>
                </header>

                <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                    {(() => { const Icon = SUBJECT_ICONS[flow.subject] ?? BookOpen; return <Icon className="h-6 w-6" />; })()}
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold leading-snug">{subjectName(flow.subject, lang)}</p>
                    <p className="text-sm text-dim">{gradeName(flow.grade, lang)} · {t(lang, "questionsCount", { n: nf.format(bankSizeOf(`${flow.grade}-${flow.subject}`)) })}</p>
                  </div>
                </div>

                <h2 className="mb-2 mt-5 font-display text-base font-bold">{t(lang, "mode")}</h2>
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "mode")}>
                  {([
                    { id: "exam" as Mode, title: t(lang, "modeExam"), desc: t(lang, "modeExamDesc"), icon: ClipboardList },
                    { id: "practice" as Mode, title: t(lang, "modePractice"), desc: t(lang, "modePracticeDesc"), icon: Leaf },
                  ]).map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={setupMode === m.id}
                      onClick={() => setSetupMode(m.id)}
                      className="rounded-2xl border-2 p-3.5 text-start transition"
                      style={setupMode === m.id
                        ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                        : { borderColor: "var(--border)", background: "var(--surface)" }}>
                      <m.icon className="mb-1.5 h-5 w-5 text-accent" />
                      <span className="block font-display font-bold">{m.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-dim">{m.desc}</span>
                    </button>
                  ))}
                </div>

                <h2 className="mb-2 mt-5 font-display text-base font-bold">{t(lang, "qStyleLabel")}</h2>
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "qStyleLabel")}>
                  {([
                    { id: "mcq" as const, title: t(lang, "qStyleMcq"), desc: t(lang, "qStyleMcqDesc"), icon: ClipboardList },
                    { id: "interactive" as const, title: t(lang, "qStyleInteractive"), desc: t(lang, "qStyleInteractiveDesc"), icon: FlaskConical },
                  ]).map((s) => (
                    <button key={s.id} type="button" role="radio" aria-checked={setupStyle === s.id}
                      onClick={() => setSetupStyle(s.id)}
                      className="rounded-2xl border-2 p-3.5 text-start transition"
                      style={setupStyle === s.id
                        ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                        : { borderColor: "var(--border)", background: "var(--surface)" }}>
                      <s.icon className="mb-1.5 h-5 w-5 text-accent" />
                      <span className="block font-display font-bold">{s.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-dim">{s.desc}</span>
                    </button>
                  ))}
                </div>

                <h2 className="mb-2 mt-5 font-display text-base font-bold">{t(lang, "examScope")}</h2>
                {bankTopics.length > 8 && (
                  <div className="relative mb-2.5">
                    <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-dim" />
                    <input type="text" inputMode="search" value={topicQuery} onChange={(e) => setTopicQuery(e.target.value)}
                      aria-label={lang === "ar" ? "ابحث في موضوعات المادة" : "Search subject topics"}
                      placeholder={lang === "ar" ? "ابحث في الموضوعات…" : "Search topics…"}
                      className="w-full rounded-2xl border border-line bg-surface py-2.5 pe-4 ps-11 text-base text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />
                  </div>
                )}
                <div className="flex flex-col gap-2" role="radiogroup" aria-label={t(lang, "examScope")}>
                  <button type="button" role="radio" aria-checked={setupTopic === null}
                    onClick={() => setSetupTopic(null)}
                    className="rounded-2xl border-2 p-3.5 text-start transition"
                    style={setupTopic === null
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                      : { borderColor: "var(--border)", background: "var(--surface)" }}>
                    <span className="block font-display font-bold">{t(lang, "scopeComprehensive")}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-dim">
                      {t(lang, "scopeComprehensiveDesc")} · {t(lang, "questionsCount", { n: nf.format(bankSizeOf(`${flow.grade}-${flow.subject}`)) })}
                    </span>
                  </button>
                  {topicsQ.isPending && (
                    <p className="flex items-center gap-2 px-1 py-1 text-sm text-dim">
                      <Loader2 className="h-4 w-4 animate-spin" /> {t(lang, "loadingQuestions")}
                    </p>
                  )}
                  {bankTopics
                    .filter((topic) => !topicQuery.trim() || normSearch(topic.name).includes(normSearch(topicQuery)))
                    .map((topic) => (
                    <button key={topic.name} type="button" role="radio" aria-checked={setupTopic === topic.name}
                      onClick={() => setSetupTopic(topic.name)}
                      className="rounded-2xl border-2 p-3.5 text-start transition"
                      style={setupTopic === topic.name
                        ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                        : { borderColor: "var(--border)", background: "var(--surface)" }}>
                      <span className="block font-display font-bold leading-snug">{topic.name}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-dim">
                        {t(lang, "scopeTopicDesc")} · {t(lang, "questionsCount", { n: nf.format(topic.count) })}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Audio explanation: the «اسمع شرح الموضوع» button is
                    ALWAYS here — with the comprehensive scope selected it
                    explains how to pick a topic (and picks the first one
                    on tap) instead of vanishing until a topic is chosen. */}
                <div className="mt-3">
                  {setupTopic ? (
                    <AudioExplainButton bankId={`${flow.grade}-${flow.subject}`} topic={setupTopic} lang={lang} />
                  ) : (
                    <div>
                      <button type="button"
                        onClick={() => { const first = bankTopics[0]; if (first) setSetupTopic(first.name); }}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-surface px-3.5 font-bold text-accent transition active:scale-[0.99]">
                        <Volume2 className="h-4.5 w-4.5" />
                        {t(lang, "audioListen")}
                      </button>
                      <p className="mt-1.5 px-1 text-xs leading-relaxed text-dim">{t(lang, "audioNeedTopic")}</p>
                    </div>
                  )}
                </div>

                <h2 className="mb-2 mt-5 font-display text-base font-bold">{t(lang, "questionCountLabel")}</h2>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "questionCountLabel")}>
                  {[10, 20, 30, 50, 100].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={setupCount === n}
                      onClick={() => setSetupCount(n)}
                      className="min-h-11 rounded-full border-2 px-5 font-display text-base font-bold"
                      style={setupCount === n
                        ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
                        : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                      {n}
                    </button>
                  ))}
                </div>

                <h2 className="mb-2 mt-5 font-display text-base font-bold">{t(lang, "timeLimitLabel")}</h2>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "timeLimitLabel")}>
                  {[0, 10, 20, 30, 45, 60].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={setupMinutes === n}
                      onClick={() => setSetupMinutes(n)}
                      className="min-h-11 rounded-full border-2 px-4 font-display text-sm font-bold"
                      style={setupMinutes === n
                        ? { borderColor: "var(--gold)", background: "var(--gold)", color: "#fff" }
                        : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                      {n === 0 ? t(lang, "noTimer") : `${n} ${t(lang, "minutes")}`}
                    </button>
                  ))}
                </div>

                {startError && (
                  <p className="mt-4 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                    {t(lang, "loadError")}
                  </p>
                )}
                <button type="button" onClick={beginStart} disabled={startExamM.isPending}
                  className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-lg font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                  <Play className="h-5.5 w-5.5" />
                  {startExamM.isPending ? t(lang, "loadingQuestions") : setupMode === "exam" ? t(lang, "startExam") : t(lang, "startPractice")}
                </button>
              </>
            )}
          </div>
        )}

        {tab === "curricula" && (
          <div className="screen-in" key="curricula">
            <CurriculaSection lang={lang} />
          </div>
        )}

        {tab === "progress" && (
          <div className="screen-in" key="progress">
            <section className="interior-hero world-hero mb-4 mt-2 min-h-52">
              <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"50% 62%"}} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/94 via-[#071331]/35 to-transparent" aria-hidden="true" />
              <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(140,220,255,.35)" }} aria-hidden="true" />
              <div className="relative flex items-center gap-3 p-5">
                <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><TrendingUp className="h-7 w-7" /></span>
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-2xl font-black leading-tight">{t(lang, "progress")}</h1>
                  <p className="mt-1 text-sm leading-relaxed text-white/85">{lang === "ar" ? "امتحاناتك ونقاطك وشهاداتك وسجلّك — كل تقدّمك في مكان واحد." : "Your exams, points, certificates and history — all your progress in one place."}</p>
                </div>
                {stats && <span className="glass-chip shrink-0 rounded-full px-3 py-1.5 text-xs font-black">{nf.format(stats.exams)} {lang === "ar" ? "امتحان" : "exams"}</span>}
              </div>
            </section>
            <section className="trophy-hall mb-4 rounded-[2.2rem] p-5 text-white shadow-2xl" aria-label={lang === "ar" ? "قاعة الكؤوس" : "Trophy hall"}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-display text-xl font-black"><Trophy className="h-6 w-6" style={{color:"#ffc94d"}} />{lang === "ar" ? "قاعة الكؤوس" : "Trophy Hall"}</h2>
                <span className="glass-chip rounded-full px-3 py-1 text-xs font-black">{earnedBadges.length} {lang === "ar" ? "شارة" : "badges"}</span>
              </div>
              <div className="journey-path mt-5 grid grid-cols-4 gap-2">
                {[
                  {icon:ClipboardList,label:lang==="ar"?"أول امتحان":"First exam",done:(stats?.exams??0)>0},
                  {icon:Flame,label:lang==="ar"?"سلسلة أيام":"Streak",done:(gameStats?.streakDays??0)>0},
                  {icon:Medal,label:lang==="ar"?"أول شارة":"First badge",done:earnedBadges.length>0},
                  {icon:Trophy,label:lang==="ar"?"نتيجة ٩٠٪+":"90%+ score",done:(stats?.bestPct??0)>=90},
                ].map((m)=>(
                  <span key={m.label} className="relative z-10 flex flex-col items-center gap-1.5 text-center">
                    <span className="island-orb flex h-14 w-14 items-center justify-center rounded-full border-2 border-white shadow-xl" style={{background:m.done?"linear-gradient(145deg,#fbbf24,#b45309)":"linear-gradient(145deg,#475569,#0f172a)",opacity:m.done?1:.72}}><m.icon className="h-7 w-7" /></span>
                    <span className="text-[11px] font-black leading-tight">{m.label}</span>
                  </span>
                ))}
              </div>
            </section>
            {user && user.role !== "student" && token && (
              <LinkedStudentsSection lang={lang} token={token} onOpenAttempt={(id) => setReviewAttemptId(id)} />
            )}
            {/* Progress in four tidy views instead of one long wall:
                overview, games & leaderboard, certificates &
                analytics, and exam history. */}
            <nav className="game-dock mb-4 grid grid-cols-4 gap-1.5 rounded-[2rem] p-1.5"
              aria-label={lang === "ar" ? "أقسام التقدم" : "Progress sections"}>
              {[
                { id: "overview" as const, icon: TrendingUp, label: lang === "ar" ? "نظرة عامة" : "Overview" },
                { id: "games" as const, icon: Gamepad2, label: lang === "ar" ? "الألعاب" : "Games" },
                { id: "certs" as const, icon: Medal, label: lang === "ar" ? "الشهادات" : "Certificates" },
                { id: "history" as const, icon: ClipboardList, label: lang === "ar" ? "السجل" : "History" },
              ].map((v) => (
                <button key={v.id} type="button" onClick={() => setProgressView(v.id)}
                  aria-pressed={progressView === v.id}
                  className="flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={progressView === v.id
                    ? { background: "var(--accent)", color: "var(--on-accent)" }
                    : { color: "var(--dim)" }}>
                  <v.icon className="h-5 w-5" />
                  {v.label}
                </button>
              ))}
            </nav>
            {progressView === "overview" && (
              <>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { icon: ClipboardList, label: t(lang, "statsExams"), value: stats ? nf.format(stats.exams) : "0" },
                { icon: ListChecks, label: t(lang, "statsQuestions"), value: stats ? nf.format(stats.questionsAnswered) : "0" },
                { icon: TrendingUp, label: t(lang, "statsAvg"), value: stats ? `${Math.round(stats.avgPct)}%` : "—" },
                { icon: Trophy, label: t(lang, "statsBest"), value: stats && stats.exams ? `${Math.round(stats.bestPct)}%` : "—" },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
                  <s.icon className="mb-1.5 h-5 w-5 text-accent" />
                  <p className="font-display text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-dim">{s.label}</p>
                </div>
              ))}
            </div>

            {user && (
              <button type="button" onClick={() => setReportOpen(true)}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
                style={{ background: "var(--gold)" }}>
                <FileDown className="h-5 w-5" /> {t(lang, "reportProgressBtn")}
              </button>
            )}

            {myRank && (
              <div className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="font-display text-base font-bold">{t(lang, "rankTitle")}</p>
                  <RankBadge tier={myRank.tier} lang={lang} />
                  <span className="text-sm font-bold text-dim">
                    {nf.format(myRank.points)} {t(lang, "rankPointsLabel")}
                  </span>
                </div>
                {myRank.granted ? (
                  <p className="mt-1.5 text-xs font-bold" style={{ color: "var(--gold)" }}>{t(lang, "rankGrantedByAdmin")}</p>
                ) : myRank.nextAt !== null ? (
                  <>
                    <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface2">
                      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (myRank.points / myRank.nextAt) * 100)}%`, background: "var(--gold)" }} />
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-dim">{t(lang, "rankNext", { n: nf.format(myRank.nextAt - myRank.points) })}</p>
                  </>
                ) : (
                  <p className="mt-1.5 text-xs font-bold" style={{ color: "var(--gold)" }}>{t(lang, "rankMax")}</p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-dim">{t(lang, "rankHow")}</p>
              </div>
            )}

            <button type="button" onClick={() => setAchievementOpen(true)}
              className="lift-hover mt-4 flex w-full items-center gap-3 rounded-3xl border p-4 text-start shadow-sm transition active:scale-[0.99]"
              style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--gold)" }}>
                <IdCard className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base font-bold text-ink">{t(lang, "profileCardTitle")}</span>
                <span className="block text-sm leading-relaxed text-dim">{t(lang, "profileCardDesc")}</span>
              </span>
              <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
            </button>
              </>
            )}
            {progressView === "games" && (
              <>
            <section className="mt-6" aria-label={t(lang, "gamesCorner")}>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <Gamepad2 className="h-5 w-5 text-accent" /> {t(lang, "gamesCorner")}
                </h2>
                <button type="button" onClick={() => setGamesOpen(true)} className="flex items-center gap-1 text-sm font-bold text-accent">
                  {t(lang, "playNow")} <FwdIcon className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { icon: Star, label: t(lang, "totalPoints"), value: gameStats ? nf.format(gameStats.totalPoints) : "0", gold: true },
                  { icon: Flame, label: t(lang, "dayStreak"), value: gameStats ? nf.format(gameStats.streakDays) : "0", gold: false },
                  { icon: Gamepad2, label: t(lang, "gamesPlayed"), value: gameStats ? nf.format(gameStats.gamesPlayed) : "0", gold: false },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border border-line bg-surface p-3 text-center shadow-sm">
                    <s.icon className="mx-auto mb-1 h-5 w-5" style={{ color: s.gold ? "var(--gold)" : "var(--accent)" }} />
                    <p className="font-display text-xl font-black">{s.value}</p>
                    <p className="text-[11px] text-dim">{s.label}</p>
                  </div>
                ))}
              </div>
              {gameStats && gameStats.badges.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-dim">
                    <Medal className="h-4.5 w-4.5 text-accent" /> {t(lang, "badges")}:
                  </span>
                  {BADGE_DEFS.filter((b) => gameStats.badges.includes(b.id)).map((b) => (
                    <span key={b.id} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-ink"
                      style={{ background: "var(--gold-soft)", border: "1px solid var(--gold)" }}>
                      <b.icon className="h-3.5 w-3.5" style={{ color: "var(--gold)" }} /> {t(lang, b.nameKey)}
                    </span>
                  ))}
                </div>
              )}
              <h3 className="mb-2 mt-4 font-display text-base font-bold">{t(lang, "recentGames")}</h3>
              {gameStats && gameStats.recent.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm leading-relaxed text-dim">
                  {t(lang, "noGamesYet")}
                </p>
              )}
              <div className="flex flex-col gap-2">
                {gameStats?.recent.map((r) => {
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

            <div className="mt-6">
              <LeaderboardSection lang={lang} token={token} />
            </div>

              </>
            )}
            {progressView === "certs" && (
              <>
            <div className="mt-6">
              <AnalyticsSection lang={lang} token={token} />
            </div>

            <div className="mt-6">
              <CertificatesSection lang={lang} token={token} studentName={user?.name ?? name} />
            </div>

              </>
            )}
            {progressView === "history" && (
              <>
            <h2 className="mb-2.5 mt-6 font-display text-lg font-bold">{t(lang, "history")}</h2>
            {attemptsQ.isPending && <p className="py-8 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
            {!attemptsQ.isPending && attempts.length === 0 && (
              <div className="rounded-3xl border border-dashed border-line bg-surface p-6 text-center">
                <GraduationCap className="mx-auto mb-2 h-9 w-9 text-dim" />
                <p className="text-sm leading-relaxed text-dim">{t(lang, "noHistory")}</p>
                <button type="button" onClick={() => { setTab("exams"); setFlow({ step: "stages" }); }}
                  className="mt-3 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                  {t(lang, "startFirst")}
                </button>
              </div>
            )}
            <div className="flex flex-col gap-2.5">
              {attempts.map((a) => (
                <div key={a.id} className="flex items-stretch gap-2">
                  <div className="min-w-0 flex-1">
                    <AttemptRow attempt={a} lang={lang} onOpen={() => setReviewAttemptId(a.id)} />
                  </div>
                  {confirmDeleteId === a.id ? (
                    <div className="flex shrink-0 flex-col gap-1">
                      <button type="button" aria-label={t(lang, "deleteAttempt")}
                        onClick={() => { deleteAttemptM.mutate(a.id); setConfirmDeleteId(null); }}
                        className="flex h-full min-h-9 items-center rounded-xl px-3 text-xs font-bold text-white" style={{ background: "var(--bad)" }}>
                        <Check className="h-4 w-4" />
                      </button>
                      <button type="button" aria-label={t(lang, "cancel")} onClick={() => setConfirmDeleteId(null)}
                        className="flex min-h-9 items-center justify-center rounded-xl border border-line bg-surface px-3 text-xs font-bold">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" aria-label={t(lang, "deleteAttempt")} onClick={() => setConfirmDeleteId(a.id)}
                      className="flex w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface text-dim">
                      <Trash2 className="h-4.5 w-4.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
              </>
            )}
          </div>
        )}

        {tab === "settings" && (
          <div className="screen-in" key="settings">
            <section className="interior-hero world-hero mb-4 mt-2 min-h-52">
              <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"50% 50%"}} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/94 via-[#071331]/35 to-transparent" aria-hidden="true" />
              <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineStart: -25, background: "rgba(255,214,120,.35)" }} aria-hidden="true" />
              <div className="relative flex items-center gap-3 p-5">
                <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><SettingsIcon className="h-7 w-7" /></span>
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-2xl font-black leading-tight">{t(lang, "settings")}</h1>
                  <p className="mt-1 text-sm leading-relaxed text-white/85">{lang === "ar" ? "حسابك وشكل الموقع وتخصيصك وبياناتك — ظبطها على ذوقك." : "Your account, look, personalisation and data — tuned your way."}</p>
                </div>
              </div>
            </section>
            <nav className="mb-4 flex flex-wrap gap-2" aria-label={lang === "ar" ? "أقسام الإعدادات" : "Settings sections"}>
              {[
                { id: "settings-profile", label: t(lang, "profile") },
                { id: "settings-appearance", label: t(lang, "appearance") },
                { id: "settings-personalise", label: lang === "ar" ? "تخصيص" : "Personalise" },
                { id: "settings-data", label: t(lang, "dataSync") },
                { id: "settings-plus", label: lang === "ar" ? "إعدادات متقدمة ✨" : "Advanced settings ✨" },
              ].map((chip) => (
                <button key={chip.id} type="button"
                  onClick={() => document.getElementById(chip.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-accent shadow-sm transition active:scale-95">
                  {chip.label}
                </button>
              ))}
            </nav>

            {user ? (
              <section id="settings-profile" className="scroll-mt-4 overflow-hidden rounded-3xl border border-line bg-surface shadow-sm" aria-label={t(lang, "profile")}>
                {profileStyleOf(user.profileStyle) && (
                  <div className="h-3.5 w-full" style={{ background: profileStyleOf(user.profileStyle)!.gradient }} aria-hidden="true" />
                )}
                <div className="p-4">
                <div className="flex items-center gap-3">
                  <UserAvatar source={user} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate font-display text-base font-bold">{user.name}</p>
                      {user.role === "admin" && <AdminBadge lang={lang} />}
                      <button type="button" onClick={openProfileEdit}
                        aria-label={t(lang, "editProfile")}
                        title={t(lang, "editProfile")}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent transition active:scale-95">
                        <Pencil className="h-4.5 w-4.5" />
                      </button>
                      <button type="button" onClick={openProfileEdit}
                        aria-label={t(lang, "changePhoto")}
                        title={t(lang, "changePhoto")}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent transition active:scale-95">
                        <Camera className="h-4.5 w-4.5" />
                      </button>
                      <button type="button" onClick={() => setShareCardOpen(true)}
                        aria-label={t(lang, "shareCardOpen")}
                        title={t(lang, "shareCardOpen")}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent transition active:scale-95">
                        <Share2 className="h-4.5 w-4.5" />
                      </button>
                    </div>
                    <p className="truncate text-sm text-dim" dir="ltr" style={{ textAlign: "start" }}>{user.identifier}</p>
                    {myRank && (
                      <p className="mt-1 flex items-center gap-1.5">
                        <RankBadge tier={myRank.tier} lang={lang} />
                        <span className="text-xs font-bold text-dim">
                          {nf.format(myRank.points)} {t(lang, "rankPointsLabel")}
                        </span>
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                    {roleLabel(lang, user.role)}
                  </span>
                </div>
                <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  {t(lang, "accountOnThisDevice")}
                </p>

                <dl className="mt-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5">
                    <dt className="shrink-0 text-sm font-bold text-dim">{t(lang, "fullName")}</dt>
                    <dd className="min-w-0 truncate text-sm font-bold text-ink">{user.name}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5">
                    <dt className="shrink-0 text-sm font-bold text-dim">{t(lang, "accountType")}</dt>
                    <dd className="min-w-0 truncate text-sm font-bold text-ink">{roleLabel(lang, user.role)}</dd>
                  </div>
                  {user.role === "student" && user.stage && (
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5">
                      <dt className="shrink-0 text-sm font-bold text-dim">{t(lang, "yourStage")}</dt>
                      <dd className="min-w-0 truncate text-sm font-bold text-ink">{stageName(user.stage as StageId, lang)}</dd>
                    </div>
                  )}
                  {user.role === "student" && user.grade && (
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5">
                      <dt className="shrink-0 text-sm font-bold text-dim">{t(lang, "yourGrade")}</dt>
                      <dd className="min-w-0 truncate text-sm font-bold text-ink">{gradeName(user.grade, lang)}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5">
                    <dt className="shrink-0 text-sm font-bold text-dim">{t(lang, "accountIdLabel")}</dt>
                    <dd className="min-w-0 truncate font-mono text-xs font-bold text-ink" dir="ltr" title={user.accountId}>{user.accountId}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-3.5 py-2.5">
                    <dt className="shrink-0 text-sm font-bold text-dim">{t(lang, "supabaseLabel")}</dt>
                    <dd className="min-w-0 truncate font-mono text-xs font-bold text-ink" dir="ltr" title={user.supabaseId ?? undefined}>
                      {user.supabaseId ?? "—"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2.5 text-xs leading-relaxed text-dim">{t(lang, "accountIdNote")}</p>
                <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "serverNote")}</p>
                <p className="mt-1 text-xs leading-relaxed text-dim">
                  {user.supabaseId ? t(lang, "supabaseLinkedNote") : t(lang, "supabaseNotLinked")}
                </p>
                <SupabaseStatusNote lang={lang} token={token} />

                {user.role === "student" && (
                  <div className="mt-4 rounded-2xl bg-goldsoft p-3.5">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
                      <Link2 className="h-4 w-4" /> {t(lang, "myLinkCode")}
                    </p>
                    <p className="mt-1 text-center font-display text-2xl font-black tracking-[0.25em] text-ink" dir="ltr">{user.linkCode}</p>
                    <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "myLinkCodeDesc")}</p>
                  </div>
                )}

                <button type="button" disabled={logoutM.isPending}
                  onClick={() => logoutM.mutate()}
                  className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border px-4 font-bold disabled:opacity-50"
                  style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
                  <LogOut className="h-5 w-5" /> {t(lang, "signOut")}
                </button>

                {shareCardOpen && (
                  <ShareCardModal lang={lang} token={token} user={user} rank={myRank}
                    onClose={() => setShareCardOpen(false)} />
                )}

                {profileEditOpen && createPortal((
                  <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4"
                    role="dialog" aria-modal="true" aria-label={t(lang, "editProfile")}
                    onClick={() => setProfileEditOpen(false)}>
                    <div className="pop-in max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-surface p-5 shadow-xl"
                      onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                          <Pencil className="h-5 w-5 text-accent" /> {t(lang, "editProfile")}
                        </h2>
                        <button type="button" onClick={() => setProfileEditOpen(false)}
                          aria-label={t(lang, "close")}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-dim">
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      <h3 className="mb-1.5 mt-4 flex items-center gap-2 font-display text-base font-bold">
                        <Camera className="h-5 w-5 text-accent" /> {t(lang, "changePhoto")}
                      </h3>
                      <div className="flex items-center gap-3">
                        <UserAvatar source={user} size={64} />
                        <div className="min-w-0 flex-1">
                          <button type="button" disabled={uploadAvatarM.isPending || setAvatarM.isPending || avatarPreparing}
                            onClick={() => avatarFileRef.current?.click()}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-3 font-display text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-50">
                            <ImagePlus className="h-4.5 w-4.5" /> {t(lang, "avatarFromGallery")}
                          </button>
                          {(uploadAvatarM.isPending || avatarPreparing) && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-dim">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t(lang, "avatarUploading")}
                            </p>
                          )}
                        </div>
                        <input ref={avatarFileRef} type="file" accept="image/*" className="hidden"
                          aria-label={t(lang, "avatarFromGallery")}
                          onChange={(e) => { onAvatarFile(e.target.files?.[0]); e.target.value = ""; }} />
                      </div>
                      <p className="mb-2 mt-4 text-sm font-bold text-dim">{t(lang, "avatarPickReady")}</p>
                      <div className="grid grid-cols-5 gap-2" role="group" aria-label={t(lang, "avatarPickReady")}>
                        <button type="button" disabled={setAvatarM.isPending || uploadAvatarM.isPending}
                          onClick={() => { setAvatarMsg(null); setAvatarM.mutate(null); }}
                          aria-label={t(lang, "avatarDefault")} title={t(lang, "avatarDefault")} aria-pressed={user.avatarPreset === null}
                          className="flex aspect-square items-center justify-center rounded-2xl border-2 transition active:scale-95 disabled:opacity-50"
                          style={user.avatarPreset === null
                            ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                            : { borderColor: "var(--border)", background: "var(--surface)" }}>
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent font-display text-base font-bold text-white">
                            {user.name.trim().charAt(0)}
                          </span>
                        </button>
                        {user.avatarUrl && (
                          <button type="button" disabled={setAvatarM.isPending || uploadAvatarM.isPending}
                            onClick={() => { setAvatarMsg(null); setAvatarM.mutate("custom"); }}
                            aria-label={t(lang, "avatarYourPhoto")} title={t(lang, "avatarYourPhoto")} aria-pressed={user.avatarPreset === "custom"}
                            className="flex aspect-square items-center justify-center rounded-2xl border-2 transition active:scale-95 disabled:opacity-50"
                            style={user.avatarPreset === "custom"
                              ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                              : { borderColor: "var(--border)", background: "var(--surface)" }}>
                            <img src={user.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover ring-1 ring-black/10" />
                          </button>
                        )}
                        {AVATAR_PRESETS.map((p) => (
                          <button key={p.id} type="button" disabled={setAvatarM.isPending || uploadAvatarM.isPending}
                            onClick={() => { setAvatarMsg(null); setAvatarM.mutate(p.id as AvatarChoice); }}
                            aria-label={t(lang, p.labelKey)} title={t(lang, p.labelKey)} aria-pressed={user.avatarPreset === p.id}
                            className="flex aspect-square items-center justify-center rounded-2xl border-2 transition active:scale-95 disabled:opacity-50"
                            style={user.avatarPreset === p.id
                              ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                              : { borderColor: "var(--border)", background: "var(--surface)" }}>
                            <img src={p.img} alt="" className="h-10 w-10 rounded-full object-cover ring-1 ring-black/10" />
                          </button>
                        ))}
                      </div>
                      {avatarMsg && (
                        <p className="mt-3 rounded-xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold text-accent" role="status">{avatarMsg}</p>
                      )}

                      
                      <label htmlFor="profile-name" className="mb-1.5 mt-4 block font-display text-base font-bold">{t(lang, "fullName")}</label>
                      <input {...FIELDS.updateProfile.name} id="profile-name" type="text" value={profileName}
                        onChange={(e) => { setProfileName(e.target.value); setProfileMsg(null); }}
                        placeholder={t(lang, "fullNamePh")} className={inputCls} />
                      {user.role === "student" && (
                        <div className="mt-4">
                          <StageGradeFields lang={lang} stage={profileStage} grade={profileGrade}
                            onStage={(s) => { setProfileStage(s); setProfileMsg(null); }}
                            onGrade={(g) => { setProfileGrade(g); setProfileMsg(null); }} />
                        </div>
                      )}
                      {profileMsg && (
                        <p className="mt-3 rounded-xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold text-accent" role="status">{profileMsg}</p>
                      )}
                      <button type="button" disabled={updateProfileM.isPending || profileName.trim().length < 2}
                        onClick={() => updateProfileM.mutate()}
                        className="mt-3 min-h-12 w-full rounded-2xl bg-accent font-display font-bold text-white disabled:opacity-50">
                        {t(lang, "saveChanges")}
                      </button>

                      <div className="my-5 border-t border-line" />

                      <h3 className="mb-1.5 font-display text-base font-bold">{t(lang, "changePassword")}</h3>
                      <label htmlFor="cur-pw" className="sr-only">{t(lang, "currentPassword")}</label>
                      <input {...FIELDS.changePassword.currentPassword} id="cur-pw" type="password" value={curPw} onChange={(e) => { setCurPw(e.target.value); setPwMsg(null); }}
                        placeholder={t(lang, "currentPassword")} className={inputCls} autoComplete="current-password" />
                      <label htmlFor="new-pw" className="sr-only">{t(lang, "newPassword")}</label>
                      <input {...FIELDS.changePassword.newPassword} id="new-pw" type="password" value={newPw} onChange={(e) => { setNewPw(e.target.value); setPwMsg(null); }}
                        placeholder={t(lang, "newPassword")} className={`${inputCls} mt-2`} autoComplete="new-password" />
                      <label htmlFor="confirm-pw" className="sr-only">{t(lang, "confirmNewPassword")}</label>
                      <input id="confirm-pw" type="password" value={confirmPw} onChange={(e) => { setConfirmPw(e.target.value); setPwMsg(null); }}
                        placeholder={t(lang, "confirmNewPassword")} className={`${inputCls} mt-2`} autoComplete="new-password" />
                      {newPw.length > 0 && (
                        <PasswordRules lang={lang} password={newPw} />
                      )}
                      {pwMsg && (
                        <p className="mt-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold" role="status"
                          style={pwMsg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                          {pwMsg.text}
                        </p>
                      )}
                      <button type="button" disabled={changePwM.isPending || curPw.length < 1 || passwordIsWeakClient(newPw) || confirmPw.length < 1}
                        onClick={submitChangePassword}
                        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent font-display font-bold text-accent disabled:opacity-50">
                        <KeyRound className="h-5 w-5" /> {t(lang, "changePassword")}
                      </button>

                      <button type="button" onClick={() => setProfileEditOpen(false)}
                        className="mt-3 min-h-11 w-full rounded-xl font-bold text-dim">
                        {t(lang, "close")}
                      </button>
                    </div>
                  </div>
                ), document.body)}
                </div>
              </section>
            ) : (
              <>
                <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "account")}>
                  <h2 className="flex items-center gap-2 font-display text-base font-bold">
                    <UserRound className="h-5 w-5 text-accent" /> {t(lang, "authWelcome")}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "guestMode")}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button type="button" onClick={() => setAuthOpen(true)}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent font-display font-bold text-white">
                      <LogIn className="h-5 w-5" /> {t(lang, "signIn")}
                    </button>
                    <button type="button" onClick={() => setAuthOpen(true)}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-accent font-display font-bold text-accent">
                      {t(lang, "signUp")}
                    </button>
                  </div>
                </section>
                <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "studentName")}>
                  <label htmlFor="student-name" className="mb-1.5 block font-display text-base font-bold">{t(lang, "studentName")}</label>
                  <div className="flex gap-2">
                    <input id="student-name" type="text" value={nameDraft} maxLength={60}
                      onChange={(e) => setNameDraft(e.target.value)} placeholder={t(lang, "studentNamePh")}
                      className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3.5 text-base text-ink outline-none focus:border-accent" />
                    <button type="button" disabled={nameDraft === name}
                      onClick={() => { setName(nameDraft); lsSet("emtehanak.name", nameDraft); persist({ name: nameDraft }); }}
                      className="shrink-0 rounded-xl bg-accent px-4 font-bold text-white disabled:opacity-40">
                      {t(lang, "saveBtn")}
                    </button>
                  </div>
                </section>
              </>
            )}

            {/* Placement test entry — always in Settings, for every
                account type (guests are sent to sign-in first). */}
            <section className="mt-4 rounded-3xl border-2 p-4 shadow-sm"
              style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}
              aria-label={t(lang, "placementTitle")}>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-accent">
                  <Compass className="h-5.5 w-5.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base font-bold text-ink">{t(lang, "placementTitle")}</h2>
                  <p className="text-sm leading-relaxed text-dim">{t(lang, "placementSettingsDesc")}</p>
                </div>
              </div>
              <button type="button" onClick={() => (user ? setPlacementOpen(true) : setAuthOpen(true))}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white transition active:scale-[0.99]">
                <Compass className="h-5 w-5" />
                {user ? t(lang, "placementOpenBtn") : t(lang, "signIn")}
              </button>
            </section>

            <section id="settings-appearance" className="mt-4 scroll-mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "appearance")}>
              <h2 className="mb-2.5 font-display text-base font-bold">{t(lang, "appearance")}</h2>
              <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "appearance")}>
                {([
                  { id: "light" as Theme, label: t(lang, "themeLight"), icon: Sun },
                  { id: "dark" as Theme, label: t(lang, "themeDark"), icon: Moon },
                ]).map((th) => (
                  <button key={th.id} type="button" role="radio" aria-checked={theme === th.id}
                    onClick={() => { setTheme(th.id); persist({ theme: th.id }); }}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 font-bold"
                    style={theme === th.id
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                      : { borderColor: "var(--border)", color: "var(--ink)" }}>
                    <th.icon className="h-5 w-5" /> {th.label}
                  </button>
                ))}
              </div>
              <h2 className="mb-2.5 mt-5 font-display text-base font-bold">{t(lang, "language")}</h2>
              <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "language")}>
                {([
                  { id: "ar" as Lang, label: t(lang, "langAr") },
                  { id: "en" as Lang, label: t(lang, "langEn") },
                ]).map((l) => (
                  <button key={l.id} type="button" role="radio" aria-checked={lang === l.id}
                    onClick={() => { setLang(l.id); persist({ lang: l.id }); }}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 font-bold"
                    style={lang === l.id
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                      : { borderColor: "var(--border)", color: "var(--ink)" }}>
                    <Languages className="h-5 w-5" /> {l.label}
                  </button>
                ))}
              </div>
            </section>

            <section id="settings-personalise" className="card-premium mt-4 scroll-mt-4 rounded-3xl border border-line bg-surface p-4" aria-label={lang === "ar" ? "تخصيص الموقع" : "Personalise the site"}>
              <h2 className="mb-1 flex items-center gap-2 font-display text-base font-bold">
                <Palette className="h-5 w-5 text-accent" /> {lang === "ar" ? "تخصيص الموقع" : "Personalise the site"}
              </h2>
              <p className="mb-3 text-sm leading-relaxed text-dim">
                {lang === "ar" ? "لونك المفضل، كثافة البطاقات، ترتيب أقسام الرئيسية، وتاريخ امتحانك — كلها بتتحفظ على جهازك لحسابك." : "Your accent colour, card density, home-section order and exam date — saved on this device for your account."}
              </p>
              <h3 className="mb-2 font-display text-sm font-black">{lang === "ar" ? "لون الموقع" : "Accent colour"}</h3>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={lang === "ar" ? "لون الموقع" : "Accent colour"}>
                {([
                  { id: "emerald" as AccentId, color: "#0e6b5c", label: lang === "ar" ? "زمردي" : "Emerald" },
                  { id: "violet" as AccentId, color: "#6d3fc0", label: lang === "ar" ? "بنفسجي" : "Violet" },
                  { id: "blue" as AccentId, color: "#1d5fb8", label: lang === "ar" ? "أزرق" : "Blue" },
                  { id: "rose" as AccentId, color: "#b83a5e", label: lang === "ar" ? "وردي" : "Rose" },
                  { id: "amber" as AccentId, color: "#b97e10", label: lang === "ar" ? "ذهبي" : "Gold" },
                ]).map((a) => (
                  <button key={a.id} type="button" role="radio" aria-checked={accent === a.id} onClick={() => setAccent(a.id)}
                    className="pressable flex items-center gap-2 rounded-full border-2 py-2 pe-3.5 ps-2 font-display text-sm font-bold"
                    style={accent === a.id ? { borderColor: a.color, background: "var(--surface-2)", color: "var(--text)" } : { borderColor: "var(--border)", color: "var(--dim)" }}>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full text-white" style={{ background: a.color }}>
                      {accent === a.id && <Check className="h-4 w-4" />}
                    </span>
                    {a.label}
                  </button>
                ))}
              </div>
              <h3 className="mb-2 mt-5 font-display text-sm font-black">{lang === "ar" ? "كثافة البطاقات" : "Card density"}</h3>
              <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={lang === "ar" ? "كثافة البطاقات" : "Card density"}>
                {([
                  { id: "cozy" as Density, label: lang === "ar" ? "مريحة وواسعة" : "Cozy & spacious" },
                  { id: "compact" as Density, label: lang === "ar" ? "مدمجة" : "Compact" },
                ]).map((d) => (
                  <button key={d.id} type="button" role="radio" aria-checked={density === d.id} onClick={() => setDensity(d.id)}
                    className="min-h-12 rounded-2xl border-2 font-bold"
                    style={density === d.id
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                      : { borderColor: "var(--border)", color: "var(--text)" }}>
                    {d.label}
                  </button>
                ))}
              </div>
              <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-sm font-black">
                <LayoutDashboard className="h-4.5 w-4.5 text-accent" /> {lang === "ar" ? "ترتيب أقسام الرئيسية" : "Home sections order"}
              </h3>
              <div className="flex flex-col gap-2">
                {widgetOrder.map((w, i) => {
                  const labels: Record<HomeWidgetId, string> = {
                    pinned: lang === "ar" ? "أدواتك المثبتة" : "Pinned tools",
                    continue: lang === "ar" ? "أكمل من حيث وقفت" : "Continue where you left off",
                    mission: lang === "ar" ? "مهمة النهاردة" : "Today's mission",
                    recommend: lang === "ar" ? "مقترح لك" : "Recommended for you",
                    sections: lang === "ar" ? "أقسام المنصة" : "Platform sections",
                    achieve: lang === "ar" ? "إنجازاتك" : "Achievements",
                    extra: lang === "ar" ? "ميزات متقدمة والإعلانات" : "Advanced & announcements",
                  };
                  const hidden = widgetHidden.includes(w);
                  return (
                    <div key={w} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2">
                      <GripVertical className="h-4.5 w-4.5 shrink-0 text-dim" />
                      <span className={`min-w-0 flex-1 truncate font-display text-sm font-bold ${hidden ? "text-dim line-through" : "text-ink"}`}>{labels[w]}</span>
                      <button type="button" disabled={i === 0} onClick={() => moveWidget(w, -1)}
                        aria-label={lang === "ar" ? `نقل ${labels[w]} لأعلى` : `Move ${labels[w]} up`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-accent disabled:opacity-30">
                        <ArrowUp className="h-4.5 w-4.5" />
                      </button>
                      <button type="button" disabled={i === widgetOrder.length - 1} onClick={() => moveWidget(w, 1)}
                        aria-label={lang === "ar" ? `نقل ${labels[w]} لأسفل` : `Move ${labels[w]} down`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-accent disabled:opacity-30">
                        <ArrowDown className="h-4.5 w-4.5" />
                      </button>
                      <button type="button" onClick={() => toggleWidget(w)} aria-pressed={!hidden}
                        aria-label={lang === "ar" ? (hidden ? `إظهار ${labels[w]}` : `إخفاء ${labels[w]}`) : (hidden ? `Show ${labels[w]}` : `Hide ${labels[w]}`)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-surface"
                        style={{ color: hidden ? "var(--dim)" : "var(--accent)" }}>
                        {hidden ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                      </button>
                    </div>
                  );
                })}
              </div>
              <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-sm font-black">
                <CalendarClock className="h-4.5 w-4.5 text-accent" /> {lang === "ar" ? "تاريخ امتحانك (العد التنازلي)" : "Your exam date (countdown)"}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" value={examDate} aria-label={lang === "ar" ? "تاريخ الامتحان" : "Exam date"}
                  onChange={(e) => { setExamDate(e.target.value); lsSet(`emtehanak.examDate.${userId || "guest"}`, e.target.value); }}
                  className="rounded-xl border border-line bg-bg px-3 py-2.5 text-sm font-bold text-ink outline-none focus:border-accent" />
                {examDaysLeft !== null && (
                  <span className="rounded-full bg-accentsoft px-3 py-1.5 text-xs font-black text-accent">
                    {examDaysLeft >= 0
                      ? (lang === "ar" ? `باقي ${nf.format(examDaysLeft)} يوم` : `${examDaysLeft} days left`)
                      : (lang === "ar" ? "التاريخ عدى — حدّد تاريخ جديد" : "That date passed — pick a new one")}
                  </span>
                )}
                {examDate && (
                  <button type="button" onClick={() => { setExamDate(""); lsDel(`emtehanak.examDate.${userId || "guest"}`); }}
                    className="rounded-full border border-line px-3 py-1.5 text-xs font-black text-dim">
                    {lang === "ar" ? "مسح" : "Clear"}
                  </button>
                )}
              </div>
              <p className="mt-4 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
                <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                {lang === "ar"
                  ? `عندك ${nf.format(pinnedCards.length)} أداة مثبتة في الرئيسية — اضغط علامة التثبيت على أي أداة في الأقسام أو البحث عشان تثبتها أو تلغي تثبيتها.`
                  : `You have ${pinnedCards.length} pinned tools on Home — tap the pin on any tool in sections or search to pin or unpin it.`}
              </p>
            </section>

            <section id="settings-data" className="mt-4 scroll-mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "dataSync")}>
              <h2 className="mb-1.5 font-display text-base font-bold">{t(lang, "dataSync")}</h2>
              <p className="text-sm leading-relaxed text-dim">{t(lang, "dataSyncDesc")}</p>
              <div className="mt-3 flex flex-col gap-2.5">
                <button type="button" onClick={() => exportM.mutate()} disabled={exportM.isPending}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-bold text-ink disabled:opacity-50">
                  <Download className="h-5 w-5 text-accent" /> {t(lang, "exportBtn")}
                </button>
                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={importM.isPending}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-bold text-ink disabled:opacity-50">
                  <Upload className="h-5 w-5 text-accent" /> {t(lang, "importBtn")}
                </button>
                <input ref={fileInputRef} type="file" accept="application/json,.json" className="hidden"
                  aria-label={t(lang, "importBtn")}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportFile(f); e.target.value = ""; }} />
                {importMsg && (
                  <p className="rounded-xl px-3.5 py-2.5 text-sm font-bold"
                    style={importMsg.ok
                      ? { background: "var(--good-soft)", color: "var(--good)" }
                      : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                    {importMsg.text}
                  </p>
                )}
                {!confirmClear ? (
                  <button type="button" onClick={() => setConfirmClear(true)}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border px-4 font-bold"
                    style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
                    <Trash2 className="h-5 w-5" /> {t(lang, "clearBtn")}
                  </button>
                ) : (
                  <div className="rounded-2xl p-3.5" style={{ background: "var(--bad-soft)" }}>
                    <p className="text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "clearConfirm")}</p>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" onClick={() => setConfirmClear(false)}
                        className="min-h-11 flex-1 rounded-xl border border-line bg-surface font-bold">
                        {t(lang, "cancel")}
                      </button>
                      <button type="button" onClick={() => { clearM.mutate(); setConfirmClear(false); }}
                        className="min-h-11 flex-1 rounded-xl font-bold text-white" style={{ background: "var(--bad)" }}>
                        {t(lang, "clearAction")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <div id="settings-plus" className="scroll-mt-4">
              <AdvancedSettingsHub lang={lang} token={token} userId={user?.id ?? 0}
                userName={user?.name ?? ""} grade={user?.grade ?? null} />
            </div>

            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "aboutTitle")}>
              <h2 className="mb-1.5 flex items-center gap-2 font-display text-base font-bold">
                <img src={logoImg} alt="" className="h-7 w-7 shrink-0 rounded-[24%] ring-1 ring-black/10" /> {t(lang, "aboutTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-dim">{t(lang, "aboutBody")}</p>
            </section>
          </div>
        )}

        {tab === "admin" && user?.role === "admin" && token && (
          <div className="screen-in" key="admin">
            <section className="interior-hero world-hero mb-4 mt-2 min-h-52">
              <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"18% 12%"}} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/94 via-[#071331]/35 to-transparent" aria-hidden="true" />
              <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(255,214,120,.35)" }} aria-hidden="true" />
              <div className="relative flex items-center gap-3 p-5">
                <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg,#f3c95c,var(--gold))" }}><ShieldCheck className="h-7 w-7" /></span>
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-2xl font-black leading-tight">{t(lang, "admin")}</h1>
                  <p className="mt-1 text-sm leading-relaxed text-white/85">{lang === "ar" ? "الطلاب والنقاط والإعلانات وأدوات الإدارة كلها هنا." : "Students, points, announcements and every admin tool, here."}</p>
                </div>
              </div>
            </section>
            <AdminPanel lang={lang} token={token} meId={user.id} onOpenAttempt={(id) => setReviewAttemptId(id)} />
            <AdvancedAdminHub lang={lang} token={token} />
          </div>
        )}
      </main>

      {/* Floating smart-assistant robot (Messenger-style chat bubble):
          signed-in students can ask for an explanation from any tab
          without leaving the screen they are on. */}
      <PlusRuntime lang={lang} userId={user?.id ?? 0} />
      <PlusRuntime2 lang={lang} userId={user?.id ?? 0} />
      {token && user && (
        <AssistantWidget lang={lang} token={token} user={user} />
      )}

      {/* Command search (بحث الأوامر): one tap / Ctrl+K from any tab —
          fuzzy + synonyms, recents, pinned, voice. */}
      {commandOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 p-3 pt-safe backdrop-blur-sm" role="dialog" aria-modal="true"
          aria-label={lang === "ar" ? "بحث سريع" : "Quick search"}
          onClick={() => setCommandOpen(false)}>
          <div className="anim-command assistant-world mx-auto mt-6 flex max-h-[82dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[2.2rem]"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-line p-3">
              <Search className="h-5 w-5 shrink-0 text-accent" />
              <input autoFocus type="text" inputMode="search" value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                aria-label={lang === "ar" ? "ابحث عن أي ميزة" : "Search for any feature"}
                placeholder={lang === "ar" ? "ابحث… كيمياء، شطرنج، بورصة، لغات" : "Search… chemistry, chess, stocks, languages"}
                className="min-w-0 flex-1 bg-transparent text-base font-bold text-ink outline-none placeholder:font-normal placeholder:text-dim" />
              <button type="button" aria-label={t(lang, "vsTitle")}
                onClick={() => { setCommandOpen(false); if (user) setVoiceSearchOpen(true); else setAuthOpen(true); }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                <Mic className="h-5 w-5" />
              </button>
              <button type="button" aria-label={t(lang, "close")} onClick={() => setCommandOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface2 text-dim">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-3">
              {cmdQuery ? (
                searchFeatures(cmdQuery).length > 0 ? (
                  <div className="flex flex-col gap-2">{searchFeatures(cmdQuery).slice(0, 12).map(featureRow)}</div>
                ) : (
                  <div className="p-4 text-center">
                    <img src={robotWaveImg} alt="" className="anim-mascot mx-auto h-20 w-auto" />
                    <p className="mt-2 text-sm leading-relaxed text-dim">
                      {lang === "ar" ? `مفيش نتيجة لـ«${cmdQuery}» — جرّب كلمة أقصر أو اسم مادة.` : `No match for “${cmdQuery}” — try a shorter word or a subject.`}
                    </p>
                  </div>
                )
              ) : (
                <>
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {(lang === "ar" ? ["كيمياء", "شطرنج", "لغات", "بورصة", "مريخ", "فيديوهات", "كاميرا", "امتحان"] : ["chemistry", "chess", "languages", "stocks", "Mars", "videos", "camera", "exam"]).map((chip) => (
                      <button key={chip} type="button" onClick={() => setCmdQuery(chip)}
                        className="pressable rounded-full bg-accentsoft px-3 py-1.5 text-xs font-black text-accent">{chip}</button>
                    ))}
                  </div>
                  {pinnedCards.length > 0 && (
                    <>
                      <p className="mb-2 flex items-center gap-1.5 font-display text-sm font-black text-ink"><Pin className="h-4 w-4 text-accent" fill="currentColor" /> {lang === "ar" ? "المثبتة" : "Pinned"}</p>
                      <div className="mb-3 flex flex-col gap-2">{pinnedCards.slice(0, 4).map(featureRow)}</div>
                    </>
                  )}
                  {recentCards.length > 0 && (
                    <>
                      <p className="mb-2 flex items-center gap-1.5 font-display text-sm font-black text-ink"><Clock className="h-4 w-4 text-accent" /> {lang === "ar" ? "آخر ما استخدمته" : "Recently used"}</p>
                      <div className="mb-3 flex flex-col gap-2">{recentCards.slice(0, 4).map(featureRow)}</div>
                    </>
                  )}
                  <p className="mb-2 flex items-center gap-1.5 font-display text-sm font-black text-ink"><Wand2 className="h-4 w-4" style={{ color: "var(--gold)" }} /> {lang === "ar" ? "مقترح لك" : "For you"}</p>
                  <div className="flex flex-col gap-2">{recommendations.map(({ card }) => featureRow(card))}</div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating quick menu (قائمة سريعة عائمة) */}
      <div className="fixed bottom-24 left-3 z-40 flex flex-col items-start gap-2">
        {quickOpen && (
          <nav className="anim-quick card-premium flex flex-col gap-1 rounded-3xl border border-line bg-surface p-2" aria-label={lang === "ar" ? "قائمة سريعة" : "Quick menu"}>
            {[
              { icon: Search, label: lang === "ar" ? "بحث سريع" : "Quick search", go: () => { setQuickOpen(false); setCmdQuery(""); setCommandOpen(true); } },
              { icon: ClipboardList, label: lang === "ar" ? "امتحان" : "Exam", go: () => { setQuickOpen(false); setTab("exams"); } },
              { icon: Bot, label: lang === "ar" ? "المساعد الذكي" : "Smart assistant", go: () => { const c = featureById.get("assistant"); if (c) openFeature(c); } },
              { icon: LayoutGrid, label: lang === "ar" ? "كل الأقسام" : "All sections", go: () => { setQuickOpen(false); openSection(null); } },
              { icon: Sparkles, label: lang === "ar" ? "ميزات متقدمة" : "Advanced features", go: () => { setQuickOpen(false); setAdvancedQuery(""); setAdvancedOpen(true); } },
              { icon: Palette, label: lang === "ar" ? "تخصيص الموقع" : "Personalise", go: () => { setQuickOpen(false); setTab("settings"); } },
            ].map((item) => (
              <button key={item.label} type="button" onClick={item.go}
                className="pressable flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-start font-display text-sm font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accentsoft text-accent"><item.icon className="h-4.5 w-4.5" /></span>
                {item.label}
              </button>
            ))}
          </nav>
        )}
        <button type="button" onClick={() => setQuickOpen((v) => !v)} aria-expanded={quickOpen}
          aria-label={lang === "ar" ? "قائمة سريعة" : "Quick menu"}
          className="card-premium pressable flex h-13 w-13 items-center justify-center rounded-full text-white shadow-lg"
          style={{ background: "linear-gradient(135deg, var(--accent), var(--gold))", height: 52, width: 52 }}>
          {quickOpen ? <X className="h-6 w-6" /> : <Zap className="h-6 w-6" fill="currentColor" />}
        </button>
      </div>

      {/* Bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-safe" aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
        <div className={`game-dock mx-auto mb-2.5 grid w-full max-w-3xl rounded-[2rem] p-1.5 ${navItems.length > 5 ? "grid-cols-6" : "grid-cols-5"}`} style={{}}>
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button key={item.id} type="button" onClick={() => setTab(item.id)}
                aria-current={active ? "page" : undefined}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[1.5rem] py-1.5 text-xs font-black transition active:scale-95"
                style={active ? { background:"linear-gradient(145deg,rgba(255,255,255,.22),rgba(255,255,255,.06))", boxShadow:"inset 0 1px 0 rgba(255,255,255,.4)" } : undefined}>
                <span className="flex h-8 items-center justify-center rounded-full px-3.5 transition-all"
                  style={active ? { background: "linear-gradient(135deg,#2fe0bd,#fbbf24,#fb7185)", color: "#071331", boxShadow: "0 12px 24px -10px rgba(251,191,36,.9)" } : undefined}>
                  <item.icon className="h-5 w-5" />
                </span>
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
