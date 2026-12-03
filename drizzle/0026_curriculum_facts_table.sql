CREATE TABLE `curriculum_facts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fact_key` text,
	`fact_ar` text NOT NULL,
	`fact_en` text NOT NULL,
	`keywords` text DEFAULT '' NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `curriculum_facts_fact_key_unique` ON `curriculum_facts` (`fact_key`);
--> statement-breakpoint
INSERT INTO `curriculum_facts` (`fact_key`, `fact_ar`, `fact_en`, `keywords`, `updated_at`) VALUES (
	'sec3-english-story',
	'قصة اللغة الإنجليزية المقررة حاليًا على الصف الثالث الثانوي هي «The Count of Monte Cristo» (كونت مونت كريستو) للكاتب ألكسندر دوماس (Alexandre Dumas)، وبطلها إدمون دانتيس (Edmond Dantès)، البحّار الذي يُسجن ظلمًا في قلعة شاتو ديف ثم يهرب ويعود ثريًا باسم «الكونت» لينتقم ممن ظلموه. قصة «Great Expectations» لتشارلز ديكنز (وشخصية Pip) كانت القصة القديمة ولم تعد مقررة؛ لا تقدّمها أبدًا على أنها قصة الصف الثالث الثانوي الحالية، وإن سأل عنها الطالب وضّح أنها كانت مقررة قديمًا وأن المقررة الآن هي The Count of Monte Cristo.',
	'The English story currently prescribed for the 3rd secondary grade is "The Count of Monte Cristo" by Alexandre Dumas, whose hero is Edmond Dantès, the sailor unjustly imprisoned in the Château d''If who escapes and returns wealthy as "the Count" to take revenge on those who wronged him. "Great Expectations" by Charles Dickens (with Pip) was the OLD story and is no longer prescribed; never present it as the current 3rd-secondary story, and if a student asks about it, clarify it was the previous one and the current story is The Count of Monte Cristo.',
	'قصة الإنجليزية,قصة الانجليزية,قصة الإنجليزي,قصة الانجليزي,english story,monte cristo,great expectations,قصة الصف الثالث الثانوي,قصة ثالثة ثانوي,قصة تالتة ثانوي',
	CAST(strftime('%s','now') AS INTEGER) * 1000
);
