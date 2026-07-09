import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '~/components/ui/dialog';
import SearchInput from '~/components/ui/search-input';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKeyword?: string;
  onSearch: (keyword: string) => void;
  className?: string;
}

export default function SearchDialog({
  open,
  onOpenChange,
  initialKeyword,
  onSearch,
  className,
}: Props) {
  const { t } = useRootLoaderData();

  const [keyword, setKeyword] = useState(initialKeyword || '');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn('h-full max-h-60 w-full px-4 t:px-6 sm:max-w-120', className)}
      >
        <DialogTitle>채널에서 검색</DialogTitle>
        <div>
          <SearchInput
            placeholder="포스트 제목, 내용"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <DialogFooter className="mt-auto">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t.words.cancel}
          </Button>
          <Button variant="primary" onClick={() => onSearch(keyword)}>
            {t.words.search}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
