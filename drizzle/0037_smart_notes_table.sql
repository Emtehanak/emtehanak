CREATE TABLE `smart_notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`title` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_text` text NOT NULL,
	`summary` text NOT NULL,
	`key_points_json` text NOT NULL,
	`questions_json` text NOT NULL,
	`cards_json` text NOT NULL,
	`created_at` integer NOT NULL
);
