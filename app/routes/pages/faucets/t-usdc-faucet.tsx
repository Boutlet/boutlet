import { Loader } from 'lucide-react';
import { useState } from 'react';
import {
  Link,
  type LoaderFunctionArgs,
  type MetaFunction,
  useLoaderData,
  useNavigate,
  useRevalidator,
} from 'react-router';
import { type Address, erc20Abi, formatUnits, isAddress, zeroAddress } from 'viem';
import { useReadContract } from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';
import { useShallow } from 'zustand/react/shallow';

import { faucetLoader } from '~/.server/controllers/home/faucet.controller';
import { Network } from '~/common/network';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import useClipboard from '~/hooks/use-clipboard';
import { useToast } from '~/hooks/use-toast';
import { accountsFaucet } from '~/lib/api/accounts/accounts.api';
import { mergeMeta } from '~/lib/meta';
import { toComma, truncateString } from '~/lib/utils';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

const TUSDC_CONTRACT_ADDRESS =
  '0xcb186a74921d821210d60edee0423bd11e90c3ec' satisfies Address;
const TUSDC_DECIMALS = 6;

export const loader = async (args: LoaderFunctionArgs) => {
  return faucetLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

const hasTUsdcFaucetClaim = (extra: unknown) =>
  typeof extra === 'object' &&
  extra !== null &&
  !Array.isArray(extra) &&
  'tUsdcFaucetClaim' in extra;

export default function TUSDCFaucetPage() {
  const { t, user, primaryAccount } = useLoaderData<typeof loader>();
  const [isClaiming, setIsClaiming] = useState(false);
  const { revalidate } = useRevalidator();
  const toast = useToast();
  const primaryAccountAddress = primaryAccount?.address as Address | undefined;
  const tUsdcRecipient =
    primaryAccountAddress && isAddress(primaryAccountAddress)
      ? primaryAccountAddress
      : undefined;
  const {
    data: tUsdcBalance,
    isFetching: isTUsdcBalanceFetching,
    isPending: isTUsdcBalancePending,
    refetch: refetchTUsdcBalance,
  } = useReadContract({
    address: TUSDC_CONTRACT_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [tUsdcRecipient ?? zeroAddress],
    chainId: giwaSepolia.id,
    query: {
      enabled: Boolean(tUsdcRecipient),
    },
  });

  const { setLoginOpen } = useSideMenuStore(
    useShallow((state) => ({
      joinedChannels: state.joinedChannels,
      reorderJoinedChannels: state.reorderJoinedChannels,
      setChannelOpen: state.setChannelOpen,
      setLoginOpen: state.setLoginOpen,
    })),
  );

  const navigate = useNavigate();
  const handleLinkWalletAddress = () => {
    if (!user) return;
    navigate(`/@${user.handle}/accounts`);
  };

  const { copy, isCopied } = useClipboard(1500);

  const handleClaimTokens = async () => {
    if (isClaiming) return;

    setIsClaiming(true);
    try {
      const result = await accountsFaucet();
      if (result.ok === false) {
        toast.add({
          title: result.data?.error?.message || t.claimError,
          type: 'error',
        });
        return;
      }

      await Promise.allSettled([revalidate(), refetchTUsdcBalance()]);
      toast.add({
        title: t.claimSuccess,
        type: 'success',
      });
    } catch (error) {
      console.error(error);
      toast.add({
        title: t.claimError,
        type: 'error',
      });
    } finally {
      setIsClaiming(false);
    }
  };

  const hasClaimed = hasTUsdcFaucetClaim(primaryAccount?.extra);
  const formattedTUsdcBalance =
    tUsdcBalance === undefined
      ? null
      : toComma(formatUnits(tUsdcBalance, TUSDC_DECIMALS), TUSDC_DECIMALS);
  const isTUsdcBalanceLoading =
    Boolean(tUsdcRecipient) && (isTUsdcBalancePending || isTUsdcBalanceFetching);

  return (
    <div className="flex h-full w-full justify-center px-4 pt-10 d:px-0 d:pt-0">
      <div className="@container flex h-full w-full max-w-142 flex-col gap-4">
        <div>
          <h1 className="text-lg font-bold">{t.getFeeTestTokens}</h1>
          <p className="mt-2 text-[15px] text-muted-foreground">{t.description}</p>
        </div>

        {!user && (
          <div className="my-4 flex flex-col items-center justify-center gap-3 px-5">
            <p className="text-center text-sm leading-normal text-muted-foreground">
              {t.needToLogin}
            </p>
            <Button
              variant="secondary"
              size="lg"
              className="px-6 text-sm"
              onClick={() => setLoginOpen(true)}
            >
              {t.header.login.loginShort}
            </Button>
          </div>
        )}

        {user && !primaryAccount && (
          <div className="rounded-lg border border-warning-border bg-warning/40 p-4 text-warning-foreground dark:bg-warning/20">
            <p className="text-sm font-medium">{t.noWallet}</p>
            <p className="text-[13px]">{t.noWalletDescription}</p>
            <Button
              type="button"
              size="lg"
              variant="primary"
              className="mt-4 px-6 text-sm"
              onClick={handleLinkWalletAddress}
            >
              {t.connectWallet}
            </Button>
          </div>
        )}

        {user && primaryAccount && (
          <div className="mt-4 space-y-5">
            <div className="space-y-0.5">
              <p className="text-[15px] font-medium">{t.words.network}</p>
              <p className="text-base text-muted-foreground">
                <span>
                  {t.networks[Network.GIWA_SEPOLIA]}
                  <span className="ml-1">{t.networks.testnet}</span>
                </span>
                <span className="ml-1">(GIWA Sepolia)</span>
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[15px] font-medium">{t.receivingWallet}</p>
              <div className="flex items-center gap-1.5">
                <p className="text-base text-muted-foreground">
                  {primaryAccount?.address
                    ? truncateString(primaryAccount?.address, 18)
                    : ''}
                </p>
                {primaryAccount?.address && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => copy(primaryAccount?.address)}
                  >
                    <CopyCheck className="text-foreground/70" isCopied={isCopied} />
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-0.5">
              <p className="text-[15px] font-medium">{t.amountToReceive}</p>
              <p className="text-base text-muted-foreground">500 tUSDC</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[15px] font-medium">{t.currentBalance}</p>
              {isTUsdcBalanceLoading ? (
                <Skeleton className="h-6 w-24" />
              ) : (
                <p className="text-base text-muted-foreground">
                  {formattedTUsdcBalance ?? '--'} tUSDC
                </p>
              )}
            </div>
          </div>
        )}

        {user &&
          primaryAccount &&
          (hasClaimed ? (
            <div className="mt-4 rounded-lg border border-info-border bg-info/40 p-4 text-info-foreground dark:bg-info/20">
              <p className="text-sm font-medium">{t.claimed}</p>
              <p className="mt-2 text-sm">
                <span>{t.transactionHash}:</span>
                <Link
                  to={`/blockchains/explorer/${Network.GIWA_SEPOLIA}/txs/${(primaryAccount?.extra as any)?.tUsdcFaucetClaim?.transaction}`}
                  className="ml-2 cursor-pointer font-medium hover:underline"
                >
                  {truncateString(
                    (primaryAccount?.extra as any)?.tUsdcFaucetClaim?.transaction,
                    24,
                  )}
                </Link>
              </p>
            </div>
          ) : (
            <div className="mt-4">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="px-6 text-sm"
                disabled={isClaiming}
                onClick={handleClaimTokens}
              >
                {isClaiming && <Loader className="animate-spin" />}
                {t.claimTokens}
              </Button>
            </div>
          ))}
      </div>
    </div>
  );
}
