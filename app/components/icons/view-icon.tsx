import { Icon, type IconProps } from './icon';

export function ViewIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 12C3 9.8 7.3 5.25 12 5.25S21 9.8 21 12s-4.3 6.75-9 6.75S3 14.2 3 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </Icon>
  );
}
