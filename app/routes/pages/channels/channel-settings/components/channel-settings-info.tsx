import { Loader } from 'lucide-react';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useRevalidator } from 'react-router';

import { ValidityStatus } from '~/common/constants';
import {
  CHANNEL_NAME_REGEX,
  CONTAINS_HANGUL_JAMO_REGEX,
  START_LETTER_REGEX,
} from '~/common/regex';
import { Button } from '~/components/ui/button';
import {
  Field,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldTextarea,
  FieldValidity,
} from '~/components/ui/field';
import { useToast } from '~/hooks/use-toast';
import { channelUpdate } from '~/lib/api/channels/channel.api';
import { debounce } from '~/lib/utils';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';
import ChannelSettingsInfoImages from './channel-settings-info-images';

export default function ChannelSettingsInfo() {
  const { t, channel } = useChannelSettingsLoaderData();
  const ref = useRef<HTMLFormElement>(null);

  const { control, getValues } = useForm<{
    channelName: string;
    channelDescription: string;
  }>({
    defaultValues: {
      channelName: channel.name,
      channelDescription: channel.description,
    },
  });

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

  const [isSubmitting, setIsSubmitting] = useState(false);
  const { revalidate } = useRevalidator();
  const toast = useToast();
  const save = debounce((data: { channelName: string; channelDescription: string }) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    channelUpdate({
      channelId: channel.id,
      name: data.channelName,
      description: data.channelDescription,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data?.error?.message || 'Failed to update channel',
            type: 'error',
          });
          return;
        }
        revalidate();
        toast.add({
          title: t.settings.general.success,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsSubmitting(false));
  }, 300);

  const handleSubmit = () => {
    const data = getValues();
    save(data);
  };

  return (
    <div className="relative">
      <ChannelSettingsInfoImages className="mt-0" />

      <form
        ref={ref}
        className="mt-14 px-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <h1 className="text-xl font-bold">{t.settings.general.subject}</h1>
        {/* 채널 이름 */}
        <div className="mt-6">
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
                touched={isTouched}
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
                touched={isTouched}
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

        {/* 저장 버튼 */}
        <div className="mt-10 flex justify-end">
          <Button
            size="lg"
            className="min-w-20 text-sm!"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting && <Loader className="animate-spin" />}
            {t.words.save}
          </Button>
        </div>
      </form>
    </div>
  );
}
