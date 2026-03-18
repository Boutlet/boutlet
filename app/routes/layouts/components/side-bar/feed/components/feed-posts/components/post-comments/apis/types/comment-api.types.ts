export type CommentDeleteResponse = {
  commentId: string;
  status: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
};
