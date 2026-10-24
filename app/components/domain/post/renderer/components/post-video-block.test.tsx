import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';

import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import type { VideoBlock } from '~/common/types/post-blocks-v1.types';
import { createUiTranslator, UiLocaleProvider } from '~/lib/i18n';

import type { RenderFile } from '../types/post-renderer.types';
import { resolvePostMediaLayout, resolvePostVideo } from '../utils/post-media';
import { PostVideoBlock } from './post-video-block';

type Node = {
  type: string | ((props: Record<string, unknown>) => Node);
  props: Record<string, unknown>;
  key?: string;
};
type Effect = {
  deps: unknown[];
  setup: () => void | (() => void);
  cleanup?: () => void;
};
type PlayRequest = {
  gesture: boolean;
  muted: boolean;
  resolve: () => void;
  reject: (error: unknown) => void;
};
const block: VideoBlock = { id: 'video-block', type: 'video', fileId: 'video-file' };
const hash = 'LEHV6nWB2yk8pyo0adR*.7kCMdnj';

/** Execute the production component, its hooks and rendered event handlers together. */
function harness({
  reducedMotion = false,
  observerSupported = true,
  language = 'en',
  cachedFrame = false,
  documentBlock = block,
  autoPlayInViewport = true,
}: {
  reducedMotion?: boolean;
  observerSupported?: boolean;
  language?: 'en' | 'ko' | 'ja';
  cachedFrame?: boolean;
  documentBlock?: VideoBlock;
  autoPlayInViewport?: boolean;
} = {}) {
  const values: unknown[] = [];
  const effects: Effect[] = [];
  const pending: number[] = [];
  const frames = new Map<number, () => void>();
  const motionListeners = new Set<() => void>();
  let valueIndex = 0;
  let effectIndex = 0;
  let frameId = 0;
  let dirty = false;
  let unmounted = false;
  let stateUpdatesAfterUnmount = 0;
  let gestureActive = false;
  let parentNavigations = 0;
  let src = '/video-a.mp4';
  let tree!: Node;
  const motionPreference = {
    matches: reducedMotion,
    addEventListener: (_event: string, listener: () => void) =>
      motionListeners.add(listener),
    removeEventListener: (_event: string, listener: () => void) =>
      motionListeners.delete(listener),
  };
  class Video {
    props: Record<string, unknown> = {};
    private mutedValue = false;
    volume = 0.4;
    muteChanges: Array<{ value: boolean; gesture: boolean }> = [];
    readyState = cachedFrame ? 2 : 0;
    duration = Number.NaN;
    paused = true;
    pauses = 0;
    focuses = 0;
    focusOptions: { preventScroll?: boolean }[] = [];
    requests: PlayRequest[] = [];
    listeners = new Map<string, Set<() => void>>();
    get muted() {
      return this.mutedValue;
    }
    set muted(value: boolean) {
      this.mutedValue = value;
      this.muteChanges.push({ value, gesture: gestureActive });
    }
    play() {
      return new Promise<void>((resolve, reject) => {
        this.requests.push({
          gesture: gestureActive,
          muted: this.muted,
          resolve,
          reject,
        });
      });
    }
    pause() {
      this.pauses++;
    }
    focus(options: { preventScroll?: boolean } = {}) {
      this.focuses++;
      this.focusOptions.push(options);
    }
    addEventListener(event: string, listener: () => void) {
      const listeners = this.listeners.get(event) ?? new Set<() => void>();
      listeners.add(listener);
      this.listeners.set(event, listeners);
    }
    removeEventListener(event: string, listener: () => void) {
      this.listeners.get(event)?.delete(listener);
    }
  }
  const videos = new Map<string, Video>();
  class Observer {
    disconnected = false;
    video?: Video;
    constructor(readonly callback: (entries: { isIntersecting: boolean }[]) => void) {
      observers.push(this);
    }
    observe(video: Video) {
      this.video = video;
    }
    disconnect() {
      this.disconnected = true;
    }
  }
  const observers: Observer[] = [];
  const exports = {} as { PostVideoBlock: (props: unknown) => Node };
  const element = (type: Node['type'], props: Node['props'], key?: string): Node => ({
    type,
    props,
    key,
  });
  const source = ts.transpileModule(
    readFileSync(new URL('./post-video-block.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    HTMLMediaElement: { HAVE_CURRENT_DATA: 2 },
    IntersectionObserver: observerSupported ? Observer : undefined,
    requestAnimationFrame: (callback: () => void) => {
      frames.set(++frameId, callback);
      return frameId;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    window: { matchMedia: () => motionPreference },
    require: (id: string) => {
      switch (id) {
        case 'react/jsx-runtime':
          return { jsx: element, jsxs: element, Fragment: 'fragment' };
        case 'react':
          return {
            useRef: (initial: unknown) => {
              const index = valueIndex++;
              if (!(index in values)) values[index] = { current: initial };
              return values[index];
            },
            useState: (initial: unknown) => {
              const index = valueIndex++;
              if (!(index in values)) values[index] = initial;
              return [
                values[index],
                (next: unknown) => {
                  if (unmounted) stateUpdatesAfterUnmount++;
                  const value = typeof next === 'function' ? next(values[index]) : next;
                  if (!Object.is(values[index], value)) {
                    values[index] = value;
                    dirty = true;
                  }
                },
              ];
            },
            useEffect: (setup: Effect['setup'], deps: unknown[]) => {
              const index = effectIndex++;
              const previous = effects[index];
              if (
                !previous ||
                deps.some((value, i) => !Object.is(value, previous.deps[i]))
              ) {
                effects[index] = { setup, deps, cleanup: previous?.cleanup };
                pending.push(index);
              }
            },
          };
        case 'lucide-react':
          return { Play: 'svg' };
        case 'react-blurhash':
          return { Blurhash: 'canvas' };
        case 'tailwind-variants':
          return { cn: (...classes: string[]) => classes.filter(Boolean).join(' ') };
        case '~/components/ui/primitives/button':
          return { Button: 'button' };
        case '~/components/ui/primitives/skeleton':
          return { Skeleton: 'skeleton' };
        case '~/lib/i18n':
          return { useUiTranslation: () => createUiTranslator(language) };
        case '../utils/post-media':
          return { resolvePostMediaLayout, resolvePostVideo };
        case './post-inline-renderer':
          return { PostInlineRenderer: 'caption' };
        default:
          throw new Error(`Unexpected import: ${id}`);
      }
    },
  });
  const expand = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(expand);
    if (!node || typeof node !== 'object') return node;
    const element = node as Node;
    if (typeof element.type === 'function') return expand(element.type(element.props));
    if (element.type === 'video') {
      const video = videos.get(src) ?? new Video();
      videos.set(src, video);
      if (video.props.muted !== element.props.muted) video.muted = !!element.props.muted;
      video.props = element.props;
      (element.props.ref as { current: Video | null }).current = video;
    }
    return {
      ...element,
      props: { ...element.props, children: expand(element.props.children) },
    };
  };
  const render = () => {
    valueIndex = 0;
    effectIndex = 0;
    dirty = false;
    const file: RenderFile = {
      id: block.fileId,
      mimeType: 'video/mp4',
      publicUrl: src,
      renderCache: { original: { url: src, width: 640, height: 360, blurhash: hash } },
    };
    tree = expand(
      exports.PostVideoBlock({
        block: documentBlock,
        autoPlayInViewport,
        filesById: { [block.fileId]: file },
      }),
    ) as Node;
    for (const index of pending.splice(0)) {
      const effect = effects[index];
      effect.cleanup?.();
      effect.cleanup = effect.setup() || undefined;
    }
  };
  const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
    for (let count = 0; count < 10; count++) {
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback());
      if (dirty && !unmounted) render();
      if (!frames.size && !dirty) return;
      if (unmounted) return;
    }
    throw new Error('Video component did not settle');
  };
  const find = (type: string): Node[] => {
    const found: Node[] = [];
    const visit = (node: unknown) => {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node && typeof node === 'object') {
        const element = node as Node;
        if (element.type === type) found.push(element);
        visit(element.props.children);
      }
    };
    visit(tree);
    return found;
  };
  const ui = createUiTranslator(language);
  const playButtons = () =>
    find('button').filter((button) =>
      (button.props.children as unknown[] | undefined)?.includes?.(
        ui('posts.playVideo_66de8'),
      ),
    );
  const revealButtons = () =>
    find('button').filter(
      (button) => button.props['aria-label'] === ui('posts.showVideoControls'),
    );
  const activateButton = (button: Node | undefined, keyboard = false) => {
    assert.ok(button, 'The requested video action must be available');
    let stopped = false;
    let prevented = false;
    gestureActive = true;
    try {
      (button.props.onClick as (event: unknown) => void)({
        detail: keyboard ? 0 : 1,
        currentTarget: { matches: () => keyboard },
        stopPropagation: () => (stopped = true),
        preventDefault: () => (prevented = true),
      });
    } finally {
      gestureActive = false;
    }
    if (!stopped) parentNavigations++;
    assert.equal(stopped, true, 'A video action must not navigate to the post');
    return { prevented };
  };
  render();
  return {
    flush,
    find,
    playButtons,
    revealButtons,
    get parentNavigations() {
      return parentNavigations;
    },
    get video() {
      return videos.get(src)!;
    },
    get observer() {
      return observers.at(-1)!;
    },
    get updatesAfterUnmount() {
      return stateUpdatesAfterUnmount;
    },
    enter: (visible = true) => observers.at(-1)!.callback([{ isIntersecting: visible }]),
    emit: (
      event: 'loadeddata' | 'canplay' | 'error' | 'loadedmetadata' | 'durationchange',
    ) => {
      const video = videos.get(src)!;
      if (event !== 'error') video.readyState = 2;
      const name = {
        loadeddata: 'onLoadedData',
        canplay: 'onCanPlay',
        error: 'onError',
        loadedmetadata: 'onLoadedMetadata',
        durationchange: 'onDurationChange',
      }[event];
      (video.props[name] as () => void)();
      video.listeners.get(event)?.forEach((listener) => listener());
    },
    click: (keyboard = false) => activateButton(playButtons()[0], keyboard),
    tapVideo: () => activateButton(find('video')[0]),
    revealControls: (keyboard = false) => {
      const { prevented } = activateButton(revealButtons()[0], keyboard);
      assert.equal(prevented, true, 'The revealing tap must not toggle playback');
    },
    changeSource: (next: string) => {
      src = next;
      render();
    },
    changeMotion: (matches: boolean) => {
      motionPreference.matches = matches;
      motionListeners.forEach((listener) => listener());
    },
    unmount: () => {
      unmounted = true;
      effects.forEach((effect) => effect.cleanup?.());
    },
  };
}

