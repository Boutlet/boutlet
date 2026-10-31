import { CircleCheck } from 'lucide-react';
import { Link } from 'react-router';

import type { RegisterCopy } from '~/components/domain/auth/register-copy';
import Logo from '~/components/svg/logo.svg?react';

export function RegisterIntro({
  intro,
  homePath = '/',
}: {
  intro: RegisterCopy['intro'];
  homePath?: string;
}) {
  return (
    <aside className="hidden min-h-full flex-1 justify-center bg-muted px-10 pt-40 d:flex">
      <div className="flex w-full max-w-xl flex-col items-center gap-14">
        <Link to={homePath}>
          <Logo aria-hidden="true" className="h-12 w-auto text-brand" />
        </Link>
        <div className="flex flex-col items-center gap-4 text-center">
          <h2 className="text-3xl font-bold tracking-tight">{intro.title}</h2>
          <p className="px-6 text-lg tracking-tight text-foreground/70">
            {intro.description}
          </p>
        </div>
        <ul className="space-y-6">
          {intro.features.map((feature) => (
            <li
              key={feature}
              className="flex items-center gap-3 text-lg font-medium tracking-tight text-foreground/90"
            >
              <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-brand" />
              {feature}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
