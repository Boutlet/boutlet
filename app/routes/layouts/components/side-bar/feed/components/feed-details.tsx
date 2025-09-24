import SocialArticleRenderer from '~/components/ui/social-renderer';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useTheme } from '~/hooks/use-theme';

interface Props {
  social: ClientSocial;
}

export default function FeedDetails({ social }: Props) {
  const [theme] = useTheme();

  return (
    <div>
      {social.provider.logoSvg && (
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
      <SocialArticleRenderer social={social} />
    </div>
  );
}
