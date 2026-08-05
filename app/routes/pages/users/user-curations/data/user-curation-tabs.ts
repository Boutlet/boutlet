import type { CurationJson } from '~/.server/locales/locales.types';
import type { UserCurationTab } from '~/lib/api/curation/types/curation.types';

export type UserCurationTranslations = CurationJson;

export const USER_CURATION_TABS: { value: UserCurationTab }[] = [
  { value: 'positions' },
  { value: 'transactions' },
];
