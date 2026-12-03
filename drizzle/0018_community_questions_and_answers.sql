CREATE TABLE `community_questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `community_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`body` text NOT NULL,
	`is_best` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
