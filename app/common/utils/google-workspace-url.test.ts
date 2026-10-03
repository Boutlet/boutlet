import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseGoogleFormsShareUrl,
  parseGoogleWorkspaceUrl,
} from './google-workspace-url';

const ID = '2PACX-1v_boutletPublished123';
const DOCS = `https://docs.google.com/document/d/e/${ID}/pub`;
const SHEETS = `https://docs.google.com/spreadsheets/d/e/${ID}/pubhtml`;
const SLIDES = `https://docs.google.com/presentation/d/e/${ID}/pub`;

describe('Google Workspace published URL contract', () => {
  it('normalizes published Docs and builds the official embedded presentation', () => {
    assert.deepEqual(
      parseGoogleWorkspaceUrl(
        `http://docs.google.com/document/d/e/${ID}/pub/?embedded=false&usp=sharing#bookmark`,
      ),
      {
        url: DOCS,
        embedUrl: `${DOCS}?embedded=true`,
        service: 'docs',
        documentId: ID,
      },
    );
    assert.equal(
      parseGoogleWorkspaceUrl(`  docs.google.com/document/d/e/${ID}/pub  `)?.url,
      DOCS,
    );
  });
  it('preserves validated sheet content and appearance parameters in a canonical order', () => {
    const input = `${SHEETS}?chrome=FALSE&range=A1%3AB20&single=true&gid=0&widget=true&headers=false&usp=sharing`;
    const canonical = `${SHEETS}?gid=0&range=A1%3AB20&single=true&widget=true&headers=false&chrome=false`;
    assert.deepEqual(parseGoogleWorkspaceUrl(input), {
      url: canonical,
      embedUrl: canonical,
      service: 'sheets',
      documentId: ID,
    });
    for (const range of ['a1:b20', '$A$1:$B$20', 'A:Z', '1:100'])
      assert.ok(parseGoogleWorkspaceUrl(`${SHEETS}?range=${encodeURIComponent(range)}`));
  });
  it('accepts modern and legacy published Slides and disables playback without mutating content', () => {
    for (const prefix of ['e/', ''])
      for (const endpoint of ['pub', 'embed']) {
        const canonical = `https://docs.google.com/presentation/d/${prefix}${ID}/pub`;
        const parsed = parseGoogleWorkspaceUrl(
          `https://docs.google.com/presentation/d/${prefix}${ID}/${endpoint}?start=true&loop=true&delayms=1000`,
        );
        assert.deepEqual(parsed, {
          url: canonical,
          embedUrl:
            canonical.replace('/pub', '/embed') + '?start=false&loop=false&delayms=3000',
          service: 'slides',
          documentId: ID,
        });
        assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
      }
  });
  it('rejects unsupported editor/export URLs and unsafe or ambiguous destinations', () => {
    for (const value of [
      DOCS.replace('/pub', '/edit'),
      DOCS.replace('/pub', '/preview'),
      `https://docs.google.com/document/d/${ID}/pub`,
      SHEETS.replace('/pubhtml', '/pub?output=csv'),
      `${SHEETS}?output=csv`,
      SLIDES.replace('/pub', '/edit'),
      `https://docs.google.com/forms/d/e/${ID}/edit`,
      DOCS.replace('docs.google.com', 'docs.google.com.evil.test'),
      DOCS.replace('docs.google.com', 'user@docs.google.com'),
      DOCS.replace('docs.google.com', 'docs.google.com:443'),
      DOCS.replace('https:', 'ftp:'),
      DOCS.replace('/document/', '/other/../document/'),
      DOCS.replace('/document/', '/%2e/document/'),
      DOCS.replace(ID, '%32PACX-1v_test'),
      DOCS + '/extra',
      DOCS + '//',
      DOCS.replace('/document/', '//document/'),
      DOCS.replace('docs.google.com', 'docs.google.com\\evil.test'),
      `${SHEETS}?gid=-1`,
      `${SHEETS}?gid=1&gid=2`,
      `${SHEETS}?range=not-a-range`,
      `${SHEETS}?range=`,
      `${SHEETS}?widget=yes`,
      `<iframe src="${DOCS}"></iframe>`,
      `javascript:${DOCS}`,
      `${DOCS} trailing`,
      '',
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null, value);
    assert.equal(parseGoogleWorkspaceUrl(null as any), null);
  });
});

describe('Shared Google Docs read-only viewer URL contract', () => {
  const sharedId = '1zszU0egcFkAevio4GhPHN3ZBoaAZfR7OM3gfPEJ3jC0';
  const canonical = `https://docs.google.com/document/d/${sharedId}/edit`;
  const viewer = canonical.replace('/edit', '/preview');

  it('accepts the exact shared document URL and embeds its read-only viewer', () => {
    assert.deepEqual(parseGoogleWorkspaceUrl(`${canonical}?usp=sharing`), {
      url: canonical,
      embedUrl: viewer,
      service: 'docs',
      documentId: sharedId,
    });
  });

  it('normalizes shared edit, view and preview endpoints without inferring publication', () => {
    for (const endpoint of ['edit', 'view', 'preview']) {
      const parsed = parseGoogleWorkspaceUrl(
        `http://docs.google.com/document/d/${sharedId}/${endpoint}/?usp=sharing&embedded=true#heading=h.abc`,
      );
      assert.deepEqual(parsed, {
        url: canonical,
        embedUrl: viewer,
        service: 'docs',
        documentId: sharedId,
      });
      assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
    }
    assert.equal(
      parseGoogleWorkspaceUrl(`docs.google.com/document/d/${sharedId}/edit`)?.url,
      canonical,
    );
    assert.equal(parseGoogleWorkspaceUrl(canonical.replace('/edit', '/pub')), null);
  });

  it('retains access keys and a validated document tab in a stable order', () => {
    const retained = `${canonical}?resourcekey=0-abc_Def123&tab=t.0`;
    const parsed = parseGoogleWorkspaceUrl(
      `${canonical}?tab=t.0&usp=sharing&resourcekey=0-abc_Def123`,
    );
    assert.deepEqual(parsed, {
      url: retained,
      embedUrl: retained.replace('/edit', '/preview'),
      service: 'docs',
      documentId: sharedId,
    });
    for (const tab of ['t.0', 't.tab123', 't.aB_9-xy']) {
      assert.equal(
        parseGoogleWorkspaceUrl(`${canonical}?tab=${tab}`)?.url,
        `${canonical}?tab=${tab}`,
      );
    }
    assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.url), parsed);
    assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
  });

  it('rejects malformed or ambiguous selectors and preserves the existing destination boundary', () => {
    for (const value of [
      canonical.replace('/d/', '/d/e/'),
      canonical.replace('/edit', '/export?format=pdf'),
      canonical.replace('/edit', '/copy'),
      canonical.replace('/edit', '/pub'),
      canonical.replace('/document/', '/document/u/0/'),
      canonical.replace('/document/', '/other/../document/'),
      canonical.replace('/document/', '/%2e/document/'),
      canonical.replace(sharedId, '%31zszU0egcFkAevio4GhPHN3ZBoaAZfR7OM3gfPEJ3jC0'),
      canonical.replace('docs.google.com', 'docs.google.com.evil.test'),
      canonical.replace('docs.google.com', 'user@docs.google.com'),
      canonical.replace('docs.google.com', 'docs.google.com:443'),
      canonical.replace('docs.google.com', 'docs.google.com:8443'),
      canonical.replace('https:', 'ftp:'),
      canonical + '/extra',
      canonical + '//',
      `${canonical}?resourcekey=`,
      `${canonical}?resourcekey=bad%2Fkey`,
      `${canonical}?resourcekey=key&resourcekey=other`,
      `${canonical}?tab=`,
      `${canonical}?tab=0`,
      `${canonical}?tab=t.`,
      `${canonical}?tab=t.bad%2Ftab`,
      `${canonical}?tab=t.0&tab=t.1`,
      `${canonical}?tab=${'t.' + 'a'.repeat(129)}`,
      canonical.replace(sharedId, 'a'.repeat(257)),
      `javascript:${canonical}`,
      `<iframe src="${canonical}"></iframe>`,
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null, value);
  });
});

