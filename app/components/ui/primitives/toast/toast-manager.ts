import type {
  ToastManagerAddOptions as BaseToastManagerAddOptions,
  ToastManagerPromiseOptions as BaseToastManagerPromiseOptions,
  ToastManagerUpdateOptions as BaseToastManagerUpdateOptions,
  ToastObject as BaseToastObject,
} from '@base-ui/react/toast';
import { Toast as BaseToast } from '@base-ui/react/toast';
import * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { toastManager as sharedToastManager } from '~/hooks/use-toast';

import { toastVariants } from './toast.variants';

export type ToastVisualOptions = Pick<
  VariantProps<typeof toastVariants>,
  'appearance' | 'size' | 'tone'
> & {
  icon?: React.ReactNode;
};

export type ToastData = Record<string, unknown> & {
  bui?: ToastVisualOptions;
};

export type ToastObject = BaseToastObject<ToastData>;

export type ToastAddOptions = Omit<BaseToastManagerAddOptions<ToastData>, 'data'> &
  ToastVisualOptions & {
    data?: ToastData;
  };

export type ToastUpdateOptions = Omit<BaseToastManagerUpdateOptions<ToastData>, 'data'> &
  ToastVisualOptions & {
    data?: ToastData;
  };

export type ToastPromiseOptions<Value> = {
  loading: string | ToastUpdateOptions;
  success: string | ToastUpdateOptions | ((result: Value) => string | ToastUpdateOptions);
  error: string | ToastUpdateOptions | ((error: unknown) => string | ToastUpdateOptions);
};

export type ToastManager = {
  add(options: ToastAddOptions): string;
  close(id?: string): void;
  update(id: string, options: ToastUpdateOptions): void;
  promise<Value>(
    promise: Promise<Value>,
    options: ToastPromiseOptions<Value>,
  ): Promise<Value>;
};

export type UseToastReturnValue = ToastManager & {
  toasts: ToastObject[];
};

export const toastManager = sharedToastManager;

function toManagerOptions<Options extends ToastAddOptions | ToastUpdateOptions>(
  options: Options,
  previousData?: ToastData,
) {
  const { appearance, data, icon, size, tone, ...managerOptions } = options;
  const hasVisualOptions =
    appearance !== undefined ||
    icon !== undefined ||
    size !== undefined ||
    tone !== undefined;
  const shouldIncludeData =
    previousData !== undefined || data !== undefined || hasVisualOptions;

  const bui = {
    ...previousData?.bui,
    ...data?.bui,
    ...(appearance !== undefined ? { appearance } : {}),
    ...(icon !== undefined ? { icon } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(tone !== undefined ? { tone } : {}),
  };

  return {
    ...managerOptions,
    ...(shouldIncludeData
      ? {
          data: {
            ...previousData,
            ...data,
            ...(Object.keys(bui).length > 0 ? { bui } : {}),
          },
        }
      : {}),
  };
}

function toPromiseOptions<Value>(
  options: ToastPromiseOptions<Value>,
): BaseToastManagerPromiseOptions<Value, ToastData> {
  function resolve<Result>(
    option:
      | string
      | ToastUpdateOptions
      | ((result: Result) => string | ToastUpdateOptions),
  ) {
    if (typeof option === 'function') {
      return (result: Result) => {
        const resolved = option(result);
        return typeof resolved === 'string' ? resolved : toManagerOptions(resolved);
      };
    }

    return typeof option === 'string' ? option : toManagerOptions(option);
  }

  return {
    loading:
      typeof options.loading === 'string'
        ? options.loading
        : toManagerOptions(options.loading),
    success: resolve(options.success),
    error: resolve(options.error),
  };
}

export const toast: ToastManager = {
  add(options) {
    return toastManager.add(toManagerOptions(options));
  },
  close(id) {
    toastManager.close(id);
  },
  update(id, options) {
    toastManager.update(id, toManagerOptions(options));
  },
  promise(promise, options) {
    return toastManager.promise(promise, toPromiseOptions(options));
  },
};

export function useToast(): UseToastReturnValue {
  const manager = BaseToast.useToastManager<ToastData>();

  return React.useMemo(
    () => ({
      toasts: manager.toasts,
      add(options: ToastAddOptions) {
        return manager.add(toManagerOptions(options));
      },
      close(id?: string) {
        manager.close(id);
      },
      update(id: string, options: ToastUpdateOptions) {
        const previousData = manager.toasts.find((toast) => toast.id === id)?.data;
        manager.update(id, toManagerOptions(options, previousData));
      },
      promise<Value>(promise: Promise<Value>, options: ToastPromiseOptions<Value>) {
        return manager.promise(promise, toPromiseOptions(options));
      },
    }),
    [manager],
  );
}

export const createToastManager = BaseToast.createToastManager<ToastData>;
