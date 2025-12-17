ALTER TABLE `chatMessages` MODIFY COLUMN `pinned` boolean;--> statement-breakpoint
ALTER TABLE `chatThreads` MODIFY COLUMN `name` varchar(255);--> statement-breakpoint
ALTER TABLE `notebooks` MODIFY COLUMN `tags` json;--> statement-breakpoint
ALTER TABLE `sources` MODIFY COLUMN `fileSize` int;--> statement-breakpoint
ALTER TABLE `sources` MODIFY COLUMN `tags` json;