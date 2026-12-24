CREATE TABLE `passes` (
	`code` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`request` text NOT NULL,
	`slot` text,
	`trip` text,
	`seat` text,
	`ticket` text NOT NULL,
	`status` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `passes_slot_unique` ON `passes` (`slot`);--> statement-breakpoint
CREATE INDEX `owner_time_idx` ON `passes` (`owner`,`created`);--> statement-breakpoint
CREATE INDEX `departure_idx` ON `passes` (`trip`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `booking_request` ON `passes` (`owner`,`request`);