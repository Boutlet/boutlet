import { Loader } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { ValidityStatus } from '~/common/constants';
import type { SafePost } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldTextarea,
  FieldValidity,
} from '~/components/ui/field';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { debounce, interpolate } from '~/lib/utils';

import { flagPost } from '../post-actions/apis/post-flags-api';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: SafePost;
}

export default function PostFlagDialog({ open, onOpenChange, post }: Props) {
  const { t, user } = useRootLoaderData();

  const { control, getValues, reset } = useForm<{ reason: string }>({
    defaultValues: {
      reason: '',
    },
  });

  // * 사유 유효성 검사
  const validateReason = (reason: string) => {
    reason = reason.trim();
    if (reason.length > 200) {
      return ValidityStatus.TOO_LONG;
    }
    return null;
  };

  // 리셋
  useEffect(() => {
    if (open) {
      reset({ reason: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toast = useToast();
  const [isFetching, setIsFetching] = useState(false);
  const reportPost = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    flagPost({
      postId: post.id,
      reason: getValues('reason').trim(),
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data.error.message || 'Failed to report post',
            type: 'error',
          });
          return;
        }
        onOpenChange(false);
        toast.add({
          title: t.sideBar.feed.comments.reportSubmitted,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || !post) return;
    reportPost();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t.sideBar.feed.post.reportPost}</DialogTitle>
          <DialogDescription>
            <p className="text-sm text-muted-foreground">
              {interpolate(t.sideBar.feed.post.writeReportReason, {
                displayName: post.author.displayName,
              })}
            </p>
          </DialogDescription>
        </DialogHeader>

        {/* 신고 사유 */}
        <form className="flex shrink-0 grow flex-col" onSubmit={handleSubmit}>
          <div className="mt-2 w-full shrink-0">
            <Controller
              name="reason"
              control={control}
              render={({
                field: { ref, name, value, onBlur, onChange },
                fieldState: { invalid, isTouched, isDirty },
              }) => (
                <Field
                  className="max-w-full"
                  validationMode="onBlur"
                  validate={validateReason}
                  name={name}
                  invalid={invalid}
                  touched={isTouched}
                  dirty={isDirty}
                >
                  <FieldLabel htmlFor={name} className="text-base">
                    {t.sideBar.feed.comments.reportReason}
                  </FieldLabel>
                  <FieldTextarea
                    id={name}
                    name={name}
                    ref={ref}
                    value={value}
                    onBlur={onBlur}
                    onValueChange={onChange}
                    className="field-sizing-fixed h-24 max-w-full resize-none px-3 text-base!"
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
          <DialogFooter className="mt-8">
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onOpenChange(false);
              }}
            >
              {t.words.cancel}
            </Button>
            <Button type="submit" size="lg" variant="primary" disabled={isFetching}>
              {isFetching && <Loader className="animate-spin" />}
              {t.words.report}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
