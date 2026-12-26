-- The two collections that always exist. An album is everything else.
INSERT OR IGNORE INTO `collections` (`id`, `kind`, `title`, `created_at`) VALUES
	('homepage', 'homepage', 'Homepage', 0),
	('gallery', 'gallery', 'Gallery', 0);
