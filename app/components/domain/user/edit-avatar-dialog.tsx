import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';

import type { SafeAvatar } from '~/common/types/data.types';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderLabel,
  SliderThumb,
  SliderTrack,
} from '~/components/ui/primitives/slider';
import { getListSession } from '~/lib/lists/list-session';
import { uploadAvatar } from '~/lib/users/avatar-upload.api';

/** Mounted per selected file so crop and upload state cannot leak to the next image. */
export function EditAvatarDialog({
  userId,
  file,
  imageSrc,
  onClose,
  onUploaded,
}: {
  userId: string;
  file: File;
  imageSrc: string;
  onClose: () => void;
  onUploaded: (avatar: SafeAvatar) => Promise<void>;
}) {
  const client = useQueryClient();
  const request = useRef<AbortController | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const apply = async () => {
    if (request.current || !area || imageError) return;
    const controller = new AbortController();
    request.current = controller;
    const generation = getListSession(client).generation;
    const current = () =>
      !controller.signal.aborted &&
      getListSession(client).generation === generation &&
      getListSession(client).session?.viewerId === userId;
    if (!current()) {
      request.current = null;
      setError('로그인 정보를 다시 확인해주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const avatar = await uploadAvatar({
        userId,
        file,
        crop: area,
        signal: controller.signal,
      });
      if (current()) await onUploaded(avatar);
    } catch (cause) {
      if (current())
        setError(
          cause instanceof Error ? cause.message : '아바타를 업로드하지 못했어요.',
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !request.current) onClose();
      }}
    >
      <DialogContent
        size="md"
        // Scaling a cropper during measurement changes the selected pixel coordinates.
        className="gap-4 data-ending-style:scale-100 data-starting-style:scale-100"
        closeButtonProps={{ label: '아바타 편집 창 닫기', disabled: busy }}
      >
        <DialogTitle>아바타 사진 편집</DialogTitle>
        <DialogDescription>
          사진을 움직이거나 확대해 사용할 영역을 선택하세요.
        </DialogDescription>
        <div
          aria-busy={busy}
          inert={busy}
          className="relative mx-auto aspect-square w-full max-w-[min(100%,45dvh)] overflow-hidden rounded-xl bg-black"
        >
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            minZoom={1}
            maxZoom={3}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
            cropperProps={{
              'aria-label': '아바타 영역 조정',
              'aria-description': '방향키 또는 드래그로 사진 위치를 조정하세요.',
            }}
            mediaProps={{
              alt: '업로드할 아바타 사진',
              onError: () => setImageError(true),
            }}
          />
        </div>
        <Slider
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onValueChange={(value) => setZoom(value)}
          disabled={busy || imageError}
        >
          <SliderLabel>사진 확대</SliderLabel>
          <span className="text-right text-xs text-muted-foreground tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <SliderControl>
            <SliderTrack>
              <SliderIndicator />
            </SliderTrack>
            <SliderThumb aria-label="사진 확대" />
          </SliderControl>
        </Slider>
        <p className="text-xs text-muted-foreground">
          업로드한 아바타는 프로필을 저장하면 적용돼요.
        </p>
        {(imageError || error) && (
          <p role="alert" className="text-sm text-danger-text">
            {imageError ? '이미지를 열 수 없어요. 다른 사진을 선택해주세요.' : error}
          </p>
        )}
        {busy && (
          <p role="status" className="text-sm text-muted-foreground">
            아바타를 업로드하고 있어요…
          </p>
        )}
        <DialogFooter>
          <Button
            type="button"
            appearance="outline"
            tone="neutral"
            disabled={busy}
            onClick={onClose}
          >
            취소
          </Button>
          <Button
            type="button"
            loading={busy}
            disabled={busy || !area || imageError}
            onClick={() => void apply()}
          >
            적용
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
