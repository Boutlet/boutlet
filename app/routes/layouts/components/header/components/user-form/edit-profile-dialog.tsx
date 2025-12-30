import type { User } from '@prisma/client';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { PiCameraPlusBold } from 'react-icons/pi';
import { useFetcher } from 'react-router';

import { ValidityStatus } from '~/common/constants';
import {
  CONTAINS_HANGUL_JAMO_REGEX,
  START_LETTER_REGEX,
  USER_NAME_REGEX,
} from '~/common/regex';
import type { ClientAvatar } from '~/common/types';
import LoadingCheck from '~/components/motion/icons/loading-check';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { DragScroll } from '~/components/ui/drag-scroll';
import {
  Field,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldTextarea,
  FieldValidity,
} from '~/components/ui/field';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useAvatarUpload } from '~/hooks/use-avatar/user-avatar-upload';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { cn, debounce, fetchJson } from '~/lib/utils';

import EditAvatarDialog from './edit-avatar-dialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

export default function EditProfileDialog({ open, onOpenChange, className }: Props) {
  const { t, user, awsS3DomainUrl } = useRootLoaderData();
  const [avatars, setAvatars] = useState<ClientAvatar[] | null>(null);
  const [selectedAvatarId, setSelectedAvatarId] = useState<string | null>(
    user?.currentAvatarId || null,
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [editAvatarDialogOpen, setEditAvatarDialogOpen] = useState(false);
  const toast = useToast();

  // 아바타 리스트 불러오기
  const fetchAvatars = async () => {
    try {
      const avatarList = await fetchJson<ClientAvatar[]>('/api/user/avatar', {
        method: 'GET',
        credentials: 'include',
      });
      const sortedAvatars = avatarList
        .slice()
        .sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      if (user?.currentAvatarId) {
        const currentAvatarIndex = sortedAvatars.findIndex(
          (avatar) => avatar.id === user.currentAvatarId,
        );
        if (currentAvatarIndex > 0) {
          const [currentAvatar] = sortedAvatars.splice(currentAvatarIndex, 1);
          sortedAvatars.unshift(currentAvatar);
        }
      }
      setAvatars(sortedAvatars);
    } catch (error) {
      console.error('Failed to fetch avatars:', error);
      setAvatars([]);
    }
  };
  useEffect(() => {
    if (open || avatars === null) {
      requestAnimationFrame(() => {
        fetchAvatars();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    // 간단 검증
    if (!/^image\//.test(f.type)) return;
    setFile(f);
    e.currentTarget.value = '';
    setEditAvatarDialogOpen(true);
  };

  const fetcher = useFetcher();
  const { isUploading, isCompleting, uploadAvatar, completeAvatarUpload } =
    useAvatarUpload(awsS3DomainUrl);

  const handleUpload = async (
    imageSrc: string,
    croppedAreaPixels: { x: number; y: number; width: number; height: number },
  ) => {
    if (isUploading || isCompleting) return;
    if (imageSrc && croppedAreaPixels) {
      try {
        const { contentType, key } = await uploadAvatar(imageSrc, croppedAreaPixels);
        const fetchedAvatars = await completeAvatarUpload(contentType, key);
        if (fetchedAvatars && fetchedAvatars.length > 0) {
          setAvatars(fetchedAvatars);
          setSelectedAvatarId(fetchedAvatars[0].id);
        }
        setEditAvatarDialogOpen(false);
      } catch (error) {
        console.error('Avatar upload failed:', error);
      }
    }
  };

  // 프로필 수정 제출
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleSubmit = debounce(async () => {
    if (isUploading || isCompleting || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const values = getValues();
      const response = await fetchJson<{ message?: string }>('/api/user', {
        method: 'PUT',
        credentials: 'include',
        body: JSON.stringify({
          avatarId: selectedAvatarId,
          name: values.name.trim(),
          bio: values.bio.trim(),
        }),
      });
      if (response.message) {
        console.error(response.message);
        return;
      }
      // revalidate용 fetch
      fetcher.submit({ content: 'ping' }, { action: '/api/health', method: 'post' });
      toast.add({
        title: t.profile.profileUpdated,
        type: 'success',
      });
      onOpenChange(false);
    } catch (error) {
      console.error('Profile update failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  }, 300);

  const { control, getValues, reset } = useForm<Pick<User, 'name' | 'bio'>>({
    defaultValues: {
      name: user?.name || '',
      bio: user?.bio || '',
    },
  });

  // * 이름 유효성 검사
  const validateName = (name: string) => {
    name = name.trim();
    if (!name) {
      return ValidityStatus.VALUE_MISSING;
    }
    if (name.length < 2) {
      return ValidityStatus.TOO_SHORT;
    }
    if (name.length > 20) {
      return ValidityStatus.TOO_LONG;
    }
    if (START_LETTER_REGEX.test(name) === false) {
      return ValidityStatus.START_WITH_LETTER;
    }
    if (CONTAINS_HANGUL_JAMO_REGEX.test(name)) {
      return ValidityStatus.PATTERN_MISMATCH;
    }
    if (USER_NAME_REGEX.test(name) === false) {
      return ValidityStatus.PATTERN_MISMATCH;
    }
    return null;
  };

  // * 자기소개 유효성 검사
  const validateBio = (bio: string) => {
    bio = bio.trim();
    if (bio.length > 200) {
      return ValidityStatus.TOO_LONG;
    }
    return null;
  };

  // 리셋
  useEffect(() => {
    if (open) {
      setSelectedAvatarId(user?.currentAvatarId || null);
      reset({
        name: user?.name || '',
        bio: user?.bio || '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100dvh-2rem)] w-full px-2 sm:max-h-150 sm:max-w-130',
          className,
        )}
      >
        <div className="flex h-full flex-col gap-4 overflow-hidden px-4">
          <div className="shrink-0">
            <h1 className="text-xl font-medium">{t.profile.editProfile}</h1>
          </div>
          {/* 아바타 */}
          <div className="shrink-0">
            <DragScroll showScrollbar={false} className="py-1">
              {/* 프로필 아바타 추가 */}
              <Tooltip>
                <TooltipTrigger
                  delay={100}
                  render={(props) => (
                    <div {...props}>
                      <input
                        ref={inputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={onSelectFile}
                      />
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="relative rounded-full"
                      >
                        <Avatar
                          fallback={
                            <PiCameraPlusBold className="size-6 text-muted-foreground/90" />
                          }
                          className="size-16"
                        />
                      </button>
                    </div>
                  )}
                />
                <TooltipContent side="bottom">{t.profile.addPhoto}</TooltipContent>
              </Tooltip>

              {/* 등록된 아바타 */}
              {avatars?.length > 0 &&
                avatars.map((avatar) => (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() =>
                      setSelectedAvatarId(
                        avatar.id === selectedAvatarId ? null : avatar.id,
                      )
                    }
                    className={cn(
                      'relative rounded-full transition-[outline,color] duration-100',
                      {
                        'outline-2 outline-offset-2': selectedAvatarId === avatar.id,
                        'before:absolute before:inset-0 before:z-10 before:rounded-full before:bg-border/60':
                          selectedAvatarId !== avatar.id,
                      },
                    )}
                  >
                    <Avatar
                      src={avatar.largeUrl}
                      alt={user?.name || 'User Avatar'}
                      fallback={
                        avatar.blurhash ? (
                          <AvatarBlurhash hash={avatar.blurhash} />
                        ) : (
                          <PiCameraPlusBold className="size-6 text-muted-foreground/90" />
                        )
                      }
                      className="size-16"
                    />
                  </button>
                ))}
              <div className="size-1 shrink-0" />
            </DragScroll>
          </div>

          <form
            className="flex shrink-0 grow flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
          >
            {/* 이름 */}
            <div className="mt-10">
              <Controller
                name="name"
                control={control}
                render={({
                  field: { ref, name, value, onBlur, onChange },
                  fieldState: { invalid, isTouched, isDirty },
                }) => (
                  <Field
                    className="max-w-full"
                    validationMode="onBlur"
                    validate={validateName}
                    name={name}
                    invalid={invalid}
                    touched={isTouched}
                    dirty={isDirty}
                  >
                    <FieldLabel htmlFor={name} className="text-lg">
                      {t.words.name}
                    </FieldLabel>
                    <FieldInput
                      type="text"
                      id={name}
                      name={name}
                      ref={ref}
                      value={value}
                      onBlur={onBlur}
                      onValueChange={onChange}
                      className="h-12 px-4 text-lg!"
                    />
                    <FieldValidity>
                      {(status) => {
                        switch (status.error) {
                          case ValidityStatus.VALUE_MISSING:
                            return <FieldError>{t.invalid.name.valueMissing}</FieldError>;
                          case ValidityStatus.TOO_SHORT:
                            return <FieldError>{t.invalid.name.tooShort}</FieldError>;
                          case ValidityStatus.TOO_LONG:
                            return <FieldError>{t.invalid.name.tooLong}</FieldError>;
                          case ValidityStatus.PATTERN_MISMATCH:
                            return (
                              <FieldError>{t.invalid.name.patternMismatch}</FieldError>
                            );
                          case ValidityStatus.START_WITH_LETTER:
                            return (
                              <FieldError>
                                {t.invalid.name.mustStartWithLetter}
                              </FieldError>
                            );
                          default:
                            return null;
                        }
                      }}
                    </FieldValidity>
                  </Field>
                )}
              />
            </div>

            {/* 자기소개 */}
            <div className="mt-2 w-full shrink-0">
              <Controller
                name="bio"
                control={control}
                render={({
                  field: { ref, name, value, onBlur, onChange },
                  fieldState: { invalid, isTouched, isDirty },
                }) => (
                  <Field
                    className="max-w-full"
                    validationMode="onBlur"
                    validate={validateBio}
                    name={name}
                    invalid={invalid}
                    touched={isTouched}
                    dirty={isDirty}
                  >
                    <FieldLabel htmlFor={name} className="text-lg">
                      {t.words.bio}
                    </FieldLabel>
                    <FieldTextarea
                      id={name}
                      name={name}
                      ref={ref}
                      value={value}
                      onBlur={onBlur}
                      onValueChange={onChange}
                      className="field-sizing-fixed h-24 max-w-full resize-none px-4 text-lg!"
                    />
                    <FieldValidity>
                      {(status) => {
                        switch (status.error) {
                          case ValidityStatus.TOO_LONG:
                            return <FieldError>{t.invalid.bio.tooLong}</FieldError>;
                          default:
                            return null;
                        }
                      }}
                    </FieldValidity>
                  </Field>
                )}
              />
            </div>

            <div className="flex shrink-0 grow items-end justify-between">
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t.words.cancel}
              </Button>
              <Button
                type="submit"
                size="lg"
                variant="primary"
                disabled={isUploading || isCompleting || isSubmitting}
              >
                {isSubmitting && (
                  <LoadingCheck
                    checked={false}
                    isLoading={isSubmitting}
                    className="pr-4"
                  />
                )}
                {t.words.save}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>

      <EditAvatarDialog
        open={editAvatarDialogOpen}
        onOpenChange={setEditAvatarDialogOpen}
        file={file}
        isUploading={isUploading || isCompleting}
        onUpload={handleUpload}
      />
    </Dialog>
  );
}
