import assert from 'node:assert/strict';
import { it } from 'node:test';

import { attachDragScrollY } from './drag-scroll-y-gesture';

class TrackedTarget extends EventTarget {
  listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

  override addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ) {
    if (listener) {
      const listeners = this.listeners.get(type) ?? new Set();
      listeners.add(listener);
      this.listeners.set(type, listeners);
    }
    super.addEventListener(type, listener, options);
  }

  override removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ) {
    if (listener) this.listeners.get(type)?.delete(listener);
    super.removeEventListener(type, listener, options);
  }

  get listenerCount() {
    return [...this.listeners.values()].reduce(
      (sum, listeners) => sum + listeners.size,
      0,
    );
  }
}

function setup() {
  const window = new TrackedTarget();
  const document = Object.assign(new TrackedTarget(), { defaultView: window });
  const attributes = new Map<string, string>();
  const viewport = Object.assign(new TrackedTarget(), {
    ownerDocument: document,
    nodeType: 1,
    scrollHeight: 800,
    clientHeight: 200,
    scrollTop: 100,
    closest: () => null,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    removeAttribute: (name: string) => attributes.delete(name),
  });
  const dispose = attachDragScrollY(viewport as unknown as HTMLDivElement);
  const fire = (
    target: EventTarget,
    type: string,
    props: Record<string, unknown> = {},
  ) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperties(
      event,
      Object.fromEntries(
        Object.entries({
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          button: 0,
          buttons: 1,
          clientX: 100,
          clientY: 100,
          detail: 1,
          target: viewport,
          ...props,
        }).map(([key, value]) => [key, { value }]),
      ),
    );
    target.dispatchEvent(event);
    return event;
  };
  const down = (props: Record<string, unknown> = {}) => {
    fire(document, 'pointerdown', props);
    return fire(viewport, 'pointerdown', props);
  };
  return { viewport, document, window, attributes, dispose, fire, down };
}

it('keeps an ordinary click and movements below the drag threshold intact', () => {
  const { viewport, document, attributes, dispose, fire, down } = setup();
  assert.equal(down().defaultPrevented, false);
  assert.equal(fire(document, 'pointermove', { clientY: 96 }).defaultPrevented, false);
  fire(document, 'pointerup');
  assert.equal(viewport.scrollTop, 100);
  assert.equal(attributes.has('data-dragging'), false);
  assert.equal(fire(viewport, 'click').defaultPrevented, false);
  dispose();
});

it('drags vertically, clamps to scroll edges and suppresses only the trailing mouse click', () => {
  const { viewport, document, attributes, dispose, fire, down } = setup();
  down();
  assert.equal(fire(document, 'pointermove', { clientY: 80 }).defaultPrevented, true);
  assert.equal(viewport.scrollTop, 120);
  assert.equal(attributes.has('data-dragging'), true);
  fire(document, 'pointermove', { clientY: -1000 });
  assert.equal(viewport.scrollTop, 600);
  fire(document, 'pointermove', { clientY: 1000 });
  assert.equal(viewport.scrollTop, 0);
  fire(document, 'pointerup');
  assert.equal(attributes.has('data-dragging'), false);
  assert.equal(fire(viewport, 'click', { detail: 0 }).defaultPrevented, false);
  let activated = false;
  viewport.addEventListener('click', () => {
    activated = true;
  });
  assert.equal(fire(viewport, 'click').defaultPrevented, true);
  assert.equal(activated, false);
  assert.equal(fire(viewport, 'click').defaultPrevented, false);
  assert.equal(activated, true);
  dispose();
});

it('never consumes the next deliberate click when a previous drag emitted no click', () => {
  const { viewport, document, dispose, fire, down } = setup();
  down();
  fire(document, 'pointermove', { clientY: 80 });
  fire(document, 'pointerup');
  down();
  fire(document, 'pointerup');
  assert.equal(fire(viewport, 'click').defaultPrevented, false);
  dispose();
});

it('leaves native touch, pen, modified mouse, wheel and keyboard behavior alone', () => {
  const { viewport, document, dispose, fire, down } = setup();
  for (const props of [
    { pointerType: 'touch' },
    { pointerType: 'pen' },
    { button: 1 },
    { isPrimary: false },
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
  ]) {
    assert.equal(down(props).defaultPrevented, false);
    assert.equal(document.listenerCount, 1);
    fire(document, 'pointermove', { clientY: 50 });
    assert.equal(viewport.scrollTop, 100);
  }
  for (const type of ['wheel', 'touchstart', 'touchmove', 'keydown']) {
    assert.equal(fire(viewport, type).defaultPrevented, false);
  }
  dispose();
});

it('does not start gestures without overflow or on excluded interactive descendants', () => {
  const { viewport, document, dispose, down } = setup();
  viewport.scrollHeight = viewport.clientHeight;
  down();
  assert.equal(document.listenerCount, 1);
  viewport.scrollHeight = 800;
  const ignoredElement = { nodeType: 1, closest: () => ignoredElement };
  down({ target: ignoredElement });
  assert.equal(document.listenerCount, 1);
  down({ target: { nodeType: 3, parentElement: ignoredElement } });
  assert.equal(document.listenerCount, 1);
  dispose();
});

it('prevents native anchor dragging while tracking but releases horizontal gestures', () => {
  const { viewport, document, dispose, fire, down } = setup();
  down();
  assert.equal(fire(viewport, 'dragstart').defaultPrevented, true);
  assert.equal(fire(document, 'pointermove', { clientX: 120 }).defaultPrevented, false);
  assert.equal(viewport.scrollTop, 100);
  assert.equal(document.listenerCount, 1);
  assert.equal(fire(viewport, 'dragstart').defaultPrevented, false);
  assert.equal(fire(viewport, 'click').defaultPrevented, false);
  dispose();
});

it('ignores unrelated pointers and stops on cancel, blur, or a released mouse button', () => {
  const { viewport, document, window, attributes, dispose, fire, down } = setup();
  down();
  fire(document, 'pointermove', { pointerId: 2, clientY: 50 });
  fire(document, 'pointerup', { pointerId: 2 });
  assert.equal(viewport.scrollTop, 100);
  fire(document, 'pointermove', { clientY: 80 });
  fire(document, 'pointercancel');
  assert.equal(attributes.has('data-dragging'), false);
  assert.equal(document.listenerCount, 1);
  assert.equal(window.listenerCount, 0);
  assert.equal(fire(viewport, 'click').defaultPrevented, false);
  down();
  fire(document, 'pointermove', { clientY: 80 });
  fire(window, 'blur');
  assert.equal(document.listenerCount, 1);
  assert.equal(attributes.has('data-dragging'), false);
  down();
  fire(document, 'pointermove', { buttons: 0, clientY: 80 });
  assert.equal(document.listenerCount, 1);
  dispose();
});

it('removes all listeners and dragging state when detached during an active gesture', () => {
  const { viewport, document, window, attributes, dispose, fire, down } = setup();
  down();
  fire(document, 'pointermove', { clientY: 80 });
  dispose();
  assert.equal(viewport.listenerCount, 0);
  assert.equal(document.listenerCount, 0);
  assert.equal(window.listenerCount, 0);
  assert.equal(attributes.has('data-dragging'), false);
  fire(document, 'pointermove', { clientY: 20 });
  assert.equal(viewport.scrollTop, 120);
});
