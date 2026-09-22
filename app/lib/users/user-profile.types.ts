import type { AuthorPreview } from '~/common/types/data.types';
export type PublicUserProfile = Omit<AuthorPreview, 'email'>;
export const userProfilePath = (handle: string) =>
  `/@${encodeURIComponent(handle.replace(/^@/, ''))}`;
