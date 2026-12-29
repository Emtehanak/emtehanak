// Drizzle schema for منصة امتحانك.
//
// State:
// - `users`: platform accounts (student / parent / teacher, plus the
//   owner's "admin" role — see the role column comment). Passwords are
//   stored only as a salted PBKDF2 hash — never in plain text, never returned.
//   `account_id` is the account's permanent public UUID: assigned once at
//   registration (or backfilled once for pre-existing accounts) and never
//   changed afterwards — it survives refreshes and sign-ins from any device,
//   and all progress/results hang off the account it identifies.
//   `supabase_id` is the account's Supabase Auth UUID (auth.users id): set
//   once when the account is created in / linked to Supabase (registration
//   with an email, or the first email-OTP sign-in with the same email) and
//   never changed afterwards; attempts and game results mirrored to
//   Supabase hang off this UUID. Null while the account is not linked yet.
// - `sessions`: opaque login tokens (remember-me = longer expiry).
// - `account_links`: parent/teacher → student links for progress reports.
// - `password_resets`: short-lived 6-digit reset codes (hashed at rest).
// - `login_codes`: short-lived 6-digit email sign-in (OTP) codes, hashed.
// - `attempts`: one row per finished exam/practice session, owned by a user
//   (`user_id` null = legacy/guest progress created before accounts existed;
//   it is claimed by the first account that logs in on this data set).
// - `settings`: key/value device preferences (theme, language).

