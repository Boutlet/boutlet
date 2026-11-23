import { type ReactNode, useId } from 'react';
import { isRouteErrorResponse, Link, useMatch, useRouteError } from 'react-router';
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
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';
import { PostBackToolbar } from '~/routes/pages/post/components/post-back-toolbar';

import { ServiceWorkspaceNav } from './workspace-nav';

export const serviceContentClassName = 'mx-auto w-full max-w-5xl min-w-0';
export const serviceReadingColumnClassName = 'mx-auto w-full max-w-3xl min-w-0';
export const serviceFullWidthClassName = '-mx-4 px-4 t:-mx-6 t:px-6';

export function ServiceShell({
  children,
  title,
  fullWidthBody = false,
  columnClassName = fullWidthBody ? undefined : serviceContentClassName,
}: {
  children: ReactNode;
  title?: string;
  fullWidthBody?: boolean;
  columnClassName?: string;
}) {
  const servicePage = useMatch('/services/*');
  const language = useUiLanguage();
  const ui = useUiTranslation();
  return (
    <section className="flex w-full min-w-0 flex-1 flex-col gap-6 pt-4">
      {servicePage ? (
        <header className={columnClassName}>
          <PostBackToolbar
            fallbackTo="/outlet"
            fallbackLabel={ui('shell.outlet')}
            revealOnMobile
            className="mb-0 t:mb-0"
          />
        </header>
      ) : (
        <header
          className={cn(serviceFullWidthClassName, 'border-b border-border-subtle pb-4')}
        >
          <ServiceWorkspaceNav copy={outletCopy(language)} signedIn includeOutlet />
        </header>
      )}
      <div
        className={
          fullWidthBody
            ? 'flex min-w-0 flex-1 flex-col gap-6'
            : cn(columnClassName, 'space-y-6')
        }
      >
        {title && (
          <h1
            className={cn(
              fullWidthBody && (columnClassName ?? serviceContentClassName),
              'text-2xl font-bold',
            )}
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
export function ServiceErrorBoundary({
  columnClassName,
}: { columnClassName?: string } = {}) {
  const copy = serviceCopy(useUiLanguage());
  const ui = useUiTranslation();
  const error = useRouteError();
  return (
    <ServiceShell columnClassName={columnClassName}>
      <ServiceError
        message={
          isRouteErrorResponse(error) && error.status === 401
            ? copy.signIn
            : copy.unavailable
        }
      />
      <Button nativeButton={false} render={<Link to="/outlet" />} appearance="outline">
        {ui('shell.outlet')}
      </Button>
    </ServiceShell>
  );
}
export function ServiceWorkspaceErrorBoundary() {
  return <ServiceErrorBoundary columnClassName={serviceReadingColumnClassName} />;
}
export function privateServiceMeta() {
  return [{ name: 'robots', content: 'noindex,nofollow,noarchive' }];
}
