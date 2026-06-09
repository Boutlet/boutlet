import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';

export default function MobilePanelFooter() {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();

  return (
    <footer className="space-y-1.5 px-4 pt-6 pb-10">
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground/80">
        <a
          href={`https://www.boutlet.io/docs/terms.${language}.md`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.sidePanel.termsOfService}
        </a>
        <span className="text-[13px]">·</span>
        <a
          href={`https://www.boutlet.io/docs/privacy.${language}.md`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.sidePanel.privacyPolicy}
        </a>
        <span className="text-[13px]">·</span>
        <a href="mailto:cs@bourum.me" target="_blank" rel="noopener noreferrer">
          cs@bourum.me
        </a>
      </div>
      <h6 className="text-xs tracking-tight text-muted-foreground/80">
        © {new Date().getFullYear()} Bourum Ltd.
      </h6>
    </footer>
  );
}
