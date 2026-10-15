import { useRef, useState } from 'react';

import {
  DeleteIcon,
  EditIcon,
  FlagIcon,
  LinkIcon,
  MarkdownIcon,
  MoreIcon,
  UserBlockIcon,
} from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuGroup,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuSeparator,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { toast } from '~/components/ui/primitives/toast';
import { useUiTranslation } from '~/lib/i18n';
import { getPostPath } from '~/lib/utils';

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
  postPath?: string;
}) {
  const ui = useUiTranslation();
  const context = usePostMore();
  const permissions = postMenuPermissions(post, context?.viewer ?? null);
  const canPin = allowPin && context?.viewer?.id === post.authorId;
  const hasPostActions =
    canPin ||
    Boolean(context && (permissions.manage || permissions.block || permissions.report));
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const handoffFocus = useRef(false);
  const copyLink = async () => {
    try {
      const url = new URL(getPostPath(post), window.location.origin).href;
      await navigator.clipboard.writeText(url);
      toast.add({ title: ui('posts.linkCopied'), tone: 'success' });
    } catch {
      toast.add({ title: ui('posts.copyLinkFailed'), tone: 'danger' });
    }
  };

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
        aria-label={ui('posts.morePostOptions_1e204')}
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
      <MenuPortal className="z-80">
        <MenuPositioner side="bottom" align="end" sideOffset={4}>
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
            <MenuGroup>
              <MenuItem onClick={() => void copyLink()}>
                <LinkIcon /> {ui('posts.copyLink')}
              </MenuItem>
              <MenuLinkItem
                href={`/md/posts/${encodeURIComponent(post.id)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MarkdownIcon /> {ui('posts.viewMarkdown_b3c94')}
              </MenuLinkItem>
            </MenuGroup>
            {hasPostActions && (
              <>
                <MenuSeparator />
                <MenuGroup>
                  {canPin && <PostPinMenuItem post={post} />}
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
                      <UserBlockIcon /> {ui('posts.blockUser_d0d6d')}
                    </MenuItem>
                  )}
                  {context && permissions.manage && (
                    <MenuItem
                      disabled={!context.canEdit}
                      title={
                        !context.canEdit
                          ? ui('posts.gettingTheEditorReady_94747')
                          : undefined
                      }
                      onClick={() => context.requestEdit(post)}
                    >
                      <EditIcon /> {ui('posts.editPost_7a683')}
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
                      <FlagIcon /> {ui('posts.reportPost_be66c')}
                    </MenuItem>
                  )}
                  {context && permissions.manage && (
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
                      <DeleteIcon /> {ui('posts.deletePost_b9c7f')}
                    </MenuItem>
                  )}
                </MenuGroup>
              </>
            )}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
