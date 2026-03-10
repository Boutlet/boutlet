import { UAParser } from 'ua-parser-js';

import { UNKNOWN } from '~/common/constants';

import { fetchIpInfo } from './ipinfo-fetcher';

export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30분

// * IP 정보 추출
export const getIp = (request: Request) => {
  const headers = request.headers;

  return (
    headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    headers.get('x-real-ip') ||
    headers.get('cf-connecting-ip') ||
    headers.get('x-vercel-forwarded-for') ||
    headers.get('fastly-client-ip') ||
    '127.0.0.1'
  );
};

export interface ExtractedVisitorSessionRequestData {
  ipAddress: string;
  userAgent: string;

  countryCode?: string;
  region?: string;
  city?: string;

  deviceType?: string;
  browserName?: string;
  browserVersion?: string;
  osName?: string;
  osVersion?: string;

  acceptLanguage?: string;
  screenResolution?: string;

  referrer?: string;
  path: string;
  search?: string;
}

export const extractVisitorSessionRequestData = async (
  request: Request,
): Promise<ExtractedVisitorSessionRequestData> => {
  const ipAddress = getIp(request);
  const userAgent = request.headers.get('user-agent') || UNKNOWN;

  const url = new URL(request.url);
  const path = url.pathname;
  const search = url.search || '';

  const referrer =
    request.headers.get('referer') || request.headers.get('referrer') || undefined;

  const acceptLanguage = request.headers.get('accept-language') || undefined;

  // 브라우저에서 직접 보내줘야 서버가 알 수 있음
  // 예: 클라이언트 fetch 시 x-screen-resolution: 1920x1080
  const screenResolution =
    request.headers.get('x-screen-resolution') ||
    (request.headers.get('sec-ch-viewport-width') &&
      request.headers.get('sec-ch-viewport-height'))
      ? `${request.headers.get('sec-ch-viewport-width')}x${request.headers.get('sec-ch-viewport-height')}`
      : undefined;

  const ipInfo = await fetchIpInfo(ipAddress).catch(() => null);

  const parsed = UAParser(userAgent);
  const browser = parsed.browser;
  const os = parsed.os;
  const device = parsed.device;

  return {
    ipAddress,
    userAgent,

    countryCode: ipInfo?.country_code ?? undefined,
    region: ipInfo?.region ?? undefined,
    city: ipInfo?.city ?? undefined,

    deviceType: device.type ?? 'desktop',
    browserName: browser.name ?? undefined,
    browserVersion: browser.version ?? undefined,
    osName: os.name ?? undefined,
    osVersion: os.version ?? undefined,

    acceptLanguage,
    screenResolution,

    referrer,
    path,
    search,
  };
};

/**
 * 같은 쿠키의 세션이라도
 * 완전히 다른 IP/UA 조합이면 새 세션으로 보는 보수적 정책
 */
export const isSameVisitorContext = (
  session: {
    ipAddress: string;
    userAgent: string;
  },
  current: {
    ipAddress: string;
    userAgent: string;
  },
) => {
  return (
    session.ipAddress === current.ipAddress && session.userAgent === current.userAgent
  );
};