it('offers localized manual playback after policy denial while preserving Blurhash until a frame is ready', async () => {
  for (const language of ['en', 'ko', 'ja'] as const) {
    const f = harness({ language });
    await f.flush();
    f.enter();
    assert.equal(f.video.requests[0].gesture, false);
    f.video.requests[0].reject({ name: 'NotAllowedError' });
    await f.flush();
    assert.equal(f.playButtons().length, 1);
    assert.equal(
      (f.playButtons()[0].props.children as unknown[]).at(-1),
      createUiTranslator(language)('posts.playVideo_66de8'),
    );
    assert.equal(f.find('canvas').length, 1);
    assert.match(String(f.find('video')[0].props.className), /opacity-0/);
    f.click();
    await f.flush();
    assert.equal(f.video.props.controls, true);
    assert.equal(f.video.requests[1].gesture, true);
    f.video.requests[1].resolve();
    await f.flush();
    assert.equal(f.playButtons().length, 0);
    assert.equal(f.find('canvas').length, 1, 'play() success is not a decoded frame');
    f.emit('loadeddata');
    await f.flush();
    assert.equal(f.find('canvas').length, 0);
    assert.match(String(f.find('video')[0].props.className), /opacity-100/);
    f.unmount();
  }
});

it('keeps aborted or superseded play attempts from showing a manual fallback', async () => {
  const f = harness();
  await f.flush();
  f.enter();
  f.video.requests[0].reject({ name: 'AbortError' });
  await f.flush();
  assert.equal(f.playButtons().length, 0);
  f.enter();
  f.enter(false);
  f.video.requests[1].reject({ name: 'NotAllowedError' });
  await f.flush();
  assert.equal(f.playButtons().length, 0);
  assert.ok(f.video.pauses > 0);
  f.unmount();
});

