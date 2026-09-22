import { Icon, type IconProps } from './icon';

export function SettingsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10 3h4l.5 2.1c.5.2 1 .5 1.4.8l2.1-.6 2 3.4-1.6 1.5a7 7 0 0 1 0 3.6l1.6 1.5-2 3.4-2.1-.6c-.4.3-.9.6-1.4.8L14 21h-4l-.5-2.1c-.5-.2-1-.5-1.4-.8l-2.1.6-2-3.4 1.6-1.5a7 7 0 0 1 0-3.6L4 8.7l2-3.4 2.1.6c.4-.3.9-.6 1.4-.8L10 3Z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  );
}
