import FiatValue from '~/components/elements/markets/fiat-value';
import QuoteValue from '~/components/elements/markets/quote-value';
import AccountAddress from '~/components/ui/account-address';
import { Badge } from '~/components/ui/badge';
import { Skeleton } from '~/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { useLanguage } from '~/hooks/use-language';
import useObserver from '~/hooks/use-observer';
import { getTimeAgo } from '~/lib/date';
import type { CollectionActivity } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import useCollectiblesLoaderData from '../../../hooks/use-collectibles-loader-data';

const TABLE_HEAD_CLASS_NAME = 'h-8 text-xs font-light tracking-tight text-center';

interface Props {
  activities: CollectionActivity[];
  activitiesCursor: string | null;
  fetchActivities: (isMore?: boolean) => void;
  isLoading: boolean;
}

export default function CollectibleDetailsActivities({
  activities,
  activitiesCursor,
  fetchActivities,
  isLoading,
}: Props) {
  const { t } = useCollectiblesLoaderData();
  const [language] = useLanguage();

  // * 무한 스크롤
  const { observerTarget } = useObserver(
    activities,
    () => {
      fetchActivities(true);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  return (
    <div>
      <Table containerClassName="min-h-50">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={TABLE_HEAD_CLASS_NAME}>{t.words.event}</TableHead>
            <TableHead className={TABLE_HEAD_CLASS_NAME}>{t.words.price}</TableHead>
            <TableHead className={TABLE_HEAD_CLASS_NAME}>{t.words.from}</TableHead>
            <TableHead className={TABLE_HEAD_CLASS_NAME}>{t.words.to}</TableHead>
            <TableHead className={TABLE_HEAD_CLASS_NAME}>{t.words.date}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {activities.map((activity, i) => (
            <TableRow key={i}>
              <TableCell align="center">
                <Badge variant={activity.type === 'sale' ? 'secondary' : 'outline'}>
                  {t.words[activity.type]}
                </Badge>
              </TableCell>
              <TableCell className="max-w-20">
                {activity.price && activity.quote ? (
                  <div className="flex flex-col items-end">
                    <FiatValue
                      className="block truncate text-xs font-normal text-foreground t:text-sm"
                      symbolClassName="text-xs"
                      value={activity.price}
                      quote={activity.quote}
                    />
                    <QuoteValue
                      className="block truncate text-xs font-normal text-secondary-foreground"
                      symbolClassName="text-xs"
                      value={activity.price}
                      quote={activity.quote}
                    />
                  </div>
                ) : (
                  <div className="h-9" />
                )}
              </TableCell>
              <TableCell align="center">
                <AccountAddress address={activity.sender} />
              </TableCell>
              <TableCell align="center">
                <AccountAddress address={activity.receiver} />
              </TableCell>
              <TableCell align="center" className="text-xs">
                {getTimeAgo(activity.time, language)}
              </TableCell>
            </TableRow>
          ))}
          {isLoading && (
            <TableRow>
              <TableCell colSpan={5} align="left">
                <div className="ml-4 flex gap-10">
                  <Skeleton className="h-6 w-10" />
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-6 w-14" />
                  <Skeleton className="h-6 w-14" />
                  <Skeleton className="h-6 w-10" />
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        {!isLoading && activities.length === 0 && (
          <TableCaption>{t.details.noActivities}</TableCaption>
        )}
      </Table>
      {activitiesCursor && <div ref={observerTarget} />}
    </div>
  );
}