it('ignores a replaced source or unmounted component when an older play promise rejects', async () => {
  const f = harness();
  await f.flush();
  f.enter();
  const previousVideo = f.video;
  const previousObserver = f.observer;
  f.changeSource('/video-b.mp4');
  previousVideo.requests[0].reject({ name: 'NotAllowedError' });
  await f.flush();
  assert.equal(previousObserver.disconnected, true);
  previousObserver.callback([{ isIntersecting: true }]);
  assert.equal(
    previousVideo.requests.length,
    1,
    'A queued old observer cannot restart playback',
  );
  assert.ok(previousVideo.pauses > 0);
  assert.equal(f.playButtons().length, 0);
  assert.equal(f.find('video')[0].props.src, '/video-b.mp4');
  f.enter();
  const request = f.video.requests[0];
  f.unmount();
  request.reject({ name: 'NotAllowedError' });
  await f.flush();
  assert.equal(f.updatesAfterUnmount, 0);
});

it('does not let an older successful play clear the replacement video’s denied-play action', async () => {
  const f = harness();
  await f.flush();
  f.enter();
  const previous = f.video.requests[0];
  f.changeSource('/video-b.mp4');
  await f.flush();
  f.enter();
  f.video.requests[0].reject({ name: 'NotAllowedError' });
  await f.flush();
  assert.equal(f.playButtons().length, 1);
  previous.resolve();
  await f.flush();
  assert.equal(f.playButtons().length, 1);
  assert.equal(f.find('canvas').length, 1);
  f.unmount();
});

