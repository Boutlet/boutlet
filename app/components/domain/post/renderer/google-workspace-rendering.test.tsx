import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { EmbedBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { UiLocaleProvider } from '~/lib/i18n';

import { PostEmbedBlock } from './components/post-embed-block';
import { PostLinkPreviewBlock } from './components/post-link-preview-block';
import { PostDocumentRenderer } from './post-document-renderer';
import { buildClampPlan, getMeasurementBlocks } from './utils/post-document-clamp';
import { getSocialPostPreviewSource } from './utils/post-social-preview';

const urls = {
  docs: 'https://docs.google.com/document/d/e/2PACX-WorkspaceDocs/pub',
  sheets:
    'https://docs.google.com/spreadsheets/d/e/2PACX-WorkspaceSheets/pubhtml?gid=42&range=A1:B14',
  slides: 'https://docs.google.com/presentation/d/e/2PACX-WorkspaceSlides/pub',
  forms: 'https://docs.google.com/forms/d/e/1FAIpQLWorkspaceForm/viewform',
  calendar:
    'https://calendar.google.com/calendar/embed?src=community%40example.com&ctz=Asia%2FSeoul',
  drive: 'https://drive.google.com/file/d/WorkspaceFile/view?resourcekey=0-WorkspaceKey',
};
const block: EmbedBlock = {
  id: 'workspace',
  type: 'embed',
  provider: 'google-workspace',
  url: urls.docs,
  workspaceService: 'docs',
};
const render = (document: PostDocumentV1, feed = true, lines = 7) =>
  renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <PostDocumentRenderer
        document={document}
        presentation={{ variant: feed ? 'feed' : 'article' }}
        clamp={feed ? { lines } : false}
      />
    </UiLocaleProvider>,
  );