describe('Shared Google Sheets read-only viewer URL contract', () => {
  const sharedId = '1V-n4qIllnwJxW0Dam5QCY4qFds3W41GCAQ0taDZD_VU';
  const canonical = `https://docs.google.com/spreadsheets/d/${sharedId}/edit`;
  const viewer = canonical.replace('/edit', '/preview');

  it('accepts the exact shared spreadsheet URL and embeds its existing read-only viewer', () => {
    assert.deepEqual(parseGoogleWorkspaceUrl(`${canonical}?usp=sharing`), {
      url: canonical,
      embedUrl: viewer,
      service: 'sheets',
      documentId: sharedId,
    });
  });

  it('normalizes edit and preview endpoints without inferring publication or editable embeds', () => {
    for (const endpoint of ['edit', 'preview']) {
      const parsed = parseGoogleWorkspaceUrl(
        `http://docs.google.com/spreadsheets/d/${sharedId}/${endpoint}/?usp=sharing`,
      );
      assert.deepEqual(parsed, {
        url: canonical,
        embedUrl: viewer,
        service: 'sheets',
        documentId: sharedId,
      });
      assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
    }
    assert.equal(
      parseGoogleWorkspaceUrl(canonical.replace('https://', ''))?.url,
      canonical,
    );
    for (const endpoint of [
      'view',
      'pub',
      'pubhtml',
      'copy',
      'export',
      'template/preview',
    ])
      assert.equal(
        parseGoogleWorkspaceUrl(canonical.replace('/edit', `/${endpoint}`)),
        null,
      );
    assert.equal(parseGoogleWorkspaceUrl(canonical.replace('/d/', '/d/e/')), null);
  });

  it('retains safe access keys, tab IDs and cell ranges from query and shared-link fragments', () => {
    const retained = `${canonical}?resourcekey=0-abc_Def123&gid=123&range=A1%3AB20`;
    const parsed = parseGoogleWorkspaceUrl(
      `${canonical}?usp=sharing&range=a1%3Ab20&resourcekey=0-abc_Def123&gid=123#gid=123&range=A1%3AB20`,
    );
    assert.deepEqual(parsed, {
      url: retained,
      embedUrl: retained.replace('/edit', '/preview'),
      service: 'sheets',
      documentId: sharedId,
    });
    assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.url), parsed);
    assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
    assert.equal(
      parseGoogleWorkspaceUrl(`${canonical}?usp=sharing#gid=0&range=B2`)?.url,
      `${canonical}?gid=0&range=B2`,
    );
    assert.equal(
      parseGoogleWorkspaceUrl(`${canonical}?gid=0#gid=0`)?.url,
      `${canonical}?gid=0`,
    );
    assert.equal(
      parseGoogleWorkspaceUrl(`${canonical}?widget=true&headers=false&chrome=false`)?.url,
      canonical,
    );
  });

  it('rejects ambiguous or malformed selectors and retains the existing destination boundary', () => {
    for (const value of [
      `${canonical}?gid=0&gid=0`,
      `${canonical}#gid=0&gid=0`,
      `${canonical}?gid=0#gid=1`,
      `${canonical}?gid=`,
      `${canonical}#gid=-1`,
      `${canonical}?gid=12345678901`,
      `${canonical}?range=A1#range=B2`,
      `${canonical}?range=A1&range=A1`,
      `${canonical}#range=A1&range=A1`,
      `${canonical}?range=`,
      `${canonical}#range=bad%2Fcells`,
      `${canonical}?range=A0`,
      `${canonical}?resourcekey=`,
      `${canonical}?resourcekey=bad%2Fkey`,
      `${canonical}?resourcekey=key&resourcekey=other`,
      `${canonical}?output=csv`,
      canonical.replace('/spreadsheets/', '/other/../spreadsheets/'),
      canonical.replace('/spreadsheets/', '/%2e/spreadsheets/'),
      canonical.replace('/spreadsheets/', '/spreadsheets/u/0/'),
      canonical.replace(sharedId, '%31V-n4qIllnwJxW0Dam5QCY4qFds3W41GCAQ0taDZD_VU'),
      canonical.replace(sharedId, 'a'.repeat(257)),
      canonical.replace('docs.google.com', 'user@docs.google.com'),
      canonical.replace('docs.google.com', 'docs.google.com:443'),
      canonical.replace('docs.google.com', 'docs.google.com.evil.test'),
      canonical.replace('https:', 'ftp:'),
      canonical + '/extra',
      canonical + '//',
      `<iframe src="${canonical}"></iframe>`,
      `javascript:${canonical}`,
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null, value);
  });
});

