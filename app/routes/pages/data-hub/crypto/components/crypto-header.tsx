import { useScrollY } from '~/hooks/use-scroll';
import { cn } from '~/lib/utils';

export default function CryptoHeader({ children }: { children: React.ReactNode }) {
  const scrollY = useScrollY();

  return (
    <aside
      className={cn(
        'd:sticky d:top-(--header-d-h) d:z-10',
        '@container bg-background/95 px-4 py-2 transition-[border-bottom] duration-75 t:py-3 d:bg-background d:shadow-none dark:shadow-none',
        { 'shadow-sm': scrollY > 12, 'd:border-b dark:border-b': scrollY > 12 },
      )}
    >
      {children}
    </aside>
  );
}
