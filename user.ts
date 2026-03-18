/**
 * @firestore-rule
 * @path /posts/{postId}
 * @strict
 * @allowWrite authRequired
 * @allowRead authRequired
 */
interface Post {
  title: string;
  content: string;
}

