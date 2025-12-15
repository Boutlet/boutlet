import { Button } from '~/components/ui/button';

interface Props {
  count: number;
  scrollRef: React.RefObject<HTMLDivElement>;
}

export default function NewInsights({ count, scrollRef }: Props) {
  return (
    <div className="pointer-events-none absolute top-15 left-1/2 z-20 h-0 -translate-x-1/2 transform">
      <Button
        variant="outline"
        className="pointer-events-auto h-auto rounded-full bg-background px-4 py-1.5 shadow hover:bg-background"
        onClick={() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      >
        New Insights ({count})
      </Button>
    </div>
  );
}
