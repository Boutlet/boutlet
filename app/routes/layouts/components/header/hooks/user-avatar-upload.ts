import { useState } from 'react';

import type { HandledError } from '~/common/types/common.types';
import type { SafeAvatar } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';

interface CropAreaPixels {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PresignAvatarResponse {
  fileId: string;
  uploadUrl: string;
  key: string;
}

interface CompleteAvatarResponse {
  avatar: SafeAvatar;
}

export function useAvatarUpload(targetUserId?: string) {
  const [isUploading, setIsUploading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  async function uploadAvatar(file: File): Promise<{
    fileId: string;
    contentType: string;
    key: string;
  } | null> {
    if (isUploading) return null;

    setIsUploading(true);

    try {
      const contentType = file.type || 'application/octet-stream';
      const extension =
        file.name.split('.').pop()?.toLowerCase() || contentType.split('/')[1] || 'bin';

      // 1) presign 요청
      const presignResponse = await safeFetch<PresignAvatarResponse, HandledError>(
        '/api/upload/avatar/presign',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            contentType,
            size: file.size,
            extension,
            originalName: file.name,
            ...(targetUserId && { targetUserId }),
          }),
        },
      );

      if (presignResponse.ok === false) {
        throw new Error(
          presignResponse.data?.error?.message || 'Failed to get presigned URL',
        );
      }

      const { fileId, uploadUrl, key } = presignResponse.data;

      if (!uploadUrl || !fileId || !key) {
        throw new Error('Invalid presign response');
      }

      // 2) 원본 파일 그대로 S3 PUT
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
        },
        body: file,
      });

      if (!putRes.ok) {
        throw new Error(`S3 upload failed: ${putRes.status}`);
      }

      return {
        fileId,
        contentType,
        key,
      };
    } catch (error) {
      console.error('Avatar upload failed:', error);
      return null;
    } finally {
      setIsUploading(false);
    }
  }

  async function completeAvatarUpload(params: {
    fileId: string;
    contentType: string;
    key: string;
    crop: CropAreaPixels;
  }): Promise<SafeAvatar | null> {
    if (isCompleting) return null;

    setIsCompleting(true);

    try {
      const response = await safeFetch<CompleteAvatarResponse, HandledError>(
        '/api/upload/avatar/complete',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            fileId: params.fileId,
            contentType: params.contentType,
            key: params.key,
            ...(targetUserId && { targetUserId }),
            crop: {
              x: Math.round(params.crop.x),
              y: Math.round(params.crop.y),
              width: Math.round(params.crop.width),
              height: Math.round(params.crop.height),
            },
          }),
        },
      );

      if (response.ok === false) {
        console.error(response.data?.error?.message || 'Complete avatar upload failed');
        return null;
      }

      if (!response.data?.avatar) {
        console.error('No avatar returned after completing upload');
        return null;
      }

      return response.data.avatar;
    } catch (error) {
      console.error('Complete avatar upload failed:', error);
      return null;
    } finally {
      setIsCompleting(false);
    }
  }

  return {
    isUploading,
    isCompleting,
    uploadAvatar,
    completeAvatarUpload,
  };
}