it('allows a deliberate reduced-motion play through canplay, then pauses when it leaves the viewport', async () => {
  const f = harness({ reducedMotion: true });
  await f.flush();
  f.enter();
  await f.flush();
  assert.equal(f.video.requests.length, 0);
  assert.equal(f.playButtons().length, 1);
  f.click();
  const pauses = f.video.pauses;
  f.emit('canplay');
  await f.flush();
  assert.equal(f.video.pauses, pauses, 'canplay must not pause the user-initiated play');
  assert.equal(f.video.requests.length, 1);
  assert.equal(f.video.requests[0].gesture, true);
  f.video.requests[0].resolve();
  await f.flush();
  assert.equal(f.playButtons().length, 0);
  assert.equal(f.find('canvas').length, 0);
  f.enter(false);
  assert.ok(f.video.pauses > pauses);
  f.enter();
  await f.flush();
  assert.equal(f.video.requests.length, 1, 're-entry still respects reduced motion');
  assert.equal(f.playButtons().length, 1);
  f.unmount();
});

it('offers a manual play path when viewport observation is unavailable', async () => {
  const f = harness({ observerSupported: false });
  await f.flush();
  assert.equal(f.playButtons().length, 1);
  assert.equal(f.video.requests.length, 0);
  f.click();
  f.emit('canplay');
  f.video.requests[0].resolve();
  await f.flush();
  assert.equal(f.video.requests[0].gesture, true);
  assert.equal(f.playButtons().length, 0);
  assert.equal(f.find('canvas').length, 0);
  f.unmount();
});

it('retains loaded-frame detection for cached videos and disables the play fallback after a media error', async () => {
  const cached = harness({ cachedFrame: true });
  await cached.flush();
  assert.equal(cached.find('canvas').length, 0);
  assert.match(String(cached.find('video')[0].props.className), /opacity-100/);
  cached.unmount();
  const failed = harness();
  await failed.flush();
  failed.enter();
  failed.video.requests[0].reject({ name: 'NotAllowedError' });
  await failed.flush();
  assert.equal(failed.playButtons().length, 1);
  failed.emit('error');
  await failed.flush();
  assert.equal(failed.playButtons().length, 0);
  assert.equal(failed.find('canvas').length, 0);
  assert.equal(
    failed.find('div').filter((node) => node.props.role === 'status').length,
    1,
  );
  failed.unmount();
});

it('replays a native clip under one minute and leaves longer or unknown durations alone', async () => {
  const f = harness();
  await f.flush();
  assert.equal(f.video.props.loop, false);
  for (const duration of [Number.NaN, Number.POSITIVE_INFINITY, 0, 60, 90]) {
    f.video.duration = duration;
    f.emit('loadedmetadata');
    await f.flush();
    assert.equal(f.video.props.loop, false, `duration ${duration} must not loop`);
  }
  f.video.duration = 59.9;
  f.emit('durationchange');
  await f.flush();
  assert.equal(f.video.props.loop, true);
  f.video.duration = 60;
  f.emit('loadedmetadata');
  await f.flush();
  assert.equal(f.video.props.loop, false);
  f.changeSource('/video-b.mp4');
  await f.flush();
  assert.equal(f.video.props.loop, false, 'a new source waits for its own duration');
  f.video.duration = 12;
  f.emit('loadedmetadata');
  await f.flush();
  assert.equal(f.video.props.loop, true);
  f.unmount();

  const authored = harness({ documentBlock: { ...block, loop: true } });
  await authored.flush();
  assert.equal(authored.video.props.loop, true);
  authored.video.duration = 180;
  authored.emit('loadedmetadata');
  await authored.flush();
  assert.equal(authored.video.props.loop, true);
  authored.unmount();
});

