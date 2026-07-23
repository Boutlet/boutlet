import { RadioGroupItem } from '~/components/ui/radio-group';
import { cn } from '~/lib/utils';

interface Props {
  value: string;
  label: string;
  description: string;
  isChecked: boolean;
  className?: string;
}

export default function AccessModeRadioItem({
  value,
  label,
  description,
  isChecked,
  className,
}: Props) {
  return (
    <label
      htmlFor={value}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border px-4.5 py-3.5 transition-all duration-100',
        {
          'bg-primary/3 ring-1 ring-primary/50': isChecked,
        },
        className,
      )}
    >
      <RadioGroupItem id={value} value={value} />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium text-foreground/90">{label}</p>
        <p className="mt-0.75 line-clamp-2 hidden text-[13px] tracking-tight text-muted-foreground/90 t:block">
          {description}
        </p>
      </div>
    </label>
  );
}
