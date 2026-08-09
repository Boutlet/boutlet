import { IoIosMore } from 'react-icons/io';
import { useNavigate } from 'react-router';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  onEditProfile: () => void;
  showWalletManagement?: boolean;
  variant?: 'ghost' | 'outline';
  className?: string;
  iconClassName?: string;
}

export default function UserMore({
  onEditProfile,
  showWalletManagement = true,
  variant = 'outline',
  className,
  iconClassName,
}: Props) {
  const { t, user } = useRootLoaderData();
  const navigate = useNavigate();

  return (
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
          className="gap-2.5"
          onClick={(e) => {
            e.stopPropagation();
            onEditProfile();
          }}
        >
          {t.profile.editProfileShort}
        </DropdownMenuItem>
        {showWalletManagement && (
          <DropdownMenuItem
            className="gap-2.5"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/@${user.handle}/accounts`);
            }}
          >
            {t.profile.walletAddressManagement}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
