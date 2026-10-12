import { Icon, type IconProps } from './icon';

/** A question to explore and solve, framed as a rounded quest marker. */
export function MissionIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 3.5h8c3.3 0 4.5 1.2 4.5 4.5v8c0 3.3-1.2 4.5-4.5 4.5H8c-3.3 0-4.5-1.2-4.5-4.5V8c0-3.3 1.2-4.5 4.5-4.5Z" />
      <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 1.75-2.5 3.5" />
      <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
    </Icon>
  );
}
