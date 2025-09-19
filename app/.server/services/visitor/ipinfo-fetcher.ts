import { env } from '~/.server/lib/utils';
import { fetchJson } from '~/lib/utils';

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

export const fetchIpInfo = async (ip: string) => {
  const data = await fetchJson(`${IPINFO_BASE_URL}/${ip}?token=${IPINFO_TOKEN}`);

  if (data.error) {
    if (typeof data.error === 'string') {
      throw new Error(data.error);
    }
    if (typeof data.error?.message === 'string') {
      throw new Error(data.error.message);
    }
    throw new Error('Failed to fetch IP info');
  }

  return data as IpInfoResponse;
};
