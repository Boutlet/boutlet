import { env } from '~/.server/lib/utils';
import { safeFetch } from '~/lib/fetch';

const IPINFO_BASE_URL = 'https://api.ipinfo.io/lite';
const IPINFO_TOKEN = env('IPINFO_TOKEN');

interface IpInfoResponse {
  ip: string;
  asn: string;
  as_name: string;
  as_domain: string;
  country_code: string;
  country: string;
  continent_code: string;
  continent: string;
}

function getErrorMessage(error: unknown): string | undefined {
  if (typeof error === 'string') return error;

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }

  return undefined;
}

export const fetchIpInfo = async (ip: string) => {
  const response = await safeFetch<
    IpInfoResponse,
    { error: string | { message: string } }
  >(`${IPINFO_BASE_URL}/${ip}?token=${IPINFO_TOKEN}`);
  if (response.ok === false) {
    const message =
      getErrorMessage(response.error) ??
      getErrorMessage(response.cause) ??
      response.rawText ??
      'Failed to fetch IP info';
    throw new Error(message);
  }

  return response.data;
};
