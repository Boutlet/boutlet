import { randomBytes } from 'crypto';
import { data, type LoaderFunctionArgs, redirect } from 'react-router';

import { fetchJson, formatQuery } from '~/lib/utils';

import { MethodNotAllowedException } from '../lib/exceptions';
import { env, parseSearchParams } from '../lib/utils';

const NAVER_ENV = {
  oAuthUrl: 'https://nid.naver.com/oauth2.0/authorize',
  clientId: env('NAVER_CLIENT_ID'),
  clientSecret: env('NAVER_CLIENT_SECRET'),
};

// * 네이버 OAuth 로그인 요청
export const naverAuthAction = async ({ request }: LoaderFunctionArgs) => {
  const method = request.method;
  switch (method) {
    case 'POST': {
      const state = randomBytes(16).toString('hex');
      const query = formatQuery({
        response_type: 'code',
        client_id: NAVER_ENV.clientId,
        redirect_uri: 'https://beta.boutlet.io/auth/naver/callback',
        state,
      });
      console.log('Naver OAuth Redirect URL:', `${NAVER_ENV.oAuthUrl}?${query}`);
      return redirect(`${NAVER_ENV.oAuthUrl}?${query}`);
    }
    default: {
      throw new MethodNotAllowedException();
    }
  }
};

// * 네이버 로그인
export const naverAuthCallback = async ({ request }: LoaderFunctionArgs) => {
  const { code, state, error, error_description } = parseSearchParams<{
    code?: string;
    state?: string;
    error?: string;
    error_description?: string;
  }>(request.url);
  console.log('Naver OAuth Callback:', { code, state, error, error_description });
  if (code) {
    // TODO: 로그인 처리
    const query = formatQuery({
      grant_type: 'authorization_code',
      client_id: NAVER_ENV.clientId,
      client_secret: NAVER_ENV.clientSecret,
      code,
      state,
    });
    const naverAuth = await fetchJson(`https://nid.naver.com/oauth2.0/token?${query}`);
    console.log('Naver OAuth Token Response:', naverAuth);
    const naverProfile = await fetchJson('https://openapi.naver.com/v1/nid/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${naverAuth.access_token}`,
      },
    });
    console.log('Naver User Profile:', naverProfile);
    return data({ code, state });
  }
  return data({ error, error_description, state });
};
