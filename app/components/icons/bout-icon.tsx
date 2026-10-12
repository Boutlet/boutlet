import { Icon, type IconProps } from './icon';

/** Overlapping conversations form one shared topic. */
export function BoutIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.5 13H8l-4.5 3V6.5a3 3 0 0 1 3-3H13a3 3 0 0 1 3 3V8" />
      <path d="M12.5 8h5a3 3 0 0 1 3 3v9.5L16 17h-3.5a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3Z" />
      <path d="M13 12h4" />
    </Icon>
  );
}
