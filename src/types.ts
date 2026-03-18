export interface FirestoreFieldInfo {
  name: string;
  types: string[];   // Firestore CEL type checks (e.g. ["is string", "is int || is float"])
  optional: boolean;
}

export interface FirestoreRuleConfig {
  interfaceName: string;
  path: string;
  strict: boolean;
  allowWrite: string | boolean;  // true, false, or "authRequired"
  allowRead: string | boolean;
  fields: FirestoreFieldInfo[];
}
