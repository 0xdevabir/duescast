CREATE TABLE `associations` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`state` text NOT NULL,
	`unit_count` integer NOT NULL,
	`in_larger_development` integer DEFAULT false NOT NULL,
	`start_fy` integer NOT NULL,
	`opening_balance` integer NOT NULL,
	`operating_assessments` integer NOT NULL,
	`reserve_contribution` integer NOT NULL,
	`excludable_income` integer DEFAULT 0 NOT NULL,
	`inflation_bps` integer NOT NULL,
	`interest_bps` integer NOT NULL,
	`goal_json` text,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `associations_user` ON `associations` (`user_id`);--> statement-breakpoint
CREATE TABLE `completed_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`association_id` text NOT NULL,
	`component_id` text,
	`component_name` text NOT NULL,
	`fiscal_year` integer NOT NULL,
	`actual_cost` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`replaced_due_fy` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`component_id`) REFERENCES `components`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `completed_projects_association` ON `completed_projects` (`association_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `completed_projects_once_a_year` ON `completed_projects` (`component_id`,`fiscal_year`);--> statement-breakpoint
CREATE TABLE `components` (
	`id` text PRIMARY KEY NOT NULL,
	`association_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`quantity_milli` integer NOT NULL,
	`unit_cost` integer NOT NULL,
	`useful_life` integer NOT NULL,
	`next_due_fy` integer NOT NULL,
	`repeats` integer DEFAULT true NOT NULL,
	`cost_source` text NOT NULL,
	`is_example` integer DEFAULT false NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `components_association` ON `components` (`association_id`);--> statement-breakpoint
CREATE TABLE `lending_overrides` (
	`association_id` text NOT NULL,
	`agency` text NOT NULL,
	`min_bps` integer NOT NULL,
	`effective_from` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`association_id`, `agency`),
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`email_hash` text NOT NULL,
	`attempted_at` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `login_attempts_email` ON `login_attempts` (`email_hash`,`attempted_at`);--> statement-breakpoint
CREATE TABLE `plan_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`association_id` text NOT NULL,
	`adopted_on` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`snapshot_json` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `plan_versions_association` ON `plan_versions` (`association_id`);--> statement-breakpoint
CREATE TABLE `proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`association_id` text NOT NULL,
	`token` text,
	`title` text NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`snapshot_json` text,
	`published_at` integer,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `proposals_token_unique` ON `proposals` (`token`);--> statement-breakpoint
CREATE INDEX `proposals_association` ON `proposals` (`association_id`);--> statement-breakpoint
CREATE TABLE `scenarios` (
	`id` text PRIMARY KEY NOT NULL,
	`association_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`first_year` integer NOT NULL,
	`increase_bps` integer NOT NULL,
	`ramp_years` integer NOT NULL,
	`thereafter_bps` integer NOT NULL,
	`special_json` text DEFAULT '[]' NOT NULL,
	`shifts_json` text DEFAULT '{}' NOT NULL,
	`is_proposal` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `scenarios_association` ON `scenarios` (`association_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `unit_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`association_id` text NOT NULL,
	`label` text NOT NULL,
	`count` integer NOT NULL,
	`weight` integer NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`association_id`) REFERENCES `associations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `unit_groups_association` ON `unit_groups` (`association_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);