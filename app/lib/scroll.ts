// * 스크롤 위치 인스턴트 복원
export const restoreWithRaf = (el: HTMLElement, top: number) => {
  const prevInline = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  let tries = 0;
  const tick = () => {
    el.scrollTop = top;
    if (Math.abs(el.scrollTop - top) < 1 || tries++ > 8) {
      requestAnimationFrame(() => {
        el.style.scrollBehavior = prevInline;
      });
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

// * 스크롤 맨 위로
export const scrollToTopInstant = (el: HTMLElement) => {
  const prev = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  // 레이아웃 변동 프레임을 건너뛰고 확실히 0으로 고정
  requestAnimationFrame(() => {
    el.scrollTop = 0;
    requestAnimationFrame(() => {
      el.style.scrollBehavior = prev;
    });
  });
};

// * 스크롤 특정 위치로
export const scrollToInstant = (el: HTMLElement, top: number) => {
  const prev = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  // 레이아웃 변동 프레임을 건너뛰고 확실히 0으로 고정
  requestAnimationFrame(() => {
    el.scrollTop = top;
    requestAnimationFrame(() => {
      el.style.scrollBehavior = prev;
    });
  });
};
