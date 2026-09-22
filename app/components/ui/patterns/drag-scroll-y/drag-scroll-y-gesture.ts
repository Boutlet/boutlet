const DRAG_THRESHOLD = 5;
const IGNORE_SELECTOR = [
  'button',
  'input',
  'select',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  '[draggable="true"]',
  '[data-drag-scroll-ignore]',
].join(',');

type DragGesture = {
  pointerId: number;
  startX: number;
  startY: number;
  scrollTop: number;
  dragging: boolean;
};

/** Add mouse dragging without replacing the browser's wheel, touch or keyboard scrolling. */
export function attachDragScrollY(viewport: HTMLDivElement): () => void {
  const document = viewport.ownerDocument;
  const window = document.defaultView;
  let gesture: DragGesture | null = null;
  let suppressClick = false;

  const finishGesture = (suppressTrailingClick = false) => {
    suppressClick = suppressTrailingClick && !!gesture?.dragging;
    gesture = null;
    viewport.removeAttribute('data-dragging');
    document.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('pointerup', handlePointerUp);
    document.removeEventListener('pointercancel', handlePointerCancel);
    window?.removeEventListener('blur', handleBlur);
  };

  function handlePointerMove(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    if (!(event.buttons & 1)) {
      finishGesture();
      return;
    }
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return;
      if (Math.abs(dy) <= Math.abs(dx)) {
        finishGesture();
        return;
      }
      gesture.dragging = true;
      viewport.setAttribute('data-dragging', '');
    }
    event.preventDefault();
    viewport.scrollTop = Math.min(
      Math.max(0, viewport.scrollHeight - viewport.clientHeight),
      Math.max(0, gesture.scrollTop - dy),
    );
  }

  function handlePointerUp(event: PointerEvent) {
    if (event.pointerId === gesture?.pointerId) finishGesture(true);
  }

  function handlePointerCancel(event: PointerEvent) {
    if (event.pointerId === gesture?.pointerId) finishGesture();
  }

  function handleBlur() {
    finishGesture();
  }

  function handlePointerDown(event: PointerEvent) {
    if (
      gesture ||
      event.defaultPrevented ||
      event.pointerType !== 'mouse' ||
      !event.isPrimary ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      viewport.scrollHeight - viewport.clientHeight <= 1
    )
      return;

    const node = event.target as Node | null;
    const target = node?.nodeType === 1 ? (node as Element) : node?.parentElement;
    if (target?.closest(IGNORE_SELECTOR)) return;

    gesture = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollTop: viewport.scrollTop,
      dragging: false,
    };
    document.addEventListener('pointermove', handlePointerMove, { passive: false });
    document.addEventListener('pointerup', handlePointerUp);
    document.addEventListener('pointercancel', handlePointerCancel);
    window?.addEventListener('blur', handleBlur);
  }

  function clearTrailingClick() {
    // A new physical press is a new activation, even if the previous drag emitted no click.
    suppressClick = false;
  }

  function handleClick(event: MouseEvent) {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function handleDragStart(event: DragEvent) {
    // Anchors and images otherwise start a native drag before mouse scrolling takes over.
    if (gesture) event.preventDefault();
  }

  document.addEventListener('pointerdown', clearTrailingClick, true);
  viewport.addEventListener('pointerdown', handlePointerDown);
  viewport.addEventListener('click', handleClick, true);
  viewport.addEventListener('dragstart', handleDragStart);
  return () => {
    finishGesture();
    document.removeEventListener('pointerdown', clearTrailingClick, true);
    viewport.removeEventListener('pointerdown', handlePointerDown);
    viewport.removeEventListener('click', handleClick, true);
    viewport.removeEventListener('dragstart', handleDragStart);
  };
}
