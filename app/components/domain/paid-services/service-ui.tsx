import { FlaskConical } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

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

export function ServiceShell({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  const copy = outletCopy(useUiLanguage());
  return (
    <section className="mx-auto w-full max-w-5xl space-y-6 px-2 py-4">
      <header className="space-y-3 border-b border-border-subtle pb-4">
        <p className="flex items-start gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm leading-relaxed text-brand-text">
          <FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {copy.testnet}
        </p>
        <ServiceWorkspaceNav copy={copy} signedIn includeOutlet />
      </header>
      {title && <h1 className="text-2xl font-bold">{title}</h1>}
      {children}
    </section>
  );
}
export function ServiceSelect({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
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
      <label htmlFor={triggerId}>{label}</label>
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
