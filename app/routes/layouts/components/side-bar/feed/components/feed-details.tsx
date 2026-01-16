import { SocialType } from '~/common/constants';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useTheme } from '~/hooks/use-theme';
import type { PaywallContentsByKey } from '~/lib/social-note/types/social-block';

import FeedArticle from './feed-article';
import FeedResearch from './feed-research';
import FeedSocial from './feed-social';

interface Props {
  social: ClientSocial;
  paywallContentsByKey: PaywallContentsByKey | null;
  hasPaywallAccess: (key: string) => boolean;
}

export default function FeedDetails({
  social,
  paywallContentsByKey,
  hasPaywallAccess,
}: Props) {
  const [theme] = useTheme();

  return (
    <div>
      {social.provider?.logoSvg && (
        <div className="pt-2">
          <a href={social.provider.baseUrl} target="_blank" rel="noopener noreferrer">
            <SvgRenderer
              svg={
                theme === 'light' ? social.provider.logoSvg : social.provider.logoDarkSvg
              }
              className="h-10 w-auto"
              replaceViewBox={false}
            />
          </a>
        </div>
      )}
      {social.type === SocialType.POST && (
        <FeedSocial
          social={social}
          paywallContentsByKey={paywallContentsByKey}
          hasPaywallAccess={hasPaywallAccess}
        />
      )}
      {social.type === SocialType.NEWS && <FeedArticle social={social} />}
      {social.type === SocialType.RESEARCH && <FeedResearch social={social} />}
    </div>
  );
}
