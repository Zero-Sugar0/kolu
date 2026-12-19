import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readAllPages } from "@/lib/voice/paging";

// A fake list of ids in order, served the way the database serves them: after a cursor.
function serve(list: string[]) {
  return (after: string | null, size: number): Promise<string[]> => {
    const start = after === null ? 0 : list.indexOf(after) + 1;
    return Promise.resolve(list.slice(start, start + size));
  };
}

const ids = (count: number) =>
  Array.from(
    { length: count },
    (_, i) => `owner-${String(i).padStart(5, "0")}`
  );

describe("readAllPages", () => {
  it("reads every id across several pages, in order, with none repeated", async () => {
    const all = ids(1234);
    const read = await readAllPages((after) => serve(all)(after, 500), 500);
    assert.deepEqual(read, all);
  });

  it("stops on a short last page", async () => {
    const all = ids(7);
    const read = await readAllPages((after) => serve(all)(after, 3), 3);
    assert.deepEqual(read, all);
  });

  it("reads exactly one full page and stops when the next page is empty", async () => {
    const all = ids(500);
    const read = await readAllPages((after) => serve(all)(after, 500), 500);
    assert.equal(read.length, 500);
  });

  it("returns nothing when there is nothing to bill", async () => {
    const read = await readAllPages((after) => serve([])(after, 500), 500);
    assert.deepEqual(read, []);
  });
});
