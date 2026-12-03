ALTER TABLE `users` ADD COLUMN `supabase_id` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `users_supabase_id_unique` ON `users` (`supabase_id`);
