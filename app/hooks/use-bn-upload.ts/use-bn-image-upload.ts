// use-blocknote-image-upload.ts
import { useCallback, useRef, useState } from 'react';

import { fetchJson } from '~/lib/utils';

type PresignResponse = {
  uploadUrl: string;
  key: string;
  message?: string;
};

type CompleteResponse = {
  // 서버에서 blurhash/variants 등을 돌려주도록 확장 가능
  status?: 'processing' | 'ready';
  blurhash?: string | null;
  variants?: Record<string, string> | null;
};

export type BlockNoteUploadResult = {
  /** S3/R2 object key */
  key: string;
  /** public URL for the uploaded original (or temp) */
  url: string;
  /** file content-type */
  contentType: string;
  /** 보호된 리소스 여부 */
  isProtected: boolean;
};

type UseBlockNoteImageUploadOptions = {
  /** ex) https://cdn.example.com */
  s3DomainUrl: string;
  /** presign endpoint (default: /upload/image/presign) */
  presignPath?: string;
  /** complete endpoint (default: /upload/image/complete) */
  completePath?: string;
  /** 쿠키 인증이면 include */
  credentials?: RequestCredentials;
  /** 업로드 가능한 타입 제한(선택) */
  accept?: string[];
  /** 최대 파일 크기 제한(선택, bytes) */
  maxSizeBytes?: number;
  // Protected 리소스 여부 확인 함수
  getIsProtected?: () => boolean;
};

function assertFileAllowed(file: File, accept?: string[], maxSizeBytes?: number) {
  if (accept?.length && !accept.includes(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }
  if (maxSizeBytes != null && file.size > maxSizeBytes) {
    throw new Error(`File too large: ${file.size} bytes`);
  }
}

/**
 * BlockNote `uploadFile(file)`에 바로 꽂아 쓸 수 있는 훅
 * - crop 없음 (원본 파일 그대로 presigned PUT)
 * - 업로드 후 서버 complete 호출(후처리 트리거용)
 */
export function useBlockNoteImageUpload({
  s3DomainUrl,
  presignPath = '/upload/image/presign',
  completePath = '/upload/image/complete',
  credentials = 'include',
  accept = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
  maxSizeBytes,
  getIsProtected,
}: UseBlockNoteImageUploadOptions) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  // BlockNote가 uploadFile을 연속 호출할 수 있어, 최신 요청만 유효하도록 가드
  const latestUploadId = useRef(0);

  const uploadImage = useCallback(
    async (file: File): Promise<BlockNoteUploadResult> => {
      const uploadId = ++latestUploadId.current;

      if (isUploading) {
        // BlockNote 쪽에서 동시 업로드를 허용하고 싶으면
        // 이 가드를 제거하고 per-file 상태로 바꾸면 됩니다.
        throw new Error('Upload in progress');
      }

      setIsUploading(true);
      try {
        assertFileAllowed(file, accept, maxSizeBytes);
        const isProtected = !!getIsProtected?.();

        // 1) 서버에 presigned url 요청
        const { uploadUrl, key } = await fetchJson<PresignResponse>(presignPath, {
          method: 'POST',
          body: JSON.stringify({
            contentType: file.type,
            size: file.size,
            isProtected,
            // 서버가 key를 만들 때 확장자를 쓰는 구조면 제공
            extension: file.name.split('.').pop() ?? undefined,
            fileName: file.name,
          }),
          headers: { 'Content-Type': 'application/json' },
          credentials,
        });

        if (!uploadUrl || !key) {
          throw new Error('Presign URL not received');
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

        // 최신 업로드만 반영
        if (uploadId !== latestUploadId.current) {
          throw new Error('Stale upload result ignored');
        }

        const url = `${s3DomainUrl}/${key}`;
        return { contentType: file.type, key, url, isProtected };
      } finally {
        setIsUploading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      accept,
      completePath,
      credentials,
      isUploading,
      maxSizeBytes,
      presignPath,
      s3DomainUrl,
      getIsProtected,
    ],
  );

  const completeImageUpload = useCallback(
    async (contentType: string, key: string, isProtected?: boolean) => {
      if (isCompleting) return;
      setIsCompleting(true);
      try {
        // 서버에서 이 시점에 blurhash/리사이즈 잡을 큐잉
        const res = await fetchJson<CompleteResponse>(completePath, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contentType, key, isProtected }),
          credentials,
        });
        return res;
      } finally {
        setIsCompleting(false);
      }
    },
    [completePath, credentials, isCompleting],
  );

  /**
   * BlockNote 공식 가이드의 `uploadFile`에 바로 넣는 함수.
   * - BlockNote는 string(URL)만 요구하므로 url만 반환
   * - 키/타입은 후처리 트리거용으로 complete를 호출
   */
  const uploadFile = useCallback(
    async (file: File): Promise<string> => {
      setIsProcessing(true);
      try {
        const { contentType, key, url, isProtected } = await uploadImage(file);
        // 서버 후처리(blurhash/variants) 트리거
        // 실패해도 본문에 이미지는 일단 표시되게끔 try/catch 처리
        try {
          await completeImageUpload(contentType, key, isProtected);
        } catch (e) {
          console.error('Complete image upload error:', e);
        }
        return url;
      } catch (e) {
        console.error('Image upload error:', e);
        throw e;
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
    uploadImage, // (선택) key/url 같이 필요한 경우
    completeImageUpload, // (선택) 외부에서 재트리거
    uploadFile, // ✅ BlockNote에 연결할 함수
  };
}
