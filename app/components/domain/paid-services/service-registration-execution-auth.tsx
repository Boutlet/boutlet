import { useId, useRef } from 'react';

import { PostCodeBlock } from '~/components/domain/post/renderer/components/post-code-block';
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
}: {
  value: string;
  label: string;
  copiedLabel: string;
}) {
  const { copy, isCopied } = useClipboard(1500);
  return (
    <>
      <Button
        type="button"
        appearance="outline"
        tone="neutral"
        size="sm"
        title={label}
        aria-label={label}
        onClick={() => void copy(value)}
      >
        <span aria-hidden="true">
          <CopyCheck isCopied={isCopied} />
        </span>
        {label}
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
          <ScrollArea size="sm" className="min-h-0 min-w-0" dir="ltr">
            <ScrollAreaViewport role="region" aria-label={c.jwtExample} tabIndex={0}>
              <ScrollAreaContent className="w-full" style={{ minWidth: 0 }}>
                <PostCodeBlock
                  className="my-0"
                  block={{
                    id: 'boutlet-execution-example',
                    type: 'code',
                    filename: 'verify-boutlet-execution.mjs',
                    language: 'javascript',
                    code: boutletExecutionExample,
                  }}
                />
              </ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar orientation="vertical">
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
            { id: 'execution-kid', label: c.jwtKid, value: executionAuth.kid },
            {
              id: 'execution-public-key',
              label: c.jwtPublicKey,
              value: executionAuth.publicKey,
            },
          ].map(({ id, label, value }) => (
            <div className="grid min-w-0 gap-1" key={id}>
              <dt className="text-sm font-medium">{label}</dt>
              <dd dir="ltr" className="min-w-0">
                <PostCodeBlock
                  className="my-0"
                  block={{ id, type: 'code', language: 'text', code: value }}
                />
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
