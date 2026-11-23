import { Icon, type IconProps } from './icon';

export function ServiceProductIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m3.5 8 7.5-4.2a2 2 0 0 1 2 0L20.5 8v8.25a2 2 0 0 1-1 1.75L13 21.6a2 2 0 0 1-2 0L4.5 18a2 2 0 0 1-1-1.75Z" />
      <path d="m3.5 8 8.5 4.75L20.5 8M12 12.75v9M8 5.5l8.5 4.75v3.25" />
    </Icon>
  );
}
