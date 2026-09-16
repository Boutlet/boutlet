import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';

import type { SafeAvatar, SafePost } from '~/common/types/data.types';
import { CameraPlusIcon } from '~/components/icons';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { Input } from '~/components/ui/primitives/input';
import { TextArea } from '~/components/ui/primitives/text-area';
import { toast } from '~/components/ui/primitives/toast';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { getListSession } from '~/lib/lists/list-session';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { AVATAR_ACCEPT, validateAvatarFile } from '~/lib/users/avatar-upload.api';
import {
  listProfileAvatars,
  profileValidation,
  updateProfile,
} from '~/lib/users/user-profile.api';
import type { PublicUserProfile } from '~/lib/users/user-profile.types';

import { EditAvatarDialog } from './edit-avatar-dialog';

export function EditProfileDialog({
  profile,
  open,
  onOpenChange,
}: {
  profile: PublicUserProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const client = useQueryClient();
  const { revalidate } = useRevalidator();
  const nameId = useId();
  const bioId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<{ file: File; url: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [avatarId, setAvatarId] = useState(profile.currentAvatar?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const avatars = useQuery({
    queryKey: ['lists', 'profile-avatars', { viewerId: profile.id }],
    queryFn: ({ signal }) => listProfileAvatars(profile.id, signal),
    enabled: open,
    retry: false,
  });
  useEffect(
    () => () => {
      request.current?.abort();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );
  const closeAvatarEditor = () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setAvatarFile(null);
  };
  const selectAvatarFile = (file: File | undefined) => {
    if (!file || request.current || avatarFile) return;
    const validation = validateAvatarFile(file);
    setFileError(validation);
    if (validation) return;
    const url = URL.createObjectURL(file);
    objectUrl.current = url;
    setAvatarFile({ file, url });
  };
  const avatarUploaded = async (avatar: SafeAvatar) => {
    const generation = getListSession(client).generation;
    const queryKey = ['lists', 'profile-avatars', { viewerId: profile.id }];
    await client.cancelQueries({ queryKey });
    const session = getListSession(client);
    if (session.generation !== generation || session.session?.viewerId !== profile.id)
      return;
    client.setQueryData<SafeAvatar[]>(queryKey, (previous) => [
      avatar,
      ...(previous ?? []).filter((item) => item.id !== avatar.id).slice(0, 4),
    ]);
    setAvatarId(avatar.id);
    closeAvatarEditor();
    void client.invalidateQueries({ queryKey });
  };
  const save = async () => {
    if (request.current || avatarFile) return;
    const validation = profileValidation(displayName, bio);
    if (validation) {
      setError(validation);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const generation = getListSession(client).generation;
    const current = () =>
      !controller.signal.aborted &&
      getListSession(client).generation === generation &&
      getListSession(client).session?.viewerId === profile.id;
    if (!current()) {
      request.current = null;
      setError('로그인 정보를 다시 확인해주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await updateProfile(
        profile.id,
        { displayName, bio, avatarId },
        controller.signal,
      );
      if (!current()) return;
      const filters = { queryKey: ['lists', 'posts', { viewerId: profile.id }] };
      await client.cancelQueries(filters);
      if (!current()) return;
      const actions = createListCacheActions<SafePost, HomePostsResources>(
        client,
        filters,
      );
      const ids = new Set(
        actions
          .getData()
          .flatMap(
            ([, data]) =>
              data?.pages.flatMap((page) =>
                page.items
                  .filter((post) => post.authorId === profile.id)
                  .map((post) => post.id),
              ) ?? [],
          ),
      );
      await Promise.all(
        [...ids].map((id) =>
          actions.update(id, (post) => ({
            ...post,
            author: {
              ...post.author,
              displayName: updated.displayName,
              bio: updated.bio,
              currentAvatar: updated.currentAvatar,
            },
          })),
        ),
      );
      if (!current()) return;
      await revalidate();
      if (!current()) return;
      onOpenChange(false);
      toast.add({ title: '프로필을 수정했어요.', tone: 'success' });
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : '프로필을 수정하지 못했어요.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  };
  const knownAvatars =
    avatars.data ??
    (profile.currentAvatar?.id
      ? [{ id: profile.currentAvatar.id, renderCache: profile.currentAvatar.renderCache }]
      : []);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!request.current && !avatarFile) onOpenChange(next);
      }}
    >
      <DialogContent
        size="md"
        initialFocus={nameInput}
        closeButtonProps={{
          label: '프로필 수정 창 닫기',
          disabled: busy || !!avatarFile,
        }}
      >
        <DialogTitle>프로필 수정</DialogTitle>
        <DialogDescription>이름, 소개와 프로필 아바타를 변경하세요.</DialogDescription>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={busy} className="space-y-2">
            <legend className="mb-2 text-sm font-medium">프로필 아바타</legend>
            <input
              ref={fileInput}
              type="file"
              accept={AVATAR_ACCEPT}
              aria-label="아바타 사진 선택"
              className="hidden"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                selectAvatarFile(file);
              }}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-label="아바타 사진 추가"
                title="아바타 사진 추가"
                onClick={() => fileInput.current?.click()}
                className="m-0.5 inline-flex size-13 cursor-pointer items-center justify-center rounded-full border border-dashed border-neutral-border bg-neutral-soft text-muted-foreground transition-colors hover:bg-neutral-soft-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
              >
                <CameraPlusIcon className="size-6" />
              </button>
              <button
                type="button"
                aria-label="기본 아바타"
                aria-pressed={avatarId === null}
                onClick={() => setAvatarId(null)}
                className="cursor-pointer rounded-full p-1 focus-visible:outline-2 focus-visible:outline-focus aria-pressed:ring-2 aria-pressed:ring-brand"
              >
                <Avatar size="lg" fallback={displayName.slice(0, 1) || '?'} />
              </button>
              {knownAvatars.map((avatar) => (
                <button
                  type="button"
                  key={avatar.id}
                  aria-label={
                    avatar.id === profile.currentAvatar?.id
                      ? '현재 아바타'
                      : '저장된 아바타 선택'
                  }
                  aria-pressed={avatarId === avatar.id}
                  onClick={() => setAvatarId(avatar.id)}
                  className="cursor-pointer rounded-full p-1 focus-visible:outline-2 focus-visible:outline-focus aria-pressed:ring-2 aria-pressed:ring-brand"
                >
                  <Avatar
                    size="lg"
                    src={
                      avatar.renderCache?.derivatives?.md?.url ||
                      avatar.renderCache?.original?.url
                    }
                    fallback={
                      avatar.renderCache?.original?.blurhash ? (
                        <AvatarBlurhash hash={avatar.renderCache?.original.blurhash} />
                      ) : (
                        profile.displayName?.slice(0, 1) || '?'
                      )
                    }
                  />
                </button>
              ))}
            </div>
            {fileError && (
              <p role="alert" className="text-sm text-danger-text">
                {fileError}
              </p>
            )}
            {avatars.isPending && (
              <p role="status" className="text-xs text-muted-foreground">
                아바타를 불러오는 중…
              </p>
            )}
            {avatars.isError && (
              <Button
                type="button"
                appearance="ghost"
                size="sm"
                onClick={() => void avatars.refetch()}
              >
                아바타 목록 다시 불러오기
              </Button>
            )}
          </fieldset>
          <div className="space-y-2">
            <label htmlFor={nameId} className="text-sm font-medium">
              이름
            </label>
            <Input
              id={nameId}
              ref={nameInput}
              value={displayName}
              onValueChange={setDisplayName}
              maxLength={20}
              required
              disabled={busy}
            />
            <p className="text-right text-xs text-muted-foreground">
              {displayName.length}/20
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor={bioId} className="text-sm font-medium">
              소개
            </label>
            <TextArea
              id={bioId}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={200}
              rows={3}
              disabled={busy}
              resize="none"
            />
            <p className="text-right text-xs text-muted-foreground">{bio.length}/200</p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              취소
            </Button>
            <Button type="submit" loading={busy} disabled={busy}>
              저장
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
      {avatarFile && (
        <EditAvatarDialog
          key={avatarFile.url}
          userId={profile.id}
          file={avatarFile.file}
          imageSrc={avatarFile.url}
          onClose={closeAvatarEditor}
          onUploaded={avatarUploaded}
        />
      )}
    </Dialog>
  );
}
