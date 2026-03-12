import type { Avatar, Post, PostDocument } from '@prisma/client';

import type { ToSafeJson } from './serialize.types';

// V1.0
export type SafeAvatar = ToSafeJson<Avatar>;
export type SafePostWithDocument = ToSafeJson<Post & { document: PostDocument }>;
