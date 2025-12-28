/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FiMoon, FiSun } from 'react-icons/fi';

import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Separator } from '~/components/ui/separator';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { Theme, useTheme } from '~/hooks/use-theme';

import LoginForm from '../../header/components/user-form/login-form';
import LogoutDialog from '../../header/components/user-form/logout-dialog';
import UserFormDialog from '../../header/components/user-form/user-form-dialog';

export default function MobileProfile() {
  const { t, user } = useRootLoaderData();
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

  // * 로그아웃
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const handleLogoutDialogOpenChange = (isOpen: boolean) => {
    setLogoutDialogOpen(isOpen);
  };

  return (
    <div className="w-full pt-8">
      {user && (
        <div className="flex items-center gap-2 px-5">
          <Avatar
            fallback={<CgProfile className="size-4 text-muted-foreground/90" />}
            className="size-8"
          />
          <div className="flex gap-2">
            <p className="text-lg leading-5 font-semibold">{user.name}</p>
          </div>
        </div>
      )}
      {!user && (
        <div className="w-full px-5">
          <div className="grid grid-cols-1 gap-2 pb-2">
            <Button variant="primary" onClick={() => handleDialogOpenChange('login')}>
              {t.header.login.login}
            </Button>
          </div>
        </div>
      )}
      <Separator className="mt-8" />
      <div className="mt-8 flex h-12 items-center justify-between px-5">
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
      <div className="flex h-12 items-center justify-between px-5 py-2">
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
      <div className="flex h-12 items-center justify-between px-5 py-2">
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

      {user && (
        <>
          <Separator className="mt-8" />
          <div
            className="mt-8 flex h-12 items-center px-5"
            onClick={() => handleDialogOpenChange('login')}
          >
            {t.header.session.anotherAccount}
          </div>
          <div
            className="flex h-12 items-center px-5"
            onClick={() => setLogoutDialogOpen(true)}
          >
            {t.header.session.logout}
          </div>
        </>
      )}

      {/* 로그인/회원가입 다이얼로그 */}
      <UserFormDialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        {userDialog === 'login' && <LoginForm />}
      </UserFormDialog>

      {/* 로그아웃 다이얼로그 */}
      <LogoutDialog open={logoutDialogOpen} onOpenChange={handleLogoutDialogOpenChange} />
    </div>
  );
}
