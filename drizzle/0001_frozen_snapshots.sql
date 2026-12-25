-- A published proposal and an adopted plan are fixed copies. The database refuses to change them.
CREATE TRIGGER `proposals_snapshot_frozen` BEFORE UPDATE OF `snapshot_json`, `title`, `message`, `token`, `published_at` ON `proposals`
WHEN OLD.`published_at` IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'A published proposal cannot be changed'); END;
--> statement-breakpoint
CREATE TRIGGER `plan_versions_frozen` BEFORE UPDATE ON `plan_versions`
BEGIN SELECT RAISE(ABORT, 'An adopted plan cannot be changed'); END;
