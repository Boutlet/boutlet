import { useEffect, useState } from 'react';
import { cn } from 'tailwind-variants';

import type { PaywallReaderExampleFixture } from '~/common/fixtures/paywall-reader-examples';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { Button } from '~/components/ui/primitives/button';
import type { DraftBundlePaywall } from '~/lib/api/posts/types/post.types';
import { UiLocaleProvider } from '~/lib/i18n';
import type { PaywallSaleFields } from '~/lib/posts/paywall-sale-status';

import { PostHeadingBlock } from '../renderer/components/post-heading-block';
import { PostListBlock } from '../renderer/components/post-list-block';
import { PostParagraphBlock } from '../renderer/components/post-paragraph-block';
import { PaywallAccessHeader } from '../renderer/components/post-paywall-access';
import { PostPaywallRegion } from '../renderer/components/post-paywall-region';
import { type PaywallCardStage, PaywallPurchaseCard } from './paywall-purchase-card';

export type PaywallReaderExampleState =
  | PaywallCardStage
  | 'purchased'
  | 'author'
  | 'ended'
  | 'public';
export type PaywallReaderExampleSale = 'unlimited' | 'deadline' | 'free-after';
export type PaywallReaderExampleAction =
  | 'purchase'
  | 'pay'
  | 'confirmed'
  | 'back'
  | 'reset';

const copy = {
  en: {
    reset: 'Start again',
    purchased: 'Example purchase complete. The section is now unlocked.',
    author: 'Author view. Your own section is available without purchase.',
    public: 'This example section is now free to read.',
    recovery: 'Example only: try the purchase-status action to continue without paying.',
  },
  ko: {
    reset: '처음부터 보기',
    purchased: '예시 구매가 완료되어 유료 구간이 열렸어요.',
    author: '작성자 화면입니다. 자신의 유료 구간은 구매 없이 읽을 수 있어요.',
    public: '무료로 공개된 구간의 예시입니다.',
    recovery: '예시 화면입니다. 구매 상태 확인을 누르면 결제 없이 이어서 볼 수 있어요.',
  },
  ja: {
    reset: '最初から見る',
    purchased: '購入例が完了し、セクションが開きました。',
    author: '作成者の表示例です。自分のセクションは購入せずに読めます。',
    public: '無料公開されたセクションの表示例です。',
    recovery: '表示例です。購入状況の確認から、支払わずに続きを表示できます。',
  },
} as const;

/** This controller has no payment transport: actions only select a local view. */
export function nextPaywallReaderExampleState(
  state: PaywallReaderExampleState,
  action: PaywallReaderExampleAction,
): PaywallReaderExampleState {
  if (action === 'reset') return 'preview';
  if (action === 'back') return state === 'options' ? 'preview' : state;
  if (action === 'purchase') return state === 'preview' ? 'options' : state;
  if (action === 'pay') return state === 'options' ? 'signing' : state;
  if (action === 'confirmed') {
    if (state === 'signing') return 'settle';
    if (state === 'settle' || state === 'recovery') return 'purchased';
  }
  return state;
}

const ENDED_AT = '2020-01-01T00:00:00.000Z';
const FUTURE_END = '2100-01-01T00:00:00.000Z';

function exampleSale(
  state: PaywallReaderExampleState,
  sale: PaywallReaderExampleSale,
): PaywallSaleFields {
  if (state === 'public')
    return { saleEndsAt: ENDED_AT, freeUnlockEnabled: true, freeUnlockAt: ENDED_AT };
  if (state === 'ended') return { saleEndsAt: ENDED_AT };
  if (sale === 'unlimited') return {};
  return {
    saleEndsAt: FUTURE_END,
    freeUnlockEnabled: sale === 'free-after',
    freeUnlockAt: sale === 'free-after' ? FUTURE_END : null,
  };
}

/** Synthetic display metadata stays inside this demo. Nothing is read from an
 * account, and no receipt hash, wallet address, or transaction link is invented. */
function exampleAccess(
  fixture: PaywallReaderExampleFixture,
  state: 'author' | 'purchased' | 'public',
  optionId: string,
  sale: PaywallSaleFields,
): DraftBundlePaywall {
  const option =
    fixture.options.find((item) => item.id === optionId) ?? fixture.options[0];
  const date = '2026-11-07T00:00:00.000Z';
  const options = fixture.options.map((item) => ({
    ...item,
    paywallId: fixture.id,
    label: null,
    tokenAddress: null,
    payTo: '',
    settlementMethod: null,
    isActive: true,
    isDefault: item.isDefault ?? false,
  }));
  return {
    id: fixture.id,
    postId: 'local-paywall-reader-example',
    key: fixture.key,
    scope: 'BLOCK',
    title: fixture.title,
    description: fixture.description,
    preview: null,
    thumbnailFileId: null,
    structure: fixture.unlockedDocument,
    markdown: null,
    contentHash: null,
    limitedSaleEnabled: false,
    maxSupply: null,
    saleEndsAt: sale.saleEndsAt ?? null,
    reserveSeconds: null,
    freeUnlockEnabled: sale.freeUnlockEnabled ?? false,
    freeUnlockDelaySec: null,
    freeUnlockAt: sale.freeUnlockAt ?? null,
    status: 'ACTIVE',
    blockCount: fixture.unlockedDocument.blocks.length,
    purchaseCount: state === 'purchased' ? 1 : 0,
    lastPurchasedAt: state === 'purchased' ? date : null,
    createdAt: date,
    updatedAt: date,
    options,
    accesses:
      state === 'public'
        ? []
        : [
            {
              userId: 'local-example-only',
              grantType: state === 'author' ? 'AUTHOR' : 'PURCHASE',
              isActive: true,
              revokedAt: null,
              expiresAt: null,
              purchase:
                state === 'purchased' && option
                  ? {
                      optionId: option.id,
                      network: option.network,
                      caip: option.caip,
                      chainId: option.chainId,
                      tokenSymbol: option.tokenSymbol,
                      tokenAddress: null,
                      tokenDecimals: option.tokenDecimals,
                      priceDisplay: option.priceDisplay,
                      priceAtomic: option.priceAtomic,
                      payTo: '',
                      txHash: null,
                      createdAt: date,
                    }
                  : null,
            },
          ],
  };
}