it('omits native video controls in the first server render for viewport and block autoplay', () => {
  const file: RenderFile = {
    id: block.fileId,
    mimeType: 'video/mp4',
    publicUrl: '/ssr-video.mp4',
    renderCache: { original: { url: '/ssr-video.mp4', width: 640, height: 360 } },
  };
  for (const props of [
    { block, autoPlayInViewport: true },
    { block: { ...block, autoplay: true }, autoPlayInViewport: false },
  ]) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="en">
        <PostVideoBlock {...props} filesById={{ [block.fileId]: file }} />
      </UiLocaleProvider>,
    );
    assert.match(html, /<video\b/);
    assert.doesNotMatch(html, /<video\b[^>]*\bcontrols(?:\s|=|>)/);
    assert.doesNotMatch(html, /<video\b[^>]*\bloop(?:\s|=|>)/);
  }
});

it('keeps controls hidden throughout cached-frame and automatic playback readiness', async () => {
  for (const cachedFrame of [false, true]) {
    const f = harness({ cachedFrame });
    assert.equal(f.video.props.controls, false);
    await f.flush();
    assert.equal(f.video.props.controls, false);
    f.enter();
    f.emit('canplay');
    await f.flush();
    f.video.requests.at(-1)!.resolve();
    await f.flush();
    assert.equal(f.video.props.controls, false);
    assert.equal(f.revealButtons().length, 1);
    assert.equal(f.playButtons().length, 0);
    f.unmount();
  }
});

it('keeps looping autoplay quiet without restarting a clip that is already playing', async () => {
  const f = harness({ cachedFrame: true });
  await f.flush();
  f.video.duration = 12;
  f.emit('loadedmetadata');
  f.enter();
  f.video.requests[0].resolve();
  await f.flush();
  f.video.paused = false;
  const requests = f.video.requests.length;
  for (let loop = 0; loop < 3; loop++) {
    f.emit('canplay');
    await f.flush();
    assert.equal(f.video.props.loop, true);
    assert.equal(f.video.props.controls, false);
    assert.equal(f.video.props['data-post-video-quiet'], '');
    assert.equal(f.video.props.disablePictureInPicture, true);
    assert.equal(f.video.props.disableRemotePlayback, true);
    assert.equal(f.video.props.controlsList, 'nodownload noremoteplayback');
    assert.equal(f.video.requests.length, requests);
  }
  f.revealControls();
  await f.flush();
  assert.equal(f.video.props.controls, true);
  assert.equal(f.video.props['data-post-video-quiet'], undefined);
  assert.equal(f.video.props.disablePictureInPicture, false);
  assert.equal(f.video.props.disableRemotePlayback, false);
  assert.equal(f.video.props.controlsList, 'nodownload');
  f.enter(false);
  await f.flush();
  assert.equal(f.video.props['data-post-video-quiet'], '');
  assert.equal(f.video.props.disablePictureInPicture, true);
  f.unmount();
});

it('uses an accessible localized button to reveal controls without toggling playback or opening the feed card', async () => {
  for (const language of ['en', 'ko', 'ja'] as const) {
    // Native buttons dispatch the same click handler for taps, Enter and Space.
    for (const keyboard of [false, true]) {
      const f = harness({ cachedFrame: true, language });
      await f.flush();
      f.enter();
      assert.equal(f.video.props.controls, false);
      const button = f.revealButtons()[0];
      assert.ok(button);
      assert.equal(button.type, 'button');
      assert.equal(button.props.type, 'button');
      assert.notEqual(button.props.tabIndex, -1);
      assert.equal(button.props.disabled, undefined);
      assert.equal(
        button.props['aria-label'],
        createUiTranslator(language)('posts.showVideoControls'),
      );
      const plays = f.video.requests.length;
      const pauses = f.video.pauses;
      const video = f.video;
      f.revealControls(keyboard);
      await f.flush();
      assert.equal(f.video, video, 'Revealing controls must preserve the media element');
      assert.equal(f.video.props.controls, true);
      assert.equal(f.revealButtons().length, 0);
      assert.equal(f.video.requests.length, plays);
      assert.equal(f.video.pauses, pauses);
      assert.equal(f.parentNavigations, 0);
      assert.equal(f.video.focuses, keyboard ? 1 : 0);
      assert.equal(
        f.video.focusOptions.at(-1)?.preventScroll,
        keyboard ? true : undefined,
      );
      f.unmount();
    }
  }
});

