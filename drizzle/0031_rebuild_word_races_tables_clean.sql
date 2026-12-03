DROP TABLE IF EXISTS `word_race_answers`;
--> statement-breakpoint
DROP TABLE IF EXISTS `word_races`;
--> statement-breakpoint
CREATE TABLE `word_races` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`seed` integer NOT NULL,
	`visibility` text DEFAULT 'code' NOT NULL,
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
CREATE UNIQUE INDEX `word_races_code_unique` ON `word_races` (`code`);
--> statement-breakpoint
CREATE TABLE `word_race_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`race_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`q_index` integer NOT NULL,
	`chosen` integer NOT NULL,
	`correct` integer NOT NULL,
	`points` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`created_at` integer NOT NULL
);
