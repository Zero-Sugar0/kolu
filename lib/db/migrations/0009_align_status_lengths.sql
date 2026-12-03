ALTER TABLE "Plan" ALTER COLUMN "status" SET DATA TYPE varchar(24);--> statement-breakpoint
ALTER TABLE "ComputerProcess" ALTER COLUMN "status" SET DATA TYPE varchar(24);--> statement-breakpoint
ALTER TABLE "ComputerProcess" ALTER COLUMN "status" SET DEFAULT 'starting';