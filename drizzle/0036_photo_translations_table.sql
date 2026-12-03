CREATE TABLE `photo_translations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`original_text` text NOT NULL,
	`translation` text NOT NULL,
	`explanation` text NOT NULL,
	`example_en` text NOT NULL,
	`example_ar` text NOT NULL,
	`words_json` text NOT NULL,
	`created_at` integer NOT NULL
);
