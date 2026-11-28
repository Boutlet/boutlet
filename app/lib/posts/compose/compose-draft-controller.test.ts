/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';

import type { ComposeDraftInput } from '~/lib/api/compose/compose.api';
import type {
  PublishPostResult,
  UpsertPostContentResult,
} from '~/lib/api/posts/types/post.types';

import { ComposeDraftController } from './compose-draft-controller';

function snapshot(text: string): ComposeDraftInput {
  return {
    editorDocument: [
      { id: 'block', type: 'paragraph', content: [{ type: 'text', text }] },
    ],
    accessMode: 'FREE',
  };
}
function saved(
  postId = 'draft',
  type: 'NOTE' | 'ARTICLE' = 'NOTE',
): UpsertPostContentResult {
  return {
    post: { id: postId, type },
    draft: { id: postId, type, updatedAt: '2026-09-16T00:00:00.000Z' },
  } as UpsertPostContentResult;
}
function published(postId = 'draft'): PublishPostResult {
  return { post: { id: postId } } as PublishPostResult;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

it('debounces changes without saving the initial empty document', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const saves: ComposeDraftInput[] = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot(''), debounceMs: 50 },
    {
      save: async (input) => {
        saves.push(input);
        return saved();
      },
    },
  );
  t.after(controller.deactivate);
  t.mock.timers.tick(100);
  assert.equal(saves.length, 0);
  controller.update(snapshot('a'));
  t.mock.timers.tick(30);
  controller.update(snapshot('ab'));
  t.mock.timers.tick(30);
  assert.equal(saves.length, 0);
  t.mock.timers.tick(20);
  await controller.flush();
  assert.equal(saves.length, 1);
  assert.deepEqual(saves[0].editorDocument, snapshot('ab').editorDocument);
  assert.equal(controller.getSnapshot().status, 'saved');
});

it('serializes a new draft and coalesces edits with its returned identity', async (t) => {
  const first = deferred<UpsertPostContentResult>();
  const saves: Array<ComposeDraftInput & { postId?: string }> = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot('') },
    {
      save: async (input) => {
        saves.push(input);
        return saves.length === 1 ? first.promise : saved();
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('one'));
  const flush = controller.flush();
  controller.update(snapshot('two'));
  const latest = {
    ...snapshot('three'),
    channelId: 'channel',
    tags: ['tag'],
    relatedAssets: ['BTC'],
  };
  controller.update(latest);
  latest.tags.push('mutated');
  assert.equal(saves.length, 1);
  assert.equal(controller.getSnapshot().dirty, true);
  first.resolve(saved());
  assert.equal(await flush, 'draft');
  assert.equal(saves.length, 2);
  assert.equal(saves[0].postId, undefined);
  assert.equal(saves[1].postId, 'draft');
  assert.equal(saves[1].channelId, 'channel');
  assert.deepEqual(saves[1].tags, ['tag']);
  assert.deepEqual(saves[1].relatedAssets, ['BTC']);
  assert.deepEqual(saves[1].editorDocument, snapshot('three').editorDocument);
  assert.equal(controller.getSnapshot().dirty, false);
});

it('keeps failed edits dirty and retries the newest snapshot explicitly', async (t) => {
  const first = deferred<UpsertPostContentResult>();
  const saves: ComposeDraftInput[] = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot('old'), initialPostId: 'draft' },
    {
      save: async (input) => {
        saves.push(input);
        return saves.length === 1 ? first.promise : saved();
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('one'));
  const flush = controller.flush();
  controller.update(snapshot('two'));
  first.reject(new Error('offline'));
  await assert.rejects(flush, /offline/);
  assert.equal(controller.getSnapshot().dirty, true);
  assert.equal(controller.getSnapshot().status, 'error');
  assert.equal(saves.length, 1);
  await controller.flush();
  assert.deepEqual(saves[1].editorDocument, snapshot('two').editorDocument);
  assert.equal(controller.getSnapshot().error, null);
});

