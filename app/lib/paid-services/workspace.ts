import type { RunDto, ServiceThumbnail, ServiceWorkspace } from './types';

export type WorkspaceEvent = {
  revision: number;
  status: ServiceWorkspace['status'];
  message: string | null;
  createdAt: string;
};

export type WorkspaceDetail = ServiceWorkspace & {
  run: RunDto;
  viewerRole: 'BUYER' | 'SELLER' | 'ADMIN';
  events: WorkspaceEvent[];
  eventsCursor: string | null;
  usageMode: 'DIRECT' | 'PAID' | 'TRIAL';
  sellerName: string | null;
  thumbnail: ServiceThumbnail | null;
};

export function observeWorkspace(work: WorkspaceDetail) {
  switch (work.status) {
    case 'PUBLISHED':
      return !work.run.resultId && work.run.status !== 'SUCCEEDED';
    case 'FAILED':
    case 'EXPIRED':
      return (
        work.viewerRole === 'BUYER' &&
        work.usageMode === 'DIRECT' &&
        work.refundStatus !== 'refunded'
      );
    default:
      return true;
  }
}
