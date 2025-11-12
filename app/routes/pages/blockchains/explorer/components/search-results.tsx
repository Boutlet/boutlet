import { useEffect, useState } from 'react';
import { FaArrowLeft } from 'react-icons/fa';
import { useNavigate } from 'react-router';

import { Network } from '~/common/network';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import { Separator } from '~/components/ui/separator';
import { Skeleton } from '~/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useQueries from '~/hooks/use-queries';
import { useRecentSearches } from '~/hooks/use-recent-search';
import {
  type BitcoinOnchainSearchResult,
  searchBitcoin,
} from '~/lib/bitcoin/bitcoin-search';
import { searchEvm, type SearchEvmResult } from '~/lib/evm/evm-search';

import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import useExplorerSearchParser, {
  type AddressResult,
  type BlockResult,
  type TxResult,
} from '../hooks/use-explorer-search-parser';

interface Props {
  searches: ReturnType<typeof useRecentSearches>;
}

export default function SearchResults({ searches }: Props) {
  const { t } = useExplorerLoaderData();
  const [queries] = useQueries<{ keyword?: string }>();

  const [isSearching, setIsSearching] = useState(false);
  const [bitcoinResults, setBitcoinResults] = useState<BitcoinOnchainSearchResult>(null);
  const [ethereumResults, setEthereumResults] = useState<SearchEvmResult>(null);
  const [baseResults, setBaseResults] = useState<SearchEvmResult>(null);

  const search = async (keyword: string) => {
    setIsSearching(true);
    try {
      const [bitcoinResults, ethereumResults, baseResults] = await Promise.all([
        searchBitcoin(keyword),
        searchEvm(Network.ETHEREUM, keyword),
        searchEvm(Network.BASE, keyword),
      ]);
      if (bitcoinResults.type === 'unknown') {
        setBitcoinResults(null);
      } else {
        setBitcoinResults(bitcoinResults);
      }
      setEthereumResults(ethereumResults);
      setBaseResults(baseResults);
    } catch (e) {
      console.error('Search error:', e);
    } finally {
      setIsSearching(false);
    }
  };

  const navigate = useNavigate();
  const back = () => {
    navigate(-1);
  };

  useEffect(() => {
    if (queries.keyword) {
      search(queries.keyword);
    }
  }, [queries.keyword]);

  // * 검색 결과
  const results = useExplorerSearchParser({
    bitcoinResults,
    ethereumResults,
    baseResults,
  });

  useEffect(() => {
    const keyword = queries.keyword?.trim();
    if (keyword) searches.add(keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

  return (
    <div>
      <div className="w-full space-y-4">
        {isSearching && (
          <div>
            <Skeleton className="mb-12 h-7 w-3/5" />
            <Skeleton className="mt-6 h-7 w-32" />
            <Skeleton className="mt-6 h-[86px] w-full" />
          </div>
        )}
        {!isSearching && (
          <div className="flex items-center gap-3">
            <Tooltip>
              <TooltipTrigger>
                <Button
                  variant="ghost"
                  size="icon-sm-fit"
                  className="text-foreground/80"
                  onClick={back}
                >
                  <FaArrowLeft />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t.words.goBack}</TooltipContent>
            </Tooltip>
            <div className="inline-flex flex-wrap items-center gap-2">
              <pre className="text-sm break-all whitespace-break-spaces text-muted-foreground">
                &#34;{queries.keyword}&#34;
              </pre>
              <h1 className="text-xl font-medium text-foreground/85">
                {t.words.searchResults}
              </h1>
            </div>
          </div>
        )}
        {!isSearching && !results && (
          <p className="flex items-center justify-center px-4 py-15 text-base text-muted-foreground">
            {t.header.global.noResults}
          </p>
        )}
        {!isSearching && results && (
          <div className="mt-12 space-y-8">
            {/* 블록 결과 */}
            {results.blocks.length > 0 && (
              <div>
                <h2 className="text-lg font-medium text-foreground/70">
                  {t.blockchains.blocks}
                </h2>
                <Separator className="mt-2" />
                <div className="mt-4 flex flex-col gap-1.5">
                  {results.blocks.map((block, i) => (
                    <BlockResultItem key={i} result={block} />
                  ))}
                </div>
              </div>
            )}
            {/* 거래 결과 */}
            {results.txs.length > 0 && (
              <div>
                <h2 className="text-lg font-medium text-foreground/70">
                  {t.blockchains.transactions}
                </h2>
                <Separator className="mt-2" />
                <div className="mt-4 flex flex-col gap-1.5">
                  {results.txs.map((tx, i) => (
                    <TxResultItem key={i} result={tx} />
                  ))}
                </div>
              </div>
            )}
            {/* 주소 결과 */}
            {results.addresses.length > 0 && (
              <div>
                <h2 className="text-lg font-medium text-foreground/70">
                  {t.blockchains.addresses}
                </h2>
                <Separator className="mt-2" />
                <div className="mt-4 flex flex-col gap-1.5">
                  {results.addresses.map((address, i) => (
                    <AddressResultItem key={i} result={address} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const NetworkTitle = ({ network }: { network: Network }) => {
  const { t } = useExplorerLoaderData();

  return (
    <div className="flex items-center gap-1">
      <NetworkIcon
        network={network}
        className={`size-4 text-${network === 'base' ? 'base-net' : network}`}
      />
      <p className="text-sm font-light text-foreground/80">{t.networks[network]}</p>
    </div>
  );
};

const BlockResultItem = ({ result }: { result: BlockResult }) => {
  // const [language] = useLanguage();

  return (
    <Link
      to={{
        pathname: `/blockchains/explorer/${result.network}/blocks/${result.heightOrNumber}`,
      }}
    >
      <Button
        variant="ghost"
        className="h-auto w-full cursor-pointer flex-col items-start gap-1.5 py-4 text-left"
        size="sm"
      >
        <NetworkTitle network={result.network} />
        <h3 className="text-xl font-semibold break-all whitespace-break-spaces">
          {result.linkText}
        </h3>
        {/* <time className="flex items-center gap-1.5 text-muted-foreground">
          <MdAccessTime className="size-3.5" />
          <p className="flex items-center">
            <span>{getTimeAgo(new Date(result.timestamp * 1000), language)}</span>
            <span className="ml-1.5">
              ({new Date(result.timestamp * 1000).toLocaleString(language)})
            </span>
          </p>
        </time> */}
      </Button>
    </Link>
  );
};

const TxResultItem = ({ result }: { result: TxResult }) => {
  // const [language] = useLanguage();

  return (
    <Link
      to={{
        pathname: `/blockchains/explorer/${result.network}/txs/${result.idOrHash}`,
      }}
    >
      <Button
        variant="ghost"
        className="h-auto w-full cursor-pointer flex-col items-start gap-1.5 py-4 text-left"
        size="sm"
      >
        <NetworkTitle network={result.network} />
        <h3 className="text-xl font-semibold break-all whitespace-break-spaces">
          {result.linkText}
        </h3>
        {/* {result.timestamp && (
          <time className="flex items-center gap-1.5 text-muted-foreground">
            <MdAccessTime className="size-3.5" />
            <p className="flex items-center">
              <span>{getTimeAgo(new Date(result.timestamp * 1000), language)}</span>
              <span className="ml-1.5">
                ({new Date(result.timestamp * 1000).toLocaleString(language)})
              </span>
            </p>
          </time>
        )} */}
      </Button>
    </Link>
  );
};

const AddressResultItem = ({ result }: { result: AddressResult }) => {
  return (
    <Link
      to={{
        pathname: `/blockchains/explorer/${result.network}/addresses/${result.address}`,
      }}
    >
      <Button
        variant="ghost"
        className="h-auto w-full cursor-pointer flex-col items-start gap-1.5 py-4 text-left"
        size="sm"
      >
        <NetworkTitle network={result.network} />
        <h3 className="text-xl font-semibold break-all whitespace-break-spaces">
          {result.linkText}
        </h3>
      </Button>
    </Link>
  );
};
