import { MotionHighlight } from '~/components/animate-ui/effects/motion-highlight';
import Link from '~/components/ui/link';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '~/components/ui/navigation-menu';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery } from '~/lib/utils';

import { NAVIGATION_MENU } from '../data/navigation';

export default function GlobalNavigation() {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const isDesktop = useDesktopQuery();

  return (
    <NavigationMenu
      className="min-w-max rounded-lg p-1"
      delay={50}
      align="center"
      sideOffset={8}
    >
      <NavigationMenuList className="relative flex gap-0">
        <MotionHighlight hover className="rounded-md">
          {NAVIGATION_MENU.filter((menu) =>
            !isDesktop ? Boolean(menu.children) : true,
          ).map((menu) =>
            menu.children ? (
              <NavigationMenuItem
                className={cn('px-0.5 x:px-3', {
                  'x:px-1': language === 'ja',
                  'x:px-2': language === 'en',
                })}
                key={menu.name}
              >
                <NavigationMenuTrigger
                  className={cn(language === 'ja' && 'tracking-tight')}
                >
                  {t.navigation[menu.name]}
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid grid-cols-1">
                    {menu.children?.map((child) => (
                      <li key={child.name}>
                        <NavigationMenuLink
                          className="p-4"
                          render={(props) => (
                            <Link
                              to={{
                                pathname: child.to,
                                ...(child.query && {
                                  search: '?' + formatQuery(child.query),
                                }),
                              }}
                              {...props}
                            >
                              <h3 className="m-0 mb-1 text-lg leading-5 font-medium">
                                {t.navigation[child.name]}
                              </h3>
                              <p className="m-0 text-sm font-normal text-muted-foreground/80">
                                {t.navigation[child.desc]}
                              </p>
                            </Link>
                          )}
                        />
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>
            ) : (
              <NavigationMenuItem className="px-3" key={menu.name}>
                <Link
                  to={{ pathname: menu.to }}
                  className={cn(
                    "inline-flex h-9 w-max shrink-0 items-center justify-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium no-underline transition-[color,box-shadow] outline-none select-none hover:text-accent-foreground focus:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-popup-open:text-accent-foreground [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
                  )}
                >
                  {t.navigation[menu.name]}
                </Link>
              </NavigationMenuItem>
            ),
          )}
        </MotionHighlight>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
