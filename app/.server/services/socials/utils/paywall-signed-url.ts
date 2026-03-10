// import type { SocialPaywallContent } from '~/.server/db/mongoose/models/social-paywall-content';
// import { signCfUrl } from '~/.server/lib/aws/sign-url';
// import { env } from '~/.server/lib/utils';
// import type { Lean } from '~/common/types';

// type AnyBlock = any;

// const CF_DOMAIN = env('AWS_CF_DOMAIN_URL');

// function isProtectedUrl(url?: string | null) {
//   return typeof url === 'string' && url.startsWith(`${CF_DOMAIN}/protected/`);
// }

// const SOCIAL_IMAGE_URL_FIELDS = [
//   'originalUrl',
//   'smallUrl',
//   'mediumUrl',
//   'largeUrl',
//   'xLargeUrl',
//   'previewUrl',
// ] as const;

// // type SocialImageUrlField = (typeof SOCIAL_IMAGE_URL_FIELDS)[number];

// function collectProtectedImageUrlsFromBlock(block: AnyBlock, out: Set<string>) {
//   if (block?.type !== 'image') return;

//   const img = block?.image;
//   if (!img) return;

//   for (const field of SOCIAL_IMAGE_URL_FIELDS) {
//     const url = img[field] as string | undefined;
//     if (isProtectedUrl(url)) out.add(url);
//   }
// }

// function applySignedUrlsToImageBlock(block: AnyBlock, signedUrlMap: Map<string, string>) {
//   if (block?.type !== 'image') return;

//   const img = block?.image;
//   if (!img) return;

//   for (const field of SOCIAL_IMAGE_URL_FIELDS) {
//     const url = img[field] as string | undefined;
//     if (url && signedUrlMap.has(url)) {
//       img[field] = signedUrlMap.get(url)!;
//     }
//   }
// }

// // 1) PaywallContents 전체에서 보호 이미지 URL 수집(중복 제거)
// export function collectProtectedImageUrlsFromPaywallContents(
//   paywallContents: Lean<SocialPaywallContent[]>,
// ) {
//   const urls = new Set<string>();

//   for (const c of paywallContents ?? []) {
//     const blocks = c?.structure?.blocks ?? [];
//     for (const b of blocks) {
//       collectProtectedImageUrlsFromBlock(b, urls);
//     }
//   }

//   return urls;
// }

// // 2) Signed URL 맵 적용(in-place)
// export function applySignedUrlsToPaywallContents(
//   paywallContents: Lean<SocialPaywallContent[]>,
//   signedUrlMap: Map<string, string>,
// ) {
//   for (const c of paywallContents ?? []) {
//     const blocks = c?.structure?.blocks ?? [];
//     for (const b of blocks) {
//       applySignedUrlsToImageBlock(b, signedUrlMap);
//       // 필요하면 video도 여기서 처리(별도 함수 추가)
//     }
//   }
// }

// // 3) 한 방에: 수집 → 서명 → 치환
// export async function signProtectedImagesInPaywallContents(
//   paywallContents: Lean<SocialPaywallContent[]>,
//   ttlSeconds = 120,
// ) {
//   const protectedUrls = collectProtectedImageUrlsFromPaywallContents(paywallContents);

//   const signedUrlMap = new Map<string, string>();
//   for (const url of protectedUrls) {
//     signedUrlMap.set(url, await signCfUrl(url, ttlSeconds));
//   }

//   applySignedUrlsToPaywallContents(paywallContents, signedUrlMap);

//   return { signedUrlMap, ttlSeconds };
// }
