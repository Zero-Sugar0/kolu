import assert from "node:assert/strict";
import { describe, it } from "node:test";
import postgres from "postgres";

const url = process.env.POSTGRES_URL;

describe("meeting transcript append SQL", () => {
  it("appends a line, skips a duplicate id, and survives a non-array transcript", async (t) => {
    if (!url) {
      t.skip("POSTGRES_URL is not set");
      return;
    }
    const sql = postgres(url, { max: 1 });
    try {
      await sql`DROP TABLE IF EXISTS meeting_transcript_append_check`;
      await sql`
        CREATE TABLE meeting_transcript_append_check (
          id text primary key,
          transcript json not null default '[]'::json
        )
      `;
      await sql`
        INSERT INTO meeting_transcript_append_check (id, transcript) VALUES
          ('empty', '[]'::json),
          ('dup', '[{"id":"line-1","text":"Hi"}]'::json),
          ('object', '{"oops":true}'::json)
      `;

      const append = async (id: string, lineId: string, text: string) => {
        const line = sql.json([{ id: lineId, text }]);
        await sql`
          UPDATE meeting_transcript_append_check
          SET transcript = (
            CASE
              WHEN jsonb_typeof(
                COALESCE(transcript::jsonb, '[]'::jsonb)
              ) IS DISTINCT FROM 'array'
              THEN ${line}::jsonb
              WHEN EXISTS (
                SELECT 1
                FROM jsonb_array_elements(
                  COALESCE(transcript::jsonb, '[]'::jsonb)
                ) AS elem
                WHERE elem->>'id' = ${lineId}
              )
              THEN COALESCE(transcript::jsonb, '[]'::jsonb)
              ELSE COALESCE(transcript::jsonb, '[]'::jsonb)
                || ${line}::jsonb
            END
          )::json
          WHERE id = ${id}
        `;
      };

      await append("empty", "line-2", "Hello");
      await append("dup", "line-1", "Hi again");
      await append("object", "line-3", "Recovered");

      const rows = await sql<
        { id: string; transcript: string }[]
      >`SELECT id, transcript::text AS transcript FROM meeting_transcript_append_check ORDER BY id`;
      const byId = Object.fromEntries(
        rows.map((row) => [row.id, JSON.parse(row.transcript)])
      );
      assert.deepEqual(byId.empty, [{ id: "line-2", text: "Hello" }]);
      assert.deepEqual(byId.dup, [{ id: "line-1", text: "Hi" }]);
      assert.deepEqual(byId.object, [{ id: "line-3", text: "Recovered" }]);
    } finally {
      await sql`DROP TABLE IF EXISTS meeting_transcript_append_check`;
      await sql.end();
    }
  });
});
