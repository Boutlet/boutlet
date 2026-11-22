import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { ServiceRegistrationThumbnail } from './service-registration-thumbnail';

test('the registration thumbnail field accepts images only and restores the saved preview', () => {
  for (const thumbnail of [
    null,
    { fileId: 'asset123', url: 'https://cdn.boutlet.test/asset.jpg' },
  ]) {
    const html = renderToStaticMarkup(
      <ServiceRegistrationThumbnail
        locale="ko"
        thumbnail={thumbnail}
        onChange={() => assert.fail('Rendering must not change the selected image')}
        onPendingChange={() => assert.fail('Rendering must not start an upload')}
      />,
    );
    assert.match(html, /서비스 썸네일/);
    assert.match(
      html,
      /accept="image\/jpeg,image\/png,image\/webp,image\/avif,image\/gif"/,
    );
    assert.match(html, /이미지 추가·변경/);
    if (thumbnail) {
      assert.match(html, /src="https:\/\/cdn\.boutlet\.test\/asset\.jpg"/);
      assert.match(html, /이미지 제거/);
    } else {
      assert.doesNotMatch(html, /<img|이미지 제거/);
    }
  }
});
