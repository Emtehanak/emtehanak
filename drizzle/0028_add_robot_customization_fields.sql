UPDATE `users` SET `robot_outfit` = NULL WHERE `robot_outfit` IS NOT NULL AND `robot_outfit` NOT IN ('robot_outfit_tux', 'robot_outfit_pharaoh', 'robot_outfit_knight', 'robot_outfit_royal');
--> statement-breakpoint
UPDATE `users` SET `robot_color` = NULL WHERE `robot_color` IS NOT NULL AND `robot_color` NOT IN ('robot_color_emerald', 'robot_color_violet', 'robot_color_gold', 'robot_color_rose');
--> statement-breakpoint
UPDATE `users` SET `robot_anim` = NULL WHERE `robot_anim` IS NOT NULL AND `robot_anim` NOT IN ('robot_anim_dance', 'robot_anim_spin', 'robot_anim_rocket', 'robot_anim_wave');
