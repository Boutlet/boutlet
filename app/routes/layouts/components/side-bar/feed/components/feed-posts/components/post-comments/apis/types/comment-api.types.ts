export type CommentCreateResponse = {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  status: string;
  mentionCount: number;
  createdAt: string;
  updatedAt: string;
};
