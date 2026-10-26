import { Icon, type IconProps } from './icon';

export function LockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3" />
      <rect x="4.5" y="10" width="15" height="11" rx="2.5" />
      <circle cx="12" cy="14.5" r="1.25" fill="currentColor" stroke="none" />
      <path d="M12 15.75v1.75" />
    </Icon>
  );
}
