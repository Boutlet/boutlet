import type { Avatar } from '@prisma/client';
import { useState } from 'react';

import { getCroppedSquareBlob } from '~/lib/crop-image';
import { fetchJson } from '~/lib/utils';

export function useAvatarUpload(s3DomainUrl: string) {
  const [isUploading, setIsUploading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  async function uploadAvatar(
    imageSrc: string,
    croppedAreaPixels: { x: number; y: number; width: number; height: number },
  ): Promise<{ contentType: string; key: string; url: string }> {
    if (isUploading) return;
    setIsUploading(true);
    try {
      // 1) crop → Blob (정사각형 512)
      const blob = await getCroppedSquareBlob(
        imageSrc,
        {
          x: Math.round(croppedAreaPixels.x),
          y: Math.round(croppedAreaPixels.y),
          width: Math.round(croppedAreaPixels.width),
          height: Math.round(croppedAreaPixels.height),
        },
        { mime: 'image/jpeg', quality: 0.92, size: 512 },
      );
      const file = new File([blob], 'avatar.jpg', { type: blob.type });
      // 2) 서버에 presigned url 요청
      const { uploadUrl, key } = await fetchJson<{
        uploadUrl: string;
        key: string;
        message?: string;
      }>('/avatar/presign', {
        method: 'POST',
        // 서버에서 파일명/타입/사이즈를 보고 key 생성
        body: JSON.stringify({
          contentType: file.type,
          size: file.size,
          extension: 'jpg',
        }),
        credentials: 'include', // 쿠키 인증이면 필요
      });
      if (!uploadUrl) {
        throw new Error('Presign URL not received');
      }
      // 3) S3로 직접 PUT 업로드
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type,
        },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`S3 upload failed: ${putRes.status}`);
      }
      return { contentType: file.type, key, url: `${s3DomainUrl}/${key}` };
    } catch (error) {
      console.error('Avatar upload error:', error);
    } finally {
      setIsUploading(false);
    }
  }

  async function completeAvatarUpload(contentType: string, key: string) {
    if (isCompleting) return;
    setIsCompleting(true);
    try {
      const res = await fetchJson<{ avatars: Avatar[] }>('/avatar/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentType, key }),
        credentials: 'include',
      });
      if (!res.avatars) {
        throw new Error('Avatar update failed');
      }
      return res.avatars;
    } catch (error) {
      console.error('Complete avatar upload error:', error);
    } finally {
      setIsCompleting(false);
    }
  }

  return { isUploading, isCompleting, uploadAvatar, completeAvatarUpload };
}
