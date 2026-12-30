import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  createMemoryFile,
  getMemoryFile,
  MEMORY_FILE_EXISTS_ERROR,
  MemoryFileExistsError,
  writeMemoryFile,
} from "@/lib/business/memory-files";
import { db } from "@/lib/db/queries";

// Runs only against a real database (POSTGRES_URL). Create must refuse a name
// that already exists after normalization, including Profile.md vs profile.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("createMemoryFile", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = await db.execute<{ id: string }>(
      sql`INSERT INTO "User" (email) VALUES (${`memory-create-${Date.now()}@example.test`}) RETURNING id`
    );
    userId = (rows as unknown as { id: string }[])[0].id;
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
    await db.$client.end({ timeout: 5 });
  });

  it("refuses a normalized name that already exists and leaves the file unchanged", async () => {
    await writeMemoryFile({
      content: "Owner notes stay.",
      description: "Profile",
      mode: "replace",
      rawName: "profile",
      userId,
      writtenBy: "owner",
    });

    await assert.rejects(
      () =>
        createMemoryFile({
          content: "This must not replace the profile.",
          rawName: "Profile.md",
          userId,
        }),
      (error: unknown) =>
        error instanceof MemoryFileExistsError &&
        error.message === MEMORY_FILE_EXISTS_ERROR
    );

    const file = await getMemoryFile(userId, "profile");
    assert.equal(file?.content, "Owner notes stay.");
    assert.equal(file?.description, "Profile");
  });

  it("creates a file when the normalized name is free", async () => {
    const saved = await createMemoryFile({
      content: "Project notes.",
      description: "Project",
      rawName: "Project-Notes.md",
      userId,
    });
    assert.equal(saved.name, "project-notes");
    assert.equal(saved.content, "Project notes.");
    assert.equal(saved.writtenBy, "owner");
  });
});
