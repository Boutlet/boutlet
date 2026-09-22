import { Icon, type IconProps } from './icon';

export function BookmarkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.5L12 17l-7 3.5V5a1.5 1.5 0 0 1 1.5-1.5Z" />
    </Icon>
  );
}
