import type { LoaderFunctionArgs } from 'react-router';

import { validateSearchParams } from '../lib/utils';
import { type GlobalSearchSchema, globalSearchSchema } from '../schemas/global-search';
import { globalSearch } from '../services/global/global-search.service';

// * 글로벌 검색
export const globalSearchLoader = async ({ request }: LoaderFunctionArgs) => {
  const { keyword } = validateSearchParams<GlobalSearchSchema>(
    request,
    globalSearchSchema,
  );
  return globalSearch(keyword);
};
