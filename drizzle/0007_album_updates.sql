ALTER TABLE `collections` ADD `updated_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- The photos of the old site all have the date of the import, which says nothing about their album.
UPDATE `collections` SET `updated_at` = max(`created_at`, coalesce((
	SELECT max(`photos`.`created_at`) FROM `photos`
	JOIN `collection_photos` ON `collection_photos`.`photo_id` = `photos`.`id`
	WHERE `collection_photos`.`collection_id` = `collections`.`id` AND `photos`.`legacy_path` IS NULL
), 0));
