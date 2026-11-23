import { useId, useRef } from 'react';

import CopyCheck from '~/components/icons/animated/copy-check';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '~/components/ui/primitives/scroll-area';
import useClipboard from '~/hooks/use-clipboard';
import { boutletExecutionExample } from '~/lib/paid-services/execution-example';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import type { SellerExecutionAuth, ServiceLocale } from '~/lib/paid-services/types';

function CopyValue({
  value,
  label,
  copiedLabel,
  iconOnly = false,
}: {
  value: string;
  label: string;
  copiedLabel: string;
  iconOnly?: boolean;
}) {
  const { copy, isCopied } = useClipboard(1500);
  return (
    <>
      <Button
        type="button"
        appearance={iconOnly ? 'ghost' : 'outline'}
        tone="neutral"
        size={iconOnly ? 'xs' : 'sm'}
        iconOnly={iconOnly}
        title={label}
        aria-label={label}
        onClick={() => void copy(value)}
      >
        <span aria-hidden="true">
          <CopyCheck isCopied={isCopied} />
        </span>
        {!iconOnly && label}
      </Button>
      <span role="status" className="sr-only">
        {isCopied && copiedLabel}
      </span>
    </>
  );
}

function ExecutionExampleDialog({ locale }: { locale: ServiceLocale }) {
  const c = registrationCopy(locale);
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog>
      <DialogTrigger
        type="button"
        appearance="outline"
        size="sm"
        className="justify-self-start"
      >
        {c.jwtExample}
      </DialogTrigger>
      <DialogContent
        size="lg"
        initialFocus={titleRef}
        className="max-h-[calc(100dvh-2rem)] gap-4 t:max-h-[calc(100dvh-3rem)]"
      >
        <DialogHeader>
          <DialogTitle ref={titleRef} tabIndex={-1}>
            {c.jwtExample} · Node.js
          </DialogTitle>
          <DialogDescription>{c.jwtExampleIntro}</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
          <p className="text-sm text-muted-foreground">
            {c.jwtExampleInstall} <code dir="ltr">npm install jose</code>
          </p>
          <ScrollArea size="sm" className="min-h-0 min-w-0 bg-muted">
            <ScrollAreaViewport role="region" aria-label={c.jwtExample} tabIndex={0}>
              <ScrollAreaContent>
                <pre dir="ltr" className="m-0 p-4 font-mono text-xs leading-relaxed">
                  <code>{boutletExecutionExample}</code>
                </pre>
              </ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar orientation="vertical">
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
            <ScrollAreaScrollbar orientation="horizontal">
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
          </ScrollArea>
        </DialogBody>
        <DialogFooter>
          <CopyValue
            value={boutletExecutionExample}
            label={c.jwtCopyExample}
            copiedLabel={c.jwtCopied}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ExecutionAuthCard({
  locale,
  executionAuth,
  className,
}: {
  locale: ServiceLocale;
  executionAuth?: SellerExecutionAuth | null;
  className: string;
}) {
  const c = registrationCopy(locale);
  const headingId = useId();
  return (
    <section className={className} aria-labelledby={headingId}>
      <header className="space-y-1">
        <h2 id={headingId} className="text-lg font-bold">
          {c.jwtAuth}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{c.jwtIntro}</p>
      </header>
      {executionAuth ? (
        <dl className="grid min-w-0 gap-3">
          {[
            { label: c.jwtKid, copyLabel: c.jwtCopyKid, value: executionAuth.kid },
            {
              label: c.jwtPublicKey,
              copyLabel: c.jwtCopyPublicKey,
              value: executionAuth.publicKey,
            },
          ].map(({ label, copyLabel, value }) => (
            <div className="grid min-w-0 gap-1" key={label}>
              <dt className="flex items-center gap-1 text-sm font-medium">
                {label}
                <CopyValue
                  value={value}
                  label={copyLabel}
                  copiedLabel={c.jwtCopied}
                  iconOnly
                />
              </dt>
              <dd className="rounded-lg bg-muted px-3 py-2 text-xs">
                <code dir="ltr" className="block font-mono break-all whitespace-pre-wrap">
                  {value.trimEnd()}
                </code>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {c.jwtUnavailable}
        </p>
      )}
      <ExecutionExampleDialog locale={locale} />
    </section>
  );
}
