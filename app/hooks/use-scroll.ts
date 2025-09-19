import { useEffect, useState } from 'react';

export const useScrollY = () => {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const element = document.getElementById('root');
    const handleScroll = () => {
      setScrollY(element.scrollTop);
    };
    element.addEventListener('scroll', handleScroll, { passive: true });
    // 초기값 설정
    handleScroll();
    return () => {
      element.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return scrollY;
};
