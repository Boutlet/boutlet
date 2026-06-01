import type { ChannelData, ChannelMemberPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, interpolate, toComma } from '~/lib/utils';
import { CHANNEL_TOPIC_EMOJI_MAP } from '~/routes/layouts/components/channel/channel-create-dialog/data/channel-topic-emoji';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: ChannelData;
  member: ChannelMemberPreview;
  className?: string;
}

export default function ChannelAboutDialog({
  open,
  onOpenChange,
  channel,
  member,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const name = channel.i18n?.name?.[language] || channel.name;
  const description = channel.i18n?.description?.[language] || channel.description;

  const avatarRenderCache = channel.currentAvatar?.renderCache;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100dvh-6rem)] w-full px-4 t:px-6 sm:max-h-122 sm:max-w-140',
          className,
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="flex w-full max-w-[73%] items-center gap-3">
            <Avatar
              src={
                avatarRenderCache?.derivatives?.md?.url ||
                avatarRenderCache?.original?.url
              }
              fallback={
                avatarRenderCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                ) : (
                  name.substring(0, 2)
                )
              }
              className="size-14 rounded-xl"
            />
            <div className="min-w-0 shrink space-y-2.5">
              <p className="truncate text-[17px] leading-none font-semibold tracking-tight whitespace-nowrap text-foreground/90">
                {name}
              </p>
              <p className="flex items-center gap-1.75 truncate text-xs leading-none text-muted-foreground">
                <span>
                  {interpolate(t.sideMenu.channelMenu.postsCount, {
                    count: toComma(channel.postCount || 0),
                  })}
                </span>
                <span>·</span>
                <span>
                  {interpolate(t.sideMenu.channelMenu.membersCount, {
                    count: toComma(channel.memberCount || 0),
                  })}
                </span>
              </p>
            </div>
          </div>

          <p className="mt-1 line-clamp-5 text-sm leading-normal text-muted-foreground">
            {description}
          </p>

          {member && (
            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6">
              {/* 토픽과 카테고리 */}
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.topic}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {`${CHANNEL_TOPIC_EMOJI_MAP[channel.topic]} ${t.channel.topics[channel.topic]}`}
                </p>
              </div>
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.category}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {channel.categories
                    .map((category) => t.channel.channelCategories[category])
                    .join(', ')}
                </p>
              </div>
              {/* 공개여부와 채널 가입 정책 */}
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.visibility}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {t.channel.channelVisibility[channel.visibility]}
                </p>
              </div>
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.joinPolicy}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {t.channel.channelJoinPolicy[channel.joinPolicy]}
                </p>
              </div>
              {/* 공개여부와 채널 가입 정책 */}
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.postingPolicy}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {t.channel.channelPostingPolicy[channel.postingPolicy]}
                </p>
              </div>
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.commentPolicy}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {t.channel.channelPostingPolicy[channel.commentPolicy]}
                </p>
              </div>
              {/* 역할과 가입일자 */}
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.memberRole}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {member.status === 'ACTIVE'
                    ? t.channel.channelMemberRole[member.role]
                    : t.words.pendingApproval}
                </p>
              </div>
              <div>
                <p className="text-sm leading-none text-muted-foreground/90">
                  {t.channel.about.joinedAt}
                </p>
                <p className="mt-2 text-sm leading-none text-foreground/90">
                  {member.joinedAt ? new Date(member.joinedAt).toLocaleString() : null}
                </p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
