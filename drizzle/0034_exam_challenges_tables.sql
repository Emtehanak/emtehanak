CREATE TABLE `exam_challenges` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`topic` text,
	`seed` integer NOT NULL,
	`challenger_user_id` integer NOT NULL,
	`opponent_user_id` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`challenger_correct` integer DEFAULT 0 NOT NULL,
	`challenger_answered` integer DEFAULT 0 NOT NULL,
	`opponent_correct` integer DEFAULT 0 NOT NULL,
	`opponent_answered` integer DEFAULT 0 NOT NULL,
	`winner_user_id` integer,
	`created_at` integer NOT NULL,
	`finished_at` integer
);
--> statement-breakpoint
CREATE TABLE `exam_challenge_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`challenge_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`q_index` integer NOT NULL,
	`chosen` integer NOT NULL,
	`correct` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exam_challenge_answers_triple_unique` ON `exam_challenge_answers` (`challenge_id`, `user_id`, `q_index`);
