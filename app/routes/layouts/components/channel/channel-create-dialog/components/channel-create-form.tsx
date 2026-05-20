import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { PiCameraPlusBold } from 'react-icons/pi';

import { ValidityStatus } from '~/common/constants';
import {
  CHANNEL_NAME_REGEX,
  CONTAINS_HANGUL_JAMO_REGEX,
  START_LETTER_REGEX,
} from '~/common/regex';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import {
  Field,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldTextarea,
  FieldValidity,
} from '~/components/ui/field';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import EditAvatarDialog from '../../../header/components/user-form/edit-avatar-dialog';
import { useChannelAvatarUpload } from '../../hooks/use-channel-avatar-upload';
import { useChannelCreateStore } from '../../stores/use-channel-create-store';

export type ChannelCreateFormHandle = {
  validate: () => Promise<boolean>;
};

const ChannelCreateForm = forwardRef<ChannelCreateFormHandle>(
  function ChannelCreateForm(_, ref) {
    const { t } = useRootLoaderData();
    const {
      channelName,
      channelDescription,
      channelAvatar,
      setChannelName,
      setChannelDescription,
      setChannelAvatar,
    } = useChannelCreateStore();
    const [showAllErrors, setShowAllErrors] = useState(false);
    const { control, watch, trigger, reset } = useForm<{
      channelName: string;
      channelDescription: string;
    }>({
      defaultValues: {
        channelName,
        channelDescription,
      },
      mode: 'onTouched',
      reValidateMode: 'onChange',
    });

    useEffect(() => {
      if (channelName === '' && channelDescription === '') {
        reset({
          channelName,
          channelDescription,
        });
      }
    }, [channelName, channelDescription, reset]);

    useImperativeHandle(ref, () => ({
      validate: async () => {
        setShowAllErrors(true);
        return trigger(['channelName', 'channelDescription']);
      },
    }));

    // eslint-disable-next-line react-hooks/incompatible-library
    const watchedChannelName = watch('channelName');
    const watchedChannelDescription = watch('channelDescription');
    useEffect(() => {
      setChannelName(watchedChannelName);
      setChannelDescription(watchedChannelDescription);
    }, [
      watchedChannelName,
      watchedChannelDescription,
      setChannelName,
      setChannelDescription,
    ]);

    // * 채널 이름 유효성 검사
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
      if (CHANNEL_NAME_REGEX.test(name) === false) {
        return ValidityStatus.PATTERN_MISMATCH;
      }
      return null;
    };

    // * 채널 설명 유효성 검사
    const validateDescription = (description: string) => {
      description = description.trim();
      if (description.length > 200) {
        return ValidityStatus.TOO_LONG;
      }
      return null;
    };

    // * 채널 아바타 등록
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [editAvatarDialogOpen, setEditAvatarDialogOpen] = useState(false);

    const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (!f) return;
      // 간단 검증
      if (!/^image\//.test(f.type)) return;
      setFile(f);
      e.currentTarget.value = '';
      setEditAvatarDialogOpen(true);
    };

    const { isUploading, isCompleting, uploadAvatar, completeAvatarUpload } =
      useChannelAvatarUpload();

    const handleAvatarUpload = async (croppedAreaPixels: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => {
      if (!file || isUploading || isCompleting) return;
      try {
        const uploaded = await uploadAvatar(file);
        if (!uploaded) return;
        const createdAvatar = await completeAvatarUpload({
          fileId: uploaded.fileId,
          contentType: uploaded.contentType,
          key: uploaded.key,
          crop: croppedAreaPixels,
        });
        if (createdAvatar) {
          setChannelAvatar(createdAvatar);
        }
        setEditAvatarDialogOpen(false);
      } catch (error) {
        console.error('Channel avatar upload failed:', error);
      }
    };

    return (
      <section className="mt-0 t:mt-6">
        <h2 className="text-[15px] text-foreground/60">
          {t.channel.create.descriptions.form}
        </h2>
        <form
          className="flex shrink-0 grow flex-col"
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          {/* 채널 아바타 */}
          <div className="mt-4 w-fit t:mt-5">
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
                      className="relative rounded-2xl"
                    >
                      <Avatar
                        src={channelAvatar?.renderCache?.derivatives?.lg?.url}
                        fallback={
                          channelAvatar?.renderCache?.original?.blurhash ? (
                            <AvatarBlurhash
                              hash={channelAvatar.renderCache.original.blurhash}
                            />
                          ) : (
                            <PiCameraPlusBold className="size-6 text-muted-foreground/90" />
                          )
                        }
                        className="size-16 rounded-2xl"
                      />
                    </button>
                  </div>
                )}
              />
              <TooltipContent side="right">{t.channel.create.form.avatar}</TooltipContent>
            </Tooltip>
          </div>

          {/* 채널 이름 */}
          <div className="mt-8 t:mt-10">
            <Controller
              name="channelName"
              control={control}
              rules={{
                validate: (value: string) => validateName(value) ?? true,
              }}
              render={({
                field: { ref, name, value, onBlur, onChange },
                fieldState: { invalid, isTouched, isDirty },
              }) => (
                <Field
                  className="max-w-[320px]"
                  validationMode="onBlur"
                  validate={validateName}
                  name={name}
                  invalid={invalid}
                  touched={isTouched || showAllErrors}
                  dirty={isDirty}
                >
                  <FieldLabel htmlFor={name} className="text-[15px]">
                    {t.channel.create.form.name}
                    <span className="ml-1.5 text-destructive">*</span>
                  </FieldLabel>
                  <FieldInput
                    type="text"
                    id={name}
                    name={name}
                    ref={ref}
                    value={value}
                    onBlur={onBlur}
                    onValueChange={onChange}
                  />
                  <FieldValidity>
                    {(status) => {
                      switch (status.error) {
                        case ValidityStatus.VALUE_MISSING:
                          return (
                            <FieldError className="text-sm">
                              {t.invalid.name.valueMissing}
                            </FieldError>
                          );
                        case ValidityStatus.TOO_SHORT:
                          return (
                            <FieldError className="text-sm">
                              {t.invalid.name.tooShort}
                            </FieldError>
                          );
                        case ValidityStatus.TOO_LONG:
                          return (
                            <FieldError className="text-sm">
                              {t.invalid.name.tooLong}
                            </FieldError>
                          );
                        case ValidityStatus.PATTERN_MISMATCH:
                          return (
                            <FieldError className="text-sm">
                              {t.invalid.name.patternMismatch}
                            </FieldError>
                          );
                        case ValidityStatus.START_WITH_LETTER:
                          return (
                            <FieldError className="text-sm">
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

          {/* 채널 설명 */}
          <div className="mt-5.5 w-full t:mt-6">
            <Controller
              name="channelDescription"
              control={control}
              rules={{
                validate: (value: string) => validateDescription(value) ?? true,
              }}
              render={({
                field: { ref, name, value, onBlur, onChange },
                fieldState: { invalid, isTouched, isDirty },
              }) => (
                <Field
                  className="max-w-full"
                  validationMode="onBlur"
                  validate={validateDescription}
                  name={name}
                  invalid={invalid}
                  touched={isTouched || showAllErrors}
                  dirty={isDirty}
                >
                  <FieldLabel htmlFor={name} className="text-[15px]">
                    {t.channel.create.form.description}
                  </FieldLabel>
                  <FieldTextarea
                    id={name}
                    name={name}
                    ref={ref}
                    value={value}
                    onBlur={onBlur}
                    onValueChange={onChange}
                    className="field-sizing-fixed h-24 max-w-full resize-none text-[15px]!"
                  />
                  <FieldValidity>
                    {(status) => {
                      switch (status.error) {
                        case ValidityStatus.TOO_LONG:
                          return (
                            <FieldError className="text-sm">
                              {t.invalid.bio.tooLong}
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
        </form>

        <EditAvatarDialog
          open={editAvatarDialogOpen}
          onOpenChange={setEditAvatarDialogOpen}
          file={file || null}
          isUploading={isUploading || isCompleting}
          onUpload={handleAvatarUpload}
        />
      </section>
    );
  },
);

export default ChannelCreateForm;
