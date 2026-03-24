/* eslint-disable react-hooks/rules-of-hooks */
import { defaultProps } from '@blocknote/core';
import { createReactBlockSpec, ToggleWrapper } from '@blocknote/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { PayableToken } from '~/common/config';
import { Network } from '~/common/network';
import SettingsAdjust from '~/components/svg/settings-adjust.svg?react';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import PaywallOptionsDialog from './paywall-options-dialog';

function createStablePaywallKey() {
  return `pw_${crypto.randomUUID().replace(/-/g, '')}`;
}

export type PaywallOptionItem = {
  id: string;
  optionLabel: string;
  network: Network;
  token: PayableToken;
  price: string;
  payTo: string;
  settlementMethod: string;
  isDefault: 'true' | 'false';
};

export type PaywallBlockProps = {
  key: string;
  title: string;
  description: string;
  optionsJson: string;
};

function createOptionId() {
  return `pwo_${crypto.randomUUID().replace(/-/g, '')}`;
}

function createDefaultOption(): PaywallOptionItem {
  return {
    id: createOptionId(),
    optionLabel: '',
    network: Network.BASE,
    token: PayableToken.USDC,
    price: '',
    payTo: '',
    settlementMethod: 'x402',
    isDefault: 'true',
  };
}

function toStringValue(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function parseOptionsJson(value: unknown): PaywallOptionItem[] {
  const raw = toStringValue(value, '');

  if (!raw) {
    return [createDefaultOption()];
  }

  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createDefaultOption()];
    }

    return parsed.map((item) => ({
      id: typeof item?.id === 'string' ? item.id : createOptionId(),
      optionLabel: typeof item?.optionLabel === 'string' ? item.optionLabel : '',
      network:
        typeof item?.network === 'string' ? (item.network as Network) : Network.BASE,
      token:
        typeof item?.token === 'string'
          ? (item.token as PayableToken)
          : PayableToken.USDC,
      price: typeof item?.price === 'string' ? item.price : '1',
      payTo: typeof item?.payTo === 'string' ? item.payTo : '',
      settlementMethod:
        typeof item?.settlementMethod === 'string' ? item.settlementMethod : 'x402',
      isDefault: item?.isDefault === 'false' ? 'false' : 'true',
    }));
  } catch {
    return [createDefaultOption()];
  }
}

function stringifyOptions(options: PaywallOptionItem[]) {
  return JSON.stringify(options);
}

export const PaywallBlockSpec = createReactBlockSpec(
  {
    type: 'paywall',
    propSchema: {
      ...defaultProps,
      key: {
        default: createStablePaywallKey(),
      },
      title: {
        default: '',
      },
      description: {
        default: '',
      },
      optionsJson: {
        default: stringifyOptions([createDefaultOption()]),
      },
    },
    content: 'none',
  },
  {
    render: ({ block, editor }) => {
      const { t } = useRootLoaderData();
      const [optionsDialogOpen, setOptionsDialogOpen] = useState(false);

      const title = toStringValue(block.props.title);
      const description = toStringValue(block.props.description);
      const options = useMemo(
        () => parseOptionsJson(block.props.optionsJson),
        [block.props.optionsJson],
      );

      const handleSaveOptions = (nextOptions: PaywallOptionItem[]) => {
        editor.updateBlock(block, {
          props: {
            ...block.props,
            optionsJson: stringifyOptions(nextOptions),
          },
        });
      };

      const defaultOption =
        options.find((option) => option.isDefault === 'true') ?? options[0];

      const invalidOptions = options.some(
        (option) =>
          option.price === '' || option.payTo === '' || !option.network || !option.token,
      );

      const isInitialOpenedOptionsDialog = useRef(false);
      useLayoutEffect(() => {
        if (
          !isInitialOpenedOptionsDialog.current &&
          (options.length === 0 || invalidOptions)
        ) {
          setOptionsDialogOpen(true);
          isInitialOpenedOptionsDialog.current = true;
        }
      }, [options, invalidOptions]);

      return (
        <ToggleWrapper block={block} editor={editor}>
          <div className="w-full rounded-xl border border-(--bn-colors-border) bg-(--bn-colors-paywall-background) p-3">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col items-start justify-between gap-3 md:flex-row">
                <div className="min-w-0">
                  {invalidOptions ? (
                    <div className="text-[15px] text-warning">
                      ⚠️ 결제 옵션이 아직 설정되지 않았습니다.
                    </div>
                  ) : (
                    <div className="text-[15px] font-semibold text-[--bn-colors-text]">
                      <span>{defaultOption.price}</span>
                      <span className="ml-1">{defaultOption.token}</span>
                      {options.length > 1 && (
                        <span className="ml-2 text-xs font-medium text-muted-foreground!">
                          ({options.length}개의 결제 옵션)
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {invalidOptions
                      ? '"결제 옵션 설정" 버튼을 눌러 결제 옵션을 설정하세요.'
                      : t.sideBar.feed.paywall.paywallDescription}
                  </div>
                </div>

                <Button
                  type="button"
                  size="md"
                  variant="pure"
                  className="border-(--bn-colors-border) bg-(--bn-colors-primary-background)! text-(--bn-colors-primary-text)! hover:bg-(--bn-colors-primary-background-hover)! focus-visible:ring-(--bn-colors-primary-background)! data-[state=open]:bg-(--bn-colors-primary-background-hover)!"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOptionsDialogOpen(true);
                  }}
                >
                  <SettingsAdjust className="size-4" />
                  {t.sideBar.feed.paywall.paymentOptions}
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <Label htmlFor={`${block.id}-title`} className="min-w-16 shrink-0">
                    {t.sideBar.feed.paywall.paywallTitle}
                  </Label>
                  <Input
                    id={`${block.id}-title`}
                    value={title}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: {
                          ...block.props,
                          title: e.target.value,
                        },
                      })
                    }
                    placeholder={t.sideBar.feed.paywall.paywallTitlePlaceholder}
                    className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <Label
                    htmlFor={`${block.id}-description`}
                    className="min-w-16 shrink-0"
                  >
                    {t.sideBar.feed.paywall.contentDescription}
                  </Label>
                  <Input
                    id={`${block.id}-description`}
                    value={description}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: {
                          ...block.props,
                          description: e.target.value,
                        },
                      })
                    }
                    placeholder={t.sideBar.feed.paywall.contentDescriptionPlaceholder}
                    className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)"
                  />
                </div>
              </div>

              {/* <div className="rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-background) px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <div className="inline-flex items-center gap-1.5 font-medium">
                    <NetworkIcon
                      network={defaultOption?.network ?? Network.BASE}
                      className="size-4"
                    />
                    <span>{defaultLabel}</span>
                  </div>

                  <div className="text-muted-foreground">
                    {defaultOption?.price || '1'}{' '}
                    {defaultOption?.token || PayableToken.USDC}
                  </div>

                  <div className="text-xs text-muted-foreground">{optionsSummary}</div>
                </div>

                {defaultOption?.payTo ? (
                  <div className="mt-1.5 truncate text-xs text-muted-foreground">
                    default payTo: {defaultOption.payTo}
                  </div>
                ) : (
                  <div className="mt-1.5 text-xs text-muted-foreground">
                    default payTo not set
                  </div>
                )}
              </div> */}
            </div>
          </div>

          <PaywallOptionsDialog
            open={optionsDialogOpen}
            onOpenChange={setOptionsDialogOpen}
            value={options}
            onSave={handleSaveOptions}
          />
        </ToggleWrapper>
      );
    },
  },
);
