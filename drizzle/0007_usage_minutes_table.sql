CREATE TABLE `usage_minutes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`local_date` text NOT NULL,
	`minutes` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `usage_minutes_user_date_idx` ON `usage_minutes` (`user_id`, `local_date`);
