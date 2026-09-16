import { Icon, type IconProps } from './icon';

export function CameraPlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 5.5 9.5 3h5L16 5.5h3.5A2.5 2.5 0 0 1 22 8v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2.5 2.5 0 0 1 2.5-2.5H8Z" />
      <path d="M12 9v8m-4-4h8" />
    </Icon>
  );
}
