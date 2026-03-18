export { parseFile } from "./src/parser.js";
export { generateRules } from "./src/generator.js";
export type { FirestoreRuleConfig, FirestoreFieldInfo } from "./src/types.js";

import { parseFile } from "./src/parser.js";
import { generateRules } from "./src/generator.js";
import path from "node:path";
import fs from "node:fs";

/**
 * CLI entry point:  npx tsx index.ts <file.ts> [--out <output.rules>]
 */
function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("Usage: npx tsx index.ts <file.ts> [--out <output.rules>]");
    process.exit(1);
  }

  const inputFile = path.resolve(args[0]);
  const outFlagIndex = args.indexOf("--out");
  const outputFile =
    outFlagIndex !== -1 && args[outFlagIndex + 1]
      ? path.resolve(args[outFlagIndex + 1])
      : null;

  if (!fs.existsSync(inputFile)) {
    console.error(`File not found: ${inputFile}`);
    process.exit(1);
  }

  const configs = parseFile(inputFile);
  if (configs.length === 0) {
    console.error("No interfaces with @firestore-rule found in the file.");
    process.exit(1);
  }

  const rules = generateRules(configs);

  if (outputFile) {
    fs.writeFileSync(outputFile, rules, "utf-8");
    console.log(`Firestore rules written to ${outputFile}`);
  } else {
    console.log(rules);
  }
}

main();
