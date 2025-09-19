import { useEffect, useRef, useState } from 'react';

export default function useCalcGridCols() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [colCount, setColCount] = useState<number | null>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    const updateColumnCount = () => {
      if (containerRef.current) {
        const computedStyle = getComputedStyle(containerRef.current);
        const count = computedStyle.gridTemplateColumns.split(' ').length;
        setColCount(count);
      }
    };
    updateColumnCount();
    const observer = new ResizeObserver(() => {
      updateColumnCount();
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return [containerRef, colCount] as const;
}
