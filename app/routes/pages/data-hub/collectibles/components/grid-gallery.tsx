import { cn } from '~/lib/utils';

interface Props {
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
  tabIndex?: number;
  className?: string;
}

export default function GridGallery({ children, ref, tabIndex = -1, className }: Props) {
  return (
    <section className={cn('@container', className)}>
      <div
        ref={ref}
        tabIndex={tabIndex}
        className="grid grid-cols-2 gap-4 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5 @7xl:grid-cols-6"
      >
        {children}
      </div>
    </section>
  );
}
