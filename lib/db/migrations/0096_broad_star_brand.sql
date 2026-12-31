-- Make User.email unique ignoring case. Abort if any two rows already share
-- an address, including case variants. This migration never deletes accounts.
-- Production pre-check (must return no rows before deploy):
--   SELECT lower(email) AS email, count(*) AS n,
--          array_agg(id ORDER BY "createdAt") AS ids,
--          array_agg(email ORDER BY "createdAt") AS stored
--   FROM "User"
--   GROUP BY lower(email)
--   HAVING count(*) > 1;
DO $$
DECLARE
  duplicate_report text;
BEGIN
  SELECT string_agg(
    format(
      '%s (%s rows: %s)',
      grouped.lower_email,
      grouped.n,
      grouped.ids
    ),
    '; '
    ORDER BY grouped.lower_email
  )
  INTO duplicate_report
  FROM (
    SELECT
      lower(email) AS lower_email,
      count(*) AS n,
      string_agg(id::text, ', ' ORDER BY "createdAt", id) AS ids
    FROM "User"
    GROUP BY lower(email)
    HAVING count(*) > 1
  ) AS grouped;

  IF duplicate_report IS NOT NULL THEN
    RAISE EXCEPTION
      'Cannot add User_email_lower_idx: duplicate or case-variant emails exist: %. Resolve these rows before migrating. No accounts were deleted.',
      duplicate_report;
  END IF;
END $$;
--> statement-breakpoint
UPDATE "User" SET email = lower(email) WHERE email <> lower(email);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_lower_idx" ON "User" USING btree (lower("email"));
