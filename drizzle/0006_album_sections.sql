CREATE TABLE `sections` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sections_collection` ON `sections` (`collection_id`);--> statement-breakpoint
ALTER TABLE `collection_photos` ADD `section_id` text REFERENCES sections(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `collection_photos_section` ON `collection_photos` (`section_id`);