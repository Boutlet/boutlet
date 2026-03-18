export type CommentFlagResponse = {
  flagId: string;
  commentId: string;
  reporterId: string;
  reason: string;
  status: string;
  flagCount: number;
  createdAt: string;
};
