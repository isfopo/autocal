CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`schedule_id` text NOT NULL,
	`title` text NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `questions_answers` (
	`id` text PRIMARY KEY NOT NULL,
	`schedule_session_id` text NOT NULL,
	`question` text NOT NULL,
	`answer` text NOT NULL,
	`topic_tags` text,
	`confidence` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`schedule_session_id`) REFERENCES `schedule_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `schedule_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`schedule_id` text NOT NULL,
	`current_stage` text DEFAULT 'collecting' NOT NULL,
	`message_pointer` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`) ON UPDATE no action ON DELETE cascade
);
