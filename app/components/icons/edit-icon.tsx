import { Icon, type IconProps } from './icon';

export function EditIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M11 4.5H6A2.5 2.5 0 0 0 3.5 7v11A2.5 2.5 0 0 0 6 20.5h11a2.5 2.5 0 0 0 2.5-2.5v-5" />
      <path d="m10 10.5 7.5-7.5a2.1 2.1 0 0 1 3 3L13 13.5l-4 1 1-4Z" />
      <path d="m16 4.5 3 3" />
    </Icon>
  );
}
