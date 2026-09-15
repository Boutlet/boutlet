import { Icon, type IconProps } from './icon';

export function MarkdownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
      <path d="M6 14.5v-5l2.5 3 2.5-3v5M16.5 9.5V15m-2-2 2 2 2-2" />
    </Icon>
  );
}
