/* eslint-disable react-hooks/exhaustive-deps */
// ? deprecated
import { useEffect, useState } from 'react';

import useArrowKeys from '~/hooks/use-arrow-keys';
import useCalcGridCols from '~/hooks/use-calc-grid-cols';
import { useFocusableGridStore } from '~/stores/use-focusable-grid-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

export default function useFocusableGallery() {
  const [openDetails, setOpenDetails] = useState(false);
  const store = useFocusableGridStore();
  const { tab } = useSideBarStore();
  const [containerRef, preventMouseEnter] = useArrowKeys(store);
  const [galleryRef, columns] = useCalcGridCols();
  useEffect(() => {
    store.setColumns(columns);
  }, [columns]);
  const activeContainer = () => {
    if (containerRef.current) {
      containerRef.current.focus({ preventScroll: true });
    }
  };
  useEffect(() => {
    if (!tab) activeContainer();
  }, [tab]);
  useEffect(() => {
    if (!openDetails) {
      setTimeout(() => {
        activeContainer();
      }, 10);
    }
  }, [openDetails]);
  const handleMouseEnterItem = (i: number) => {
    if (!preventMouseEnter) {
      activeContainer();
      store.setIndex(i);
    }
  };
  const selectItem = (i: number) => {
    activeContainer();
    store.setIndex(i);
    store.setSelectedIndex(i);
  };
  useEffect(() => {
    if (store.selectedIndex >= 0) {
      setOpenDetails(true);
    }
  }, [store.selectedIndex]);
  useEffect(() => {
    if (!openDetails) {
      setTimeout(() => {
        store.setSelectedIndex(-1);
      }, 200);
    }
  }, [openDetails]);

  return {
    containerRef,
    galleryRef,
    columns,
    focusedIndex: store.index,
    selectedIndex: store.selectedIndex,
    setTotalItems: store.setTotalItems,
    handleMouseEnterItem,
    selectItem,
    openDetails,
    setOpenDetails,
  };
}
