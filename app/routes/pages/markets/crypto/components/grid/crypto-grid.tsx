import { cn } from '~/lib/utils';

interface Props {
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
  tabIndex?: number;
  className?: string;
}

export default function CryptoGrid({ children, ref, tabIndex = -1, className }: Props) {
  return (
    <section className={cn('@container', className)}>
      <div
        ref={ref}
        tabIndex={tabIndex}
        className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4 @11xl:grid-cols-5"
      >
        {children}
      </div>
    </section>
  );
}
