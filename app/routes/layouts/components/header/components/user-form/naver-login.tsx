import Naver from '~/components/svg/oauth/naver.svg?react';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, fetchJson, formatQuery } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function NaverLogin({ className }: Props) {
  const { t } = useRootLoaderData();
  const handleNaverLogin = () => {
    const query = formatQuery({
      finalRedirect: window.location.href,
    });
    fetchJson(`/auth/naver?${query}`)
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
        'h-11 w-full cursor-pointer bg-[#09aa5c]! text-base text-white',
        className,
      )}
      onClick={handleNaverLogin}
    >
      <Naver className="size-6" />
      {t.header.login.naverLogin}
    </Button>
  );
}
