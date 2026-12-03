CREATE TABLE `game_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`game_type` text NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`points` integer NOT NULL,
	`correct` integer NOT NULL,
	`total` integer NOT NULL,
	`duration_sec` integer NOT NULL,
	`local_date` text NOT NULL,
	`daily_bonus` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
