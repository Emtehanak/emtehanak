CREATE TABLE `lesson_dialogues` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`bank_id` text NOT NULL,
	`topic` text NOT NULL,
	`lang` text NOT NULL,
	`lines_json` text NOT NULL,
	`created_at` integer NOT NULL
);
