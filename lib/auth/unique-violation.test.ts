import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isUniqueViolation } from "@/lib/db/unique-violation";
import { YedError } from "@/lib/errors";

describe("unique email violations", () => {
  it("recognises a Postgres unique_violation, including when it is wrapped", () => {
    const pgError = Object.assign(new Error("duplicate key"), {
      code: "23505",
    });
    assert.equal(isUniqueViolation(pgError), true);
    assert.equal(
      isUniqueViolation(
        new YedError("bad_request:database", { cause: pgError })
      ),
      true
    );
    assert.equal(isUniqueViolation(new Error("nope")), false);
    assert.equal(isUniqueViolation(null), false);
  });
});
