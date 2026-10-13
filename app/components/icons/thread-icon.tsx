import { Icon, type IconProps } from './icon';

/** Two content cards joined into one continuing thread. */
export function ThreadIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="8" height="6" rx="1.8" />
      <rect x="13" y="15" width="8" height="6" rx="1.8" />
      <path d="M7 9v6a3 3 0 0 0 3 3h3" />
    </Icon>
  );
}
