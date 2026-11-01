import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';

import { admittedIframeComponent } from '../iframe-embed/iframe-render.fixture';
import { GoogleWorkspaceEmbed } from './google-workspace-embed';

const { GoogleWorkspaceEmbed: AdmittedGoogleWorkspaceEmbed } = admittedIframeComponent<
  typeof import('./google-workspace-embed')
>(new URL('./google-workspace-embed.tsx', import.meta.url));
const { GoogleWorkspaceEmbed: FailedGoogleWorkspaceEmbed } = admittedIframeComponent<
  typeof import('./google-workspace-embed')
>(new URL('./google-workspace-embed.tsx', import.meta.url), 'failed');

const urls = {
  docs: 'https://docs.google.com/document/d/e/2PACX-WorkshopDocs/pub',
  sheets:
    'https://docs.google.com/spreadsheets/d/e/2PACX-WorkshopSheets/pubhtml?gid=42&range=A1:B10',
  slides: 'https://docs.google.com/presentation/d/e/2PACX-WorkshopSlides/pub',
  forms: 'https://docs.google.com/forms/d/e/1FAIpQLWorkshopForm/viewform',
  calendar:
    'https://calendar.google.com/calendar/embed?src=public%40example.com&ctz=Asia%2FSeoul',
  drive: 'https://drive.google.com/file/d/WorkshopDriveFile/view?resourcekey=0-workshop',
  chart:
    'https://docs.google.com/spreadsheets/d/e/2PACX-WorkshopSheets/pubchart?oid=12345&format=interactive',
};

test('every service warms only its computed official viewer destination', () => {
  const calls: { lazy?: boolean; src?: string }[] = [];
  const { GoogleWorkspaceEmbed: ProbedWorkspaceEmbed } = admittedIframeComponent<
    typeof import('./google-workspace-embed')
  >(new URL('./google-workspace-embed.tsx', import.meta.url), 'loading', (options) =>
    calls.push(options),
  );
  for (const url of Object.values(urls)) {
    const html = renderToStaticMarkup(<ProbedWorkspaceEmbed url={url} lazy={false} />);
    const latest = calls.at(-1)!;
    const iframeSrc = html
      .match(/<iframe[^>]+src="([^"]+)"/)?.[1]
      .replaceAll('&amp;', '&');
    assert.equal(latest.src, iframeSrc);
    assert.equal(latest.lazy, false);
    assert.ok(
      [
        'https://docs.google.com',
        'https://calendar.google.com',
        'https://drive.google.com',
      ].includes(new URL(latest.src!).origin),
    );
  }
  assert.equal(calls.length, Object.keys(urls).length);
  renderToStaticMarkup(
    <ProbedWorkspaceEmbed url="https://docs.google.com.evil.test/document/d/unsafe/preview" />,
  );
  assert.equal(
    calls.length,
    Object.keys(urls).length,
    'hostile sources must not warm connections',
  );
});

test('eager editor viewers reserve space and their source until hydration admission', () => {
  const html = renderToStaticMarkup(
    <GoogleWorkspaceEmbed url={urls.docs} context="editor" lazy={false} />,
  );
  assert.match(html, /data-slot="skeleton"/);
  assert.match(html, /height:640px/);
  assert.match(html, /<a /);
  assert.doesNotMatch(html, /<iframe|<script/);
});

for (const [language, source, title] of [
  ['ko', 'Google에서 보기', 'Google Docs 문서'],
  ['en', 'Open in Google', 'Google Docs document'],
  ['ja', 'Googleで見る', 'Google Docsのドキュメント'],
]) {
  test(`SSR reserves a localized viewer and Skeleton without fetching its iframe in ${language}`, () => {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <GoogleWorkspaceEmbed url={urls.docs} />
      </UiLocaleProvider>,
    );
    assert.match(html, /data-google-workspace-embed/);
    assert.match(html, /data-google-workspace-service="docs"/);
    assert.match(html, /data-google-workspace-context="detail"/);
    assert.match(html, /height:640px/);
    assert.match(html, /data-slot="skeleton"/);
    assert.match(html, /aria-busy="true"/);
    assert.ok(html.includes(source));
    assert.ok(html.includes(`aria-label="${title}"`));
    assert.doesNotMatch(html, /<iframe|<script/);
  });
}

test('document previews reserve 400px and expose a focused expand control outside the iframe', () => {
  const html = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed url={urls.docs} context="preview" lazy={false} />,
  );
  assert.match(html, /height:400px/);
  assert.match(html, /data-no-post-open/);
  assert.match(html, /aria-expanded="false"/);
  assert.ok(html.indexOf('</iframe>') < html.indexOf('aria-expanded='));
  assert.match(html, /embedded=true/);
});

test('slides and published charts preserve their ratio instead of clipping viewer controls', () => {
  for (const url of [urls.slides, urls.chart]) {
    const html = renderToStaticMarkup(
      <AdmittedGoogleWorkspaceEmbed url={url} aspectRatio="4:3" lazy={false} />,
    );
    assert.match(html, /aspect-ratio:4 \/ 3/);
    assert.doesNotMatch(html, /height:400px|height:640px|aria-expanded/);
  }
  const slides = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed url={urls.slides} lazy={false} />,
  );
  assert.match(slides, /start=false/);
  assert.match(slides, /loop=false/);
  assert.match(slides, /allowFullScreen/i);
});

