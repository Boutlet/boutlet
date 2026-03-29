import { Input, type InputProps } from '~/components/ui/input';
import { cn } from '~/lib/utils';

export default function EditorInput({ className, ...props }: InputProps) {
  return (
    <Input
      className={cn(
        'border-(--bn-colors-border)! bg-(--bn-colors-input)! selection:bg-(--bn-colors-primary)! selection:text-(--bn-colors-primary-foreground)! placeholder:text-(--bn-colors-muted-foreground)!',
        'focus-visible:border-(--bn-colors-ring)! focus-visible:ring-(--bn-colors-ring-50)!',
        'aria-invalid:border-(--bn-colors-destructive)! aria-invalid:ring-(--bn-colors-destructive-50)!',
        className,
      )}
      {...props}
    />
  );
}
