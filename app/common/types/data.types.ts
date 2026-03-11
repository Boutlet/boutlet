import type {
  Avatar,
  UserFile,
  UserFileAttachment,
  UserFileDerivative,
} from '@prisma/client';

export type UserFileWithDerivatives = UserFile & {
  derivatives: UserFileDerivative[];
};

export type UserFileWithAttachments = UserFile & {
  derivatives: UserFileDerivative[];
  attachments: UserFileAttachment[];
};

export type AvatarWithFile = Avatar & {
  file: UserFileWithDerivatives;
};