/** Reuse only text/list renderers. Importing PostDocumentRenderer here would
 * also load the real locked-paywall payment controller into the docs demo. */
function ExampleBody({ document }: { document: PostDocumentV1 }) {
  return (
    <div className="space-y-3 text-sm" data-slot="paywall-example-unlocked-body">
      {document.blocks.map((block, index) => {
        if (block.type === 'heading')
          return (
            <PostHeadingBlock
              key={block.id}
              block={block}
              isFirstDocumentBlock={index === 0}
              visual
              measurement
              userPostsType="none"
            />
          );
        if (block.type === 'paragraph')
          return <PostParagraphBlock key={block.id} block={block} userPostsType="none" />;
        if (block.type === 'list')
          return <PostListBlock key={block.id} block={block} userPostsType="none" />;
        return null;
      })}
    </div>
  );
}

export type PaywallReaderExampleProps = {
  fixture: PaywallReaderExampleFixture;
  initialState?: PaywallReaderExampleState;
  presentation?: 'feed' | 'article';
  sale?: PaywallReaderExampleSale;
  className?: string;
};

/** Shared by BUI and public docs. The production purchase presentation is reused
 * with preview=true; every callback and completion timer is local and disposable. */
export function PaywallReaderExample({
  fixture,
  initialState = 'preview',
  presentation = 'article',
  sale = 'unlimited',
  className,
}: PaywallReaderExampleProps) {
  const [state, setState] = useState(initialState);
  const [optionId, setOptionId] = useState(
    () =>
      fixture.options.find((option) => option.isDefault)?.id ??
      fixture.options[0]?.id ??
      '',
  );
  const [completing, setCompleting] = useState(false);
  const text = copy[fixture.language];
  const stage: PaywallCardStage =
    state === 'ended' || state === 'public' || state === 'author' || state === 'purchased'
      ? 'preview'
      : state;
  const unlocked = state === 'purchased' || state === 'author' || state === 'public';
  const saleFields = exampleSale(state, sale);

  useEffect(() => {
    if (!completing || (state !== 'signing' && state !== 'settle')) return;
    const timer = setTimeout(() => {
      setState((current) => nextPaywallReaderExampleState(current, 'confirmed'));
      if (state === 'settle') setCompleting(false);
    }, 650);
    return () => clearTimeout(timer);
  }, [completing, state]);

  const reset = () => {
    setCompleting(false);
    setState('preview');
  };
  const access = unlocked
    ? exampleAccess(fixture, state, optionId, saleFields)
    : undefined;
  const body = <ExampleBody document={fixture.unlockedDocument} />;

  return (
    <UiLocaleProvider language={fixture.language}>
      <div
        className={cn('min-w-0', className)}
        lang={fixture.language}
        data-slot="paywall-reader-example"
        data-example-state={state}
        data-presentation={presentation}
      >
        <p role="note" className="mb-3 text-xs leading-5 text-muted-foreground">
          {fixture.sandboxNotice}
        </p>
        {access ? (
          <div className={presentation === 'article' ? 'px-5 d:px-10' : undefined}>
            <p role="status" className="mb-4 text-xs leading-5 text-brand-text">
              {state === 'author'
                ? text.author
                : state === 'public'
                  ? text.public
                  : text.purchased}
            </p>
            {presentation === 'article' ? (
              <PostPaywallRegion paywall={access}>{body}</PostPaywallRegion>
            ) : (
              <section>
                <PaywallAccessHeader paywall={access} />
                {body}
              </section>
            )}
          </div>
        ) : (
          <PaywallPurchaseCard
            title={fixture.title}
            description={fixture.description}
            thumbnailUrl={fixture.thumbnailUrl}
            structurePreview={fixture.structurePreview}
            options={fixture.options}
            optionId={optionId}
            sale={saleFields}
            saleEnded={state === 'ended'}
            stage={stage}
            onOptionChange={setOptionId}
            onPurchase={() =>
              setState((current) => nextPaywallReaderExampleState(current, 'purchase'))
            }
            onBack={() =>
              setState((current) => nextPaywallReaderExampleState(current, 'back'))
            }
            onPay={() => {
              setState((current) => nextPaywallReaderExampleState(current, 'pay'));
              setCompleting(true);
            }}
            onRetry={() =>
              setState((current) => nextPaywallReaderExampleState(current, 'confirmed'))
            }
            error={state === 'recovery' ? text.recovery : undefined}
            preview
          />
        )}
        <div className="mt-3 flex justify-end">
          <Button appearance="ghost" tone="neutral" size="sm" onClick={reset}>
            {text.reset}
          </Button>
        </div>
      </div>
    </UiLocaleProvider>
  );
}
