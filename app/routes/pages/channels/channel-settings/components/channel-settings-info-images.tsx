/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import type { Area } from 'react-easy-crop';
import { PiCameraPlusBold } from 'react-icons/pi';
import { useRevalidator } from 'react-router';

import type { SafeAvatar } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import { channelUpdate } from '~/lib/api/channels/channel.api';
import { cn } from '~/lib/utils';
import { useChannelAvatarUpload } from '~/routes/layouts/components/channel/hooks/use-channel-avatar-upload';
import EditAvatarDialog from '~/routes/layouts/components/header/components/user-form/edit-avatar-dialog';
import { useImageUpload } from '~/routes/layouts/components/post/editor/hooks/use-image-upload';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';
import ChannelSettingsInfoMore from './channel-settings-info-more';

interface Props {
  className?: string;
}

export default function ChannelSettingsInfoImages({ className }: Props) {
  const { t, channel } = useChannelSettingsLoaderData();
  const [language] = useLanguage();
  const { revalidate } = useRevalidator();

  const name = (channel.i18n as any)?.name?.[language] || channel.name;

  const [avatarOverride, setAvatarOverride] = useState<SafeAvatar | null>(null);
  const [coverUrlOverride, setCoverUrlOverride] = useState<string | null>(null);

  const loaderAvatarRenderCache = (channel.currentAvatar as any)?.renderCache;
  const avatarRenderCache = avatarOverride?.renderCache || loaderAvatarRenderCache;
  const coverRenderCache = (channel.coverFile as any)?.renderCache;
  const loaderCoverUrl =
    coverRenderCache?.imageVariants?.large?.url ?? coverRenderCache?.original?.url;
  const coverUrl = loaderCoverUrl ?? coverUrlOverride;

  // * 로고(아바타) 업로드
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [editAvatarDialogOpen, setEditAvatarDialogOpen] = useState(false);
  const { isUploading, isCompleting, uploadAvatar, completeAvatarUpload } =
    useChannelAvatarUpload();

  const onSelectAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) return;
    setAvatarFile(f);
    e.currentTarget.value = '';
    setEditAvatarDialogOpen(true);
  };

  const handleAvatarUpload = async (croppedAreaPixels: Area) => {
    if (!avatarFile || isUploading || isCompleting) return;
    try {
      const uploaded = await uploadAvatar(avatarFile);
      if (!uploaded) return;
      const createdAvatar = await completeAvatarUpload({
        fileId: uploaded.fileId,
        contentType: uploaded.contentType,
        key: uploaded.key,
        crop: croppedAreaPixels,
      });
      if (createdAvatar) {
        await channelUpdate({
          channelId: channel.id,
          avatarId: createdAvatar.id,
        });
        setAvatarOverride(createdAvatar);
        revalidate();
      }
      setEditAvatarDialogOpen(false);
    } catch (error) {
      console.error('Channel avatar upload failed:', error);
    }
  };

  // * 배너(cover) 업로드
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const { uploadChannelCover, isProcessing } = useImageUpload({
    maxSizeBytes: 5 * 1024 * 1024,
  });

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const uploaded = await uploadChannelCover(file, { channelId: channel.id });
      setCoverUrlOverride(uploaded.url);
      revalidate();
    } catch (error) {
      console.error('Channel cover upload failed:', error);
    }
  };

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* 배너 */}
      <div
        className="absolute top-0 right-0 left-0"
        onClick={() => coverInputRef.current?.click()}
      >
        <div className="hover-visible-aside relative">
          <aside className="absolute top-[50%] left-[50%] z-10 -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-full bg-background/70 p-1.5">
              <PiCameraPlusBold className="size-5 text-foreground/80" />
            </div>
          </aside>
          {coverUrl ? (
            <LazyImage
              src={coverUrl}
              alt=""
              className="h-21.75 w-full rounded-b-xl object-cover"
              fallback={
                coverRenderCache?.original?.blurhash ? (
                  <Blurhash
                    hash={coverRenderCache.original.blurhash}
                    width="100%"
                    height="100%"
                    punch={1}
                  />
                ) : null
              }
            />
          ) : (
            <div className="h-21.75 w-full rounded-b-xl bg-accent/90 backdrop-blur-sm dark:bg-accent/50" />
          )}
        </div>
      </div>

      {/* 채널 이미지 */}
      <div className={cn('z-10 mt-17 flex items-start justify-between gap-2 px-4')}>
        <div className="flex w-full items-end gap-4">
          <div
            className="hover-visible-aside"
            onClick={() => avatarInputRef.current?.click()}
          >
            <aside className="absolute top-[50%] left-[50%] z-10 -translate-x-1/2 -translate-y-1/2">
              <div className="rounded-full bg-background/70 p-1.5">
                <PiCameraPlusBold className="size-5 text-foreground/80" />
              </div>
            </aside>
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
              className="size-18 rounded-2xl text-foreground/60"
            />
          </div>
          <div className="flex min-w-0 shrink grow gap-3">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onSelectAvatarFile}
            />
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              className="hidden"
              onChange={handleCoverFileChange}
            />
            <Button
              variant="outline"
              disabled={isUploading || isCompleting}
              onClick={() => avatarInputRef.current?.click()}
            >
              {t.settings.general.images.changeAvatar}
            </Button>
            <Button
              variant="outline"
              disabled={isProcessing}
              onClick={() => coverInputRef.current?.click()}
            >
              {t.settings.general.images.changeCover}
            </Button>
          </div>

          {/* 우하단 버튼 */}
          <div className="flex shrink-0 gap-2 self-end">
            <ChannelSettingsInfoMore />
          </div>
        </div>
      </div>

      <EditAvatarDialog
        open={editAvatarDialogOpen}
        onOpenChange={setEditAvatarDialogOpen}
        file={avatarFile}
        isUploading={isUploading || isCompleting}
        onUpload={handleAvatarUpload}
      />
    </div>
  );
}
