-- Records which proactive items the owner has been shown, so none is repeated within a day.
-- Safe to run again: the table may already exist in a database that ran an earlier attempt.
CREATE TABLE IF NOT EXISTS "OwnerSurfaced" (
	"subject" text NOT NULL,
	"surfacedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL,
	CONSTRAINT "OwnerSurfaced_userId_subject_pk" PRIMARY KEY("userId","subject")
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "OwnerSurfaced" ADD CONSTRAINT "OwnerSurfaced_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;
