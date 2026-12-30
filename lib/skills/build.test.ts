import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { collectSkills, renderBodies, renderModule } from "@/lib/skills/build";

const root = join(process.cwd(), ".yed", "skills");

describe("skills build", () => {
  it("every skill in .yed/skills is valid", () => {
    const { errors, skills } = collectSkills(root);
    assert.deepEqual(errors, []);
    assert.ok(
      skills.some((skill) => skill.name === "yed-core" && skill.always)
    );
    assert.ok(skills.some((skill) => skill.name === "memory" && skill.always));
    assert.ok(skills.some((skill) => skill.name === "autopilot-leads"));
  });

  it("the committed generated module matches the skill files", () => {
    const { skills } = collectSkills(root);
    const committed = readFileSync(
      join(process.cwd(), "lib", "skills", "generated.ts"),
      "utf8"
    );
    assert.equal(
      committed,
      renderModule(skills),
      "run: pnpm exec tsx scripts/build-skills.ts"
    );
  });

  it("the committed bodies file matches the skill files", () => {
    const { skills } = collectSkills(root);
    const committed = readFileSync(
      join(process.cwd(), "lib", "skills", "bodies.json"),
      "utf8"
    );
    assert.equal(
      committed,
      renderBodies(skills),
      "run: pnpm exec tsx scripts/build-skills.ts"
    );
  });
});
