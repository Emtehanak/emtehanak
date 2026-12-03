ALTER TABLE `users` ADD COLUMN `profile_style` text;
--> statement-breakpoint
CREATE TABLE `flashcard_marks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`bank_id` text NOT NULL,
	`q_index` integer NOT NULL,
	`known` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `flashcard_marks_user_bank_q` ON `flashcard_marks` (`user_id`, `bank_id`, `q_index`);
--> statement-breakpoint
CREATE TABLE `store_purchases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`item_id` text NOT NULL,
	`cost` integer NOT NULL,
	`local_date` text,
	`used` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `placement_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`total` integer NOT NULL,
	`correct` integer NOT NULL,
	`score_pct` real NOT NULL,
	`level` text NOT NULL,
	`weak_topics` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL
);
