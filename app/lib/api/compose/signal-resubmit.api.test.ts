import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ComposeDraftController } from '~/lib/posts/compose/compose-draft-controller';
import { choiceDraft } from '~/lib/posts/participation-choice';

import { participationChoice } from '../../../../tests/fixtures/participation-choice';
import {
  createSignalResubmitAction,
  getSignalResubmitContext,
} from './signal-resubmit.api';

const at = '2026-10-14T10:00:00.000Z';
const response = (version = 2, unchanged = false) => ({
  postId: 'post',
  signalId: 'signal',
  submissionId: 'submission',
  submissionVersionId: `version-${version}`,
  revisionId: 'revision',
  version,
  unchanged,
});

test('resubmit context requires matching post, version and timestamp', async (t) => {
  const context = {
    postId: 'post',
    signalId: 'signal',
    submissionId: 'submission',
    bountyId: 'bounty',
    latestVersion: 1,
    latestSubmissionVersionId: 'v1',
    submissionsCloseAt: at,
    sourcePostUpdatedAt: at,
    canResubmit: true,
    unavailableReason: null,
  };
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(context));
  assert.equal((await getSignalResubmitContext('post')).latestVersion, 1);
  mock.mock.mockImplementation(async () =>
    Response.json({ ...context, postId: 'foreign' }),
  );
  await assert.rejects(getSignalResubmitContext('post'), TypeError);
  mock.mock.mockImplementation(async () =>
    Response.json({ ...context, latestVersion: null }),
  );
  await assert.rejects(getSignalResubmitContext('post'), TypeError);
});

test('uncertain requests retain their key, while a new saved revision uses a new key', async (t) => {
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    if (requests.length === 1) throw new TypeError('Network disconnected');
    return Response.json(response());
  });
  const submit = createSignalResubmitAction('post', 1);
  await assert.rejects(submit({ postId: 'post', updatedAt: at }));
  await submit({ postId: 'post', updatedAt: at });
  await submit({ postId: 'post', updatedAt: '2026-10-14T10:01:00.000Z' });
  assert.equal(requests[0].idempotencyKey, requests[1].idempotencyKey);
  assert.notEqual(requests[1].idempotencyKey, requests[2].idempotencyKey);
  assert.ok(requests.every((request) => request.expectedVersion === 1));
});

test('validates new versus unchanged submission versions and rejects foreign result', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(response(1, true)),
  );
  const submit = createSignalResubmitAction('post', 1);
  assert.equal((await submit({ postId: 'post', updatedAt: at })).unchanged, true);
  mock.mock.mockImplementation(async () => Response.json(response(1, false)));
  await assert.rejects(submit({ postId: 'post', updatedAt: at }), TypeError);
  mock.mock.mockImplementation(async () =>
    Response.json({ ...response(), postId: 'foreign' }),
  );
  await assert.rejects(submit({ postId: 'post', updatedAt: at }), TypeError);
});

test('choice-only resubmission keeps the same retry key but another choice is a distinct explicit command', async (t) => {
  const requests: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json(response());
  });
  const choice = participationChoice();
  const submit = createSignalResubmitAction('post', 1);
  const saved = {
    postId: 'post',
    updatedAt: at,
    choice: choiceDraft(choice, 'option-a'),
  };
  await submit(saved);
  await submit(saved);
  await submit({ ...saved, choice: choiceDraft(choice, 'option-b') });
  assert.equal(requests[0].idempotencyKey, requests[1].idempotencyKey);
  assert.notEqual(requests[1].idempotencyKey, requests[2].idempotencyKey);
  assert.deepEqual(
    requests.map((request) => request.choice.selectedOptionId),
    ['option-a', 'option-a', 'option-b'],
  );
});

test('ordinary edit save does not resubmit; explicit action uses the newly saved timestamp', async (t) => {
  const requests: { url: string; body: any }[] = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return Response.json(
      String(url).endsWith('/resubmit')
        ? response()
        : {
            post: { id: 'post', type: 'NOTE' },
            draft: { id: 'post', updatedAt: at },
            filesById: {},
            linkPreviewsById: {},
            paywallsByKey: {},
            attachments: [],
          },
    );
  });
  const controller = new ComposeDraftController({
    mode: 'edit',
    initialPostId: 'post',
    initialValue: { editorDocument: [] },
  });
  t.after(controller.deactivate);
  controller.update({
    editorDocument: [{ type: 'paragraph', content: 'updated content' }],
  });
  await controller.flush();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, '/api/posts/post');
  const saved = controller.getSnapshot();
  await createSignalResubmitAction(
    'post',
    1,
  )({ postId: saved.postId!, updatedAt: saved.savedAt! });
  assert.equal(requests[1].body.expectedPostUpdatedAt, at);
  assert.equal(requests[1].body.expectedVersion, 1);
});
