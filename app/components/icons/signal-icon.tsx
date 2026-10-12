import { Icon, type IconProps } from './icon';

/** The Boutlet post silhouette with a new contribution added to it. */
export function SignalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12.5 3.5H7A3.5 3.5 0 0 0 3.5 7v13.5H13c5 0 7.5-3.5 7.5-8V11" />
      <path d="M7.5 9.5H12M7.5 13h8M7.5 16.5h5" />
      <path d="M15 5.5h6M18 2.5v6" />
    </Icon>
  );
}