it('flushes the latest queued document before publishing and prevents concurrent mutations', async (t) => {
  const first = deferred<UpsertPostContentResult>();
  const calls: string[] = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot('') },
    {
      save: async () => {
        calls.push('save');
        return calls.length === 1 ? first.promise : saved();
      },
      publish: async (id, channelId) => {
        calls.push(`publish:${id}:${channelId}`);
        return published();
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('one'));
  void controller.flush();
  controller.update({ ...snapshot('two'), channelId: 'channel' });
  const publish = controller.publish();
  assert.equal(controller.getSnapshot().status, 'publishing');
  assert.throws(() => controller.update(snapshot('cannot edit')));
  await assert.rejects(controller.publish());
  first.resolve(saved());
  await publish;
  assert.deepEqual(calls, ['save', 'save', 'publish:draft:channel']);
  assert.equal(controller.getSnapshot().status, 'published');
  assert.throws(() => controller.update(snapshot('cannot save published post')));
});

it('does not publish after a save failure, and can retry after a publish failure', async (t) => {
  let failSave = true;
  let failPublish = true;
  let publications = 0;
  const controller = new ComposeDraftController(
    { initialValue: snapshot('') },
    {
      save: async () => {
        if (failSave) throw new Error('save failed');
        return saved();
      },
      publish: async () => {
        publications += 1;
        if (failPublish) throw new Error('publish failed');
        return published();
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('content'));
  await assert.rejects(controller.publish(), /save failed/);
  assert.equal(publications, 0);
  failSave = false;
  await assert.rejects(controller.publish(), /publish failed/);
  assert.equal(controller.getSnapshot().postId, 'draft');
  failPublish = false;
  await controller.publish();
  assert.equal(publications, 2);
});

it('ignores actual BlockNote editability events while publishing without showing an action error', async (t) => {
  const editor = BlockNoteEditor.create({
    initialContent: [{ id: 'body', type: 'paragraph', content: 'First draft' }],
  });
  t.after(() => editor._tiptapEditor.destroy());
  const editorSnapshot = (): ComposeDraftInput => ({
    editorDocument: editor.document,
    accessMode: 'FREE',
  });
  const saveResponse = deferred<UpsertPostContentResult>();
  const publishResponse = deferred<PublishPostResult>();
  const publishStarted = deferred<void>();
  const writes: ComposeDraftInput[] = [];
  let publications = 0;
  const controller = new ComposeDraftController(
    { initialValue: editorSnapshot(), initialPostId: 'draft' },
    {
      save: async (input) => {
        writes.push(input);
        return saveResponse.promise;
      },
      publish: async () => {
        publications += 1;
        publishStarted.resolve();
        return publishResponse.promise;
      },
    },
  );
  t.after(controller.deactivate);
  const alerts: unknown[] = [];
  const acceptedChanges: boolean[] = [];
  // This listener deliberately remains installed when editable changes, like
  // BlockNote's previous React callback before its passive effect is replaced.
  t.after(
    editor.onChange(() => {
      try {
        acceptedChanges.push(controller.updateFromEditor(editorSnapshot()));
      } catch (error) {
        alerts.push(error);
      }
    }),
  );
  editor.updateBlock('body', { content: 'Latest content to publish' });
  const latestDocument = JSON.parse(JSON.stringify(editor.document));
  assert.deepEqual(acceptedChanges, [true]);

  const publication = controller.publish();
  editor.isEditable = false;
  assert.deepEqual(acceptedChanges, [true, false]);
  assert.deepEqual(alerts, []);
  assert.equal(controller.getSnapshot().status, 'publishing');
  assert.equal(controller.getSnapshot().error, null);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].editorDocument, latestDocument);

  saveResponse.resolve(saved());
  await publishStarted.promise;
  assert.equal(publications, 1);
  publishResponse.resolve(published());
  await publication;
  // A final unmount/editability callback must not dirty the published post.
  editor.isEditable = true;
  assert.deepEqual(acceptedChanges, [true, false, false]);
  assert.deepEqual(alerts, []);
  assert.equal(controller.getSnapshot().status, 'published');
  assert.equal(controller.getSnapshot().dirty, false);
  assert.equal(writes.length, 1);
  assert.throws(() => controller.update(snapshot('real late mutation')));
});

