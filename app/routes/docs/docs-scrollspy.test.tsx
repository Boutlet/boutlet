/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import { findActiveDocsHeading } from './components/use-docs-active-heading';

test('empty documents and invalid reading viewports have no active section', () => {
  const headings = [{ id: 'overview', top: 20 }];

  assert.equal(findActiveDocsHeading([], { top: 100, bottom: 700, atEnd: false }), null);
  assert.equal(
    findActiveDocsHeading(headings, { top: 100, bottom: 100, atEnd: false }),
    null,
  );
  assert.equal(
    findActiveDocsHeading(headings, { top: 100, bottom: 90, atEnd: true }),
    null,
  );
});

test('the opening introduction has no active section until the first heading reaches the reading line', () => {
  const viewport = { top: 100, bottom: 700, atEnd: false };

  assert.equal(findActiveDocsHeading([{ id: 'first', top: 101.01 }], viewport), null);
  assert.equal(findActiveDocsHeading([{ id: 'first', top: 101 }], viewport), 'first');
  assert.equal(findActiveDocsHeading([{ id: 'first', top: 100 }], viewport), 'first');
});

test('visible upcoming headings do not replace the section currently being read', () => {
  assert.equal(
    findActiveDocsHeading(
      [
        { id: 'earlier', top: -500 },
        { id: 'reading', top: -100 },
        { id: 'next', top: 200 },
        { id: 'later', top: 450 },
      ],
      { top: 100, bottom: 700, atEnd: false },
    ),
    'reading',
  );
});

test('the previous section stays active through a long body and updates correctly when scrolling upward', () => {
  const headings = [
    { id: 'first', top: 0 },
    { id: 'second', top: 300 },
    { id: 'third', top: 1500 },
  ];

  assert.equal(
    findActiveDocsHeading(headings, { top: 900, bottom: 1400, atEnd: false }),
    'second',
  );
  assert.equal(
    findActiveDocsHeading(headings, { top: 250, bottom: 750, atEnd: false }),
    'first',
  );
});

test('large scroll jumps select the latest crossed heading without requiring intermediate visibility', () => {
  const headings = [
    { id: 'first', top: 0 },
    { id: 'second', top: 400 },
    { id: 'third', top: 800 },
    { id: 'fourth', top: 1200 },
  ];

  assert.equal(
    findActiveDocsHeading(headings, { top: 1100, bottom: 1700, atEnd: false }),
    'third',
  );
  assert.equal(
    findActiveDocsHeading(headings, { top: 10, bottom: 610, atEnd: false }),
    'first',
  );
});

test('document end activates a short final section while excluding headings beyond the viewport', () => {
  const headings = [
    { id: 'reading', top: 50 },
    { id: 'short-final-section', top: 500 },
    { id: 'outside-viewport', top: 700 },
  ];

  assert.equal(
    findActiveDocsHeading(headings, { top: 100, bottom: 700, atEnd: false }),
    'reading',
  );
  assert.equal(
    findActiveDocsHeading(headings, { top: 100, bottom: 700, atEnd: true }),
    'short-final-section',
  );
  assert.equal(
    findActiveDocsHeading([{ id: 'below', top: 700 }], {
      top: 100,
      bottom: 700,
      atEnd: true,
    }),
    null,
  );
});
