import type { ActivityQuery } from './types';

export const ACTIVITY_PAGE_SIZE = 20;
export const ACTIVITY_STATUSES = [
  'all',
  'draft',
  'submitted',
  'reviewing',
  'results',
  'completed',
  'withdrawn',
] as const;

export function parseActivityQuery(params: URLSearchParams): ActivityQuery | null {
  if (
    ['season', 'tab', 'status', 'page', 'submissionId', 'rewardId'].some(
      (key) => params.getAll(key).length > 1,
    )
  )
    return null;
  const submissionId = params.get('submissionId');
  const rewardId = params.get('rewardId');
  if (
    (submissionId !== null && !/^[A-Za-z0-9_-]{1,128}$/.test(submissionId)) ||
    (rewardId !== null && !/^[A-Za-z0-9_-]{1,128}$/.test(rewardId)) ||
    (submissionId && rewardId)
  )
    return null;
  const season = params.get('season') || null;
  const tab = params.get('tab') || 'participation';
  const status = params.get('status') || 'all';
  const page = params.get('page') || '1';
  if (season && (season.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(season)))
    return null;
  if (tab !== 'participation' && tab !== 'rewards') return null;
  if (!ACTIVITY_STATUSES.includes(status as (typeof ACTIVITY_STATUSES)[number]))
    return null;
  if (!/^[1-9]\d{0,6}$/.test(page) || Number(page) > 1_000_000) return null;
  return {
    season,
    tab,
    status: status as ActivityQuery['status'],
    page: Number(page),
    ...(submissionId ? { submissionId } : {}),
    ...(rewardId ? { rewardId } : {}),
  };
}