it('retains real publish failures and accepts editor changes for a retry', async (t) => {
  const publishResponse = deferred<PublishPostResult>();
  const publishStarted = deferred<void>();
  const failure = new Error('Publish request failed');
  const writes: ComposeDraftInput[] = [];
  let publications = 0;
  const controller = new ComposeDraftController(
    { initialValue: snapshot('initial'), initialPostId: 'draft' },
    {
      save: async (input) => {
        writes.push(input);
        return saved();
      },
      publish: async () => {
        publications += 1;
        publishStarted.resolve();
        return publications === 1 ? publishResponse.promise : published();
      },
    },
  );
  t.after(controller.deactivate);
  const publication = controller.publish();
  await publishStarted.promise;
  assert.equal(controller.updateFromEditor(snapshot('ignored lock event')), false);
  publishResponse.reject(failure);
  await assert.rejects(publication, failure);
  assert.equal(controller.getSnapshot().status, 'error');
  assert.equal(controller.getSnapshot().error, failure);

  assert.equal(controller.updateFromEditor(snapshot('corrected text')), true);
  assert.equal(controller.getSnapshot().dirty, true);
  await controller.publish();
  assert.equal(publications, 2);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].editorDocument, snapshot('corrected text').editorDocument);
  assert.equal(controller.getSnapshot().error, null);
  assert.equal(controller.getSnapshot().status, 'published');
});

it('continues accepting editor changes during ordinary autosave and saves the latest text', async (t) => {
  const firstSave = deferred<UpsertPostContentResult>();
  const writes: ComposeDraftInput[] = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot('initial'), initialPostId: 'draft' },
    {
      save: async (input) => {
        writes.push(input);
        return writes.length === 1 ? firstSave.promise : saved();
      },
    },
  );
  t.after(controller.deactivate);
  assert.equal(controller.updateFromEditor(snapshot('first edit')), true);
  const saving = controller.flush();
  assert.equal(controller.getSnapshot().status, 'saving');
  assert.equal(controller.updateFromEditor(snapshot('latest edit')), true);
  firstSave.resolve(saved());
  await saving;
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[1].editorDocument, snapshot('latest edit').editorDocument);
  assert.equal(controller.getSnapshot().dirty, false);
});

it('waits for an in-flight creation before deleting and skips pending edits', async (t) => {
  const first = deferred<UpsertPostContentResult>();
  const calls: string[] = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot('') },
    {
      save: async () => {
        calls.push('save');
        return first.promise;
      },
      remove: async (id) => {
        calls.push(`delete:${id}`);
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('one'));
  void controller.flush();
  controller.update(snapshot('two'));
  const remove = controller.discard();
  assert.equal(controller.updateFromEditor(snapshot('late deleting event')), false);
  assert.deepEqual(calls, ['save']);
  first.resolve(saved());
  await remove;
  assert.deepEqual(calls, ['save', 'delete:draft']);
  assert.equal(controller.getSnapshot().status, 'deleted');
  assert.equal(controller.updateFromEditor(snapshot('late deleted event')), false);
});

it('aborts old user sessions and ignores late network completions', async () => {
  const first = deferred<UpsertPostContentResult>();
  let signal: AbortSignal | undefined;
  let calls = 0;
  const controller = new ComposeDraftController(
    { initialValue: snapshot('') },
    {
      save: async (_input, requestSignal) => {
        calls += 1;
        signal = requestSignal;
        return first.promise;
      },
    },
  );
  controller.update(snapshot('one'));
  const flush = controller.flush();
  controller.update(snapshot('two'));
  controller.deactivate();
  assert.equal(signal?.aborted, true);
  first.resolve(saved('old-user-draft', 'ARTICLE'));
  await assert.rejects(flush, { name: 'AbortError' });
  assert.equal(controller.getSnapshot().postId, null);
  assert.equal(controller.getSnapshot().postType, 'NOTE');
  assert.equal(calls, 1);
  assert.throws(() => controller.update(snapshot('stale event')), {
    name: 'AbortError',
  });
  assert.throws(() => controller.updateFromEditor(snapshot('stale editor event')), {
    name: 'AbortError',
  });
});

