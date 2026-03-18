export type CommentCreateResponse = {
  commentId: string;
  postId: string;
  authorId: string;
  content: string;
  status: string;
  mentionCount: number;
  createdAt: string;
  updatedAt: string;
};

export type CommentDeleteResponse = {
  commentId: string;
  status: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
};