describe('Google Workspace post rendering', () => {
  for (const [service, url] of Object.entries(urls)) {
    it(`renders one ${service} widget in feeds and details without social read-state controls`, () => {
      for (const feed of [true, false]) {
        const markup = render({ version: 1, blocks: [{ ...block, url }] }, feed);
        assert.equal((markup.match(/data-google-workspace-embed=/g) ?? []).length, 1);
        assert.ok(markup.includes(`data-google-workspace-service="${service}"`));
        assert.ok(
          markup.includes(
            `data-google-workspace-context="${feed ? 'preview' : 'detail'}"`,
          ),
        );
        assert.match(markup, /data-slot="skeleton"/);
        assert.doesNotMatch(
          markup,
          /post-measurements|post-expand-controls|data-x-preview/,
        );
        assert.equal(getSocialPostPreviewSource({ ...block, url }), null);
      }
    });
  }

  it('upgrades published and shared Docs cards', () => {
    const legacy = renderToStaticMarkup(
      <PostLinkPreviewBlock
        block={{ id: 'legacy', type: 'linkPreview', url: urls.sheets, status: 'failed' }}
        workspaceContext="preview"
      />,
    );
    assert.match(legacy, /data-google-workspace-embed=/);
    assert.match(legacy, /gid=42/);
    assert.match(legacy, /range=A1%3AB14/);
    for (const suffix of ['edit?usp=sharing', 'preview']) {
      const shared = renderToStaticMarkup(
        <PostLinkPreviewBlock
          block={{
            id: 'shared',
            type: 'linkPreview',
            url: `https://docs.google.com/document/d/file-id/${suffix}`,
          }}
        />,
      );
      assert.match(shared, /data-google-workspace-service="docs"/);
      assert.match(
        shared,
        /href="https:\/\/docs.google.com\/document\/d\/file-id\/edit"/,
      );
      assert.doesNotMatch(shared, /\/pub|usp=sharing/);
    }
  });

  it('renders shared Docs in both feeds and details, deriving identity from the URL', () => {
    for (const feed of [true, false]) {
      const markup = render(
        {
          version: 1,
          blocks: [
            {
              ...block,
              url: 'https://docs.google.com/document/d/SharedDocument123/edit?usp=sharing',
              workspaceService: 'slides',
              documentId: 'untrusted',
            },
          ],
        },
        feed,
      );
      assert.match(markup, /data-google-workspace-service="docs"/);
      assert.ok(
        markup.includes(`data-google-workspace-context="${feed ? 'preview' : 'detail'}"`),
      );
      assert.match(markup, /height:(400|640)px/);
      assert.doesNotMatch(markup, /untrusted|\/pub|usp=sharing/);
    }
    const unsupported = renderToStaticMarkup(
      <PostLinkPreviewBlock
        block={{
          id: 'shared-sheet',
          type: 'linkPreview',
          url: 'https://docs.google.com/spreadsheets/d/SharedSheet/copy',
        }}
      />,
    );
    assert.doesNotMatch(unsupported, /data-google-workspace-embed|<iframe/);
  });

  it('renders the reported shared Sheets source in feeds and details and upgrades its legacy card', () => {
    const source =
      'https://docs.google.com/spreadsheets/d/1V-n4qIllnwJxW0Dam5QCY4qFds3W41GCAQ0taDZD_VU/edit';
    for (const feed of [true, false]) {
      const markup = render(
        {
          version: 1,
          blocks: [
            {
              ...block,
              url: `${source}?usp=sharing`,
              workspaceService: 'docs',
              documentId: 'untrusted',
            },
          ],
        },
        feed,
      );
      assert.match(markup, /data-google-workspace-service="sheets"/);
      assert.ok(
        markup.includes(`data-google-workspace-context="${feed ? 'preview' : 'detail'}"`),
      );
      assert.match(markup, /height:(400|640)px/);
      assert.ok(markup.includes(`href="${source}"`));
      assert.doesNotMatch(markup, /untrusted|usp=sharing|\/pub|post-measurements/);
    }
    const legacy = renderToStaticMarkup(
      <PostLinkPreviewBlock
        block={{
          id: 'legacy-sheet',
          type: 'linkPreview',
          url: `${source}?usp=sharing`,
          status: 'failed',
        }}
        workspaceContext="preview"
      />,
    );
    assert.match(legacy, /data-google-workspace-service="sheets"/);
    assert.ok(legacy.includes(`href="${source}"`));
  });

  it('renders the reported shared Slides URL in feeds and details and keeps a legacy card slide selector', () => {
    const source =
      'https://docs.google.com/presentation/d/1k0M2zPL2HJrlshyaP7K6NOxkCpuGzqUHEmIO4DywphA/edit';
    for (const feed of [true, false]) {
      const markup = render(
        {
          version: 1,
          blocks: [
            {
              ...block,
              url: `${source}?usp=sharing`,
              workspaceService: 'docs',
              documentId: 'untrusted',
              workspaceAspectRatio: '4:3',
            },
          ],
        },
        feed,
      );
      assert.match(markup, /data-google-workspace-service="slides"/);
      assert.ok(
        markup.includes(`data-google-workspace-context="${feed ? 'preview' : 'detail'}"`),
      );
      assert.match(markup, /aspect-ratio:4 \/ 3/);
      assert.ok(markup.includes(`href="${source}"`));
      assert.doesNotMatch(
        markup,
        /untrusted|usp=sharing|\/pub|post-measurements|height:400px/,
      );
    }
    const legacy = renderToStaticMarkup(
      <PostLinkPreviewBlock
        block={{
          id: 'legacy-slides',
          type: 'linkPreview',
          url: `${source}?usp=sharing#slide=id.gd5b15f0a3_5_26`,
          status: 'failed',
        }}
        documentContext="preview"
      />,
    );
    assert.match(legacy, /data-google-workspace-service="slides"/);
    assert.ok(legacy.includes(`href="${source}?slide=id.gd5b15f0a3_5_26"`));
    assert.match(legacy, /aspect-ratio:16 \/ 9/);
  });

  it('renders published charts as complete ratio-based viewers, without slicing the chart', () => {
    const markup = render({
      version: 1,
      blocks: [
        {
          ...block,
          url: 'https://docs.google.com/spreadsheets/d/e/2PACX-WorkspaceChart/pubchart?oid=123&format=interactive',
          workspaceAspectRatio: '4:3',
        },
      ],
    });
    assert.match(markup, /data-google-workspace-service="sheets"/);
    assert.match(markup, /aspect-ratio:4 \/ 3/);
    assert.doesNotMatch(markup, /height:400px|post-measurements|post-expand-controls/);
  });

  it('only upgrades a legacy forms.gle card through matching successful Forms metadata', () => {
    const url = 'https://forms.gle/LegacyWorkspaceForm';
    const document: PostDocumentV1 = {
      version: 1,
      blocks: [{ id: 'legacy-form', type: 'linkPreview', url, linkPreviewId: 'lookup' }],
    };
    const metadata = { url, normalizedUrl: urls.forms, status: 'SUCCESS' as const };
    const markup = (record: typeof metadata) =>
      renderToStaticMarkup(
        <PostDocumentRenderer
          document={document}
          assets={{ linkPreviewsById: { lookup: record } }}
          presentation={{ variant: 'feed' }}
          clamp={{ lines: 7 }}
        />,
      );
    assert.match(markup(metadata), /data-google-workspace-service="forms"/);
    for (const record of [
      { ...metadata, url: 'https://forms.gle/DifferentWorkspaceForm' },
      { ...metadata, normalizedUrl: urls.docs },
      { ...metadata, normalizedUrl: 'https://evil.test/viewform' },
      { ...metadata, status: 'FAILED' as 'SUCCESS' },
    ])
      assert.doesNotMatch(markup(record), /data-google-workspace-embed|<iframe/);
  });

  it('never mounts a widget hidden by the mixed-content budget or measurement tree', () => {
    const blocks = [block, { ...block, id: 'later', url: urls.slides }];
    const { plan } = buildClampPlan({ blocks, options: { lines: 3 } });
    assert.deepEqual(plan, [
      { blockId: 'workspace', mode: 'full' },
      { blockId: 'later', mode: 'hidden' },
    ]);
    assert.deepEqual(getMeasurementBlocks(blocks, 3), []);
    const markup = render({ version: 1, blocks }, true, 3);
    assert.equal((markup.match(/data-google-workspace-embed=/g) ?? []).length, 1);
    assert.doesNotMatch(markup, /WorkspaceSlides|post-measurements/);
    assert.match(markup, /post-expand-controls/);
    const hidden = render({ version: 1, blocks: [block] }, true, 2);
    assert.doesNotMatch(hidden, /WorkspaceDocs|data-google-workspace-embed/);
  });

  it('uses the authored URL instead of a forged service or file ID, and never executes supplied HTML', () => {
    const correct = renderToStaticMarkup(
      <PostEmbedBlock
        block={{ ...block, workspaceService: 'slides', documentId: 'forged' }}
      />,
    );
    assert.match(correct, /data-google-workspace-service="docs"/);
    assert.doesNotMatch(correct, /forged/);
    for (const url of [
      'javascript:alert(1)',
      'https://evil.example/document/d/e/id/pub',
    ]) {
      const markup = renderToStaticMarkup(
        <PostEmbedBlock
          block={{
            ...block,
            url,
            html: '<iframe src="https://attacker.example"></iframe>',
          }}
        />,
      );
      assert.doesNotMatch(markup, /data-google-workspace-embed|<iframe|attacker.example/);
    }
  });

  it('does not expose a paid document URL from a locked paywall reference', () => {
    const markup = render({
      version: 1,
      blocks: [{ id: 'locked', type: 'paywall', key: 'private-doc' }],
    });
    assert.doesNotMatch(
      markup,
      /WorkspaceDocs|docs.google.com|data-google-workspace-embed|<iframe/,
    );
  });
});
