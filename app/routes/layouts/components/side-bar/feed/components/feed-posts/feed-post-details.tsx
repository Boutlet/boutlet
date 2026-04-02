import { useState } from 'react';

import type { SafeComment } from '~/common/types/data.types';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

import PostActions from './components/post-actions/post-actions';
import PostComments from './components/post-comments/post-comments';
import PostWriteComment from './components/post-comments/post-write-comment';
import PostDetailsContent from './components/post-details/post-details-content';

interface Props {
  className?: string;
}

export default function FeedPostDetails({ className }: Props) {
  const { post } = useFeedStore();

  // 댓글
  const [replyTo, setReplyTo] = useState<SafeComment | null>(null); // 답글 대상 댓글 (대댓글 작성 시)
  const [editTo, setEditTo] = useState<SafeComment | null>(null); // 수정 대상 댓글
  const [focusKey, setFocusKey] = useState<number | null>(0); // 포커싱 제어 키
  const handleCommentClick = () => {
    setEditTo(null);
    setReplyTo(null);
    setFocusKey((prev) => prev + 1);
  };

  // 답글 작성 핸들러
  const handleReplyTo = (comment: SafeComment) => {
    setEditTo(null);
    setReplyTo(comment);
    focus();
  };

  // 수정 작성 핸들러
  const handleEditTo = (comment: SafeComment) => {
    setReplyTo(null);
    setEditTo(comment);
    focus();
  };

  return (
    <div
      className={cn(
        '@container flex h-full w-full flex-col items-start bg-background',
        'px-5 py-4 @sm:px-5.5 @md:px-6 @lg:px-7 @xl:px-8 @2xl:px-9 @3xl:px-10',
        className,
      )}
    >
      <PostDetailsContent />
      <PostActions
        post={post}
        onCommentClick={handleCommentClick}
        size="md"
        className="mt-4 w-full border-t border-b py-4"
      />
      <PostComments
        post={post}
        onEdit={handleEditTo}
        onReply={handleReplyTo}
        size="md"
        className="bg-transparent px-0 dark:bg-transparent"
      />
      <PostWriteComment
        post={post}
        focusKey={focusKey}
        editTo={editTo}
        setEditTo={setEditTo}
        replyTo={replyTo}
        setReplyTo={setReplyTo}
        onEdited={() => setEditTo(null)}
        onReplied={() => setReplyTo(null)}
        className=""
      />
    </div>
  );
}
