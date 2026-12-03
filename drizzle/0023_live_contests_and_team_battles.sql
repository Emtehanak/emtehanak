CREATE TABLE `contests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`seed` integer NOT NULL,
	`host_user_id` integer NOT NULL,
	`status` text DEFAULT 'waiting' NOT NULL,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `contests_code_unique` ON `contests` (`code`);
--> statement-breakpoint
CREATE TABLE `contest_players` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`contest_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`correct` integer DEFAULT 0 NOT NULL,
	`answered` integer DEFAULT 0 NOT NULL,
	`total_elapsed_ms` integer DEFAULT 0 NOT NULL,
	`awarded_points` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `contest_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`contest_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`q_index` integer NOT NULL,
	`chosen` integer NOT NULL,
	`correct` integer NOT NULL,
	`points` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `team_battles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`team_a_id` integer NOT NULL,
	`team_b_id` integer,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`seed` integer NOT NULL,
	`created_by_user_id` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`winner_team_id` integer,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`deadline_at` integer,
	`finished_at` integer
);
--> statement-breakpoint
CREATE TABLE `team_battle_plays` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`battle_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`team_id` integer NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`correct` integer DEFAULT 0 NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`awarded_points` integer,
	`created_at` integer NOT NULL
);