describe('Shared Google Slides read-only viewer URL contract', () => {
  const sharedId = '1k0M2zPL2HJrlshyaP7K6NOxkCpuGzqUHEmIO4DywphA';
  const canonical = `https://docs.google.com/presentation/d/${sharedId}/edit`;
  const viewer = canonical.replace('/edit', '/preview');
  const slideId = 'id.gd5b15f0a3_5_26';

  it('accepts the exact shared presentation URL and embeds the same read-only player', () => {
    assert.deepEqual(parseGoogleWorkspaceUrl(`${canonical}?usp=sharing`), {
      url: canonical,
      embedUrl: viewer,
      service: 'slides',
      documentId: sharedId,
    });
  });

  it('normalizes edit and preview endpoints without guessing a published ID', () => {
    for (const endpoint of ['edit', 'preview']) {
      const parsed = parseGoogleWorkspaceUrl(
        `http://docs.google.com/presentation/d/${sharedId}/${endpoint}/?usp=sharing&start=true&loop=true`,
      );
      assert.deepEqual(parsed, {
        url: canonical,
        embedUrl: viewer,
        service: 'slides',
        documentId: sharedId,
      });
      assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.url), parsed);
      assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
    }
    assert.equal(
      parseGoogleWorkspaceUrl(canonical.replace('https://', ''))?.url,
      canonical,
    );
  });

  it('retains access keys and a selected slide from query or share-link fragments', () => {
    const retained = `${canonical}?resourcekey=0-abc_Def123&slide=${slideId}`;
    for (const selectors of [
      `?resourcekey=0-abc_Def123&slide=${slideId}&usp=sharing`,
      `?usp=sharing&resourcekey=0-abc_Def123#slide=${slideId}`,
      `?slide=${slideId}&resourcekey=0-abc_Def123#slide=${slideId}`,
    ]) {
      const parsed = parseGoogleWorkspaceUrl(`${canonical}${selectors}`);
      assert.deepEqual(parsed, {
        url: retained,
        embedUrl: retained.replace('/edit', '/preview'),
        service: 'slides',
        documentId: sharedId,
      });
      assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.url), parsed);
      assert.deepEqual(parseGoogleWorkspaceUrl(parsed!.embedUrl), parsed);
    }
    assert.equal(
      parseGoogleWorkspaceUrl(`${canonical}#slide=id.p`)?.url,
      `${canonical}?slide=id.p`,
    );
  });

  it('rejects malformed, ambiguous and hostile shared presentation URLs', () => {
    for (const value of [
      canonical.replace('/d/', '/d/e/'),
      canonical.replace('/edit', '/view'),
      canonical.replace('/edit', '/copy'),
      canonical.replace('/edit', '/export?format=pdf'),
      canonical.replace('/edit', '/present'),
      canonical.replace('/presentation/', '/presentation/u/0/'),
      canonical.replace('/presentation/', '/other/../presentation/'),
      canonical.replace('/presentation/', '/%2e/presentation/'),
      canonical.replace(sharedId, '%31k0M2zPL2HJrlshyaP7K6NOxkCpuGzqUHEmIO4DywphA'),
      canonical.replace(sharedId, 'a'.repeat(257)),
      canonical.replace('docs.google.com', 'docs.google.com.evil.test'),
      canonical.replace('docs.google.com', 'user@docs.google.com'),
      canonical.replace('docs.google.com', 'docs.google.com:443'),
      canonical.replace('https:', 'ftp:'),
      canonical + '/extra',
      canonical + '//',
      `${canonical}?resourcekey=`,
      `${canonical}?resourcekey=bad%2Fkey`,
      `${canonical}?resourcekey=key&resourcekey=other`,
      `${canonical}?slide=`,
      `${canonical}#slide=`,
      `${canonical}?slide=0`,
      `${canonical}?slide=id.`,
      `${canonical}?slide=id.bad%2Fslide`,
      `${canonical}?slide=${'id.' + 'a'.repeat(129)}`,
      `${canonical}?slide=id.p&slide=id.p`,
      `${canonical}#slide=id.p&slide=id.p`,
      `${canonical}?slide=id.p#slide=id.other`,
      `javascript:${canonical}`,
      `<iframe src="${canonical}"></iframe>`,
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null, value);
  });
});

