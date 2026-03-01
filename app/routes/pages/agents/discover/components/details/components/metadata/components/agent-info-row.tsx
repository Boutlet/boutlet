import { cn } from '~/lib/utils';

interface AgentInfoRowProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

export default function AgentInfoRow({ label, children, className }: AgentInfoRowProps) {
  return (
    <>
      <h3 className="text-[15px] font-normal tracking-tight text-foreground/80">
        {label}
      </h3>
      <div className={cn('min-w-0 text-[15px]', className)}>{children}</div>
    </>
  );
}
