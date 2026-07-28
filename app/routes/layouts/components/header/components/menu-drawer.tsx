import { HiOutlineMenu } from 'react-icons/hi';
import { Link } from 'react-router';

import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/animate-ui/base/accordion';
import { Button } from '~/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTrigger,
} from '~/components/ui/drawer';
import { ScrollArea } from '~/components/ui/scroll-area';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { formatQuery } from '~/lib/utils';

import { NAVIGATION_MENU } from '../data/navigation';

export default function MenuDrawer() {
  const { t } = useRootLoaderData();

  return (
    <Drawer direction="right">
      <DrawerTrigger
        className="flex h-9 w-9 t:hidden"
        render={(props) => (
          <Button variant="ghost" size="icon-lg" {...props}>
            <HiOutlineMenu />
          </Button>
        )}
      />
      <DrawerContent className="flex flex-col">
        <ScrollArea className="h-full py-4">
          {/* 포스트 */}
          <DrawerClose
            render={(props) => (
              <Link {...props} to={{ pathname: '/' }}>
                <p className="m-0 mx-6 border-b py-4 text-base font-medium">
                  {t.navigation.mobileRoot}
                </p>
              </Link>
            )}
          />
          {/* 시장 */}
          <DrawerClose
            render={(props) => (
              <Link
                {...props}
                to={{ pathname: '/markets/crypto', search: '?orderBy=market-cap' }}
              >
                <p className="m-0 mx-6 border-b py-4 text-base font-medium">
                  {t.navigation.markets}
                </p>
              </Link>
            )}
          />
          {/* 네비게이션 아코디언 */}
          <Accordion orientation="vertical" className="flex-1 px-6">
            {NAVIGATION_MENU.filter((menu) => menu.children).map((menu) => (
              <AccordionItem key={menu.name}>
                <AccordionTrigger>{t.navigation[menu.name]}</AccordionTrigger>
                <AccordionPanel>
                  <ul className="grid grid-cols-1 gap-4 rounded-xl bg-accent/80 py-2 pr-2 pl-6">
                    {menu.children?.map((child) => (
                      <li key={child.name} className="py-1.5">
                        <DrawerClose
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
                              <p className="m-0 mb-2 text-lg leading-5 font-medium">
                                {t.navigation[child.name]}
                              </p>
                              <p className="m-0 text-sm font-normal text-muted-foreground/80">
                                {t.navigation[child.desc]}
                              </p>
                            </Link>
                          )}
                        />
                      </li>
                    ))}
                  </ul>
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}
