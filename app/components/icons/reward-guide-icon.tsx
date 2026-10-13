import { Icon, type IconProps } from './icon';

/** A reward token paired with the Boutlet post silhouette for its guide. */
export function RewardGuideIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10.5 3.5H7A3.5 3.5 0 0 0 3.5 7v13.5H13c5 0 7.5-3.5 7.5-8" />
      <path d="M7.5 9.5h3M7.5 13h8M7.5 16.5h5" />
      <circle cx="17.5" cy="6.5" r="4" />
      <path d="m17.5 4.75 1.75 1.75-1.75 1.75-1.75-1.75Z" />
    </Icon>
  );
}
