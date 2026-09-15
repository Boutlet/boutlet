import { useRef, useState } from 'react';

import { DeleteIcon, EditIcon, FlagIcon, MoreIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import type { CommentDTO } from '~/lib/posts/comments';

import { useCommentModeration } from './comment-moderation-context';
import { commentPermissions } from './comment-utils';
import { usePostCommentsContent } from './post-comments-context';

export function CommentMenu({ comment }: { comment: CommentDTO }) {
  const { viewer, requestEdit } = usePostCommentsContent();
  const { requestModeration } = useCommentModeration();
  const permissions = commentPermissions(comment, viewer);
  const label = comment.parentCommentId ? '답글' : '댓글';
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const handoffFocus = useRef(false);

  return (
    <Menu
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) handoffFocus.current = false;
        setOpen(nextOpen);
      }}
    >
      <MenuTrigger
        ref={trigger}
        appearance="unstyled"
        disabled={comment.pending || comment.failed}
        aria-label={`${label} 더 보기`}
        render={
          <Button
            size="xs"
            appearance="ghost"
            tone="neutral"
            iconOnly
            className="size-7 shrink-0 text-muted-foreground"
          />
        }
      >
        <MoreIcon className="size-4" />
      </MenuTrigger>
      <MenuPortal>
        <MenuPositioner side="bottom" align="end" sideOffset={4} className="z-80">
          <MenuPopup
            finalFocus={() => (handoffFocus.current ? false : trigger.current)}
            onKeyDownCapture={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
              }
            }}
          >
            {permissions.edit && (
              <MenuItem
                onClick={() => {
                  handoffFocus.current = true;
                  requestEdit(comment);
                }}
              >
                <EditIcon /> {label} 수정
              </MenuItem>
            )}
            {permissions.remove && (
              <MenuItem
                tone="danger"
                onClick={() => {
                  handoffFocus.current = requestModeration(
                    'delete',
                    comment,
                    trigger.current,
                  );
                }}
              >
                <DeleteIcon /> {label} 삭제
              </MenuItem>
            )}
            {permissions.report && (
              <MenuItem
                className="text-(--bui-warning-text) data-highlighted:text-(--bui-warning-text)"
                onClick={() => {
                  handoffFocus.current = requestModeration(
                    'report',
                    comment,
                    trigger.current,
                  );
                }}
              >
                <FlagIcon /> {label} 신고
              </MenuItem>
            )}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
