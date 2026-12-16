CREATE TABLE "OwnerSurfaced" (
	"subject" text NOT NULL,
	"surfacedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL,
	CONSTRAINT "OwnerSurfaced_userId_subject_pk" PRIMARY KEY("userId","subject")
);
--> statement-breakpoint
ALTER TABLE "OwnerSurfaced" ADD CONSTRAINT "OwnerSurfaced_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;