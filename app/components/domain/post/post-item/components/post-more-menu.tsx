import { useRef, useState } from 'react';

import {
  DeleteIcon,
  EditIcon,
  FlagIcon,
  MarkdownIcon,
  MoreIcon,
  UserBlockIcon,
} from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';

import {
  postMenuPermissions,
  type PostMenuTarget,
  usePostMore,
} from './post-more-context';
import { PostPinMenuItem } from './post-pin-menu-item';

export function PostMoreMenu({
  post,
  allowPin = true,
}: {
  post: PostMenuTarget;
  allowPin?: boolean;
}) {
  const context = usePostMore();
  const permissions = postMenuPermissions(post, context?.viewer ?? null);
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
        aria-label="포스트 더 보기"
        data-no-post-open
        render={
          <Button
            size="sm"
            appearance="ghost"
            tone="neutral"
            iconOnly
            className="shrink-0 self-start text-muted-foreground"
          />
        }
      >
        <MoreIcon className="size-5" />
      </MenuTrigger>
      <MenuPortal>
        <MenuPositioner side="bottom" align="end" sideOffset={4} className="z-80">
          <MenuPopup
            data-no-post-open
            finalFocus={() => (handoffFocus.current ? false : trigger.current)}
            onKeyDownCapture={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
              }
            }}
          >
            <MenuLinkItem
              href={`/md/posts/${encodeURIComponent(post.id)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MarkdownIcon /> 마크다운 형식 보기
            </MenuLinkItem>
            {allowPin && context?.viewer?.id === post.authorId && (
              <PostPinMenuItem post={post} />
            )}
            {context && permissions.manage && (
              <>
                <MenuItem
                  disabled={!context.canEdit}
                  title={
                    !context.canEdit ? '포스트 편집 화면을 준비하고 있어요.' : undefined
                  }
                  onClick={() => context.requestEdit(post)}
                >
                  <EditIcon /> 포스트 수정
                </MenuItem>
                <MenuItem
                  tone="danger"
                  onClick={() => {
                    handoffFocus.current = context.requestAction(
                      'delete',
                      post,
                      trigger.current,
                    );
                  }}
                >
                  <DeleteIcon /> 포스트 삭제
                </MenuItem>
              </>
            )}
            {context && permissions.block && (
              <MenuItem
                onClick={() => {
                  handoffFocus.current = context.requestAction(
                    'block',
                    post,
                    trigger.current,
                  );
                }}
              >
                <UserBlockIcon /> 사용자 차단
              </MenuItem>
            )}
            {context && permissions.report && (
              <MenuItem
                className="text-(--bui-warning-text) data-highlighted:text-(--bui-warning-text)"
                onClick={() => {
                  handoffFocus.current = context.requestAction(
                    'report',
                    post,
                    trigger.current,
                  );
                }}
              >
                <FlagIcon /> 포스트 신고
              </MenuItem>
            )}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
