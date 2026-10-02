import {
  createBlockSpec,
  defaultBlockSpecs,
  imageParse,
  imageRender,
  imageToExternalHTML,
} from '@boutlet/blocknote-core';
import { decode } from 'blurhash';

import { uiText } from '~/lib/i18n';

// Retain BlockNote's resizing/file panel while adding durable file/caption references.
export const EditorImageSpec = createBlockSpec(
  {
    ...defaultBlockSpecs.image.config,
    propSchema: {
      ...defaultBlockSpecs.image.config.propSchema,
      previewWidth: { default: 0 },
      fileId: { default: '' },
      captionJson: { default: '' },
      blurhash: { default: '' },
      nsfwBlocked: { default: false },
      align: { default: '', values: ['', 'left', 'center', 'right', 'stretch'] as const },
    },
  },
  {
    meta: { fileBlockAccept: ['image/*'] },
    parse: imageParse(),
    render(block, editor) {
      if (block.props.nsfwBlocked || (block.props.fileId && !block.props.url)) {
        const placeholder = document.createElement('div');
        placeholder.className =
          'relative flex min-h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground';
        if (block.props.nsfwBlocked && block.props.blurhash) {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 32;
            canvas.height = 32;
            canvas.className = 'absolute inset-0 h-full w-full';
            canvas.setAttribute('aria-hidden', 'true');
            const context = canvas.getContext('2d');
            if (context) {
              const pixels = context.createImageData(32, 32);
              pixels.data.set(decode(block.props.blurhash, 32, 32));
              context.putImageData(pixels, 0, 0);
              placeholder.appendChild(canvas);
            }
          } catch {
            /* Invalid legacy BlurHash retains the default placeholder. */
          }
        }
        const label = document.createElement('p');
        label.className = 'relative rounded-lg bg-background/90 px-3 py-2';
        label.textContent = uiText(
          block.props.nsfwBlocked
            ? 'posts.imageBlockedAdultContent'
            : 'posts.weCouldnTLoadTheImage_7abce',
        );
        placeholder.appendChild(label);
        return { dom: placeholder };
      }
      // BlockNote's optional number prop is mis-inferred with strictNullChecks=false.
      return imageRender()(block as never, editor as never);
    },
    toExternalHTML(block, editor) {
      return imageToExternalHTML()(block as never, editor as never);
    },
  },
)();
