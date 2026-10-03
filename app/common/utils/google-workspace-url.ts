/** Keep this pure URL contract identical in WebApp and Server. */
export type WorkspaceService =
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'forms'
  | 'calendar'
  | 'drive';
export type GoogleWorkspaceSource = {
  url: string;
  embedUrl: string;
  service: WorkspaceService;
  documentId: string;
  kind?: 'chart';
};

const DOCUMENT_ID = /^[A-Za-z0-9_-]{1,256}$/;
const DOCUMENT_TAB = /^t\.[A-Za-z0-9_-]{1,128}$/;
const SLIDE_ID = /^id\.[A-Za-z0-9_-]{1,128}$/;
const SHEET_RANGE =
  /^(?:\$?[A-Za-z]{1,4}\$?[1-9]\d{0,7}(?::\$?[A-Za-z]{1,4}\$?[1-9]\d{0,7})?|\$?[A-Za-z]{1,4}:\$?[A-Za-z]{1,4}|\$?[1-9]\d{0,7}:\$?[1-9]\d{0,7})$/;
const SHEET_PARAMETERS = [
  'gid',
  'range',
  'single',
  'widget',
  'headers',
  'chrome',
] as const;
const BOOLEAN_PARAMETERS = new Set<string>(['single', 'widget', 'headers', 'chrome']);
const CALENDAR_PARAMETERS = [
  'ctz',
  'mode',
  'title',
  'bgcolor',
  'showTitle',
  'showNav',
  'showDate',
  'showPrint',
  'showTabs',
  'showCalendars',
  'showTz',
  'wkst',
  'hl',
] as const;
const LANGUAGE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/;

function singleParameter(source: URL, key: string): string | null | undefined {
  const values = source.searchParams.getAll(key);
  return values.length > 1 ? null : values[0];
}

