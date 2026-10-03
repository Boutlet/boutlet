/** Shared by official social widgets; expanding must retain their existing iframe. */
export type SocialEmbedPreviewState = { pending: boolean; truncated: boolean };
export type SocialEmbedPreview = { maxHeight?: number; onExpand?: () => void };
