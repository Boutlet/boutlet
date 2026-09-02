import type { BlockBase } from '~/common/types/post-blocks-v1.types';

export function getTextAlignClass(props?: BlockBase['props']) {
  switch (props?.textAlign) {
    case 'center':
      return 'text-center';
    case 'right':
      return 'text-right';
    case 'justify':
      return 'text-justify';
    case 'left':
    default:
      return 'text-left';
  }
}