function parseCalendar(source: URL): GoogleWorkspaceSource | null {
  if (source.pathname !== '/calendar/embed' && source.pathname !== '/calendar/embed/')
    return null;
  const calendars = source.searchParams.getAll('src');
  if (
    !calendars.length ||
    calendars.length > 8 ||
    calendars.some((id) => !/^[A-Za-z0-9._+@#-]{1,320}$/.test(id))
  )
    return null;
  const url = new URL('https://calendar.google.com/calendar/embed');
  for (const id of calendars) url.searchParams.append('src', id);
  const colors = source.searchParams.getAll('color');
  if (
    colors.length > calendars.length ||
    colors.some((color) => !/^#[0-9a-f]{6}$/i.test(color))
  )
    return null;
  for (const color of colors) url.searchParams.append('color', color.toLowerCase());
  for (const key of CALENDAR_PARAMETERS) {
    const value = singleParameter(source, key);
    if (value === null) return null;
    if (value === undefined) continue;
    if (key === 'ctz') {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
      } catch {
        return null;
      }
    } else if (
      (key === 'mode' && !['AGENDA', 'WEEK', 'MONTH'].includes(value)) ||
      (key === 'title' &&
        (value.length > 128 ||
          [...value].some((character) => character.charCodeAt(0) < 32))) ||
      (key === 'bgcolor' && !/^#[0-9a-f]{6}$/i.test(value)) ||
      (key.startsWith('show') && !/^[01]$/.test(value)) ||
      (key === 'wkst' && !/^[127]$/.test(value)) ||
      (key === 'hl' && !LANGUAGE.test(value))
    )
      return null;
    url.searchParams.set(key, value);
  }
  return {
    url: url.href,
    embedUrl: url.href,
    service: 'calendar',
    documentId: calendars[0],
  };
}

/** Use published or read-only viewers; sharing links never imply public access. */
export function parseGoogleWorkspaceUrl(value: string): GoogleWorkspaceSource | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || /[\s\\]/.test(input) || input.length > 4096) return null;
  const destination = input.replace(/^https?:\/\//i, '');
  const authority = destination.split(/[/?#]/, 1)[0];
  const authoredPath = destination.slice(authority.length).split(/[?#]/, 1)[0];
  // URL normalizes explicit default ports and encoded dot segments.
  if (/[:@]/.test(authority)) return null;
  try {
    const source = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(source.protocol) ||
      !['docs.google.com', 'calendar.google.com', 'drive.google.com'].includes(
        source.hostname.toLowerCase(),
      ) ||
      source.username ||
      source.password ||
      source.port ||
      source.pathname !== authoredPath
    )
      return null;
    if (source.hostname === 'calendar.google.com') return parseCalendar(source);
    if (source.hostname === 'drive.google.com') {
      const match = /^\/file\/d\/([A-Za-z0-9_-]+)\/(view|preview)\/?$/.exec(
        source.pathname,
      );
      if (!match || !DOCUMENT_ID.test(match[1])) return null;
      const resourceKey = singleParameter(source, 'resourcekey');
      if (
        resourceKey === null ||
        (resourceKey !== undefined && !DOCUMENT_ID.test(resourceKey))
      )
        return null;
      const url = new URL(`https://drive.google.com/file/d/${match[1]}/view`);
      if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
      const embedUrl = new URL(url.href);
      embedUrl.pathname = embedUrl.pathname.replace(/\/view$/, '/preview');
      return {
        url: url.href,
        embedUrl: embedUrl.href,
        service: 'drive',
        documentId: match[1],
      };
    }
    const sharedDocument =
      /^\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]+)\/(edit|view|preview)\/?$/.exec(
        source.pathname,
      );
    if (sharedDocument) {
      const [, product, documentId, endpoint] = sharedDocument;
      if (!DOCUMENT_ID.test(documentId)) return null;
      const service =
        product === 'document'
          ? 'docs'
          : product === 'spreadsheets'
            ? 'sheets'
            : 'slides';
      if (service !== 'docs' && endpoint === 'view') return null;
      const resourceKey = singleParameter(source, 'resourcekey');
      if (
        resourceKey === null ||
        (resourceKey !== undefined && !DOCUMENT_ID.test(resourceKey))
      )
        return null;
      // Keep the shared file identity and existing Google permissions. Preview
      // uses the same ID, rather than inventing a published /d/e/ document.
      const url = new URL(`https://docs.google.com/${product}/d/${documentId}/edit`);
      if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
      if (service === 'docs') {
        const tab = singleParameter(source, 'tab');
        if (tab === null || (tab !== undefined && !DOCUMENT_TAB.test(tab))) return null;
        if (tab) url.searchParams.set('tab', tab);
      } else if (service === 'slides') {
        // Slides share links commonly repeat their selected slide in query and
        // fragment. Use the read-only player's query format with the same ID.
        const fragment = new URLSearchParams(source.hash.slice(1));
        const queryValues = source.searchParams.getAll('slide');
        const fragmentValues = fragment.getAll('slide');
        if (queryValues.length > 1 || fragmentValues.length > 1) return null;
        const values = [...queryValues, ...fragmentValues];
        if (values.some((value) => !SLIDE_ID.test(value)) || new Set(values).size > 1)
          return null;
        if (values.length) url.searchParams.set('slide', values[0]);
      } else {
        if (
          source.searchParams.has('output') &&
          source.searchParams.get('output') !== 'html'
        )
          return null;
        // Sheets share links can put their tab/range in query or fragment. Keep
        // one unambiguous selector, including the common ?gid=0#gid=0 form.
        const fragment = new URLSearchParams(source.hash.slice(1));
        for (const key of ['gid', 'range'] as const) {
          const queryValues = source.searchParams.getAll(key);
          const fragmentValues = fragment.getAll(key);
          if (queryValues.length > 1 || fragmentValues.length > 1) return null;
          const values = [...queryValues, ...fragmentValues];
          if (
            values.some((value) =>
              key === 'gid' ? !/^\d{1,10}$/.test(value) : !SHEET_RANGE.test(value),
            )
          )
            return null;
          const normalized = values.map((value) =>
            key === 'range' ? value.toUpperCase() : value,
          );
          if (new Set(normalized).size > 1) return null;
          if (normalized.length) url.searchParams.set(key, normalized[0]);
        }
      }
      const embedUrl = new URL(url.href);
      embedUrl.pathname = embedUrl.pathname.replace(/\/edit$/, '/preview');
      return { url: url.href, embedUrl: embedUrl.href, service, documentId };
    }
    const match =
      /^\/(document|spreadsheets|presentation|forms)\/d\/(e\/)?([A-Za-z0-9_-]+)\/(pub|pubhtml|embed|pubchart|viewform)\/?$/.exec(
        source.pathname,
      );
    if (!match || !DOCUMENT_ID.test(match[3])) return null;
    const [, product, publishedId, documentId, endpoint] = match;
    const service: WorkspaceService =
      product === 'document'
        ? 'docs'
        : product === 'spreadsheets'
          ? 'sheets'
          : product === 'presentation'
            ? 'slides'
            : 'forms';
    // Modern published Docs/Sheets IDs differ from normal shared file IDs. Slides
    // also provides a published /d/<fileId>/pub or /embed endpoint.
    if (
      (service === 'docs' && (!publishedId || endpoint !== 'pub')) ||
      (service === 'sheets' &&
        (!publishedId || !['pubhtml', 'pubchart'].includes(endpoint))) ||
      (service === 'slides' && endpoint !== 'pub' && endpoint !== 'embed') ||
      (service === 'forms' && (!publishedId || endpoint !== 'viewform'))
    )
      return null;
    const kind = service === 'sheets' && endpoint === 'pubchart' ? 'chart' : undefined;
    const path = `/${product}/d/${publishedId ?? ''}${documentId}/${service === 'sheets' ? endpoint : service === 'forms' ? 'viewform' : 'pub'}`;
    const url = new URL(path, 'https://docs.google.com');
    if (kind === 'chart') {
      const oid = singleParameter(source, 'oid');
      const format = singleParameter(source, 'format');
      if (!oid || !/^\d{1,20}$/.test(oid) || format !== 'interactive') return null;
      url.searchParams.set('oid', oid);
      url.searchParams.set('format', 'interactive');
    } else if (service === 'sheets') {
      if (
        source.searchParams.has('output') &&
        source.searchParams.get('output') !== 'html'
      )
        return null;
      for (const key of SHEET_PARAMETERS) {
        const option = singleParameter(source, key);
        if (option === null) return null;
        if (option === undefined) continue;
        if (
          (key === 'gid' && !/^\d{1,10}$/.test(option)) ||
          (key === 'range' && !SHEET_RANGE.test(option)) ||
          (BOOLEAN_PARAMETERS.has(key) && !/^(true|false)$/i.test(option))
        )
          return null;
        url.searchParams.set(
          key,
          key === 'range' ? option.toUpperCase() : option.toLowerCase(),
        );
      }
    } else if (service === 'forms') {
      // Prefilled answers are intentional content parameters, including repeated
      // checkbox entries. Keep them while removing sharing/tracking parameters.
      for (const [key, answer] of source.searchParams) {
        if (/^entry\.\d{1,20}$/.test(key)) url.searchParams.append(key, answer);
      }
      const language = singleParameter(source, 'hl');
      if (language === null || (language !== undefined && !LANGUAGE.test(language)))
        return null;
      if (language) url.searchParams.set('hl', language);
    }
    const embedUrl = new URL(url.href);
    if (service === 'docs' || service === 'forms')
      embedUrl.searchParams.set('embedded', 'true');
    if (service === 'slides') {
      embedUrl.pathname = embedUrl.pathname.replace(/\/pub$/, '/embed');
      embedUrl.searchParams.set('start', 'false');
      embedUrl.searchParams.set('loop', 'false');
      embedUrl.searchParams.set('delayms', '3000');
    }
    return {
      url: url.href,
      embedUrl: embedUrl.href,
      service,
      documentId,
      ...(kind && { kind }),
    };
  } catch {
    return null;
  }
}

/** Google Forms shortened responder links need a bounded server redirect lookup. */
export function parseGoogleFormsShareUrl(
  value: string,
): { url: string; token: string } | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || /[\s\\]/.test(input)) return null;
  const destination = input.replace(/^https?:\/\//i, '');
  const authority = destination.split(/[/?#]/, 1)[0];
  const authoredPath = destination.slice(authority.length).split(/[?#]/, 1)[0];
  if (/[:@]/.test(authority)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.hostname !== 'forms.gle' ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== authoredPath
    )
      return null;
    const match = /^\/([A-Za-z0-9_-]{1,128})\/?$/.exec(url.pathname);
    if (!match) return null;
    return { url: `https://forms.gle/${match[1]}`, token: match[1] };
  } catch {
    return null;
  }
}
