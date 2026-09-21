import { uiText } from '~/lib/i18n/translate';
type PixelCrop = { x: number; y: number; width: number; height: number };

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function getCroppedSquareBlob(
  imageSrc: string,
  crop: PixelCrop,
  opts?: { mime?: string; quality?: number; size?: number },
): Promise<Blob> {
  const mime = opts?.mime ?? 'image/jpeg';
  const quality = opts?.quality ?? 0.92;
  const outSize = opts?.size ?? 512; // 결과를 512x512로 정규화(추천)

  const image = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(uiText('profile.imageProcessingFailed'));

  canvas.width = outSize;
  canvas.height = outSize;

  // source crop을 outSize로 리샘플링
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, outSize, outSize);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) =>
        b ? resolve(b) : reject(new Error(uiText('profile.imageProcessingFailed'))),
      mime,
      mime === 'image/jpeg' ? quality : undefined,
    );
  });

  return blob;
}
