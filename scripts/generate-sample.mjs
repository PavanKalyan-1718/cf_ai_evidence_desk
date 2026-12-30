import { readFileSync } from "node:fs";
const sample = JSON.parse(
  readFileSync(new URL("../examples/evidence.json", import.meta.url), "utf8"),
);
for (const item of sample.inventory) item.observedAt = new Date().toISOString();
process.stdout.write(JSON.stringify(sample, null, 2) + "\n");
