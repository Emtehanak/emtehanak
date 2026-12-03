UPDATE `users` SET `level_override` = NULL, `rank_override` = NULL WHERE `identifier` = 'mahmoud74alahly@gmail.com';
--> statement-breakpoint
INSERT INTO `game_results` (`user_id`, `game_type`, `bank_id`, `stage`, `grade`, `subject`, `points`, `correct`, `total`, `duration_sec`, `local_date`, `daily_bonus`, `ref`, `created_at`)
SELECT u.`id`, 'admin', 'admin', COALESCE(u.`stage`, ''), COALESCE(u.`grade`, ''), 'admin',
  2 - COALESCE((SELECT SUM(gr.`points`) FROM `game_results` gr WHERE gr.`user_id` = u.`id`), 0),
  0, 0, 0, date('now'), 0, 'admin:owner-reset:2026-12-02', CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM `users` u
WHERE u.`identifier` = 'mahmoud74alahly@gmail.com'
  AND COALESCE((SELECT SUM(gr.`points`) FROM `game_results` gr WHERE gr.`user_id` = u.`id`), 0) <> 2;
