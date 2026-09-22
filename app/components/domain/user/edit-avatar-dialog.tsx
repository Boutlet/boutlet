import { useQueryClient } from '@tanstack/react-query';
import { CircleAlertIcon, CircleCheckIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';

import type { SafeAvatar } from '~/common/types/data.types';
import { Button, ButtonSpinner } from '~/components/ui/primitives/button';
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
import { toast } from '~/components/ui/primitives/toast';
import { useUiTranslation } from '~/lib/i18n';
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
  const ui = useUiTranslation();
  const client = useQueryClient();
  const request = useRef<AbortController | null>(null);
  const pendingToast = useRef<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      if (pendingToast.current) {
        toast.close(pendingToast.current);
        pendingToast.current = null;
      }
    },
    [],
  );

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
      setError(ui('profile.pleaseCheckYourLoginDetails_ba3ca'));
      return;
    }
    setBusy(true);
    setError(null);
    const toastId = toast.add({
      title: ui('profile.uploadingAvatar_4862b'),
      description: file.name,
      appearance: 'outline',
      tone: 'neutral',
      icon: <ButtonSpinner className="size-4 animate-spin" />,
      timeout: 0,
    });
    pendingToast.current = toastId;
    try {
      const avatar = await uploadAvatar({
        userId,
        file,
        crop: area,
        signal: controller.signal,
      });
      if (current()) {
        // onUploaded closes this dialog; retain the completed toast after unmount.
        pendingToast.current = null;
        toast.update(toastId, {
          title: ui('profile.avatarUploaded_a889c'),
          description: ui('profile.saveYourProfileToApplyYourNewAvatar_46a02'),
          appearance: 'soft',
          tone: 'success',
          icon: <CircleCheckIcon aria-hidden="true" />,
          timeout: 3500,
        });
        await onUploaded(avatar);
      }
    } catch (cause) {
      if (current()) {
        pendingToast.current = null;
        toast.update(toastId, {
          title: ui('profile.avatarUploadFailed_adfe3'),
          description:
            cause instanceof Error
              ? cause.message
              : ui('profile.weCouldnTUploadYourAvatarPleaseTryAgain_15a61'),
          appearance: 'soft',
          tone: 'danger',
          icon: <CircleAlertIcon aria-hidden="true" />,
          timeout: 5000,
        });
      }
    } finally {
      // Account changes or cancellation must not leave a permanent loading toast.
      if (pendingToast.current === toastId) {
        toast.close(toastId);
        pendingToast.current = null;
      }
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
        closeButtonProps={{
          label: ui('profile.closeAvatarEditor_eb76f'),
          disabled: busy,
        }}
      >
        <DialogTitle>{ui('profile.editAvatar_5d822')}</DialogTitle>
        <DialogDescription>
          {ui('profile.moveOrZoomThePhotoToChooseYourCrop_1391f')}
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
              'aria-label': ui('profile.adjustAvatarCrop_dca02'),
              'aria-description': ui('profile.useTheArrowKeysOrDragToMoveThePhoto_279cf'),
            }}
            mediaProps={{
              alt: ui('profile.avatarPhotoToUpload_66d45'),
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
          <SliderLabel>{ui('profile.zoomPhoto_cbe88')}</SliderLabel>
          <span className="text-right text-xs text-muted-foreground tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <SliderControl>
            <SliderTrack>
              <SliderIndicator />
            </SliderTrack>
            <SliderThumb aria-label={ui('profile.zoomPhoto_cbe88')} />
          </SliderControl>
        </Slider>
        <p className="text-xs text-muted-foreground">
          {ui('profile.saveYourProfileToApplyTheUploadedAvatar_84573')}
        </p>
        {(imageError || error) && (
          <p role="alert" className="text-sm text-danger-text">
            {imageError
              ? ui('profile.weCouldnTOpenThisImagePleaseChooseAnotherPhoto_2d490')
              : error}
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
            {ui('profile.cancel_19b2d')}
          </Button>
          <Button
            type="button"
            loading={busy}
            disabled={busy || !area || imageError}
            onClick={() => void apply()}
          >
            {ui('profile.apply_e01dd')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
