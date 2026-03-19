import { useCallback, useRef, useState } from 'react';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { safeFetch } from '~/lib/fetch';
import { interpolate } from '~/lib/utils';

type HandledError = {
  error?: {
    message?: string;
    path?: string;
  };
};

type PresignResponse = {
  uploadUrl: string;
  key: string;
  fileId?: string;
  url?: string; // 서버가 최종 공개 URL 또는 임시 표시용 URL을 줄 수 있음
};

type CompleteResponse = {
  status?: 'processing' | 'ready';
  blurhash?: string | null;
  variants?: Record<string, string> | null;
  url?: string; // 후처리 완료 후 최종 대표 URL
};

export type BlockNoteUploadResult = {
  key: string;
  url: string;
  contentType: string;
  fileId?: string;
};

type UseImageUploadOptions = {
  presignPath?: string;
  completePath?: string;
  credentials?: RequestCredentials;
  accept?: string[];
  maxSizeBytes?: number;
};

function assertFileAllowed(file: File, accept?: string[], maxSizeBytes?: number) {
  if (accept?.length && !accept.includes(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }

  if (maxSizeBytes != null && file.size > maxSizeBytes) {
    throw new Error(`File too large: ${file.size} bytes`);
  }
}

function getErrorMessage(error: HandledError | undefined, fallback: string) {
  return error?.error?.message || fallback;
}

/**
 * BlockNote uploadFile(file)에 바로 연결 가능한 업로드 훅
 * - 원본 파일 그대로 presigned PUT 업로드
 * - presign 응답에서 uploadUrl을 받아 PUT 수행
 * - complete 호출까지 성공해야 최종 성공 처리
 * - toast는 uploadFile의 toast.promise에서만 관리
 */
export function useImageUpload({
  presignPath = '/upload/image/presign',
  completePath = '/upload/image/complete',
  credentials = 'include',
  accept = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
  maxSizeBytes,
}: UseImageUploadOptions = {}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  const latestUploadId = useRef(0);

  const { t } = useRootLoaderData();
  const toast = useToast();

  const uploadImage = useCallback(
    async (file: File): Promise<BlockNoteUploadResult> => {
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

  const completeImageUpload = useCallback(
    async (params: { contentType: string; key: string; fileId?: string }) => {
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
            ...(params.fileId && { fileId: params.fileId }),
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

  /**
   * BlockNote에서 요구하는 업로드 함수
   * - upload + complete 둘 다 성공해야 최종 URL 반환
   * - 실패하면 toast.promise가 error 상태로 전환됨
   */
  const uploadFile = useCallback(
    (file: File): Promise<string> => {
      const task = (async () => {
        setIsProcessing(true);

        try {
          const uploaded = await uploadImage(file);

          const completed = await completeImageUpload({
            contentType: uploaded.contentType,
            key: uploaded.key,
            fileId: uploaded.fileId,
          });

          return completed.url!;
        } catch (error) {
          console.error('Image upload error:', error);
          throw error;
        } finally {
          setIsProcessing(false);
        }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [completeImageUpload, toast, uploadImage],
  );

  return {
    isProcessing,
    isUploading,
    isCompleting,
    uploadImage,
    completeImageUpload,
    uploadFile,
  };
}
