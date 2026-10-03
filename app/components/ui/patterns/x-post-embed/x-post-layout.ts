import {
  observeSocialEmbedLayout,
  setSocialFrameInteractive,
  type SocialEmbedLayout,
} from '../social-embed/social-embed-layout';
import { xHeightIdentity, type XPostHeightIdentity } from './x-post-height-cache';

export type XPostLayout = SocialEmbedLayout;

export function observeXPostLayout(
  target: HTMLElement,
  viewport: HTMLElement,
  identity: XPostHeightIdentity,
  onChange: (layout: XPostLayout) => void,
  browser: Window = window,
) {
  return observeSocialEmbedLayout(
    target,
    viewport,
    xHeightIdentity(identity),
    onChange,
    browser,
    '--x-preview-height',
  );
}

export const setXFrameInteractive = setSocialFrameInteractive;
