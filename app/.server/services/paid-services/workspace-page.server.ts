import { data, type LoaderFunctionArgs } from 'react-router';

import { buildCodeHtmlsById } from '~/.server/services/posts/utils/build-code-htmls';
import { serviceResultBlocks } from '~/lib/paid-services/result';
import type { ResultDto } from '~/lib/paid-services/types';
import type { WorkspaceDetail } from '~/lib/paid-services/workspace';

import { servicePageLoader } from './page-loaders.server';
import { SERVICE_PRIVATE_HEADERS, serviceApi } from './service-api.server';

export async function workspacePageLoader(args: LoaderFunctionArgs) {
  const page = await servicePageLoader(args, 'workspace');
  const { language, viewerId, payload } = page.data;
  const work = payload as WorkspaceDetail;
  let result: ResultDto | null = null;
  let codeHtmlsById: Record<string, string> = {};
  let resultError = false;
  if (work.status === 'PUBLISHED' && work.run.resultId) {
    // Both reads authorize the current session. Never serialize a seller draft.
    const response = await serviceApi(
      args.request,
      `service-workspaces/${work.runId}/result`,
      { locale: language },
    );
    if (response.status === 401 || response.status === 403) throw response;
    if (response.ok) {
      result = (await response.json()) as ResultDto;
      const blocks = serviceResultBlocks(result.document);
      if (blocks) codeHtmlsById = await buildCodeHtmlsById({ version: 1, blocks });
    } else {
      resultError = response.status !== 404 && response.status !== 410;
    }
  }
  return data(
    { work, language, viewerId, result, resultError, codeHtmlsById },
    { headers: SERVICE_PRIVATE_HEADERS },
  );
}
