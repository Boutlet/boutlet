/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { motion } from 'motion/react';
import { useState } from 'react';

import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

import LazyImage from '../../../ui/lazy-image';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '../../../ui/preview-card';
import type { PostCluster } from '../chart';
import PostAvatarPreview from './post-avatar-preview';

type PostAvatarMarkersProps = {
  clusters: PostCluster[];
  volumeBottom: number;
  avatarSize?: number;
};

export default function PostAvatarMarkers({
  clusters,
  volumeBottom,
  avatarSize = 24,
}: PostAvatarMarkersProps) {
  const isMobileOrTablet = useMobileOrTabletQuery();
  const baseTop = volumeBottom + (isMobileOrTablet ? 8 : 6);

  if (!clusters.length) return null;
  return (
    <>
      {clusters.map((cluster, i) => (
        <PostItem key={i} cluster={cluster} baseTop={baseTop} avatarSize={avatarSize} />
      ))}
    </>
  );
}

interface PostItemProps {
  cluster: PostCluster;
  baseTop: number;
  avatarSize?: number;
}

const PostItem = ({ cluster, baseTop, avatarSize = 24 }: PostItemProps) => {
  const [open, setOpen] = useState(false);
  const visible = cluster.posts.slice(0, 3);
  const extra = cluster.posts.length - visible.length;
  // 클러스터 전체를 감싸는 컨테이너 (겹침 offset 계산)
  const totalWidth = avatarSize + (visible.length - 1) * 8;
  const isMobileOrTablet = useMobileOrTabletQuery();

  return (
    <motion.div
      className="pointer-events-auto absolute flex cursor-default items-center"
      style={{
        left: cluster.cx - totalWidth / 2,
        top: baseTop,
      }}
      initial={{ opacity: 0, filter: 'blur(5px)' }}
      animate={{
        opacity: 1,
        filter: 'blur(0px)',
        transition: {
          opacity: { duration: 0.15 },
          filter: { duration: 0.22 },
        },
      }}
    >
      <PreviewCard open={open} onOpenChange={setOpen}>
        <PreviewCardTrigger
          delay={50}
          closeDelay={0}
          render={(props) => (
            <div
              className="relative"
              style={{ width: totalWidth, height: avatarSize }}
              onClick={() => setOpen((v) => !v)}
              {...props}
            >
              {visible.map((post, i) => (
                <div
                  key={i}
                  className={cn(
                    'absolute inline-flex items-center justify-center overflow-hidden rounded-full',
                  )}
                  style={{
                    left: i * (isMobileOrTablet ? 12 : 9), // 살짝 겹치도록
                    zIndex: 20 - i,
                    width: avatarSize,
                    height: avatarSize,
                  }}
                >
                  <LazyImage
                    src={
                      post.author.currentAvatar?.renderCache?.derivatives?.lg?.url ||
                      post.author.currentAvatar?.renderCache?.original?.url
                    }
                  />
                  <Avatar
                    src={
                      post.author.currentAvatar?.renderCache?.derivatives?.md?.url ||
                      post.author.currentAvatar?.renderCache?.original?.url
                    }
                    fallback={
                      post.author.currentAvatar?.renderCache?.original?.blurhash ? (
                        <AvatarBlurhash
                          hash={post.author.currentAvatar?.renderCache.original.blurhash}
                        />
                      ) : (
                        <DefaultProfileAvatar
                          handle={post.author.handle}
                          className="text-muted-foreground/90"
                        />
                      )
                    }
                    className="size-10 rounded-xl t:size-9"
                  />
                </div>
              ))}

              {/* +n 배지 */}
              {extra > 0 && (
                <p
                  className="absolute rounded-full bg-muted px-0.5 py-px text-[10px] font-medium tracking-tight text-foreground/60"
                  style={{
                    left: visible.length * (isMobileOrTablet ? 15 : 12),
                    zIndex: 20 + visible.length,
                  }}
                >
                  +{extra}
                </p>
              )}
            </div>
          )}
        />
        <PreviewCardContent
          className="min-w-[calc(100dvw-10px)] bg-accent p-3.5 pr-3.5 t:min-w-100 t:p-5 t:pr-3"
          arrowClassName="fill-accent"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <PostAvatarPreview cluster={cluster} close={() => setOpen(false)} />
        </PreviewCardContent>
      </PreviewCard>
    </motion.div>
  );
};
