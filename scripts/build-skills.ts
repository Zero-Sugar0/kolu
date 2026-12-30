// Checks every skill under .yed/skills and writes lib/skills/generated.ts. Run after changing a skill:
//   pnpm exec tsx scripts/build-skills.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { collectSkills, renderBodies, renderModule } from "../lib/skills/build";

const root = join(process.cwd(), ".yed", "skills");
const { errors, skills } = collectSkills(root);
if (errors.length > 0) {
  for (const error of errors) {
    console.error(`skill error: ${error}`);
  }
  process.exit(1);
}
writeFileSync(
  join(process.cwd(), "lib", "skills", "generated.ts"),
  renderModule(skills)
);
writeFileSync(
  join(process.cwd(), "lib", "skills", "bodies.json"),
  renderBodies(skills)
);
console.log(`Built ${skills.length} skills.`);
