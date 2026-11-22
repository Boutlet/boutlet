import { FlaskConical } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

import { ServiceWorkspaceNav } from './workspace-nav';

export const serviceContentClassName = 'mx-auto w-full max-w-5xl min-w-0';

export function ServiceShell({
  children,
  title,
  fullWidthBody = false,
}: {
  children: ReactNode;
  title?: string;
  fullWidthBody?: boolean;
}) {
  const copy = outletCopy(useUiLanguage());
  return (
    <section className="flex w-full min-w-0 flex-1 flex-col gap-6 pt-4">
      <header className="space-y-3 border-b border-border-subtle pb-4">
        <p className="flex items-start gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm leading-relaxed text-brand-text">
          <FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {copy.testnet}
        </p>
        <ServiceWorkspaceNav copy={copy} signedIn includeOutlet />
      </header>
      <div
        className={
          fullWidthBody
            ? 'flex min-w-0 flex-1 flex-col gap-6'
            : cn(serviceContentClassName, 'space-y-6')
        }
      >
        {title && (
          <h1
            className={cn(fullWidthBody && serviceContentClassName, 'text-2xl font-bold')}
          >
            {title}
          </h1>
        )}
        {children}
      </div>
    </section>
  );
}
export function ServiceSelect({
  label,
  labelHelp,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  labelHelp?: ReactNode;
  value: string;
  options: Array<{
    value: string;
    label: string;
    content?: ReactNode;
    disabled?: boolean;
  }>;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const triggerId = useId();
  return (
    <div className="grid min-w-0 gap-2 text-sm font-medium">
      {labelHelp ? (
        <div className="flex items-center gap-1">
          <label htmlFor={triggerId}>{label}</label>
          {labelHelp}
        </div>
      ) : (
        <label htmlFor={triggerId}>{label}</label>
      )}
      <Select
        value={value}
        onValueChange={(next) => next !== null && onChange(next)}
        disabled={disabled}
        items={options}
      >
        <SelectTrigger id={triggerId} className="min-w-0">
          <SelectValue>
            {(selected) => {
              const option = options.find(({ value }) => value === selected);
              return option?.content ?? option?.label;
            }}
          </SelectValue>
        </SelectTrigger>
        <SelectPortal>
          <SelectPositioner sideOffset={6} align="start" alignItemWithTrigger={false}>
            <SelectPopup>
              <SelectList>
                {options.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    disabled={option.disabled}
                  >
                    <SelectItemText>{option.content ?? option.label}</SelectItemText>
                    <SelectItemIndicator />
                  </SelectItem>
                ))}
              </SelectList>
            </SelectPopup>
          </SelectPositioner>
        </SelectPortal>
      </Select>
    </div>
  );
}
export function ServiceError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger/30 p-3 text-sm text-danger"
    >
      {message}
    </p>
  );
}
export function ServiceErrorBoundary() {
  const copy = serviceCopy(useUiLanguage());
  const error = useRouteError();
  return (
    <ServiceShell>
      <ServiceError
        message={
          isRouteErrorResponse(error) && error.status === 401
            ? copy.signIn
            : copy.unavailable
        }
      />
      <Button nativeButton={false} render={<Link to="/outlet" />} appearance="outline">
        Outlet
      </Button>
    </ServiceShell>
  );
}
export function privateServiceMeta() {
  return [{ name: 'robots', content: 'noindex,nofollow,noarchive' }];
}
