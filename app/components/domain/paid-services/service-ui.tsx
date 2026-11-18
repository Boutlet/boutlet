import type { ReactNode } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';

export function ServiceShell({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  const copy = serviceCopy(useUiLanguage());
  return (
    <section className="mx-auto w-full max-w-5xl space-y-6 px-2 py-4">
      <nav className="flex flex-wrap gap-4 border-b border-border-subtle pb-4 text-sm font-semibold">
        <Link to="/outlet">Outlet</Link>
        <Link to="/services">{copy.catalog}</Link>
        <Link to="/services/results">{copy.history}</Link>
        <Link to="/services/orders">{copy.details}</Link>
        <Link to="/services/seller">{copy.seller}</Link>
      </nav>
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
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <Select
        value={value}
        onValueChange={(next) => next !== null && onChange(next)}
        disabled={disabled}
        items={options}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectPopup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
    </label>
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
