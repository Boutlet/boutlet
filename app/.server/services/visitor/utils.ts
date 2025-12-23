import sha256 from 'crypto-js/sha256';
import { UAParser } from 'ua-parser-js';

import { Language } from '~/common/config';
import { UNKNOWN } from '~/common/constants';

import { fetchIpInfo } from './ipinfo-fetcher';

// * IP 정보 추출
export const getIp = (request: Request) => {
  const headers = request.headers;
  return (
    headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    headers.get('x-real-ip') ||
    headers.get('cf-connecting-ip') ||
    headers.get('x-vercel-forwarded-for') ||
    headers.get('fastly-client-ip')
  );
};

// * 방문자 정보 추출
export const extractVisitorData = async (
  request: Request,
): Promise<{
  ipAddress: string;
  fingerprint: string;
  userAgent: string;
  country?: string;
  deviceType?: string;
  browserName?: string;
  browserVersion?: string;
  osName?: string;
  osVersion?: string;
  referrer?: string;
  landingPage: string;
  landingSearch?: string;
  currentPage: string;
  currentSearch?: string;
  acceptLanguage?: string;
}> => {
  const ipAddress = getIp(request) ?? '127.0.0.1';
  const userAgent = request.headers.get('User-Agent');
  const url = new URL(request.url);
  const landingPage = url.pathname;
  const landingSearch = url.search;
  const referrer = request.headers.get('Referer') || request.headers.get('Referrer');
  const acceptLanguage = request.headers.get('accept-language');
  const { country_code } = await fetchIpInfo(ipAddress);
  if (!userAgent) {
    const fingerprint = sha256(ipAddress).toString();
    return {
      ipAddress,
      fingerprint,
      userAgent: UNKNOWN,
      country: country_code,
      referrer,
      landingPage,
      landingSearch,
      currentPage: landingPage,
      currentSearch: landingSearch,
      acceptLanguage,
    };
  }
  const { browser, os, device } = UAParser(userAgent);
  const fingerprint = sha256(ipAddress + browser.name + os.name).toString();

  return {
    ipAddress,
    fingerprint,
    userAgent,
    country: country_code,
    // NOTE: 데스크탑은 UAParser가 판별하지 않으므로 기본 값
    deviceType: device.type ?? 'desktop',
    browserName: browser.name,
    browserVersion: browser.version,
    osName: os.name,
    osVersion: os.version,
    referrer,
    landingPage,
    landingSearch,
    currentPage: landingPage,
    currentSearch: landingSearch,
    acceptLanguage,
  };
};

// * 방문자 접속 페이지 정보 추출
export const extractVisitorPageData = (request: Request) => {
  const url = new URL(request.url);
  const currentPage = url.pathname;
  const currentSearch = url.search;
  return {
    currentPage,
    currentSearch,
  };
};

// * 게스트 랜덤 이름 생성
export const generateRandomName = (lang: Language = Language.EN) => {
  const names = {
    en: ['Bit', 'Ether', 'Block', 'Crypto', 'Geni'],
    ko: ['비트', '이더', '블록', '아모', '지니'],
    ja: ['ビット', 'イーサ', 'ブロック', 'クリプト', 'ジーニー'],
  };
  const randomIndex = Math.floor(Math.random() * names[lang].length);
  const randomNum = Math.floor(Math.random() * 90) + 10;
  return names[lang][randomIndex] + randomNum;
};
