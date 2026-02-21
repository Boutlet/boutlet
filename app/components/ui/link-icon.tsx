import { useMemo } from 'react';

import { DataSource, LinkName } from '~/common/constants';
import type { Network } from '~/common/network';
import Discord from '~/components/svg/links/discord.svg?react';
import Doc from '~/components/svg/links/doc.svg?react';
import Email from '~/components/svg/links/email.svg?react';
import Facebook from '~/components/svg/links/facebook.svg?react';
import Gamma from '~/components/svg/links/gamma.svg?react';
import Github from '~/components/svg/links/github.svg?react';
import Instagram from '~/components/svg/links/instagram.svg?react';
import Opensea from '~/components/svg/links/opensea.svg?react';
import Rarible from '~/components/svg/links/rarible.svg?react';
import Reddit from '~/components/svg/links/reddit.svg?react';
import Telegram from '~/components/svg/links/telegram.svg?react';
import Web from '~/components/svg/links/web.svg?react';
import X from '~/components/svg/links/x.svg?react';
import { networkToOpensea } from '~/lib/opensea-utils';
import { cn } from '~/lib/utils';

import { Button } from './button';

interface LinkIconProps {
  linkName: string;
  className?: string;
}

export const LinkIcon = ({ linkName, className }: LinkIconProps) => {
  switch (linkName) {
    case LinkName.WEBSITE:
      return <Web className={className} />;
    case LinkName.EMAIL:
      return <Email className={className} />;
    case LinkName.X:
      return <X className={className} />;
    case LinkName.FACEBOOK:
      return <Facebook className={className} />;
    case LinkName.INSTAGRAM:
      return <Instagram className={className} />;
    case LinkName.REDDIT:
      return <Reddit className={className} />;
    case LinkName.GITHUB:
      return <Github className={className} />;
    case LinkName.TECH_DOC:
      return <Doc className={className} />;
    case LinkName.DISCORD:
      return <Discord className={className} />;
    case LinkName.TELEGRAM:
      return <Telegram className={className} />;
    case LinkName.OPENSEA:
      return <Opensea className={className} />;
    case LinkName.RARIBLE:
      return <Rarible className={className} />;
    case LinkName.GAMMA:
    case 'ordinals':
      return <Gamma className={className} />;
    default:
      return null;
  }
};

interface LinkIconButtonProps extends LinkIconProps {
  size:
    | 'icon-xs'
    | 'icon-xs-tight'
    | 'icon-sm'
    | 'icon-sm-fit'
    | 'icon-sm-tight'
    | 'icon-fit'
    | 'icon'
    | 'icon-tight'
    | 'icon-lg-fit'
    | 'icon-lg'
    | 'icon-xl-fit'
    | 'icon-xl'
    | 'icon-2xl-fit'
    | 'icon-2xl'
    | 'icon-3xl-fit'
    | 'icon-3xl'
    | 'icon-4xl-fit'
    | 'icon-4xl';
}

export const LinkIconButton = ({
  linkName,
  className,
  size = 'icon-lg',
}: LinkIconButtonProps) => {
  return (
    <Button variant="ghost" size={size} className={className}>
      <LinkIcon linkName={linkName} />
    </Button>
  );
};

interface LinkIconProjectProps extends LinkIconButtonProps {
  href: string;
}

export const LinkIconProject = ({
  linkName,
  className,
  size,
  href,
}: LinkIconProjectProps) => {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      <LinkIconButton
        linkName={linkName}
        size={size}
        className={cn('cursor-pointer', className)}
      />
    </a>
  );
};

interface LinkIconCollectibleProps extends LinkIconButtonProps {
  network?: Network;
  contract?: string;
  itemId: string;
}

export const LinkIconCollectible = ({
  linkName,
  className,
  size,
  network,
  contract,
  itemId,
}: LinkIconCollectibleProps) => {
  const href = useMemo(() => {
    switch (linkName) {
      case DataSource.OPENSEA: {
        return `https://opensea.io/item/${networkToOpensea(network)}/${contract}/${itemId}`;
      }
      case DataSource.GAMMA: {
        return `https://gamma.io/ordinals/inscriptions/${itemId}`;
      }
      default: {
        return '';
      }
    }
  }, [linkName, network, contract, itemId]);

  return (
    <LinkIconProject linkName={linkName} size={size} href={href} className={className} />
  );
};
