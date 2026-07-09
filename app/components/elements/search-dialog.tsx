import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '~/components/ui/dialog';
import SearchInput from '~/components/ui/search-input';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  placeholder?: string;
  initialKeyword?: string;
  onSearch: (keyword: string) => void;
  className?: string;
}

export default function SearchDialog({
  open,
  onOpenChange,
  title,
  placeholder,
  initialKeyword,
  onSearch,
  className,
}: Props) {
  const { t } = useRootLoaderData();

  const [keyword, setKeyword] = useState(initialKeyword || '');

  const handleSearch = () => {
    onSearch(keyword);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-50 w-full px-4 t:px-6 sm:max-w-120',
          { 'max-h-60': title },
          className,
        )}
      >
        {title && <DialogTitle>{title}</DialogTitle>}
        <div className="items-center pt-4">
          <SearchInput
            placeholder={placeholder || ''}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
          />
        </div>
        <DialogFooter className="mt-auto">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t.words.cancel}
          </Button>
          <Button variant="primary" onClick={handleSearch}>
            {t.words.search}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
