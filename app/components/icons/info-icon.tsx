import { Icon, type IconProps } from './icon';

/** Compact guide mark with the same rounded strokes as the BUI icon family. */
export function InfoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.75" />
      <circle cx="12" cy="7.75" r="1" fill="currentColor" stroke="none" />
      <path d="M10.75 11H12v5.25m-1.75 0h3.5" />
    </Icon>
  );
}
