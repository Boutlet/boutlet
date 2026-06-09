import { useEffect, useState } from 'react';

import { useDebounce } from '~/hooks/use-debounce';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';

export default function useGlobalSearch() {
  const { open, handleOpenChange } = useGlobalSearchStore();

  const [text, setText] = useState('');
  const debounced = useDebounce(text, 1000);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setText(e.target.value);
  const handleClear = () => setText('');
  const handleClose = () => handleOpenChange(false);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText('');
    }
  }, [open]);

  return {
    text,
    debounced,
    handleChange,
    handleClear,
    handleClose,
  };
}
