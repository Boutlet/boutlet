import { cn } from '~/lib/utils';

export default function AnimatedRounded({
  className,
  direction = 'bottom',
}: {
  className?: string;
  direction?: 'top' | 'bottom';
}) {
  return (
    <div
      className={cn(
        'absolute right-0 z-20',
        direction === 'bottom' && 'animate-rounded-bottom-animation',
        direction === 'top' && 'animate-rounded-top-animation',
      )}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 22 22"
        width={38}
        className={cn('pointer-events-none text-secondary', className)}
      >
        <path
          d="M2 0H0v22h22v-0C11 20 2 15 0 0z"
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
      </svg>
    </div>
  );
}
