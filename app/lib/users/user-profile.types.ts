import type { AuthorPreview } from '~/common/types/data.types';
export type PublicUserProfile = AuthorPreview;
export const userProfilePath = (handle: string) =>
  `/@${encodeURIComponent(handle.replace(/^@/, ''))}`;
