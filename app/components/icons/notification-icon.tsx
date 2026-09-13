import { Icon, type IconProps } from './icon';

export function NotificationIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.5 5a2.5 2.5 0 0 1 5 0c2.2 1 3.5 3.1 3.5 5.5V14c0 1.5.5 2.5 1.5 3.5h-15C5.5 16.5 6 15.5 6 14v-3.5C6 8.1 7.3 6 9.5 5Z" />
      <path d="M9.5 20a2.75 2.75 0 0 0 5 0" />
    </Icon>
  );
}
