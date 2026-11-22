import { ImagePlusIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  POST_MEDIA_ACCEPT,
  uploadPostMedia,
  validatePostMediaFile,
} from '~/lib/api/compose-media/post-media-upload.api';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import type { ServiceLocale, ServiceThumbnail } from '~/lib/paid-services/types';

const imageAccept = POST_MEDIA_ACCEPT.split(',')
  .filter((mimeType) => mimeType.startsWith('image/'))
  .join(',');

const en = {
  label: 'Service thumbnail · optional',
  help: 'This image appears in the Outlet and on the service page.',
  upload: 'Add or replace image',
  uploading: 'Uploading image…',
  remove: 'Remove image',
  invalid: 'Choose an available image or upload it again.',
  imageOnly: 'Choose a JPG, PNG, WebP, AVIF, or GIF image.',
  uploadFailed: 'The image could not be uploaded. Try again.',
};

const copy: Record<ServiceLocale, typeof en> = {
  en,
  ko: {
    label: '서비스 썸네일 · 선택',
    help: '아울렛과 서비스 상세 페이지에 표시돼요.',
    upload: '이미지 추가·변경',
    uploading: '이미지 업로드 중…',
    remove: '이미지 제거',
    invalid: '사용할 수 있는 이미지를 선택하거나 다시 업로드해 주세요.',
    imageOnly: 'JPG, PNG, WebP, AVIF, GIF 이미지 중 하나를 선택해 주세요.',
    uploadFailed: '이미지를 업로드하지 못했어요. 다시 시도해 주세요.',
  },
  ja: {
    label: 'サービスのサムネイル・任意',
    help: 'アウトレットとサービス詳細ページに表示されます。',
    upload: '画像を追加・変更',
    uploading: '画像をアップロード中…',
    remove: '画像を削除',
    invalid: '利用できる画像を選ぶか、もう一度アップロードしてください。',
    imageOnly: 'JPG、PNG、WebP、AVIF、GIFの画像を選択してください。',
    uploadFailed: '画像をアップロードできませんでした。もう一度お試しください。',
  },
};

export function invalidServiceThumbnailMessage(locale: ServiceLocale) {
  return copy[locale].invalid;
}

export function ServiceRegistrationThumbnail({
  locale,
  thumbnail,
  onChange,
  onPendingChange,
}: {
  locale: ServiceLocale;
  thumbnail: ServiceThumbnail | null;
  onChange: (thumbnail: ServiceThumbnail | null) => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const t = copy[locale];
  const input = useRef<HTMLInputElement>(null);
  const upload = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => upload.current?.abort(), []);

  async function select(file: File) {
    if (upload.current) return;
    setError('');
    const controller = new AbortController();
    try {
      if (validatePostMediaFile(file) !== 'image') throw new Error(t.imageOnly);
      upload.current = controller;
      setPending(true);
      onPendingChange(true);
      const uploaded = await uploadPostMedia({ file, signal: controller.signal });
      if (controller.signal.aborted) return;
      const image = parseServiceThumbnail(uploaded);
      if (!image) throw new Error(t.uploadFailed);
      onChange(image);
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : t.uploadFailed);
    } finally {
      if (upload.current === controller) {
        upload.current = null;
        if (!controller.signal.aborted) {
          setPending(false);
          onPendingChange(false);
        }
      }
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t.label}</p>
      {thumbnail && (
        <img
          src={thumbnail.url}
          alt={t.label}
          className="h-28 max-w-full rounded-lg object-cover"
          referrerPolicy="no-referrer"
        />
      )}
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          type="file"
          accept={imageAccept}
          disabled={pending}
          className="hidden"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void select(file);
          }}
        />
        <Button
          type="button"
          appearance="outline"
          tone="neutral"
          size="sm"
          loading={pending}
          disabled={pending}
          onClick={() => input.current?.click()}
        >
          <ImagePlusIcon aria-hidden="true" className="size-4" />
          {pending ? t.uploading : t.upload}
        </Button>
        {thumbnail && (
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            disabled={pending}
            onClick={() => {
              setError('');
              onChange(null);
            }}
          >
            {t.remove}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t.help}</p>
    </div>
  );
}
