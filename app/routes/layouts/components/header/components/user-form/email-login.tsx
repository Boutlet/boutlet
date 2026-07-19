import { Loader } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { MdOutlineMailOutline } from 'react-icons/md';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { authEmail } from '~/lib/api/auth/auth-email.api';
import { cn } from '~/lib/utils';

export default function EmailLogin() {
  const { t } = useRootLoaderData();
  const [lang] = useLanguage();
  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  const toast = useToast();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSending || !email.trim()) return;

    setIsSending(true);
    try {
      const response = await authEmail({
        email: email.trim(),
        finalRedirect: window.location.href,
        lang,
      });
      if (response.ok === false) {
        console.error(response.data?.error?.message ?? 'Unknown error');
        if (
          response.data?.error?.message ===
          'Please wait before requesting another login email'
        ) {
          toast.add({
            type: 'error',
            title: t.header.login.youCanOncePerMin,
          });
        } else {
          toast.add({
            type: 'error',
            title: t.header.login.emailSendFailed,
          });
        }

        return;
      }
      setSent(true);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-x-0 top-1/2 border-t border-border" />
        <p className="relative bg-popover px-3 text-center text-sm text-muted-foreground">
          {t.header.login.orContinueWithEmail}
        </p>
      </div>
      {sent ? (
        <div className="flex h-[104px] flex-col items-center justify-center gap-2 text-muted-foreground">
          <p className="text-base font-medium text-foreground">
            {t.header.login.checkYourEmail}
          </p>
          <p className="text-sm">{t.header.login.forASpecialLoginLink}</p>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          <Input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.header.login.enterYourEmail}
            disabled={isSending}
            className="h-11"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={isSending}
            className={cn('h-11 w-full cursor-pointer text-base text-foreground/90')}
          >
            {isSending ? (
              <Loader className="size-4.5 shrink-0 animate-spin" />
            ) : (
              <MdOutlineMailOutline className="size-4.5" />
            )}
            {t.header.login.emailMeLoginLink}
          </Button>
        </form>
      )}
    </div>
  );
}
