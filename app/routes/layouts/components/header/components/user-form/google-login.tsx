import GoogleColor from '~/components/svg/oauth/google-color.svg?react';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, fetchJson, formatQuery } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function GoogleLogin({ className }: Props) {
  const { t } = useRootLoaderData();
  const handleGoogleLogin = () => {
    const query = formatQuery({
      finalRedirect: window.location.href,
    });
    fetchJson(`/auth/google?${query}`)
      .then((response) => {
        if (response.redirect) {
          window.location.href = response.redirect;
        }
      })
      .catch((error) => {
        console.error(error);
      });
  };

  return (
    <Button
      variant="pure"
      className={cn(
        'h-11 w-full cursor-pointer border border-foreground/70 bg-transparent text-base text-foreground',
        className,
      )}
      onClick={handleGoogleLogin}
    >
      <GoogleColor className="size-6" />
      {t.header.login.googleLogin}
    </Button>
  );
}
