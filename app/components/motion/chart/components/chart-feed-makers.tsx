/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { motion } from 'motion/react';
import { useState } from 'react';

import FeedThin from '~/components/svg/feed-thin.svg?react';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';

import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '../../../ui/preview-card';
import type { PostCluster } from '../chart';
import PostAvatarPreview from './post-avatar-preview';

type SocialBarInfoProps = {
  clusters: PostCluster[];
  volumeBottom: number;
  avatarSize?: number;
};

export default function ChartFeedMarkers({
  clusters,
  volumeBottom,
  avatarSize = 24,
}: SocialBarInfoProps) {
  const isMobileOrTablet = useMobileOrTabletQuery();
  const baseTop = volumeBottom + (isMobileOrTablet ? 8 : 6);

  if (!clusters.length) return null;
  return (
    <>
      {clusters.map((cluster, i) => (
        <SocialItem key={i} cluster={cluster} baseTop={baseTop} avatarSize={avatarSize} />
      ))}
    </>
  );
}

interface SocialItemProps {
  cluster: PostCluster;
  baseTop: number;
  avatarSize?: number;
}

const SocialItem = ({ cluster, baseTop, avatarSize = 24 }: SocialItemProps) => {
  const [open, setOpen] = useState(false);
  const visible = cluster.posts.slice(0, 3);
  // 클러스터 전체를 감싸는 컨테이너 (겹침 offset 계산)
  const totalWidth = avatarSize + (visible.length - 1) * 8;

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
              {...props}
              className="flex items-center gap-1"
              onClick={() => setOpen((prev) => !prev)}
            >
              <FeedThin className="size-4.5 text-foreground/75" />
              <p className="text-sm font-medium text-foreground/90">
                {cluster.posts.length}
              </p>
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
