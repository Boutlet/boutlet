import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
export function ServiceEntry() {
  const [visible, setVisible] = useState(false);
  const copy = serviceCopy(useUiLanguage());
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/resources/paid-services/features', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((flags) => setVisible(flags?.catalog === true))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return visible ? (
    <Link className="text-sm font-semibold text-brand-text" to="/services">
      {copy.title} →
    </Link>
  ) : null;
}
