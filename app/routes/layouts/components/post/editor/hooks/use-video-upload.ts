import { useCallback, useRef, useState } from 'react';

import type { HandledError } from '~/common/types/common.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { safeFetch } from '~/lib/fetch';
import { interpolate } from '~/lib/utils';

import type {
  BlockNoteUploadResult,
  PresignResponse,
  UploadedVideoAsset,
  UploadVideoParams,
  UseVideoUploadOptions,
  VideoCompleteResponse,
} from '../types/upload.types';
import {
  assertFileAllowed,
  assertVideoDurationWithinLimit,
  getErrorMessage,
  VIDEO_ALLOWED_MIME_SET,
  VIDEO_MAX_BYTES,
} from '../utils/upload-utils';

const VIDEO_ACCEPT = [...VIDEO_ALLOWED_MIME_SET];

export function useVideoUpload({
  presignPath = '/api/upload/video/presign',
  completePath = '/api/upload/video/complete',
  credentials = 'include',
  maxSizeBytes = VIDEO_MAX_BYTES,
}: UseVideoUploadOptions = {}) {
  const { t } = useRootLoaderData();
  const toast = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const latestUploadId = useRef(0);

  const uploadVideo = useCallback(
    async (file: File, params?: UploadVideoParams): Promise<BlockNoteUploadResult> => {
      const uploadId = ++latestUploadId.current;
      if (isUploading) {
        throw new Error('Another upload is already in progress');
      }
      setIsUploading(true);

      try {
        assertFileAllowed(file, VIDEO_ACCEPT, maxSizeBytes);
        await assertVideoDurationWithinLimit(file);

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
              purpose: params?.purpose ?? 'post_block_video',
              ...(params?.isProtected != null && { isProtected: params.isProtected }),
              ...(params?.paywallKey && { paywallKey: params.paywallKey }),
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
    [credentials, isUploading, maxSizeBytes, presignPath],
  );

  const completeVideoUpload = useCallback(
    async (
      params: {
        contentType: string;
        key: string;
        fileId: string;
      } & UploadVideoParams,
    ) => {
      if (isCompleting) {
        throw new Error('Video completion is already in progress');
      }
      setIsCompleting(true);

      try {
        const response = await safeFetch<VideoCompleteResponse, HandledError>(
          completePath,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials,
            body: JSON.stringify({
              fileId: params.fileId,
              contentType: params.contentType,
              key: params.key,
              purpose: params.purpose ?? 'post_block_video',
              ...(params.isProtected != null && { isProtected: params.isProtected }),
              ...(params.paywallKey && { paywallKey: params.paywallKey }),
            }),
          },
        );
        if (response.ok === false) {
          throw new Error(
            getErrorMessage(response.data, 'Failed to complete video upload'),
          );
        }
        if (!response.data) {
          throw new Error('Complete response is empty');
        }
        if (!response.data.url) {
          throw new Error('Complete response is missing final video url');
        }
        return response.data;
      } finally {
        setIsCompleting(false);
      }
    },
    [completePath, credentials, isCompleting],
  );

  const uploadVideoAsset = useCallback(
    async (file: File, params?: UploadVideoParams): Promise<UploadedVideoAsset> => {
      setIsProcessing(true);
      try {
        const uploaded = await uploadVideo(file, params);
        if (!uploaded.fileId) {
          throw new Error('Presign response is missing fileId');
        }
        const completed = await completeVideoUpload({
          contentType: uploaded.contentType,
          key: uploaded.key,
          fileId: uploaded.fileId,
          purpose: params?.purpose,
          paywallKey: params?.paywallKey,
          isProtected: params?.isProtected,
        });
        return {
          key: uploaded.key,
          url: completed.url,
          contentType: uploaded.contentType,
          fileId: completed.fileId,
          status: completed.status ?? 'processing',
          width: completed.width ?? null,
          height: completed.height ?? null,
          durationMs: completed.durationMs ?? null,
        };
      } catch (error) {
        console.error('Video upload error:', error);
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    [completeVideoUpload, uploadVideo],
  );

  const uploadFile = useCallback(
    (file: File, params?: UploadVideoParams): Promise<string> => {
      const task = (async () => {
        const uploaded = await uploadVideoAsset(file, {
          purpose: params?.purpose ?? 'post_block_video',
          paywallKey: params?.paywallKey,
          isProtected: params?.isProtected,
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
    [toast, t, uploadVideoAsset],
  );

  const uploadPaywallBlockVideo = useCallback(
    (file: File, params: { paywallKey: string }) => {
      const task = uploadVideoAsset(file, {
        purpose: 'paywall_block_video',
        paywallKey: params.paywallKey,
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
    [toast, t, uploadVideoAsset],
  );

  return {
    isProcessing,
    isUploading,
    isCompleting,
    uploadVideo,
    completeVideoUpload,
    uploadVideoAsset,
    uploadFile,
    uploadPaywallBlockVideo,
  };
}
