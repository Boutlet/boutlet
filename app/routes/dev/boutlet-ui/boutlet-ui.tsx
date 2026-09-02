import { type LoaderFunctionArgs, redirect, useLocation, useParams } from 'react-router';

import { PageSeo } from '~/components/page-seo';

import {
  defaultComponentPath,
  findComponentGroup,
  findComponentStory,
  getComponentPath,
} from './component-catalog';
import { ComponentNavigation } from './components/component-navigation';
import { ComponentPreview } from './components/component-preview';
import { ThemeToggle } from './components/theme-toggle';

export function loader({ params }: LoaderFunctionArgs) {
  if (!import.meta.env.DEV) {
    throw new Response('Not Found', { status: 404 });
  }

  if (!params.groupId) {
    return redirect(defaultComponentPath);
  }

  const group = findComponentGroup(params.groupId);
  if (!group) {
    throw new Response('Not Found', { status: 404 });
  }

  if (!params.componentId) {
    return redirect(getComponentPath(group.id, group.stories[0].id));
  }

  if (!findComponentStory(group, params.componentId)) {
    throw new Response('Not Found', { status: 404 });
  }

  return null;
}

export default function BoutletUIPage() {
  const { pathname } = useLocation();
  const { groupId, componentId } = useParams();
  const group = findComponentGroup(groupId);
  const story = group ? findComponentStory(group, componentId) : undefined;

  if (!group || !story) {
    return null;
  }

  return (
    <>
      <PageSeo
        title="Boutlet UI · Development"
        description="Boutlet UI component workshop."
        pageUrl={`https://www.boutlet.io${pathname}`}
        locale="en"
        robots="noindex,nofollow"
      />
      <div className="min-h-dvh bg-background text-foreground">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur-xl t:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-[0.625rem] bg-brand text-sm font-black text-brand-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_5px_16px_-8px_var(--bui-brand)]">
              B
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-[-0.02em]">Boutlet UI</p>
              <p className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                Component workshop
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="rounded-full border border-brand-border bg-brand-soft px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] text-brand-text uppercase">
              Development
            </span>
          </div>
        </header>

        <div className="grid min-h-[calc(100dvh-4rem)] t:grid-cols-[17rem_minmax(0,1fr)]">
          <aside className="scroll-stable border-b border-border bg-surface px-3 py-4 t:sticky t:top-16 t:h-[calc(100dvh-4rem)] t:overflow-y-auto t:border-r t:border-b-0 t:px-4 t:py-5">
            <ComponentNavigation />
          </aside>

          <main className="min-w-0 px-4 py-7 t:px-8 t:py-10 d:px-12">
            <ComponentPreview group={group} story={story} />
          </main>
        </div>
      </div>
    </>
  );
}
