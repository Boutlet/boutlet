/* eslint-disable react-hooks/rules-of-hooks */
// PaywallBlock.tsx
import { defaultProps } from '@blocknote/core';
import { createReactBlockSpec, ToggleWrapper } from '@blocknote/react';

import { Network } from '~/common/network';
import Usdc from '~/components/svg/assets/usdc.svg?react';
import { Input, NumberInput } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import NetworkIcon from '~/components/ui/network-icon';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Separator } from '~/components/ui/separator';
import useRootLoaderData from '~/hooks/use-root-loader-data';

type PayableToken = 'USDC' | 'USDT';

const payableItems: { label: string; value: PayableToken }[] = [
  { label: 'USDC', value: 'USDC' },
] as const;

const networkItems: { label: string; value: Network }[] = [
  { label: 'base', value: Network.BASE },
] as const;

export const PaywallBlockSpec = createReactBlockSpec(
  {
    type: 'paywall',
    propSchema: {
      ...defaultProps,
      // 유료 옵션들
      price: { default: '1' },
      token: { default: 'USDC', values: ['USDC'] as PayableToken[] },
      network: { default: Network.BASE, values: [Network.BASE] as string[] },
      payTo: { default: '' },
      title: { default: '' },
      contentDescription: { default: '' },
    },
    // inline content (선택)
    content: 'none',
  },
  {
    render: (props) => {
      const { t } = useRootLoaderData();
      const { block, editor } = props;
      const price = String(block.props.price ?? '1');
      const token = String(block.props.token ?? 'USDC') as PayableToken;
      const network = String(block.props.network ?? Network.BASE);
      const payTo = String(block.props.payTo ?? '');
      const title = String(block.props.title ?? '');
      const contentDescription = String(block.props.contentDescription ?? '');
      const setProps = (
        next: Partial<{
          price: string;
          token: PayableToken;
          network: Network;
          payTo: string;
          title: string;
          contentDescription: string;
        }>,
      ) => {
        // updateBlock으로 props 갱신
        editor.updateBlock(block, {
          props: {
            ...block.props,
            ...next,
          },
        });
      };

      return (
        <ToggleWrapper block={block} editor={editor}>
          <div className="w-full rounded-xl border border-(--bn-colors-border) bg-(--bn-colors-accent-background) p-3">
            {/* 헤더(설정 UI) */}
            <div className="flex items-center gap-3">
              {/* price */}
              <div className="flex items-center gap-2">
                <Label htmlFor="price" className="min-w-14 shrink-0">
                  {t.words.price}
                </Label>
                <NumberInput
                  id="price"
                  value={price}
                  decimalScale={3}
                  onChange={(e) => setProps({ price: e.target.value })}
                  inputMode="decimal"
                  className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)"
                />
              </div>

              {/* token */}
              <div className="flex items-center gap-2">
                <Label htmlFor="token" className="shrink-0">
                  {t.words.token}
                </Label>
                <Select
                  id="token"
                  items={payableItems}
                  defaultValue={token}
                  value={token}
                  onValueChange={(value: PayableToken) => setProps({ token: value })}
                >
                  <SelectTrigger className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)">
                    <Usdc className="size-5 rounded-full" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {payableItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        <Usdc className="size-5 rounded-full" />
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* network */}
              <div className="flex items-center gap-2">
                <Label htmlFor="network" className="shrink-0">
                  {t.words.network}
                </Label>
                <Select
                  id="network"
                  items={networkItems}
                  defaultValue={network}
                  value={network}
                  onValueChange={(value: Network) => setProps({ network: value })}
                >
                  <SelectTrigger className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)">
                    <NetworkIcon network={network} className="size-5" />
                    {t.networks[network]}
                  </SelectTrigger>
                  <SelectContent>
                    {networkItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        <NetworkIcon network={Network.BASE} className="size-5" />
                        {t.networks[item.label]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* payTo */}
            <div className="mt-3 flex items-center gap-2">
              <Label htmlFor="payTo" className="min-w-14 shrink-0">
                {t.words.payTo}
              </Label>
              <Input
                id="payTo"
                value={payTo}
                onChange={(e) => setProps({ payTo: e.target.value })}
                inputMode="text"
                placeholder={t.sideBar.feed.paywall.payToPlaceholder}
                className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)"
              />
            </div>

            <Separator className="my-3" />

            {/* title */}
            <div className="mt-3 flex items-center gap-2">
              <Label htmlFor="title" className="min-w-14 shrink-0">
                {t.sideBar.feed.paywall.paywallTitle}
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setProps({ title: e.target.value })}
                inputMode="text"
                placeholder={t.sideBar.feed.paywall.paywallTitlePlaceholder}
                className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)"
              />
            </div>

            {/* contentDescription */}
            <div className="mt-3 flex items-center gap-2">
              <Label htmlFor="contentDescription" className="min-w-14 shrink-0">
                {t.sideBar.feed.paywall.contentDescription}
              </Label>
              <Input
                id="contentDescription"
                value={contentDescription}
                onChange={(e) => setProps({ contentDescription: e.target.value })}
                inputMode="text"
                placeholder={t.sideBar.feed.paywall.contentDescriptionPlaceholder}
                className="border-(--bn-colors-border) bg-(--bn-colors-background) text-(--bn-colors-input-text)"
              />
            </div>

            <div className="mt-4 mb-0.5">
              <i className="text-[14px]! text-muted-foreground">
                {t.sideBar.feed.paywall.paywallDescription}
              </i>
            </div>
          </div>
        </ToggleWrapper>
      );
    },
  },
);
