ALTER TABLE `users` ADD COLUMN `avatar_frame` text;
--> statement-breakpoint
CREATE TABLE `duels` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`seed` integer NOT NULL,
	`host_user_id` integer NOT NULL,
	`guest_user_id` integer,
	`status` text DEFAULT 'waiting' NOT NULL,
	`host_score` integer DEFAULT 0 NOT NULL,
	`guest_score` integer DEFAULT 0 NOT NULL,
	`host_correct` integer DEFAULT 0 NOT NULL,
	`guest_correct` integer DEFAULT 0 NOT NULL,
	`host_answered` integer DEFAULT 0 NOT NULL,
	`guest_answered` integer DEFAULT 0 NOT NULL,
	`winner_user_id` integer,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `duels_code_unique` ON `duels` (`code`);
--> statement-breakpoint
CREATE TABLE `duel_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`duel_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`q_index` integer NOT NULL,
	`chosen` integer NOT NULL,
	`correct` integer NOT NULL,
	`points` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `duel_answers_duel_user_idx` ON `duel_answers` (`duel_id`, `user_id`);
--> statement-breakpoint
CREATE TABLE `certificates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `certificates_user_kind_unique` ON `certificates` (`user_id`, `kind`);
