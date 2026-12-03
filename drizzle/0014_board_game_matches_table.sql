CREATE TABLE `board_matches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`game` text NOT NULL,
	`host_user_id` integer NOT NULL,
	`guest_user_id` integer,
	`status` text DEFAULT 'waiting' NOT NULL,
	`moves` text DEFAULT '[]' NOT NULL,
	`winner_user_id` integer,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`updated_at` integer NOT NULL,
	`finished_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `board_matches_code_unique` ON `board_matches` (`code`);