it('preserves restored access/media metadata and an explicitly removed channel', async (t) => {
  let sent: ComposeDraftInput | undefined;
  const initial = {
    ...snapshot('text'),
    accessMode: 'PREMIUM' as const,
    channelId: 'channel',
    tags: ['existing'],
  };
  const controller = new ComposeDraftController(
    { initialValue: initial, initialPostId: 'draft' },
    {
      save: async (input) => {
        sent = input;
        return saved();
      },
    },
  );
  t.after(controller.deactivate);
  const { channelId: _channel, ...personal } = initial;
  personal.editorDocument = [
    {
      type: 'image',
      props: { fileId: 'owned-image', url: 'https://example.test/image' },
    },
  ];
  controller.update(personal);
  await controller.flush();
  assert.equal(sent?.channelId, undefined);
  assert.equal(sent?.accessMode, 'PREMIUM');
  assert.deepEqual(sent?.tags, ['existing']);
  assert.deepEqual(sent?.editorDocument, personal.editorDocument);
});

it('does not send a pending save once authentication resets before the route unmounts', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let current = true;
  let saves = 0;
  const controller = new ComposeDraftController(
    {
      initialValue: snapshot(''),
      debounceMs: 50,
      isCurrentSession: () => current,
    },
    {
      save: async () => {
        saves += 1;
        return saved();
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('private text'));
  current = false;
  t.mock.timers.tick(100);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(saves, 0);
  assert.throws(() => controller.flush(), { name: 'AbortError' });
});

it('does not publish or send follow-up edits when auth resets during an in-flight save', async (t) => {
  let current = true;
  const first = deferred<UpsertPostContentResult>();
  const calls: string[] = [];
  const controller = new ComposeDraftController(
    { initialValue: snapshot(''), isCurrentSession: () => current },
    {
      save: async () => {
        calls.push('save');
        return first.promise;
      },
      publish: async () => {
        calls.push('publish');
        return published();
      },
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('private text'));
  const publish = controller.publish();
  current = false;
  assert.throws(() => controller.updateFromEditor(snapshot('changed account event')), {
    name: 'AbortError',
  });
  first.resolve(saved());
  await assert.rejects(publish, { name: 'AbortError' });
  assert.deepEqual(calls, ['save']);
  assert.equal(controller.getSnapshot().postId, null);
});

it('cancels queued saves immediately when intentionally leaving without saving', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let saves = 0;
  const controller = new ComposeDraftController(
    { initialValue: snapshot('') },
    {
      save: async () => {
        saves += 1;
        return saved();
      },
    },
  );
  controller.update(snapshot('unsaved edit'));
  controller.deactivate();
  t.mock.timers.tick(10_000);
  await Promise.resolve();
  assert.equal(saves, 0);
  assert.equal(controller.getSnapshot().dirty, true);
});

it('restores the saved type and changes it only after a successful server response', async (t) => {
  let responseType: 'NOTE' | 'ARTICLE' = 'NOTE';
  let failed = false;
  const controller = new ComposeDraftController(
    {
      initialValue: snapshot('article'),
      initialPostId: 'draft',
      initialPostType: 'ARTICLE',
    },
    {
      save: async () => {
        if (failed) throw new Error('offline');
        return saved('draft', responseType);
      },
    },
  );
  t.after(controller.deactivate);
  assert.equal(controller.getSnapshot().postType, 'ARTICLE');
  controller.update(snapshot('short'));
  assert.equal(controller.getSnapshot().postType, 'ARTICLE');
  await controller.flush();
  assert.equal(controller.getSnapshot().postType, 'NOTE');
  responseType = 'ARTICLE';
  controller.update(snapshot('long'));
  failed = true;
  await assert.rejects(controller.flush(), /offline/);
  assert.equal(controller.getSnapshot().postType, 'NOTE');
  failed = false;
  await controller.flush();
  assert.equal(controller.getSnapshot().postType, 'ARTICLE');
});

it('applies the latest saved classification after edits queued behind an in-flight save', async (t) => {
  const first = deferred<UpsertPostContentResult>();
  let calls = 0;
  const controller = new ComposeDraftController(
    { initialValue: snapshot(''), initialPostId: 'draft' },
    {
      save: async () => (++calls === 1 ? first.promise : saved('draft', 'NOTE')),
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('long article'));
  const flush = controller.flush();
  controller.update(snapshot('short note'));
  first.resolve(saved('draft', 'ARTICLE'));
  await flush;
  assert.equal(calls, 2);
  assert.equal(controller.getSnapshot().postType, 'NOTE');
});

it('published edits never autosave, including after reactivation, and cannot publish or delete', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes: ComposeDraftInput[] = [];
  const controller = new ComposeDraftController(
    {
      mode: 'edit',
      initialPostId: 'published',
      initialValue: snapshot('original'),
    },
    {
      save: async (input) => {
        writes.push(input);
        return saved('published', 'ARTICLE');
      },
      publish: async () => {
        assert.fail('must not republish');
      },
      remove: async () => {
        assert.fail('must not delete');
      },
    },
  );
  t.after(controller.deactivate);
  assert.equal(controller.getSnapshot().postType, null);
  controller.update(snapshot('changed'));
  t.mock.timers.tick(60_000);
  await Promise.resolve();
  controller.deactivate();
  controller.activate();
  t.mock.timers.tick(60_000);
  await Promise.resolve();
  assert.equal(writes.length, 0);
  await assert.rejects(controller.publish());
  await assert.rejects(controller.discard());
  await controller.flush();
  assert.equal(writes.length, 1);
  assert.equal(controller.getSnapshot().postType, 'ARTICLE');
  assert.equal(controller.getSnapshot().dirty, false);
});

it('manual edit failure keeps changes for retry and rejects changes during a save', async (t) => {
  const pending = deferred<UpsertPostContentResult>();
  let attempts = 0;
  const controller = new ComposeDraftController(
    {
      mode: 'edit',
      initialPostId: 'published',
      initialValue: snapshot('original'),
    },
    {
      save: async () => (++attempts === 1 ? pending.promise : saved('published')),
    },
  );
  t.after(controller.deactivate);
  controller.update(snapshot('changed'));
  const request = controller.flush();
  assert.throws(() => controller.update(snapshot('later')));
  assert.equal(controller.updateFromEditor(snapshot('late manual-save event')), false);
  assert.equal(controller.flush(), request);
  pending.reject(new Error('save failed'));
  await assert.rejects(request, /save failed/);
  assert.equal(controller.getSnapshot().dirty, true);
  await controller.flush();
  assert.equal(attempts, 2);
  assert.equal(controller.getSnapshot().dirty, false);
});

it('manual edit defaults call PUT, and session changes ignore late completion', async (t) => {
  let current = true;
  const pending = deferred<Response>();
  const fetch = t.mock.method(globalThis, 'fetch', () => pending.promise);
  const controller = new ComposeDraftController({
    mode: 'edit',
    initialPostId: 'published',
    initialValue: snapshot('original'),
    isCurrentSession: () => current,
  });
  t.after(controller.deactivate);
  controller.update(snapshot('changed'));
  const request = controller.flush();
  const [url, init] = fetch.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, '/api/posts/published');
  assert.equal(init.method, 'PUT');
  current = false;
  pending.resolve(
    Response.json({
      ...saved('published'),
      filesById: {},
      linkPreviewsById: {},
      paywallsByKey: {},
    }),
  );
  await assert.rejects(request, { name: 'AbortError' });
  assert.equal(controller.getSnapshot().dirty, true);
});

it('explicit recovery drains pending body changes before refreshing context and rejects concurrent edits', async (t) => {
  const calls: string[] = [];
  const recovery = deferred<void>();
  const controller = new ComposeDraftController({
    initialPostId: 'draft',
    initialValue: snapshot('initial'),
    dependencies: {
      save: async (input) => {
        calls.push(`save:${JSON.stringify(input.editorDocument)}`);
        return saved();
      },
      publish: async () => {
        throw new Error('changed-context');
      },
      canRecover: (error) => error?.message === 'changed-context',
      recover: async () => {
        calls.push('recover');
        await recovery.promise;
      },
    },
  });
  t.after(controller.deactivate);
  await assert.rejects(controller.publish());
  controller.update(snapshot('new text'));
  // A retry reports the new context error after saving the newest body.
  await assert.rejects(controller.publish());
  const pending = controller.recover();
  await Promise.resolve();
  assert.equal(controller.getSnapshot().status, 'recovering');
  assert.throws(() => controller.update(snapshot('late')));
  assert.equal(controller.updateFromEditor(snapshot('late recovery event')), false);
  recovery.resolve();
  await pending;
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes('new text'));
  assert.equal(calls[1], 'recover');
});
