import type { FirestoreRuleConfig, FirestoreFieldInfo } from "./types.js";

/**
 * Generate the complete Firestore Security Rules output for a set of parsed configs.
 */
export function generateRules(configs: FirestoreRuleConfig[]): string {
  const parts: string[] = [
    "rules_version = '2';",
    "",
    "service cloud.firestore {",
    "  match /databases/(default)/documents {",
    "",
  ];

  for (const config of configs) {
    parts.push(generateValidationFunction(config));
    parts.push("");
    parts.push(generateMatchBlock(config));
    parts.push("");
  }

  parts.push("  }");
  parts.push("}");
  return parts.join("\n");
}

function generateValidationFunction(config: FirestoreRuleConfig): string {
  const fnName = `is${config.interfaceName}`;
  const conditions = config.fields.map((field) => fieldCondition(field));

  if (config.strict) {
    const allKeys = config.fields.map((f) => `'${f.name}'`).join(", ");
    conditions.push(`data.keys().hasOnly([${allKeys}])`);
  }

  const body = conditions.map((c) => `        && ${c}`).join("\n");
  // Replace first "&&" with "return"
  const formattedBody = body.replace("&&", "return");

  return [
    `    function ${fnName}(data) {`,
    formattedBody + ";",
    `    }`,
  ].join("\n");
}

function fieldCondition(field: FirestoreFieldInfo): string {
  const checks = field.types
    .map((t) => `data.${field.name} ${t}`)
    .join(" || ");

  const typeCheck = field.types.length > 1 ? `(${checks})` : checks;

  if (field.optional) {
    return `(!('${field.name}' in data) || ${typeCheck})`;
  }
  return typeCheck;
}

function generateMatchBlock(config: FirestoreRuleConfig): string {
  const fnName = `is${config.interfaceName}`;
  const lines: string[] = [];
  lines.push(`    match ${config.path} {`);

  if (config.allowRead !== false) {
    const condition = resolveCondition(config.allowRead, fnName, "read");
    lines.push(`      allow read: if ${condition};`);
  }

  if (config.allowWrite !== false) {
    const condition = resolveCondition(config.allowWrite, fnName, "write");
    lines.push(`      allow write: if ${condition};`);
  }

  lines.push(`    }`);
  return lines.join("\n");
}

function resolveCondition(
  allow: string | boolean,
  fnName: string,
  operation: "read" | "write"
): string {
  const validationCheck =
    operation === "write" ? `${fnName}(request.resource.data)` : "true";

  if (allow === "authRequired") {
    return operation === "write"
      ? `request.auth != null && ${validationCheck}`
      : "request.auth != null";
  }

  return validationCheck;
}
