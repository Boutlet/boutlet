import { useEffect, useMemo, useRef, useState } from 'react';
// import { CgProfile } from 'react-icons/cg';
import { FiMoon, FiSun } from 'react-icons/fi';

import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
// import { Avatar } from '~/components/ui/avatar';
// import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { Theme, useTheme } from '~/hooks/use-theme';

import LoginForm from '../../header/components/user-form/login-form';
import UserFormDialog from '../../header/components/user-form/user-form-dialog';

export default function MobileProfile() {
  const { t } = useRootLoaderData();
  const [language, setLanguage] = useLanguage();
  const [theme, setTheme] = useTheme();
  const [currency, setCurrency] = useCurrency();

  const prevLanguage = useRef(language);
  useEffect(() => {
    if (prevLanguage.current !== language && window) {
      window.location.reload();
    }
    prevLanguage.current = language;
  }, [language]);

  // * 로그인/회원가입 모달
  const [userDialog, setUserDialog] = useState<'login' | null>(null);
  const dialogOpen = useMemo(() => Boolean(userDialog), [userDialog]);
  const handleDialogOpenChange = (status: 'login' | null | boolean) => {
    if (status === true) return;
    if (status === false) {
      setUserDialog(null);
    } else {
      setUserDialog(status);
    }
  };

  return (
    <div className="w-full">
      {/* <div className="flex items-center gap-2 px-5 pt-4 pb-8">
        <Avatar
          fallback={<CgProfile className="size-4 text-muted-foreground/90" />}
          className="size-8"
        />
        <div className="flex gap-2">
          <p className="text-lg leading-5 font-semibold">{visitor.name}</p>
          <Badge className="text-xs" variant="secondary">
            {t.header.guestMode}
          </Badge>
        </div>
      </div> */}
      <div className="flex justify-between px-5 pt-8 pb-2">
        <p>{t.words.theme}</p>
        <ToggleGroup
          value={[theme]}
          onValueChange={(value) => {
            if (!value[0]) return;
            setTheme(value[0] as Theme);
          }}
        >
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="light"
          >
            <FiSun className="size-3.5" />
          </ToggleGroupItem>
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="dark"
          >
            <FiMoon className="size-3.5" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex justify-between px-5 py-2">
        <p>{t.words.language}</p>
        <ToggleGroup
          value={[language]}
          onValueChange={(value) => {
            if (!value[0]) return;
            setLanguage(value[0]);
          }}
        >
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="en"
          >
            English
          </ToggleGroupItem>
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="ko"
          >
            한국어
          </ToggleGroupItem>
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="ja"
          >
            日本語
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex justify-between px-5 py-2">
        <p>{t.words.currency}</p>
        <ToggleGroup
          value={[currency]}
          onValueChange={(value) => {
            if (!value[0]) return;
            setCurrency(value[0]);
          }}
        >
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="USD"
          >
            USD
          </ToggleGroupItem>
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="KRW"
          >
            KRW
          </ToggleGroupItem>
          <ToggleGroupItem
            className="data-pressed:[&_svg]:text-foreground!"
            size="sm"
            value="JPY"
          >
            JPY
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="w-full px-5 pt-4 pb-8">
        <div className="grid grid-cols-1 gap-2 pb-2">
          <Button variant="primary" onClick={() => handleDialogOpenChange('login')}>
            {t.header.login.login}
          </Button>
        </div>
      </div>

      {/* 로그인/회원가입 다이얼로그 */}
      <UserFormDialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        {userDialog === 'login' && <LoginForm />}
      </UserFormDialog>
    </div>
  );
}
