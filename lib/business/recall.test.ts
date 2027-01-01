import assert from "node:assert/strict";
import { test } from "node:test";
import { queryTerms, scoreText } from "@/lib/business/recall";

test("query terms drop short words and duplicates", () => {
  assert.deepEqual(queryTerms("The VAT, vat rate a"), ["the", "vat", "rate"]);
});

test("a record scores by how many query terms it contains", () => {
  const terms = queryTerms("vat rate");
  assert.equal(scoreText("Standard VAT rate is 15%", terms), 2);
  assert.equal(scoreText("Office hours", terms), 0);
});
