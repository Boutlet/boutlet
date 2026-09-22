import { Icon, type IconProps } from './icon';

export function HomeIcon(props: IconProps) {
  return (
    <Icon fill="currentColor" stroke="none" {...props}>
      <path d="M10.96 2.73a1.6 1.6 0 0 1 2.08 0l7.94 7.15c1.12.96.44 2.8-1.04 2.8H19.4v6.57A1.75 1.75 0 0 1 17.65 21H15a1 1 0 0 1-1-1v-4a2 2 0 0 0-4 0v4a1 1 0 0 1-1 1H6.35A1.75 1.75 0 0 1 4.6 19.25v-6.57H4.06c-1.48 0-2.16-1.84-1.04-2.8l7.94-7.15Z" />
    </Icon>
  );
}
