CREATE TABLE `cheat_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`exam_kind` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL
);
