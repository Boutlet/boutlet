import { HiOutlineMenu } from 'react-icons/hi';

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
import { Link } from '~/components/ui/link';
import { ScrollArea } from '~/components/ui/scroll-area';
import useFeedParam from '~/hooks/use-feed-param';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { formatQuery } from '~/lib/utils';

import { NAVIGATION_MENU } from '../data/navigation';

export default function MenuDrawer() {
  const { t } = useRootLoaderData();
  const feed = useFeedParam();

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
      <DrawerContent className="flex flex-col gap-1">
        <ScrollArea className="h-full py-4">
          {/* 네비게이션 아코디언 */}
          <Accordion orientation="vertical" className="flex-1 px-6 pt-4">
            {NAVIGATION_MENU.map((menu) => (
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
                                search:
                                  '?' +
                                  formatQuery({
                                    ...(child.query && child.query),
                                    ...(feed && { feed }),
                                  }),
                              }}
                              {...props}
                            >
                              <h3 className="m-0 mb-2 text-lg leading-5 font-medium">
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
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}
