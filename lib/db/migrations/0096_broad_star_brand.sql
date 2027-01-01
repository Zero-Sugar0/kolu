-- Make User.email unique ignoring case. Duplicate guest rows are rewritten
-- first: the oldest row keeps its email, and each later guest row gets that
-- email plus '-' plus its id. Remaining non-guest duplicates abort. This
-- migration never deletes accounts.
-- Production pre-check (guest duplicates are rewritten; other duplicates must
-- return no rows before deploy):
--   SELECT lower(email) AS email, count(*) AS n,
--          array_agg(id ORDER BY "createdAt") AS ids,
--          array_agg(email ORDER BY "createdAt") AS stored
--   FROM "User"
--   GROUP BY lower(email)
--   HAVING count(*) > 1;
UPDATE "User" AS target
SET email = CASE
  WHEN char_length(target.email || '-' || target.id::text) <= 64
    THEN target.email || '-' || target.id::text
  ELSE 'guest-' || target.id::text
END
FROM (
  SELECT ranked.id
  FROM (
    SELECT
      id,
      row_number() OVER (
        PARTITION BY lower(email)
        ORDER BY "createdAt", id
      ) AS rn,
      bool_and(
        lower(email) ~ '^guest-(?:[0-9]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9]+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'
      ) OVER (PARTITION BY lower(email)) AS all_guests,
      count(*) OVER (PARTITION BY lower(email)) AS n
    FROM "User"
  ) AS ranked
  WHERE ranked.n > 1
    AND ranked.rn > 1
    AND ranked.all_guests
) AS extras
WHERE target.id = extras.id;
--> statement-breakpoint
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
