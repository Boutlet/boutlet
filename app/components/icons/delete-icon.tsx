import { Icon, type IconProps } from './icon';

export function DeleteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 6.5h17M9 6.5V4A1.5 1.5 0 0 1 10.5 2.5h3A1.5 1.5 0 0 1 15 4v2.5" />
      <path d="m5.5 6.5 1 12A2 2 0 0 0 8.5 20.5h7a2 2 0 0 0 2-2l1-12M10 10v7M14 10v7" />
    </Icon>
  );
}