it('hides revealed controls after leaving the viewport and keeps them hidden on automatic re-entry', async () => {
  const f = harness({ cachedFrame: true });
  await f.flush();
  f.enter();
  f.revealControls();
  await f.flush();
  assert.equal(f.video.props.controls, true);
  const pauses = f.video.pauses;
  f.enter(false);
  await f.flush();
  assert.equal(f.video.props.controls, false);
  assert.ok(f.video.pauses > pauses);
  f.enter();
  await f.flush();
  assert.equal(f.video.props.controls, false);
  assert.equal(f.revealButtons().length, 1);
  f.revealControls();
  await f.flush();
  assert.equal(f.video.props.controls, true);
  f.unmount();
});

it('resets controls before committing replacement media, including a return to an earlier URL', async () => {
  const f = harness({ cachedFrame: true });
  await f.flush();
  f.enter();
  f.revealControls();
  await f.flush();
  assert.equal(f.video.props.controls, true);
  for (const src of ['/video-b.mp4', '/video-a.mp4']) {
    f.changeSource(src);
    assert.equal(f.video.props.controls, false);
    await f.flush();
    assert.equal(f.video.props.controls, false);
    assert.equal(f.revealButtons().length, 1);
  }
  f.unmount();
});

it('respects disabled controls while allowing the denied-autoplay play action', async () => {
  const f = harness({ cachedFrame: true, documentBlock: { ...block, controls: false } });
  await f.flush();
  f.enter();
  f.video.requests[0].reject({ name: 'NotAllowedError' });
  await f.flush();
  assert.equal(f.video.props.controls, false);
  assert.equal(f.revealButtons().length, 0);
  assert.equal(f.playButtons().length, 1);
  f.click();
  await f.flush();
  assert.equal(f.video.props.controls, false);
  assert.equal(f.video.requests[1].gesture, true);
  f.video.requests[1].resolve();
  await f.flush();
  assert.equal(f.video.props.controls, false);
  assert.equal(f.revealButtons().length, 0);
  assert.equal(f.playButtons().length, 0);
  f.unmount();
});

it('preserves ordinary manual-video controls and hides controls for unmanaged block autoplay', async () => {
  for (const controls of [undefined, true, false]) {
    const f = harness({
      cachedFrame: true,
      autoPlayInViewport: false,
      documentBlock: { ...block, controls },
    });
    assert.equal(f.video.props.controls, controls !== false);
    await f.flush();
    assert.equal(f.video.props.controls, controls !== false);
    assert.equal(f.revealButtons().length, 0);
    assert.equal(f.video.requests.length, 0);
    f.unmount();
  }
  const autoplay = harness({
    cachedFrame: true,
    autoPlayInViewport: false,
    documentBlock: { ...block, autoplay: true },
  });
  assert.equal(autoplay.video.props.controls, false);
  await autoplay.flush();
  assert.equal(autoplay.video.props.autoPlay, true);
  autoplay.revealControls();
  await autoplay.flush();
  assert.equal(autoplay.video.props.controls, true);
  assert.equal(autoplay.video.requests.length, 0);
  autoplay.unmount();
});

it('transfers keyboard fallback focus to enabled controls while preserving a synchronous play gesture', async () => {
  for (const controls of [true, false]) {
    const f = harness({ documentBlock: { ...block, controls } });
    await f.flush();
    f.enter();
    f.video.requests[0].reject({ name: 'NotAllowedError' });
    await f.flush();
    f.click(true);
    assert.equal(
      f.video.requests[1].gesture,
      true,
      'Play must begin before the commit effect',
    );
    assert.equal(f.video.focuses, 0);
    await f.flush();
    assert.equal(f.video.props.controls, controls);
    assert.equal(f.video.focuses, controls ? 1 : 0);
    assert.equal(f.video.focusOptions.at(-1)?.preventScroll, controls ? true : undefined);
    assert.equal(f.parentNavigations, 0);
    assert.equal(f.find('canvas').length, 1);
    f.unmount();
  }
});

