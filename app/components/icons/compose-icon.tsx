import { Icon, type IconProps } from './icon';

export function ComposeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5.5 13.5 10-10a2.8 2.8 0 0 1 4 4l-10 10-5 1 1-5Z" />
      <path d="m14.5 4.5 4 4" />
      <path d="M4 22h16" />
    </Icon>
  );
}
