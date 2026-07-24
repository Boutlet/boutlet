import type { PostAccessMode } from '@prisma/client';
import { startTransition, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { RadioGroup } from '~/components/ui/radio-group';
import { cn } from '~/lib/utils';

import useComposeLoaderData from '../../../hooks/use-compose-loader-data';
import { useAccessModeStore } from '../../stores/use-access-mode-store';
import AccessModePremiumFields, {
  type AccessModePremiumFieldsHandle,
} from './components/access-mode-premium-fields';
import AccessModeRadioItem from './components/access-mode-radio-item';

interface Props {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export default function AccessModeDialog({ open, onOpenChange, className }: Props) {
  const { t, user, primaryAccount } = useComposeLoaderData();
  const store = useAccessModeStore();
  const [accessMode, setAccessMode] = useState<PostAccessMode>(() => store.accessMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const premiumFieldsRef = useRef<AccessModePremiumFieldsHandle>(null);

  // 지갑 주소 연결 바로가기
  const navigate = useNavigate();
  const handleLinkWalletAddress = () => {
    if (!user) return;
    navigate(`/@${user.handle}/accounts`);
  };

  // accessMode 초기화
  useEffect(() => {
    if (open) {
      setAccessMode(store.accessMode);
      return;
    }

    const timeout = setTimeout(() => {
      startTransition(() => {
        setAccessMode(store.accessMode);
        setIsSubmitting(false);
      });
    }, 150);

    return () => {
      clearTimeout(timeout);
    };
  }, [open, store.accessMode]);

  const disabled = !primaryAccount && accessMode === 'PREMIUM';

  const handleSave = async () => {
    if (disabled || isSubmitting) return;

    if (accessMode === 'FREE') {
      store.setAccessMode('FREE');
      store.setPrice(null);
      onOpenChange?.(false);
      return;
    }

    setIsSubmitting(true);
    try {
      const values = await premiumFieldsRef.current?.submit();
      if (!values) return;

      const price = Number(values.price.replaceAll(',', '').trim());
      if (!Number.isFinite(price) || price < 0.001) return;

      store.setAccessMode('PREMIUM');
      store.setPrice(price);
      store.setToken(values.token);
      store.setNetwork(values.network);
      onOpenChange?.(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn(
          'max-h-[calc(100dvh-2rem)] min-h-[calc(100dvh-2rem)] min-w-full overflow-y-auto px-0 pt-6! pb-4! t:max-h-[calc(100vh-3rem)]! t:min-h-190! t:min-w-110! t:pt-8! t:pb-4!',
          className,
        )}
      >
        <div className="w-full space-y-6.5 px-6">
          <div>
            <h2 className="text-lg font-medium">{t.accessMode.accessMode}</h2>
            <RadioGroup
              aria-labelledby="radio-group-plan"
              className="mt-2 grid grid-cols-1 gap-4"
              value={accessMode}
              onValueChange={(value) => setAccessMode(value as PostAccessMode)}
            >
              <AccessModeRadioItem
                value="FREE"
                label={t.accessMode.standard}
                description={t.accessMode.standardDescription}
                isChecked={accessMode === 'FREE'}
              />
              <AccessModeRadioItem
                value="PREMIUM"
                label={t.accessMode.premium}
                description={t.accessMode.premiumDescription}
                isChecked={accessMode === 'PREMIUM'}
              />
            </RadioGroup>
          </div>

          <div>
            <p className="text-[13px] text-muted-foreground">
              {t.accessMode.paymentDescription}
            </p>
          </div>

          {!primaryAccount && accessMode === 'PREMIUM' && (
            <div className="rounded-lg border border-warning-border bg-warning/40 p-4 text-warning-foreground dark:bg-warning/20">
              <p className="text-sm font-medium">{t.accessMode.noWallet}</p>
              <p className="text-[13px]">{t.accessMode.noWalletDescription}</p>
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="mt-2"
                onClick={handleLinkWalletAddress}
              >
                {t.accessMode.connectWallet}
              </Button>
            </div>
          )}

          {/* 프리미엄 콘텐츠 GIWA Sepolia 시범 운용 안내 */}
          {primaryAccount && accessMode === 'PREMIUM' && (
            <div className="rounded-lg border border-warning-border bg-warning/40 p-4 text-warning-foreground dark:bg-warning/20">
              <p className="text-sm font-medium">{t.accessMode.testPilot}</p>
              <p className="text-[13px]">{t.accessMode.testPilotDescription}</p>
            </div>
          )}

          {primaryAccount && accessMode === 'PREMIUM' && (
            <AccessModePremiumFields
              ref={premiumFieldsRef}
              defaultValues={{
                price: store.price != null ? String(store.price) : '',
                token: store.token,
                network: store.network,
              }}
            />
          )}
        </div>

        <div className="flex shrink-0 grow items-end justify-between px-6">
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="text-sm!"
            onClick={() => onOpenChange?.(false)}
          >
            {t.words.cancel}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="primary"
            className="text-sm!"
            disabled={disabled || isSubmitting}
            onClick={handleSave}
          >
            {t.words.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