it('does not transfer an old reveal action’s focus to a newly selected source', async () => {
  const f = harness({ cachedFrame: true });
  await f.flush();
  f.enter();
  f.revealControls(true);
  f.changeSource('/video-b.mp4');
  await f.flush();
  assert.equal(f.video.props.controls, false);
  assert.equal(f.video.focuses, 0);
  f.unmount();
});

it('unmutes the first completed reveal click synchronously without changing volume or restarting playback', async () => {
  for (const keyboard of [false, true]) {
    const f = harness({ cachedFrame: true });
    await f.flush();
    f.enter();
    f.video.requests[0].resolve();
    f.video.paused = false;
    await f.flush();
    assert.equal(f.video.muted, true);
    const video = f.video;
    const requests = video.requests.length;
    const pauses = video.pauses;
    f.revealControls(keyboard);
    assert.equal(video.muted, false, 'Unmute must occur before the next React render');
    assert.deepEqual(video.muteChanges.at(-1), { value: false, gesture: true });
    assert.equal(video.volume, 0.4);
    await f.flush();
    assert.equal(f.video, video);
    assert.equal(video.props.muted, false);
    assert.equal(video.props.controls, true);
    assert.equal(video.requests.length, requests);
    assert.equal(video.pauses, pauses);
    assert.equal(f.parentNavigations, 0);
    f.unmount();
  }
});

it('unmutes before deliberate fallback play for autoplay denial and reduced motion, including disabled controls', async () => {
  for (const reducedMotion of [false, true]) {
    for (const controls of [false, true]) {
      const f = harness({ reducedMotion, documentBlock: { ...block, controls } });
      await f.flush();
      f.enter();
      if (!reducedMotion) {
        f.video.requests[0].reject({ name: 'NotAllowedError' });
        await f.flush();
      }
      assert.equal(f.video.muted, true);
      f.click();
      const request = f.video.requests.at(-1)!;
      assert.equal(request.gesture, true);
      assert.equal(request.muted, false, 'Audio must be enabled before play()');
      assert.equal(f.video.muted, false);
      request.resolve();
      await f.flush();
      assert.equal(f.video.props.muted, false);
      assert.equal(f.video.props.controls, controls);
      f.unmount();
    }
  }
});

it('preserves a later native mute through repeated clicks, loops and viewport re-entry', async () => {
  const f = harness({ cachedFrame: true });
  await f.flush();
  f.enter();
  f.video.requests[0].resolve();
  f.video.paused = false;
  await f.flush();
  f.revealControls();
  await f.flush();
  f.video.muted = true;
  f.video.volume = 0.2;
  const changes = f.video.muteChanges.length;
  f.tapVideo();
  f.emit('canplay');
  await f.flush();
  f.enter(false);
  await f.flush();
  f.enter();
  await f.flush();
  f.revealControls();
  await f.flush();
  assert.equal(f.video.muted, true);
  assert.equal(f.video.volume, 0.2);
  assert.equal(f.video.muteChanges.length, changes);
  assert.equal(f.parentNavigations, 0);
  f.unmount();
});

it('starts each replacement source muted and requires its own interaction, including A to B to A', async () => {
  const f = harness({ cachedFrame: true });
  await f.flush();
  for (const next of ['/video-a.mp4', '/video-b.mp4', '/video-a.mp4']) {
    f.changeSource(next);
    await f.flush();
    assert.equal(f.video.muted, true);
    f.revealControls();
    assert.equal(f.video.muted, false);
    await f.flush();
    assert.equal(f.video.props.muted, false);
  }
  f.unmount();
});

it('allows a direct video tap to enable audio once while preserving initially audible manual videos', async () => {
  for (const autoPlayInViewport of [false, true]) {
    const f = harness({
      cachedFrame: true,
      autoPlayInViewport,
      documentBlock: { ...block, controls: false, muted: true },
    });
    await f.flush();
    assert.equal(f.video.muted, true);
    f.tapVideo();
    assert.equal(f.video.muted, false);
    await f.flush();
    f.video.muted = true;
    f.tapVideo();
    await f.flush();
    assert.equal(f.video.muted, true);
    assert.equal(f.video.props.controls, false);
    f.unmount();
  }
  const audible = harness({ cachedFrame: true, autoPlayInViewport: false });
  await audible.flush();
  assert.equal(audible.video.muted, false);
  // The user's first native mute operation must not be reversed by our click handler.
  audible.video.muted = true;
  audible.tapVideo();
  await audible.flush();
  assert.equal(audible.video.muted, true);
  audible.unmount();
});