import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Permanent stable account UUID (assigned once, never changes).
  accountId: text("account_id").unique(),
  // Supabase Auth UUID (auth.users id) once this account is linked to
  // Supabase; assigned once and never changed afterwards.
  supabaseId: text("supabase_id").unique(),
  name: text("name").notNull(),
  identifier: text("identifier").notNull().unique(),
  identifierType: text("identifier_type", { enum: ["email", "phone"] }).notNull(),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  // Account role. "admin" is the platform owner's role: it is never chosen
  // at registration — it is granted by the promotion migration / the owner
  // bootstrap in actions.ts, or by another admin from the admin panel.
  role: text("role", { enum: ["student", "parent", "teacher", "admin"] }).notNull(),
  // Account ban (حظر), set only by an admin from the admin panel. Null =
  // not banned. While set, the account cannot sign in by any path
  // (password, emailed code, on-screen code) and its existing sessions
  // stop resolving. The account row and all its progress are kept, so an
  // admin can lift the ban later from the banned-accounts list.
  bannedAt: integer("banned_at", { mode: "timestamp_ms" }),
  banReason: text("ban_reason"),
  // Profile picture (صورة الحساب). `avatar_preset` is one of the built-in
  // avatar ids (owl / fox / panda / lion / cat / rabbit / penguin / koala),
  // the string "custom" when the user picked a photo from their gallery,
  // or null for the default look (first letter of the name). A custom
  // photo's bytes live in blob storage under `avatar_blob_key` — never as
  // base64 in the database.
  avatarPreset: text("avatar_preset"),
  avatarBlobKey: text("avatar_blob_key"),
  // Profile style (شكل الملف) bought in the points store: one of the
  // STORE_STYLE_IDS in actions.ts, or null for the default look. It is a
  // decorative nameplate/banner theme for the profile — never a frame.
  profileStyle: text("profile_style"),
  // Companion customization (تخصيص الشخصية المرافقة): the hat / outfit /
  // accessory currently worn by the student's study companion. Each is
  // one of the COMPANION_ITEMS ids in actions.ts, or null for none.
  // Items are either unlocked free by player level or bought once in
  // the points store (ownership lives in store_purchases); these three
  // columns only record what is equipped right now.
  companionHat: text("companion_hat"),
  companionOutfit: text("companion_outfit"),
  companionAccessory: text("companion_accessory"),
  // Robot customization (تخصيص الروبوت المساعد): the outfit / glow
  // color / signature motion currently worn by the AI-assistant robot.
  // Each is one of the ROBOT_ITEMS ids in actions.ts, or null for the
  // robot's classic look. Items are either unlocked free by player
  // level or bought once in the points store (ownership lives in
  // store_purchases); these three columns only record what is equipped
  // right now.
  robotOutfit: text("robot_outfit"),
  robotColor: text("robot_color"),
  robotAnim: text("robot_anim"),
  // Second customization wave (تخصيصات إضافية): a hat and an accessory
  // drawn over the robot's portrait, and a particle/aura effect around
  // it. Same ownership rules as the three slots above.
  robotHat: text("robot_hat"),
  robotAccessory: text("robot_accessory"),
  robotEffect: text("robot_effect"),
  // Admin-granted level / rank overrides (تعيين يدوي من الإدارة), set
  // only by an admin from the admin panel (adminSetLevelRank) and
  // completely independent of points: while `level_override` is set, it
  // IS the account's player level everywhere the level is shown (games
  // hub, admin panel, level certificates), whatever the points say;
  // while `rank_override` is set, it IS the account's rank tier
  // everywhere the badge is shown (header, profile, leaderboards,
  // league, community), whatever the rank points say. Null = no
  // override: level and rank derive from points exactly as before.
  // Points themselves are never touched by an override, and clearing an
  // override returns the account to the points-derived values at once.
  levelOverride: integer("level_override"),
  rankOverride: text("rank_override", { enum: ["bronze", "silver", "gold", "diamond", "super", "legendary", "global"] }),
  stage: text("stage"),
  grade: text("grade"),
  linkCode: text("link_code").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const accountLinks = sqliteTable("account_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  guardianId: integer("guardian_id").notNull(),
  studentId: integer("student_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const passwordResets = sqliteTable("password_resets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const loginCodes = sqliteTable("login_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const attempts = sqliteTable("attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  // The topic (unit / chapter) the exam was scoped to, exactly as named by
  // the bank's own metadata; null = a comprehensive exam over the whole
  // subject bank. Lets progress show topic quizzes vs comprehensive ones.
  topic: text("topic"),
  mode: text("mode", { enum: ["exam", "practice"] }).notNull(),
  total: integer("total").notNull(),
  correct: integer("correct").notNull(),
  scorePct: real("score_pct").notNull(),
  durationSec: integer("duration_sec").notNull(),
  timeLimitSec: integer("time_limit_sec"),
  detail: text("detail").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const gameResults = sqliteTable("game_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id"),
  // The six educational question games, plus the match-based games whose
  // win/draw/loss points land in the same points pool (the board games
  // "chess" / "connect4" / "tictactoe" / "checkers" / "othello" and the
  // live "duel"). Points are the platform's single currency: they are
  // both the game-points total and the XP that drives player levels and
  // the leaderboards. "admin" rows are not games at all: they are an
  // admin's points adjustment (grant / deduct / set-to-total) written by
  // `adminAdjustPoints` — because level and rank both derive from this
  // pool, one adjustment row moves the account's points, level and rank
  // everywhere at once, and the row itself shows in the student's recent
  // results as an admin adjustment.
  gameType: text("game_type", { enum: ["speed", "truefalse", "order", "match", "classify", "memory", "chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes", "duel", "wordrace", "focus", "community", "admin", "quest", "rewardbox", "tournament", "friend", "sudoku", "g2048", "minesweeper", "season", "contest", "teambattle", "mental", "dictation", "blocks", "studyroom", "speedread", "wordbuild", "chesspuzzle", "multirace", "cyber", "rhetoric", "projectile", "magnet", "bridge", "photosynthesis", "fractions", "starmap", "poetry", "volcano", "soundwaves", "energycity", "celljourney", "weathersim", "calligraphy", "primes", "genetics", "fossils", "oceandepths", "pendulum", "greenhouse", "mapscoords", "population", "friction", "egypttrain", "tides", "hamza", "airpressure", "traffic", "rockcycle", "immune", "probability", "logicgates", "earthlayers", "forensic", "hieroglyphs", "internet", "naturalselection", "osmosis", "beecolony", "cryptography", "desalination", "soil", "voting", "budget", "homedesign", "stockmarket", "podcast", "restaurant", "perfume", "shortfilm", "football", "musicstudio", "gamemaker", "emergency", "photography", "fashion", "reserve", "mars", "pyramid", "island", "epidemic", "dubbing", "racecar", "fantasyworld", "cairometro", "restoration", "atc", "robotrace", "redsea", "amusement", "antarctic", "animationstudio", "suez", "dam", "weatherballoon", "glassblowing", "fishfarm", "hotairballoon", "voicetutor", "examhall", "digitaltwin", "city3d", "bodyjourney", "magiccamera", "debateai", "examstudio", "audiolibrary", "signcamera", "spacevoyage", "inventionlab", "egyptages", "lessonfilm", "voicetranslate", "fitnesscam", "historytrial", "realstock", "deepdive", "universeatlas", "virtualdoctor", "futurecity", "sciencedetective", "orchestracam", "smartfarmer", "fighterpilot", "archaeodig", "theatredirector", "entrepreneur", "natureguardian", "liveteacher", "virtualschool", "voiceexam", "talkingbook", "timetravel", "limitlesslab", "thanaweyacoach", "globaldebate", "drawlesson", "platformhero", "languages"] }).notNull(),
  // Dedupe reference for server-awarded match rows ("boardmatch:<id>" /
  // "duel:<id>"): a match's points are awarded exactly once per player.
  // Null for ordinary per-round results reported by the games themselves.
  ref: text("ref"),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  points: integer("points").notNull(),
  correct: integer("correct").notNull(),
  total: integer("total").notNull(),
  durationSec: integer("duration_sec").notNull(),
  localDate: text("local_date").notNull(),
  dailyBonus: integer("daily_bonus").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const usageMinutes = sqliteTable("usage_minutes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Owner account; null = guest usage on this data set, claimed by the
  // first account that signs in (same rule as attempts / game results).
  userId: integer("user_id"),
  // The user's local calendar day (YYYY-MM-DD) the minutes belong to.
  localDate: text("local_date").notNull(),
  // Active minutes on the platform that day (capped server-side at 1440).
  minutes: integer("minutes").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Live duels (التحدي المباشر): two signed-in students answer the same 10
// questions (one bank, one seed — the sampling is deterministic) at the
// same time. Each answer is graded server-side; points reward both
// correctness and speed. `status`: waiting (host created, no guest yet) →
// active (guest joined) → finished (both done, time cap hit, or a
// forfeit) / cancelled (host left while waiting). winner_user_id is null
// for a draw.
export const duels = sqliteTable("duels", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  seed: integer("seed").notNull(),
  hostUserId: integer("host_user_id").notNull(),
  guestUserId: integer("guest_user_id"),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] })
    .notNull()
    .default("waiting"),
  hostScore: integer("host_score").notNull().default(0),
  guestScore: integer("guest_score").notNull().default(0),
  hostCorrect: integer("host_correct").notNull().default(0),
  guestCorrect: integer("guest_correct").notNull().default(0),
  hostAnswered: integer("host_answered").notNull().default(0),
  guestAnswered: integer("guest_answered").notNull().default(0),
  winnerUserId: integer("winner_user_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const duelAnswers = sqliteTable("duel_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  duelId: integer("duel_id").notNull(),
  userId: integer("user_id").notNull(),
  qIndex: integer("q_index").notNull(),
  // The option the player picked; -1 = the per-question timer ran out.
  chosen: integer("chosen").notNull(),
  correct: integer("correct").notNull(),
  points: integer("points").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Live word races (سباق الكلمات المباشر): two signed-in students race
// through the same 12 vocabulary rounds — the same seed deals the same
// words in the same order to both players, alternating direction
// (English word → pick its Arabic meaning, then Arabic word → pick its
// English meaning). Each answer is graded server-side by re-deriving
// the round from the seed and the platform's built-in word list (see
// WORD_RACE_WORDS in actions.ts); points reward correctness + speed,
// exactly like live duels. `visibility`: "code" = private race joined
// by its 6-character code (or by a friend challenge); "public" = listed
// in the open-races lobby / paired by quick race. `status`: waiting →
// active → finished / cancelled. winner_user_id is null for a draw.
// Points follow the platform's anti-farming rule: a race between
// friends awards no points; against a non-friend the shared pool pays
// win 10 / draw 5 / loss −1/−2/−5 by stage (game_results rows of type
// "wordrace", deduped by ref `wordrace:<id>`).
export const wordRaces = sqliteTable("word_races", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  seed: integer("seed").notNull(),
  visibility: text("visibility", { enum: ["code", "public"] }).notNull().default("code"),
  hostUserId: integer("host_user_id").notNull(),
  guestUserId: integer("guest_user_id"),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] })
    .notNull()
    .default("waiting"),
  hostScore: integer("host_score").notNull().default(0),
  guestScore: integer("guest_score").notNull().default(0),
  hostCorrect: integer("host_correct").notNull().default(0),
  guestCorrect: integer("guest_correct").notNull().default(0),
  hostAnswered: integer("host_answered").notNull().default(0),
  guestAnswered: integer("guest_answered").notNull().default(0),
  winnerUserId: integer("winner_user_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const wordRaceAnswers = sqliteTable("word_race_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  raceId: integer("race_id").notNull(),
  userId: integer("user_id").notNull(),
  qIndex: integer("q_index").notNull(),
  // The option the player picked; -1 = the per-round timer ran out.
  chosen: integer("chosen").notNull(),
  correct: integer("correct").notNull(),
  points: integer("points").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Earned certificates (الشهادات): one row per account per certificate
// kind, written when the student claims a certificate whose achievement
// the server verified from the account's real attempts / game results /
// duel record. `kind` is one of the CERT_DEFS ids in actions.ts.
export const certificates = sqliteTable("certificates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  kind: text("kind").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Online board-game matches (مباريات الألعاب اللوحية): two signed-in
// students play a real board game — chess, Connect Four, tic-tac-toe,
// checkers or Othello — against each other. The host creates a match and
// shares its 6-character code; the guest joins with the code and the
// match starts. A match can instead be "public" (`visibility`): it is
// listed in the platform's open-challenges lobby, where any signed-in
// student can challenge the host, and the quick-match action pairs two
// students who are both looking for a game. Only the move list is stored
// (`moves`, a JSON array of encoded moves — see
// server/src/boardgames.ts); the position is always replayed from it and
// every move is validated server-side against the full rules of the game,
// so neither client can invent a position. `status`: waiting → active →
// finished / cancelled. winner_user_id is null for a draw.
export const boardMatches = sqliteTable("board_matches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  game: text("game", { enum: ["chess", "connect4", "tictactoe", "checkers", "othello", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes"] }).notNull(),
  // "code" = private match, joined by its 6-character code only;
  // "public" = listed in the open-challenges lobby for any student on
  // the platform to join (quick match creates public matches).
  visibility: text("visibility", { enum: ["code", "public"] }).notNull().default("code"),
  hostUserId: integer("host_user_id").notNull(),
  guestUserId: integer("guest_user_id"),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] })
    .notNull()
    .default("waiting"),
  moves: text("moves").notNull().default("[]"),
  winnerUserId: integer("winner_user_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

// Flashcard review marks (بطاقات الفلاش): one row per account per bank
// question the student has judged. `q_index` is the question's stable
// index inside its bank file. known = 1 ("I know it") removes the card
// from future decks; known = 0 ("I forgot it") makes the deck serve the
// card again first next time.
export const flashcardMarks = sqliteTable("flashcard_marks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  qIndex: integer("q_index").notNull(),
  known: integer("known").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Points-store purchases (متجر النقاط): one row per purchase, paid from
// the account's earned game-points pool (balance = total earned − total
// spent; spending never lowers the player's level, which uses the gross
// total). Consumables carry the local date they are valid for:
// "daily_extra" grants one more daily-challenge bonus on that date and
// is consumed by `used` flipping to 1 when the bonus is granted. Style
// purchases ("style_*") are permanent ownership rows; the equipped style
// itself lives on users.profile_style.
export const storePurchases = sqliteTable("store_purchases", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  itemId: text("item_id").notNull(),
  cost: integer("cost").notNull(),
  localDate: text("local_date"),
  used: integer("used").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Placement-test results (اختبار تحديد المستوى): one row per finished
// per-subject placement quiz, graded server-side from the same seeded
// sample the student answered. `level` is one of the PLACEMENT_LEVELS
// keys in actions.ts; `weak_topics` is a JSON array of the bank's own
// topic names where the student missed questions, worst first — the
// platform's "start here / focus on this" recommendation.
export const placementResults = sqliteTable("placement_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  total: integer("total").notNull(),
  correct: integer("correct").notNull(),
  scorePct: real("score_pct").notNull(),
  level: text("level").notNull(),
  weakTopics: text("weak_topics").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Community questions (مجتمع الأسئلة): students ask questions about a
// subject's lessons and answer each other. The question's author can pin
// one answer as the best answer (`is_best` = 1 on exactly one answer per
// question); pinning awards the answer's author points in the shared
// game-points pool (a `game_results` row of type "community", deduped by
// its ref), which also feeds the author's rank.
export const communityQuestions = sqliteTable("community_questions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const communityAnswers = sqliteTable("community_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  questionId: integer("question_id").notNull(),
  userId: integer("user_id").notNull(),
  body: text("body").notNull(),
  // 1 on the single answer the question's author pinned as the best.
  isBest: integer("is_best").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Friendships (الأصدقاء): one row per direction (adding a friend writes
// both (a,b) and (b,a)), so a friends list is a single indexed lookup.
// Friends are added by the account's personal link code — the same code
// parents use to link a student. Friends can challenge each other
// directly to a live duel or an online board-game match (see
// `game_challenges`): no code exchange is needed once they are friends.
export const friendships = sqliteTable("friendships", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  friendId: integer("friend_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Friend invitations (دعوات الصداقة): adding a friend no longer creates
// the friendship at once — it writes one pending request row and
// notifies the other student (kind "friend", ref `friendreq:<id>`),
// who accepts or declines it from the notification center or the
// friends tab. Accepting writes the two `friendships` rows and
// notifies the sender (`friendaccepted:<id>`); declining just closes
// the request (the sender may invite again later). The sender can
// cancel a still-pending invitation. Removing a friend deletes the
// friendship rows but never touches request history.
export const friendRequests = sqliteTable("friend_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  status: text("status", { enum: ["pending", "accepted", "declined", "cancelled"] })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Direct game challenges between friends (تحديات الأصدقاء): the
// challenger creates the underlying duel / board match first (it waits
// in 'waiting'), then this row invites one specific friend to it.
// Accepting joins the invitee into the waiting duel/match server-side;
// declining (or the underlying game leaving 'waiting' any other way)
// closes the challenge.
export const gameChallenges = sqliteTable("game_challenges", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  kind: text("kind", { enum: ["duel", "board", "wordrace"] }).notNull(),
  // The duels.id (kind = "duel") or board_matches.id (kind = "board").
  refId: integer("ref_id").notNull(),
  status: text("status", { enum: ["pending", "accepted", "declined", "cancelled"] })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Daily reward box claims (صندوق المكافأة اليومي): one row per account
// per local day. `streak` is the consecutive-claim-day count ending on
// `local_date`; the granted points grow with the streak. The points
// themselves live in the shared pool as a `game_results` row of type
// "rewardbox" with ref `rewardbox:<local_date>`. The (user_id,
// local_date) unique index is the database-level guarantee behind
// "exactly once per day per account": two devices claiming at the
// same moment cannot both insert — the second insert fails and the
// claim answers "already_claimed" (see claimDailyReward). Added
// 2026-12-06 after the owner reported claiming the reward twice from
// two devices; the migration first drops any duplicate rows the bug
// already produced (keeping the newest row per day, the one the
// streak math reads).
export const dailyRewards = sqliteTable("daily_rewards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  localDate: text("local_date").notNull(),
  streak: integer("streak").notNull(),
  points: integer("points").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (t) => [
  uniqueIndex("daily_rewards_user_day_unique").on(t.userId, t.localDate),
]);

// Teams (الفرق): a student creates a team (getting a shareable join
// code) or joins one by code; one team per account at a time
// (team_members.user_id is unique). A team's weekly score is computed
// live from its members' own game points + exam answers that week —
// the same formula as the weekly league — never stored.
export const teams = sqliteTable("teams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  ownerUserId: integer("owner_user_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const teamMembers = sqliteTable("team_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  teamId: integer("team_id").notNull(),
  userId: integer("user_id").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Weekly knockout tournament (البطولة الأسبوعية): students enter the
// current Mon–Sun week's tournament; entrants are paired into
// head-to-head matches of 10 seeded questions from one bank (the same
// grading as live duels). Winning a match advances the winner and
// eliminates the loser; the last student standing is the week's
// champion. Pairing/advancement is settled lazily on every read, so no
// scheduler is needed. `wins` counts matches won this week; `champion`
// flips to 1 for the week's winner.
export const tournamentEntries = sqliteTable("tournament_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  weekStart: text("week_start").notNull(),
  userId: integer("user_id").notNull(),
  wins: integer("wins").notNull().default(0),
  eliminated: integer("eliminated").notNull().default(0),
  champion: integer("champion").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const tournamentMatches = sqliteTable("tournament_matches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  weekStart: text("week_start").notNull(),
  round: integer("round").notNull(),
  bankId: text("bank_id").notNull(),
  seed: integer("seed").notNull(),
  aUserId: integer("a_user_id").notNull(),
  bUserId: integer("b_user_id").notNull(),
  aScore: integer("a_score").notNull().default(0),
  bScore: integer("b_score").notNull().default(0),
  aCorrect: integer("a_correct").notNull().default(0),
  bCorrect: integer("b_correct").notNull().default(0),
  aAnswered: integer("a_answered").notNull().default(0),
  bAnswered: integer("b_answered").notNull().default(0),
  winnerUserId: integer("winner_user_id"),
  status: text("status", { enum: ["active", "finished"] }).notNull().default("active"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

// In-platform notifications (مركز الإشعارات): one row per event for one
// account — a friend challenge arriving, a tournament match being
// paired, a new friend, a teammate joining, a daily reward waiting, a
// quest ready to claim, a certificate earned, a seasonal challenge
// opening. Rows are written by the actions that cause the event (and,
// for state-derived events like "reward waiting", lazily by
// `getNotifications`), deduped by (user_id, ref) so the same event
// never notifies twice. `meta` is a small JSON object with display
// data (e.g. the challenger's name). `read_at` null = unread; the bell
// badge counts unread rows.
export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  kind: text("kind", { enum: ["challenge", "tournament", "reward", "quest", "friend", "team", "season", "certificate", "announcement"] }).notNull(),
  ref: text("ref").notNull(),
  meta: text("meta").notNull().default("{}"),
  readAt: integer("read_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Live knowledge contests (مسابقة المعلومات المباشرة): a host creates a
// contest on one subject bank and other students join the lobby; when
// the host starts it, everyone answers the same 10 seeded questions on
// one shared clock — question k is open during the k-th 20-second
// window after `started_at`, graded server-side with the duel speed
// scheme. The top three finishers earn game points (a `game_results`
// row of type "contest", deduped by ref `contest:<id>`). `status`:
// waiting (lobby) → active → finished / cancelled.
export const contests = sqliteTable("contests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  seed: integer("seed").notNull(),
  hostUserId: integer("host_user_id").notNull(),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] })
    .notNull()
    .default("waiting"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const contestPlayers = sqliteTable("contest_players", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  contestId: integer("contest_id").notNull(),
  userId: integer("user_id").notNull(),
  score: integer("score").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  answered: integer("answered").notNull().default(0),
  totalElapsedMs: integer("total_elapsed_ms").notNull().default(0),
  // Game points granted at settle time (placement bonus); null until
  // the contest is settled for this player.
  awardedPoints: integer("awarded_points"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const contestAnswers = sqliteTable("contest_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  contestId: integer("contest_id").notNull(),
  userId: integer("user_id").notNull(),
  qIndex: integer("q_index").notNull(),
  chosen: integer("chosen").notNull(),
  correct: integer("correct").notNull(),
  points: integer("points").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Team-vs-team battles (معارك الفرق): a team opens a battle challenge
// on one subject bank; a second team accepts it. Every member of both
// teams may play the same 10 seeded questions once (graded server-side
// from the seed, 100 points per correct answer); a team's score is the
// sum of its members' play scores. The battle settles when every
// current member of both teams has played or the 48-hour window ends:
// each player on the winning team earns 10 game points (5 each on a
// draw) as a `game_results` row of type "teambattle", deduped by ref
// `teambattle:<id>:<userId>`. `status`: open → active → finished /
// cancelled. winner_team_id is null for a draw.
export const teamBattles = sqliteTable("team_battles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  teamAId: integer("team_a_id").notNull(),
  teamBId: integer("team_b_id"),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  seed: integer("seed").notNull(),
  createdByUserId: integer("created_by_user_id").notNull(),
  status: text("status", { enum: ["open", "active", "finished", "cancelled"] })
    .notNull()
    .default("open"),
  winnerTeamId: integer("winner_team_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  deadlineAt: integer("deadline_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const teamBattlePlays = sqliteTable("team_battle_plays", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  battleId: integer("battle_id").notNull(),
  userId: integer("user_id").notNull(),
  teamId: integer("team_id").notNull(),
  score: integer("score").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  total: integer("total").notNull().default(0),
  awardedPoints: integer("awarded_points"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Curriculum facts (حقائق المنهج الحالي): the maintained knowledge base
// the AI study assistant must answer from. Each row is one verified fact
// about the CURRENT curriculum (e.g. which story is prescribed for a
// grade), in Arabic and English, with match keywords. `askAssistant`
// loads every row into its instructions on each call and injects the
// rows whose keywords match the student's question — so when the
// curriculum changes, an admin edits the fact here (admin panel →
// حقائق المنهج) and the assistant's answers follow the new curriculum
// immediately, with no code change. `fact_key` is a stable slug for
// well-known facts (the 3rd-secondary English story is seeded by
// migration 0026 with the fact the owner supplied: The Count of Monte
// Cristo); null for admin-added facts.
export const curriculumFacts = sqliteTable("curriculum_facts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  factKey: text("fact_key").unique(),
  factAr: text("fact_ar").notNull(),
  factEn: text("fact_en").notNull(),
  // Comma-separated match words/phrases (either language); when any of
  // them appears in the student's question (or its subject/topic), the
  // fact is injected next to the question as well as in the general
  // instructions.
  keywords: text("keywords").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const tournamentAnswers = sqliteTable("tournament_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  matchId: integer("match_id").notNull(),
  userId: integer("user_id").notNull(),
  qIndex: integer("q_index").notNull(),
  chosen: integer("chosen").notNull(),
  correct: integer("correct").notNull(),
  points: integer("points").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Stored AI-assistant answers (إجابات المساعد المحفوظة): every answer
// the study assistant gives (typed question or photographed question)
// is stored once under its account, and `getAssistantAudio` voices THE
// STORED TEXT chunk by chunk — the client names only the answer id and
// chunk index, so arbitrary text can never be pushed through the
// platform's voice, exactly like the audio explanations' segments.
export const assistantAnswers = sqliteTable("assistant_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Anti-cheat exam events (محاولات الغش): one row per recorded episode of
// a student leaving a running EXAM (mode "exam" only — practice is never
// guarded) — either the exam screen was hidden (switching apps, switching
// tabs, minimizing: kind "tab_switch") or the window lost focus without
// being hidden (kind "window_blur"). The exam screens report each episode
// live via `reportCheatAttempt`, so an event is saved even when the
// student then quits the exam without finishing it. `exam_kind` says
// which exam screen reported it ("standard" = the classic exam screen,
// "interactive" = the mixed interactive exam). The admin panel reads
// these rows: a platform total in the overview, a per-account count in
// the account list, and the count + latest events in the account dossier
// (`adminUserProgress`). Rows are never edited or deleted by the app.
// Official announcements & contests (إعلانات ومسابقات رسمية من الإدارة):
// rows published only by an admin from the admin panel. `kind` is
// "announcement" (a plain official notice) or "contest" (مسابقة بجوائز —
// `prize` describes the prize). `target_grade` null = every student on
// the platform; otherwise only students of that one grade (e.g.
// "prim4") see it, get notified about it, and may enter its contest.
// `ends_at` is an optional deadline (mainly for contests); a contest
// past its deadline stays visible but no longer accepts entries.
export const announcements = sqliteTable("announcements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["announcement", "contest"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  prize: text("prize"),
  targetGrade: text("target_grade"),
  endsAt: integer("ends_at", { mode: "timestamp_ms" }),
  createdByUserId: integer("created_by_user_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Contest entries (اشتراكات المسابقات الرسمية): one row per student per
// official contest they entered from the announcements page. The unique
// (announcement_id, user_id) pair is enforced by the action's
// check-then-insert (and the migration's unique index).
export const announcementEntries = sqliteTable("announcement_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  announcementId: integer("announcement_id").notNull(),
  userId: integer("user_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Group study rooms (غرف مذاكرة جماعية): a host creates a room on one
// subject bank (optionally scoped to one lesson/topic) and shares its
// 6-character code; up to 8 students join with the code. While the room
// is 'waiting' members gather in the lobby; the host then starts the
// session ('active') and every member answers the same 10 seeded
// questions at their own pace — graded server-side from the seed, with
// the question's own explanation shown after each answer so the group
// learns together. Every member's live progress (answered / correct /
// score) is visible to the whole room via polling `getStudyRoom`.
// The room finishes when every member has answered all questions or
// the 30-minute cap passes; each member then earns game points equal
// to their correct count (cooperative reward, deduped by ref
// `studyroom:<id>` in game_results).
export const studyRooms = sqliteTable("study_rooms", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic"),
  seed: integer("seed").notNull(),
  hostUserId: integer("host_user_id").notNull(),
  status: text("status", { enum: ["waiting", "active", "finished", "cancelled"] })
    .notNull()
    .default("waiting"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const studyRoomMembers = sqliteTable("study_room_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomId: integer("room_id").notNull(),
  userId: integer("user_id").notNull(),
  score: integer("score").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  answered: integer("answered").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const studyRoomAnswers = sqliteTable("study_room_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomId: integer("room_id").notNull(),
  userId: integer("user_id").notNull(),
  qIndex: integer("q_index").notNull(),
  chosen: integer("chosen").notNull(),
  correct: integer("correct").notNull(),
  points: integer("points").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Exam challenges between friends (تحدي صديق في امتحان): a student
// challenges ONE friend to the same exam — one bank (optionally one
// lesson/topic), one seed, so both students answer the identical 10
// questions, each at their own pace and in their own time (unlike the
// live duel's shared 15-second clock). The challenge is 'active' from
// creation; it finishes when both students answered every question or
// the 7-day window ends (unanswered questions simply score 0). The
// winner is decided by correct count, then by total answer time; a
// full tie is a draw (winner_user_id null). Per the platform's
// anti-farming rule a friend challenge NEVER awards points — no
// game_results rows are ever written for it; it is played purely to
// compare results with the friend.
export const examChallenges = sqliteTable("exam_challenges", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic"),
  seed: integer("seed").notNull(),
  challengerUserId: integer("challenger_user_id").notNull(),
  opponentUserId: integer("opponent_user_id").notNull(),
  status: text("status", { enum: ["active", "finished", "cancelled", "declined"] })
    .notNull()
    .default("active"),
  challengerCorrect: integer("challenger_correct").notNull().default(0),
  challengerAnswered: integer("challenger_answered").notNull().default(0),
  opponentCorrect: integer("opponent_correct").notNull().default(0),
  opponentAnswered: integer("opponent_answered").notNull().default(0),
  winnerUserId: integer("winner_user_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

export const examChallengeAnswers = sqliteTable("exam_challenge_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  challengeId: integer("challenge_id").notNull(),
  userId: integer("user_id").notNull(),
  qIndex: integer("q_index").notNull(),
  // The option the student picked; -1 = no answer (never used by the
  // exam-challenge UI, which requires a pick, but kept symmetric with
  // the other answer tables).
  chosen: integer("chosen").notNull(),
  correct: integer("correct").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Term-bank favourites (مفضلة بنك المصطلحات): one row per account per
// term the student starred in the subject terms bank. `term_id` is the
// stable id of a built-in curriculum term (`<subject>-<slug>`, see
// client/src/termsData.ts) — the terms themselves are reference
// content and live in the client bundle; only the student's own
// favourites are stored. The unique (user_id, term_id) pair is
// enforced by the migration's unique index; toggling a favourite off
// deletes the row.
export const termFavorites = sqliteTable("term_favorites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  termId: text("term_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Instant photo translations (الترجمة الفورية بالصور): one row per
// English word or sentence a student photographed and had translated.
// The row is the durable record the pronunciation audio is derived
// from — `getTranslationAudio` re-reads the stored English text by
// id (owner-checked), so the client never names arbitrary text for
// the platform voice to synthesize. `words_json` holds the key-word
// breakdown as a JSON array of {en, ar} pairs.
export const photoTranslations = sqliteTable("photo_translations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  originalText: text("original_text").notNull(),
  translation: text("translation").notNull(),
  explanation: text("explanation").notNull(),
  exampleEn: text("example_en").notNull(),
  exampleAr: text("example_ar").notNull(),
  wordsJson: text("words_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Smart notebook (دفتر ملاحظات ذكي): one row per note a student saved
// after the platform processed it — the student's own notes text
// (typed, or recognized from a photo of their notebook page), the
// AI summary of exactly those notes, the key points, a self-check
// quiz generated from the notes (questions_json: [{q, options[4],
// answer, why}]) and review flashcards generated from the notes
// (cards_json: [{front, back}]). Everything is derived from the
// student's own text — nothing is invented beyond it.
export const smartNotes = sqliteTable("smart_notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  sourceKind: text("source_kind", { enum: ["typed", "photo"] }).notNull(),
  sourceText: text("source_text").notNull(),
  summary: text("summary").notNull(),
  keyPointsJson: text("key_points_json").notNull(),
  questionsJson: text("questions_json").notNull(),
  cardsJson: text("cards_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Lesson audio dialogues (تحويل الدرس لحوار صوتي): one row per
// dialogue a student generated for one lesson (topic) of one subject
// bank. The dialogue is a fun two-character conversation — «نور» the
// teacher and «عمر» the curious student — written by the model from
// that lesson's OWN key points and worked examples only (the bank
// material behind the one-page summary), and stored here so
// `getLessonDialogueAudio` voices THE STORED LINES chunk by chunk —
// the client names only the dialogue id and line index, so arbitrary
// text can never be pushed through the platform's voice, exactly
// like the stored assistant answers. lines_json:
// [{speaker: "teacher" | "student", text}].
export const lessonDialogues = sqliteTable("lesson_dialogues", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  topic: text("topic").notNull(),
  lang: text("lang", { enum: ["ar", "en"] }).notNull(),
  linesJson: text("lines_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const cheatEvents = sqliteTable("cheat_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  bankId: text("bank_id").notNull(),
  stage: text("stage").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  examKind: text("exam_kind", { enum: ["standard", "interactive"] }).notNull(),
  kind: text("kind", { enum: ["tab_switch", "window_blur"] }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
