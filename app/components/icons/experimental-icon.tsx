import { Icon, type IconProps } from './icon';

/** A small laboratory flask using the shared BUI icon strokes. */
export function ExperimentalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 3.5h6M10 3.5v5.75L5.8 17a2.2 2.2 0 0 0 1.95 3.25h8.5A2.2 2.2 0 0 0 18.2 17L14 9.25V3.5" />
      <path d="M8 13.5h8" />
      <circle cx="10" cy="16.5" r=".65" fill="currentColor" stroke="none" />
      <circle cx="13.5" cy="17.5" r=".65" fill="currentColor" stroke="none" />
    </Icon>
  );
}
