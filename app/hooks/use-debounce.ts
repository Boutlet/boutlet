import { startTransition, useEffect, useRef, useState } from 'react';

export const useDebounce = <T>(value: T, delay: number): T => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  const isFirstRender = useRef(true);

  useEffect(() => {
    // 첫 번째 렌더링에서는 즉시 값을 설정
    if (isFirstRender.current) {
      isFirstRender.current = false;
      startTransition(() => {
        setDebouncedValue(value);
      });
      return;
    }

    // delay가 0 이하인 경우 즉시 업데이트
    if (delay <= 0) {
      startTransition(() => {
        setDebouncedValue(value);
      });
      return;
    }

    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};
