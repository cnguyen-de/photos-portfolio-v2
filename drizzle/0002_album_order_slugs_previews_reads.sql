CREATE TABLE `admin_reads` (
	`email` text PRIMARY KEY NOT NULL,
	`seen_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `collections` ADD `slug` text;--> statement-breakpoint
ALTER TABLE `collections` ADD `position` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `collections_slug` ON `collections` (`slug`);--> statement-breakpoint
ALTER TABLE `photos` ADD `preview` text;--> statement-breakpoint
-- No album can take these two as its address.
UPDATE `collections` SET `slug` = `id` WHERE `kind` <> 'album';--> statement-breakpoint
-- Until now the albums were in the order in which they were created.
UPDATE `collections` SET `position` = (
	SELECT count(*) FROM `collections` AS `other`
	WHERE `other`.`kind` = 'album' AND (`other`.`created_at`, `other`.`id`) <= (`collections`.`created_at`, `collections`.`id`)
) WHERE `kind` = 'album';
