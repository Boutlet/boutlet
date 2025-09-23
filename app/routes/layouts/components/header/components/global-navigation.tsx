import { Link, useLocation } from 'react-router';

import { MotionHighlight } from '~/components/animate-ui/effects/motion-highlight';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '~/components/ui/navigation-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { formatQuery } from '~/lib/utils';

import { NAVIGATION_MENU } from '../data/navigation';

export default function GlobalNavigation() {
  const { t } = useRootLoaderData();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const feed = params.get('feed');

  return (
    <NavigationMenu
      className="min-w-max rounded-lg p-1"
      delay={50}
      align="center"
      sideOffset={8}
    >
      <NavigationMenuList className="relative flex gap-0">
        <MotionHighlight hover className="rounded-md">
          {NAVIGATION_MENU.map((menu) => (
            <NavigationMenuItem className="px-3" key={menu.name}>
              <NavigationMenuTrigger>{t.navigation[menu.name]}</NavigationMenuTrigger>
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
                              search:
                                '?' +
                                formatQuery({
                                  ...(child.query && child.query),
                                  ...(feed && { feed }),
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
          ))}
        </MotionHighlight>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
