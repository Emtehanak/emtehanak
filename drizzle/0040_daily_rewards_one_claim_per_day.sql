DELETE FROM `daily_rewards` WHERE `id` NOT IN (SELECT MAX(`id`) FROM `daily_rewards` GROUP BY `user_id`, `local_date`);
--> statement-breakpoint
CREATE UNIQUE INDEX `daily_rewards_user_day_unique` ON `daily_rewards` (`user_id`, `local_date`);
