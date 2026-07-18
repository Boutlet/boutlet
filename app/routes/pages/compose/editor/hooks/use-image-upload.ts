import { useCallback, useRef, useState } from 'react';

import type { HandledError } from '~/common/types/common.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { safeFetch } from '~/lib/fetch';
import { interpolate } from '~/lib/utils';

import type {
  BlockNoteUploadResult,
  CompleteResponse,
  PresignResponse,
  UploadedImageAsset,
  UploadImageParams,
  UseImageUploadOptions,
} from '../types/upload.types';
import { assertFileAllowed, getErrorMessage } from '../utils/upload-utils';

export function useImageUpload({
  presignPath = '/api/upload/image/presign',
  completePath = '/api/upload/image/complete',
  credentials = 'include',
  accept = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
  maxSizeBytes,
}: UseImageUploadOptions = {}) {
  const { t } = useRootLoaderData();
  const toast = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const latestUploadId = useRef(0);

  // * Presign + Storage 업로드를 처리하는 함수
  const uploadImage = useCallback(
    async (file: File, params?: UploadImageParams): Promise<BlockNoteUploadResult> => {
      const uploadId = ++latestUploadId.current;
      if (isUploading) {
        throw new Error('Another upload is already in progress');
      }
      setIsUploading(true);

      try {
        assertFileAllowed(file, accept, maxSizeBytes);
        const extension = file.name.split('.').pop()?.toLowerCase() || undefined;
        const presignResponse = await safeFetch<PresignResponse, HandledError>(
          presignPath,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials,
            body: JSON.stringify({
              contentType: file.type,
              size: file.size,
              extension,
              fileName: file.name,
              purpose: params?.purpose ?? 'post_block_image',
              ...(params?.paywallKey && { paywallKey: params.paywallKey }),
              ...(params?.channelId && { channelId: params.channelId }),
            }),
          },
        );

        if (presignResponse.ok === false) {
          throw new Error(
            getErrorMessage(presignResponse.data, 'Failed to get presigned URL'),
          );
        }

        const { uploadUrl, key, fileId, url } = presignResponse.data;
        if (!uploadUrl || !key) {
          throw new Error('Presign response is missing uploadUrl or key');
        }

        const putRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': file.type,
          },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error(`Storage upload failed: ${putRes.status}`);
        }
        if (uploadId !== latestUploadId.current) {
          throw new Error('Stale upload result ignored');
        }
        if (!url) {
          throw new Error('Presign response is missing display url');
        }

        return {
          key,
          url,
          contentType: file.type,
          ...(fileId && { fileId }),
        };
      } finally {
        setIsUploading(false);
      }
    },
    [accept, credentials, isUploading, maxSizeBytes, presignPath],
  );

  // * 업로드된 파일의 후처리를 완료하는 함수
  const completeImageUpload = useCallback(
    async (
      params: {
        contentType: string;
        key: string;
        fileId?: string;
      } & UploadImageParams,
    ) => {
      if (isCompleting) {
        throw new Error('Image completion is already in progress');
      }
      setIsCompleting(true);

      try {
        const response = await safeFetch<CompleteResponse, HandledError>(completePath, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials,
          body: JSON.stringify({
            contentType: params.contentType,
            key: params.key,
            purpose: params.purpose ?? 'post_block_image',
            ...(params.fileId && { fileId: params.fileId }),
            ...(params.paywallKey && { paywallKey: params.paywallKey }),
            ...(params.channelId && { channelId: params.channelId }),
          }),
        });
        if (response.ok === false) {
          throw new Error(
            getErrorMessage(response.data, 'Failed to complete image upload'),
          );
        }
        if (!response.data) {
          throw new Error('Complete response is empty');
        }
        if (!response.data.url) {
          throw new Error('Complete response is missing final image url');
        }
        return response.data;
      } finally {
        setIsCompleting(false);
      }
    },
    [completePath, credentials, isCompleting],
  );

  // * 파일을 업로드하고 후처리까지 완료하는 함수
  const uploadImageAsset = useCallback(
    async (file: File, params?: UploadImageParams): Promise<UploadedImageAsset> => {
      setIsProcessing(true);
      try {
        const uploaded = await uploadImage(file, params);
        const completed = await completeImageUpload({
          contentType: uploaded.contentType,
          key: uploaded.key,
          fileId: uploaded.fileId,
          purpose: params?.purpose,
          paywallKey: params?.paywallKey,
          channelId: params?.channelId,
        });
        return {
          key: uploaded.key,
          url: completed.url!,
          contentType: uploaded.contentType,
          fileId: uploaded.fileId,
          status: completed.status ?? 'processing',
          blurhash: completed.blurhash ?? null,
          dominantColorHex: completed.dominantColorHex ?? null,
          width: completed.width ?? null,
          height: completed.height ?? null,
        };
      } catch (error) {
        console.error('Image upload error:', error);
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    [completeImageUpload, uploadImage],
  );

  // * BlockNote 에디터에 전달할 uploadFile 함수
  const uploadFile = useCallback(
    (file: File): Promise<string> => {
      const task = (async () => {
        const uploaded = await uploadImageAsset(file, {
          purpose: 'post_block_image',
        });
        return uploaded.url;
      })();
      return toast.promise(task, {
        loading: interpolate(t.sideBar.feed.media.uploading, { fileName: file.name }),
        success: () =>
          interpolate(t.sideBar.feed.media.uploadSuccess, { fileName: file.name }),
        error: (err: Error) =>
          err.message ||
          interpolate(t.sideBar.feed.media.uploadFailed, { fileName: file.name }),
      });
    },
    [toast, t, uploadImageAsset],
  );

  // * Paywall 썸네일 업로드 함수
  const uploadPaywallThumbnail = useCallback(
    (file: File, params?: { paywallKey?: string }) => {
      const task = uploadImageAsset(file, {
        purpose: 'paywall_thumbnail',
        paywallKey: params?.paywallKey,
      });
      return toast.promise(task, {
        loading: interpolate(t.sideBar.feed.media.uploading, { fileName: file.name }),
        success: () =>
          interpolate(t.sideBar.feed.media.uploadSuccess, { fileName: file.name }),
        error: (err: Error) =>
          err.message ||
          interpolate(t.sideBar.feed.media.uploadFailed, { fileName: file.name }),
      });
    },
    [toast, t, uploadImageAsset],
  );

  // * 채널 커버 업로드 함수
  const uploadChannelCover = useCallback(
    (file: File, params: { channelId: string }) => {
      const task = uploadImageAsset(file, {
        purpose: 'channel_cover',
        channelId: params.channelId,
      });
      return toast.promise(task, {
        loading: interpolate(t.sideBar.feed.media.uploading, { fileName: file.name }),
        success: () =>
          interpolate(t.sideBar.feed.media.uploadSuccess, { fileName: file.name }),
        error: (err: Error) =>
          err.message ||
          interpolate(t.sideBar.feed.media.uploadFailed, { fileName: file.name }),
      });
    },
    [toast, t, uploadImageAsset],
  );

  return {
    isProcessing,
    isUploading,
    isCompleting,
    uploadImage,
    completeImageUpload,
    uploadImageAsset,
    uploadFile,
    uploadPaywallThumbnail,
    uploadChannelCover,
  };
}
