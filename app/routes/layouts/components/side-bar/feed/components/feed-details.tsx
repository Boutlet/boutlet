import { SocialType } from '~/common/constants';
import type { ClientSocial } from '~/common/types/client-data.types';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useTheme } from '~/hooks/use-theme';

import FeedArticle from './feed-article';
import FeedResearch from './feed-research';
import FeedSocial from './feed-social';

interface Props {
  social: ClientSocial;
}

export default function FeedDetails({ social }: Props) {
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
      {social.type === SocialType.POST && <FeedSocial social={social} />}
      {social.type === SocialType.NEWS && <FeedArticle social={social} />}
      {social.type === SocialType.RESEARCH && <FeedResearch social={social} />}
    </div>
  );
}
