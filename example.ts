/**
 * @firestore-rule
 * @path /users/{userId}
 * @strict
 * @allowWrite
 * @allowRead authRequired
 */
export interface UserProfile {
  displayName: string;
  age: number | string;
  isPremium: boolean;
  websiteUrl?: string;
}
