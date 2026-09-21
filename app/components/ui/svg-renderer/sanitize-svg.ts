import DOMPurify from 'dompurify';

const visualProperties = new Set([
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'stop-color',
  'stop-opacity',
  'flood-color',
  'flood-opacity',
  'clip-path',
  'clip-rule',
  'mask',
  'filter',
  'color',
  'display',
  'visibility',
  'paint-order',
  'vector-effect',
  'transform',
  'transform-origin',
]);

/** Only references to definitions inside this SVG may survive. */
export function scopeSvgValue(value: string, ids: ReadonlyMap<string, string>) {
  if (
    /[\\<>]/.test(value) ||
    /(?:https?:|data:|javascript:|\/\/|expression\s*\()/i.test(value)
  )
    return null;
  let valid = true;
  const scoped = value.replace(
    /url\(\s*['"]?#([^'"\s)]+)['"]?\s*\)/gi,
    (_, id: string) => {
      const scopedId = ids.get(id);
      if (!scopedId) valid = false;
      return scopedId ? `url(#${scopedId})` : '';
    },
  );
  if (!valid || /url\s*\(/i.test(scoped.replace(/url\(#[\w-]+\)/g, ''))) return null;
  return scoped;
}

function inlineEmbeddedStyles(root: SVGSVGElement) {
  for (const style of root.querySelectorAll('style')) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(style.textContent ?? '');
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSStyleRule)) continue;
        for (const element of root.querySelectorAll<SVGElement>(rule.selectorText)) {
          for (const property of rule.style) {
            if (
              visualProperties.has(property) &&
              !element.style.getPropertyValue(property)
            ) {
              element.style.setProperty(property, rule.style.getPropertyValue(property));
            }
          }
        }
      }
    } catch {
      // Unsupported styles never escape into the surrounding page.
    }
    style.remove();
  }
}

/** Browser-only sanitizer for decorative, self-contained vector artwork. */
export function sanitizeSvg(source: string, instanceId: string): string | null {
  if (
    !source ||
    source.length > 262_144 ||
    typeof DOMPurify.sanitize !== 'function' ||
    typeof document === 'undefined'
  )
    return null;
  const fragment = DOMPurify.sanitize(source, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: [
      'script',
      'foreignObject',
      'a',
      'image',
      'feImage',
      'animate',
      'animateMotion',
      'animateTransform',
      'set',
    ],
    RETURN_DOM_FRAGMENT: true,
  });
  const root = fragment.firstElementChild;
  if (!(root instanceof SVGSVGElement) || fragment.childElementCount !== 1) return null;

  inlineEmbeddedStyles(root);
  const prefix = `svg-${instanceId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const ids = new Map<string, string>();
  const elements = [root, ...root.querySelectorAll<SVGElement>('*')];
  for (const element of elements) {
    if (!element.id) continue;
    const id = `${prefix}-${ids.size}`;
    // Duplicate source IDs are ambiguous; retain only the first definition.
    if (!ids.has(element.id)) {
      ids.set(element.id, id);
      element.id = id;
    } else element.removeAttribute('id');
  }

  for (const element of elements) {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      if (name === 'href' || name === 'xlink:href') {
        const id = attribute.value.startsWith('#')
          ? ids.get(attribute.value.slice(1))
          : null;
        if (id) element.setAttribute(attribute.name, `#${id}`);
        else element.removeAttribute(attribute.name);
      } else if (name === 'style') {
        for (const property of [...element.style]) {
          const value = scopeSvgValue(element.style.getPropertyValue(property), ids);
          if (!visualProperties.has(property) || value === null)
            element.style.removeProperty(property);
          else element.style.setProperty(property, value);
        }
      } else if (
        name === 'class' ||
        name === 'xml:base' ||
        name === 'tabindex' ||
        name.startsWith('aria-') ||
        name.startsWith('on')
      ) {
        element.removeAttribute(attribute.name);
      } else if (name !== 'id' && name !== 'xmlns' && name !== 'xmlns:xlink') {
        const value = scopeSvgValue(attribute.value, ids);
        if (value === null) element.removeAttribute(attribute.name);
        else if (value !== attribute.value) element.setAttribute(attribute.name, value);
      }
    }
  }

  if (!root.hasAttribute('viewBox')) {
    const width = root.getAttribute('width')?.match(/^([\d.]+)(?:px)?$/)?.[1];
    const height = root.getAttribute('height')?.match(/^([\d.]+)(?:px)?$/)?.[1];
    if (Number(width) > 0 && Number(height) > 0)
      root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  root.setAttribute('width', '100%');
  root.setAttribute('height', '100%');
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('focusable', 'false');
  return root.outerHTML;
}
