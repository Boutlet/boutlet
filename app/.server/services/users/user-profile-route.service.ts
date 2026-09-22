import { findUserPostsDataByHandle } from './user.service';

// Parent and index loaders run independently; share only within the same request.
const profiles = new WeakMap<
  Request,
  Map<string, Promise<NonNullable<Awaited<ReturnType<typeof findUserPostsDataByHandle>>>>>
>();

export function loadUserProfile(request: Request, handle: string | undefined) {
  if (!handle || !/^@[a-zA-Z0-9_]{1,32}$/.test(handle))
    throw new Response('User not found', {
      status: 404,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  let cache = profiles.get(request);
  if (!cache) {
    cache = new Map();
    profiles.set(request, cache);
  }
  let profile = cache.get(handle);
  if (!profile) {
    profile = findUserPostsDataByHandle(handle.slice(1)).then((author) => {
      if (!author)
        throw new Response('User not found', {
          status: 404,
          headers: { 'Cache-Control': 'private, no-store' },
        });
      return author;
    });
    cache.set(handle, profile);
  }
  return profile;
}