test('each service creates only its computed official viewer and retains its meaningful source query', () => {
  for (const [service, url] of Object.entries(urls)) {
    const html = renderToStaticMarkup(
      <AdmittedGoogleWorkspaceEmbed url={url} lazy={false} />,
    );
    assert.match(html, /<iframe/);
    assert.match(
      html,
      new RegExp(
        `data-google-workspace-service="${service === 'chart' ? 'sheets' : service}"`,
      ),
    );
    assert.match(html, /referrerPolicy="strict-origin-when-cross-origin"/i);
    assert.match(
      html,
      /sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"/,
    );
    assert.doesNotMatch(html, /allow-top-navigation|<script/);
  }
  const sheet = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed url={urls.sheets} lazy={false} />,
  );
  assert.match(sheet, /gid=42/);
  assert.match(sheet, /range=A1%3AB10/);
  const drive = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed url={urls.drive} lazy={false} />,
  );
  assert.match(drive, /resourcekey=0-workshop/);
  assert.match(drive, /\/preview/);
});

test('forms and wide calendars require explicit interaction in feeds, while editor widgets stay interactive', () => {
  for (const url of [urls.forms, urls.calendar]) {
    const preview = renderToStaticMarkup(
      <AdmittedGoogleWorkspaceEmbed url={url} context="preview" lazy={false} />,
    );
    const editor = renderToStaticMarkup(
      <AdmittedGoogleWorkspaceEmbed url={url} context="editor" lazy={false} />,
    );
    assert.match(preview, /inert=""/);
    assert.doesNotMatch(editor, /inert=""/);
    assert.match(preview, /pointer-events-none/);
  }
  const calendar = renderToStaticMarkup(<GoogleWorkspaceEmbed url={urls.calendar} />);
  assert.match(calendar, /@container\/workspace/);
  assert.match(calendar, /workspace-calendar-height:160px/);
  assert.match(calendar, /@max-\[500px\]\/workspace:flex/);
});

test('failed preview forms and calendars expose retry without an activation overlay', () => {
  for (const url of [urls.forms, urls.calendar]) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="en">
        <FailedGoogleWorkspaceEmbed url={url} context="preview" />
      </UiLocaleProvider>,
    );
    assert.match(html, /Try again/);
    assert.doesNotMatch(html, /bg-background\/45|<iframe|data-slot="skeleton"/);
  }
});

test('source placement does not put a document inside a link', () => {
  const above = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed
      url={urls.docs}
      sourceLinkPosition="above"
      lazy={false}
    />,
  );
  assert.ok(above.indexOf('</figcaption>') < above.indexOf('<iframe'));
  const hidden = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed
      url={urls.docs}
      sourceLinkPosition="hidden"
      lazy={false}
    />,
  );
  assert.doesNotMatch(hidden, /<a /);
  assert.match(hidden, /<iframe/);
});

test('unsupported shared endpoints, arbitrary iframe hosts and credential URLs cannot create viewers', () => {
  for (const url of [
    'https://docs.google.com/spreadsheets/d/sharedId/copy',
    'https://docs.google.com.evil.test/document/d/e/pubId/pub',
    'https://user@docs.google.com/document/d/e/pubId/pub',
    'javascript:alert(1)',
  ]) {
    const html = renderToStaticMarkup(
      <AdmittedGoogleWorkspaceEmbed url={url} lazy={false} />,
    );
    assert.doesNotMatch(html, /<iframe|<script|<a /);
  }
});

test('shared Docs uses a read-only preview iframe and keeps an editable original link', () => {
  const html = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed
      url="https://docs.google.com/document/d/SharedDocument123/edit?usp=sharing"
      lazy={false}
    />,
  );
  assert.match(html, /data-google-workspace-service="docs"/);
  assert.match(
    html,
    /src="https:\/\/docs.google.com\/document\/d\/SharedDocument123\/preview"/,
  );
  assert.match(
    html,
    /href="https:\/\/docs.google.com\/document\/d\/SharedDocument123\/edit"/,
  );
  assert.doesNotMatch(html, /usp=|embedded=true|\/pub|\/d\/e\//);
});

test('the reported shared Sheets source uses a read-only preview iframe with its original edit link', () => {
  const source =
    'https://docs.google.com/spreadsheets/d/1V-n4qIllnwJxW0Dam5QCY4qFds3W41GCAQ0taDZD_VU';
  const html = renderToStaticMarkup(
    <AdmittedGoogleWorkspaceEmbed url={`${source}/edit?usp=sharing`} lazy={false} />,
  );
  assert.match(html, /data-google-workspace-service="sheets"/);
  assert.ok(html.includes(`src="${source}/preview"`));
  assert.ok(html.includes(`href="${source}/edit"`));
  assert.doesNotMatch(html, /usp=sharing|\/pub|\/d\/e\//);
});

test('the reported shared Slides URL creates a preview player without autoplay and retains the original link', () => {
  const source =
    'https://docs.google.com/presentation/d/1k0M2zPL2HJrlshyaP7K6NOxkCpuGzqUHEmIO4DywphA';
  for (const [authoredSuffix, expectedSuffix] of [
    ['?usp=sharing', ''],
    ['?usp=sharing#slide=id.gd5b15f0a3_5_26', '?slide=id.gd5b15f0a3_5_26'],
    ['?slide=id.gd5b15f0a3_5_26#slide=id.gd5b15f0a3_5_26', '?slide=id.gd5b15f0a3_5_26'],
  ]) {
    const html = renderToStaticMarkup(
      <AdmittedGoogleWorkspaceEmbed
        url={`${source}/edit${authoredSuffix}`}
        aspectRatio="4:3"
        lazy={false}
      />,
    );
    assert.match(html, /data-google-workspace-service="slides"/);
    assert.ok(html.includes(`src="${source}/preview${expectedSuffix}"`));
    assert.ok(html.includes(`href="${source}/edit${expectedSuffix}"`));
    assert.match(html, /aspect-ratio:4 \/ 3/);
    assert.match(html, /allowFullScreen/i);
    assert.doesNotMatch(html, /usp=sharing|autoplay=|start=true|\/pub|\/d\/e\//);
  }
});
