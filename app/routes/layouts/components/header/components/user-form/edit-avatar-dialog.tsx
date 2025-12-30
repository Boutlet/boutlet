/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { AiOutlineZoomIn, AiOutlineZoomOut } from 'react-icons/ai';

import LoadingCheck from '~/components/motion/icons/loading-check';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Slider } from '~/components/ui/slider';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: File | null;
  isUploading: boolean;
  onUpload: (imageSrc: string, croppedAreaPixels: Area) => Promise<void>;
  className?: string;
}

export default function EditAvatarDialog({
  open,
  onOpenChange,
  file,
  isUploading,
  onUpload,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const onCropComplete = (_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  };

  // objectURL 관리
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setZoom(1);
    setCrop({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100dvh-4rem)] w-full gap-4 px-2 sm:max-h-165 sm:max-w-120',
          className,
        )}
      >
        <div className="flex h-full flex-col">
          <div className="shrink-0 px-4">
            <h1 className="text-xl font-medium">{t.profile.editPhoto}</h1>
          </div>
          {imageSrc && (
            <div className="mt-4 flex shrink-0 grow flex-col items-center justify-center gap-4 sm:grow-0">
              <div className="border-lg relative aspect-square w-[calc(100%)] overflow-hidden bg-background">
                <Cropper
                  image={imageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                  zoomWithScroll
                />
              </div>

              <div className="flex w-full items-center gap-6 px-6 t:px-16">
                <AiOutlineZoomOut className="size-5 text-muted-foreground" />
                <Slider
                  className="w-full"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  onValueChange={(value) =>
                    setZoom(Array.isArray(value) ? value[0] : value)
                  }
                />
                <AiOutlineZoomIn className="size-5 text-muted-foreground" />
              </div>
            </div>
          )}
          <div className="flex shrink-0 grow items-end justify-between px-4">
            <Button size="lg" variant="outline" onClick={() => onOpenChange(false)}>
              {t.words.cancel}
            </Button>
            <Button
              size="lg"
              variant="primary"
              onClick={() => onUpload(imageSrc!, croppedAreaPixels!)}
              disabled={isUploading}
            >
              {isUploading && (
                <LoadingCheck checked={false} isLoading={isUploading} className="pr-4" />
              )}
              {t.words.apply}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
