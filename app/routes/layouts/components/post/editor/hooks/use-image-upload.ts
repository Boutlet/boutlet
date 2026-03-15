import { useCallback, useRef, useState } from 'react';

import { safeFetch } from '~/lib/fetch';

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
 * - complete 호출로 서버 후처리 트리거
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

        // 1) presign 요청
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

        // 2) 스토리지로 직접 PUT 업로드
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

        // 최신 업로드 요청만 반영
        if (uploadId !== latestUploadId.current) {
          throw new Error('Stale upload result ignored');
        }

        // 표시용 URL은 서버가 내려준 값을 우선 사용
        // 서버가 아직 안 주는 경우에는 complete 후 URL을 갱신할 수 있게 key 기반 fallback도 가능
        const resolvedUrl = url;
        if (!resolvedUrl) {
          throw new Error('Presign response is missing display url');
        }

        return {
          key,
          url: resolvedUrl,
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
      if (isCompleting) return null;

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

        return response.data;
      } finally {
        setIsCompleting(false);
      }
    },
    [completePath, credentials, isCompleting],
  );

  /**
   * BlockNote에서 요구하는 업로드 함수
   * 최종적으로는 표시 가능한 URL string만 반환
   */
  const uploadFile = useCallback(
    async (file: File): Promise<string> => {
      setIsProcessing(true);

      try {
        const uploaded = await uploadImage(file);

        // 후처리는 실패하더라도 본문에는 일단 이미지가 보이게
        try {
          const completed = await completeImageUpload({
            contentType: uploaded.contentType,
            key: uploaded.key,
            fileId: uploaded.fileId,
          });

          // 서버가 후처리 이후 대표 URL을 새로 주면 그것을 우선 사용
          if (completed?.url) {
            return completed.url;
          }
        } catch (error) {
          console.error('Complete image upload error:', error);
        }

        return uploaded.url;
      } catch (error) {
        console.error('Image upload error:', error);
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    [completeImageUpload, uploadImage],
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
