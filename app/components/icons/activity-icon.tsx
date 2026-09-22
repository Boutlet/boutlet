import { Icon, type IconProps } from './icon';

export function ActivityIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 12h4l3-8.5 5 17 3-8.5h4" />
    </Icon>
  );
}
