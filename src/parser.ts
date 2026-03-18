import ts from "typescript";
import type { FirestoreRuleConfig, FirestoreFieldInfo } from "./types.js";

/**
 * Parse a TypeScript file and extract all interfaces marked with @firestore-rule.
 */
export function parseFile(filePath: string): FirestoreRuleConfig[] {
  const program = ts.createProgram([filePath], {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
  });
  const sourceFile = program.getSourceFile(filePath);
  if (!sourceFile) {
    throw new Error(`Could not load source file: ${filePath}`);
  }
  const checker = program.getTypeChecker();
  const results: FirestoreRuleConfig[] = [];

  ts.forEachChild(sourceFile, (node) => {
    if (ts.isInterfaceDeclaration(node)) {
      const config = tryParseInterface(node, checker, sourceFile);
      if (config) {
        results.push(config);
      }
    }
  });

  return results;
}

function tryParseInterface(
  node: ts.InterfaceDeclaration,
  checker: ts.TypeChecker,
  sourceFile: ts.SourceFile
): FirestoreRuleConfig | null {
  const jsDocTags = ts.getJSDocTags(node);
  const hasFirestoreRule = jsDocTags.some(
    (tag) => tag.tagName.text === "firestore-rule"
  );
  if (!hasFirestoreRule) return null;

  const interfaceName = node.name.text;
  const path = getTagValue(jsDocTags, "path") ?? `/${interfaceName.toLowerCase()}s/{docId}`;
  const strict = jsDocTags.some((tag) => tag.tagName.text === "strict");
  const allowWrite = parseAllowTag(jsDocTags, "allowWrite");
  const allowRead = parseAllowTag(jsDocTags, "allowRead");

  const fields: FirestoreFieldInfo[] = node.members
    .filter(ts.isPropertySignature)
    .map((member) => parseField(member, checker));

  return { interfaceName, path, strict, allowWrite, allowRead, fields };
}

function getTagValue(tags: readonly ts.JSDocTag[], tagName: string): string | undefined {
  const tag = tags.find((t) => t.tagName.text === tagName);
  if (!tag || !tag.comment) return undefined;
  return typeof tag.comment === "string"
    ? tag.comment.trim()
    : tag.comment.map((c) => c.text).join("").trim();
}

function parseAllowTag(tags: readonly ts.JSDocTag[], tagName: string): string | boolean {
  const tag = tags.find((t) => t.tagName.text === tagName);
  if (!tag) return false;
  const value = tag.comment
    ? typeof tag.comment === "string"
      ? tag.comment.trim()
      : tag.comment.map((c) => c.text).join("").trim()
    : "";
  if (value === "authRequired") return "authRequired";
  return true;
}

function parseField(
  member: ts.PropertySignature,
  checker: ts.TypeChecker
): FirestoreFieldInfo {
  const name = member.name.getText();
  const optional = !!member.questionToken;
  const type = member.type;
  const types = type ? resolveType(type, checker) : ["is string"];
  return { name, types, optional };
}

/**
 * Recursively resolve a TypeNode into an array of Firestore CEL type checks.
 * For union types (A | B), each branch becomes a separate entry.
 */
function resolveType(typeNode: ts.TypeNode, checker: ts.TypeChecker): string[] {
  if (ts.isUnionTypeNode(typeNode)) {
    return typeNode.types.flatMap((t) => resolveType(t, checker));
  }

  if (ts.isParenthesizedTypeNode(typeNode)) {
    return resolveType(typeNode.type, checker);
  }

  if (typeNode.kind === ts.SyntaxKind.StringKeyword) {
    return ["is string"];
  }
  if (typeNode.kind === ts.SyntaxKind.NumberKeyword) {
    return ["is int", "is float"];
  }
  if (typeNode.kind === ts.SyntaxKind.BooleanKeyword) {
    return ["is bool"];
  }
  if (ts.isLiteralTypeNode(typeNode)) {
    if (typeNode.literal.kind === ts.SyntaxKind.NullKeyword) {
      return ["== null"];
    }
  }

  // Fallback: use the type checker to get a string representation
  const typeAtNode = checker.getTypeAtLocation(typeNode);
  const typeStr = checker.typeToString(typeAtNode);
  return [`is ${typeStr}`];
}
