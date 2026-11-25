import { ShoppingBag } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { cn } from 'tailwind-variants';

import {
  SellerCenterIcon,
  ServiceOrderIcon,
  ServiceResultIcon,
} from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { type OutletCopy } from '~/routes/pages/outlet/outlet-copy';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

export function ServiceWorkspaceNav({
  copy,
  signedIn,
  includeOutlet = false,
}: {
  copy: OutletCopy;
  signedIn: boolean;
  includeOutlet?: boolean;
}) {
  const { pathname } = useLocation();
  const ui = useUiTranslation();
  const links = [
    ...(includeOutlet
      ? [{ to: '/outlet', label: ui('shell.outlet'), Icon: ShoppingBag }]
      : []),
    { to: '/outlet/purchases', label: copy.serviceOrders, Icon: ServiceOrderIcon },
    { to: '/services/results', label: copy.myResults, Icon: ServiceResultIcon },
    { to: '/services/seller', label: copy.sellerCenter, Icon: SellerCenterIcon },
  ];
  return (
    <nav
      className="flex flex-wrap items-center gap-x-2 gap-y-1"
      aria-label={copy.serviceTools}
    >
      {links.map(({ to, label, Icon }) => {
        const canOpen = signedIn || to === '/outlet';
        const active =
          pathname === to ||
          (to !== '/outlet' && pathname.startsWith(to + '/')) ||
          (to === '/services/results' &&
            (pathname.startsWith('/services/runs/') ||
              pathname.startsWith('/services/workspaces/')));
        return (
          <Button
            key={to}
            size="sm"
            appearance={active ? 'soft' : 'ghost'}
            tone={active ? 'brand' : 'neutral'}
            className={cn('gap-1.5 px-2', to === '/services/seller' && 'ml-auto')}
            nativeButton={!canOpen}
            render={canOpen ? <NavLink to={to} /> : undefined}
            onClick={canOpen ? undefined : () => openLoginDialog()}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Button>
        );
      })}
    </nav>
  );
}
