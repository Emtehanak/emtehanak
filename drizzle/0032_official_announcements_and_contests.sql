DROP TABLE IF EXISTS `announcement_entries`;
--> statement-breakpoint
DROP TABLE IF EXISTS `announcements`;
--> statement-breakpoint
CREATE TABLE `announcements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`prize` text,
	`target_grade` text,
	`ends_at` integer,
	`created_by_user_id` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `announcement_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`announcement_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `announcement_entries_pair_unique` ON `announcement_entries` (`announcement_id`, `user_id`);
