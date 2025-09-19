import type { LoaderFunctionArgs } from 'react-router';

export const loader = async ({ params }: LoaderFunctionArgs) => {
  const content = await fetch(`https://ordiscan.com/content/${params.id}`);
  // const content = await fetch(`https://api.hiro.so/ordinals/v1/inscriptions/${params.id}/content`);
  const newHeaders = new Headers(content.headers);
  newHeaders.set('content-security-policy', 'default-src *;');
  return new Response(content.body, {
    headers: newHeaders,
  });
};
