import type * as React from 'react';
import { cn } from 'tailwind-variants';

import type {
  ComponentGroupDefinition,
  ComponentStoryDefinition,
} from '../component-catalog';

export type ComponentPreviewProps = {
  group: ComponentGroupDefinition;
  story: ComponentStoryDefinition;
};

export function ComponentPreview({ group, story }: ComponentPreviewProps) {
  const Story = story.Story;

  return (
    <article lang="ko" className="mx-auto w-full max-w-6xl">
      <header className="mb-8 border-b border-border pb-6">
        <p className="mb-2 text-xs font-bold tracking-[0.08em] text-brand-text uppercase">
          {group.label}
        </p>
        <h1 className="text-3xl font-black tracking-[-0.035em] text-foreground">
          {story.label}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {story.description}
        </p>
      </header>

      <Story />
    </article>
  );
}

export type StorySectionProps = React.ComponentPropsWithoutRef<'section'> & {
  title: string;
  description?: string;
};

export function StorySection({
  children,
  className,
  description,
  title,
  ...props
}: StorySectionProps) {
  return (
    <section {...props} className={cn('mb-8 last:mb-0', className)}>
      <div className="mb-3">
        <h2 className="text-sm font-bold tracking-[-0.01em] text-foreground">{title}</h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

export type PreviewCanvasProps = React.ComponentPropsWithoutRef<'div'>;

export function PreviewCanvas({ children, className, ...props }: PreviewCanvasProps) {
  return (
    <div
      {...props}
      data-slot="story-preview-canvas"
      className={cn(
        'relative flex min-h-64 items-center justify-center overflow-visible rounded-2xl border border-border bg-surface p-6',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.38),0_18px_50px_-40px_rgb(15_23_42/0.4)]',
        'before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-[radial-gradient(circle_at_1px_1px,var(--bui-border)_1px,transparent_0)] before:bg-size-[18px_18px] before:opacity-25',
        className,
      )}
    >
      <div className="relative z-1 w-full">{children}</div>
    </div>
  );
}

export type StoryControlsProps = React.ComponentPropsWithoutRef<'div'>;

export function StoryControls({ children, className, ...props }: StoryControlsProps) {
  return (
    <div
      {...props}
      className={cn(
        'mb-4 grid grid-cols-2 items-center gap-4 rounded-[0.875rem] border border-border bg-surface px-4 py-3 d:grid-cols-4 x:grid-cols-6',
        className,
      )}
    >
      {children}
    </div>
  );
}
