import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { IoIosMore } from 'react-icons/io';

import type { UserAccountPreview } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { cn } from '~/lib/utils';

import useUserAccountsLoaderData from '../hooks/use-user-accounts-loader-data';
import RemoveAccountAlert from './remove-account-alert';

interface Props {
  account: UserAccountPreview;
  onAccountRemove: (account: UserAccountPreview) => void;
  variant?: 'ghost' | 'outline';
  className?: string;
  iconClassName?: string;
}

export default function UserAccountMore({
  account,
  onAccountRemove,
  variant = 'ghost',
  className,
  iconClassName,
}: Props) {
  const { t } = useUserAccountsLoaderData();
  const [openRemove, setOpenRemove] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={(props) => (
            <Button
              {...props}
              size="icon"
              variant={variant}
              className={className}
              onClick={(e) => e.stopPropagation()}
            >
              <IoIosMore className={cn('size-4', iconClassName)} />
            </Button>
          )}
        />
        <DropdownMenuContent side="bottom" className="min-w-40">
          <DropdownMenuItem
            className="gap-2.5 text-destructive hover:text-destructive!"
            onClick={(e) => {
              e.stopPropagation();
              setOpenRemove(true);
            }}
          >
            <Trash2 className="text-destructive" />
            {t.removeAddress}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RemoveAccountAlert
        open={openRemove}
        onOpenChange={setOpenRemove}
        account={account}
        onAccountRemove={onAccountRemove}
      />
    </>
  );
}
