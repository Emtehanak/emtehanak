CREATE TABLE `study_rooms` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`bank_id` text NOT NULL,
	`stage` text NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`topic` text,
	`seed` integer NOT NULL,
	`host_user_id` integer NOT NULL,
	`status` text DEFAULT 'waiting' NOT NULL,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `study_rooms_code_unique` ON `study_rooms` (`code`);
--> statement-breakpoint
CREATE TABLE `study_room_members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`correct` integer DEFAULT 0 NOT NULL,
	`answered` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `study_room_members_pair_unique` ON `study_room_members` (`room_id`, `user_id`);
--> statement-breakpoint
CREATE TABLE `study_room_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`q_index` integer NOT NULL,
	`chosen` integer NOT NULL,
	`correct` integer NOT NULL,
	`points` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `study_room_answers_triple_unique` ON `study_room_answers` (`room_id`, `user_id`, `q_index`);