describe('Additional official Workspace viewer URL contracts', () => {
  it('uses public Forms responder URLs and keeps prefilled checkbox answers', () => {
    const source = `https://docs.google.com/forms/d/e/${ID}/viewform?entry.10=one&entry.10=two&hl=ko&usp=sf_link&embedded=false`;
    const canonical = `https://docs.google.com/forms/d/e/${ID}/viewform?entry.10=one&entry.10=two&hl=ko`;
    assert.deepEqual(parseGoogleWorkspaceUrl(source), {
      url: canonical,
      embedUrl: canonical + '&embedded=true',
      service: 'forms',
      documentId: ID,
    });
    for (const value of [
      source.replace('/viewform', '/edit'),
      source.replace('/d/e/', '/d/'),
      'https://forms.gle/ShortForm123',
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null);
  });
  it('recognizes only interactive published Charts, leaving image charts as ordinary resources', () => {
    const canonical = `https://docs.google.com/spreadsheets/d/e/${ID}/pubchart?oid=1234567890&format=interactive`;
    assert.deepEqual(parseGoogleWorkspaceUrl(canonical + '&usp=sharing'), {
      url: canonical,
      embedUrl: canonical,
      service: 'sheets',
      documentId: ID,
      kind: 'chart',
    });
    for (const value of [
      canonical.replace('interactive', 'image'),
      canonical.replace('1234567890', 'bad'),
      canonical + '&oid=1',
      canonical.replace('&format=interactive', ''),
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null);
  });
  it('keeps validated multiple Calendar IDs, colors, timezone and display options', () => {
    const canonical =
      'https://calendar.google.com/calendar/embed?src=events%40example.com&src=en.south_korea%23holiday%40group.v.calendar.google.com&color=%230000ff&color=%23ff0000&ctz=Asia%2FSeoul&mode=AGENDA&showPrint=0';
    const parsed = parseGoogleWorkspaceUrl(
      canonical + '&width=1000&height=600&usp=sharing',
    );
    assert.deepEqual(parsed, {
      url: canonical,
      embedUrl: canonical,
      service: 'calendar',
      documentId: 'events@example.com',
    });
    for (const value of [
      'https://calendar.google.com/calendar/embed',
      canonical + '&ctz=UTC',
      canonical.replace('AGENDA', 'bad'),
      canonical.replace('Asia%2FSeoul', 'Bad%2FZone'),
      canonical.replace('events%40example.com', 'https%3A%2F%2Fevil.test'),
      canonical.replace('/embed', '/event?eid=123'),
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null);
  });
  it('uses the Drive preview viewer and retains resource keys without guessing file type', () => {
    const canonical = `https://drive.google.com/file/d/${ID}/view?resourcekey=0-abc_Def123`;
    assert.deepEqual(parseGoogleWorkspaceUrl(canonical + '&usp=sharing'), {
      url: canonical,
      embedUrl: canonical.replace('/view', '/preview'),
      service: 'drive',
      documentId: ID,
    });
    assert.equal(
      parseGoogleWorkspaceUrl(canonical.replace('/view', '/preview'))?.url,
      canonical,
    );
    for (const value of [
      canonical + '&resourcekey=another',
      canonical.replace('0-abc_Def123', 'bad%2Fkey'),
      `https://drive.google.com/drive/folders/${ID}`,
      `https://drive.google.com/open?id=${ID}`,
      `https://drive.google.com/uc?id=${ID}`,
    ])
      assert.equal(parseGoogleWorkspaceUrl(value), null);
  });
});

describe('Google Forms short URL contract', () => {
  it('accepts a single opaque token and rejects hostile destinations', () => {
    assert.deepEqual(
      parseGoogleFormsShareUrl(' http://forms.gle/ShortForm123/?usp=sharing '),
      { url: 'https://forms.gle/ShortForm123', token: 'ShortForm123' },
    );
    for (const value of [
      'https://forms.gle/',
      'https://forms.gle/a/b',
      'https://forms.gle//abc',
      'https://forms.gle/%53hort',
      'https://forms.gle/x/../Short',
      'https://forms.gle.evil.test/Short',
      'https://user@forms.gle/Short',
      'https://forms.gle:443/Short',
      'https://forms.gle\\evil.test/Short',
      'ftp://forms.gle/Short',
      'javascript:https://forms.gle/Short',
    ])
      assert.equal(parseGoogleFormsShareUrl(value), null, value);
  });
});

it('keeps the WebApp and Server pure URL contract identical', async () => {
  const { readFile } = await import('node:fs/promises');
  const web = await readFile(
    new URL('./google-workspace-url.ts', import.meta.url),
    'utf8',
  );
  const server = await readFile(
    new URL(
      '../../../../server/src/common/utils/google-workspace-url.ts',
      import.meta.url,
    ),
    'utf8',
  );
  assert.equal(web, server);
});
