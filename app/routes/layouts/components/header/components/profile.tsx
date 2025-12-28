import { useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FiMoon, FiSun } from 'react-icons/fi';
import { MdOutlineChevronLeft, MdOutlineChevronRight } from 'react-icons/md';

import { Currency } from '~/common/config';
import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import LoadingCheck from '~/components/motion/icons/loading-check';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckMotionItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useCurrency } from '~/hooks/use-currency';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { Theme, useTheme } from '~/hooks/use-theme';

import LoginForm from './user-form/login-form';
import UserFormDialog from './user-form/user-form-dialog';

type ProfileStep = 'main' | 'language' | 'currency';

export default function Profile() {
  const { t, user } = useRootLoaderData();
  const [language, setLanguage] = useLanguage();
  const [theme, setTheme] = useTheme();
  const [currency, setCurrency] = useCurrency();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<ProfileStep>('main');
  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      setStep('main');
    }
  };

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
    if (open) setOpen(false);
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
    if (isOpen && open) {
      setOpen(false);
    }
  };

  return (
    <>
      <DropdownMenu open={open} onOpenChange={handleOpenChange}>
        <DropdownMenuTrigger
          delay={100}
          openOnHover
          render={(props) => (
            <Avatar
              fallback={<CgProfile className="text-muted-foreground/90" />}
              className="size-8"
              {...props}
            />
          )}
        />
        <DropdownMenuContent sideOffset={8} className="mr-4 min-w-72 p-4 outline-none">
          {step === 'main' && (
            <>
              {user && (
                <DropdownMenuGroup>
                  <DropdownMenuItem className="flex items-center justify-between gap-4 pb-3 focus:bg-transparent">
                    <div className="flex items-center gap-3.5">
                      <Avatar
                        fallback={
                          <CgProfile className="size-4 text-muted-foreground/90" />
                        }
                        className="size-8"
                      />
                      <div className="flex gap-2">
                        <p className="text-lg leading-5 font-semibold">{user.name}</p>
                      </div>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              )}
              {!user && (
                <DropdownMenuGroup className="grid grid-cols-1 gap-2 pb-2">
                  <Button
                    variant="primary"
                    onClick={() => handleDialogOpenChange('login')}
                  >
                    {t.header.login.login}
                  </Button>
                </DropdownMenuGroup>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  closeOnClick={false}
                  className="flex min-h-10 items-center justify-between pl-4 focus:bg-transparent"
                >
                  {t.words.theme}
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
                </DropdownMenuItem>
                <DropdownMenuItem
                  closeOnClick={false}
                  className="flex min-h-10 items-center justify-between pl-4"
                  onClick={() => setStep('language')}
                >
                  {t.words.language}
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">
                      {language === 'en'
                        ? 'English'
                        : language === 'ko'
                          ? '한국어'
                          : '日本語'}
                    </span>
                    <MdOutlineChevronRight size={2} className="text-muted-foreground" />
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem
                  closeOnClick={false}
                  className="flex min-h-10 items-center justify-between pl-4"
                  onClick={() => setStep('currency')}
                >
                  {t.words.currency}
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{currency}</span>
                    <MdOutlineChevronRight size={2} className="text-muted-foreground" />
                  </div>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
          {step !== 'main' && (
            <DropdownMenuItem
              closeOnClick={false}
              className="mb-2 flex min-h-10 items-center text-sm"
              onClick={() => {
                setStep('main');
              }}
            >
              <MdOutlineChevronLeft />
              <span>{t.words.back}</span>
            </DropdownMenuItem>
          )}
          {step === 'language' && (
            <DropdownMenuGroup>
              <DropdownMenuCheckMotionItem
                onClick={() => setLanguage('en')}
                checked={language === 'en'}
                className="min-h-10"
              >
                <span>English</span>
              </DropdownMenuCheckMotionItem>
              <DropdownMenuCheckMotionItem
                onClick={() => setLanguage('ko')}
                checked={language === 'ko'}
                className="min-h-10"
              >
                <span>한국어</span>
              </DropdownMenuCheckMotionItem>
              <DropdownMenuCheckMotionItem
                onClick={() => setLanguage('ja')}
                checked={language === 'ja'}
                className="min-h-10"
              >
                <span>日本語</span>
              </DropdownMenuCheckMotionItem>
            </DropdownMenuGroup>
          )}
          {step === 'currency' && (
            <DropdownMenuGroup>
              <DropdownMenuCheckMotionItem
                className="min-h-10"
                onClick={() => setCurrency(Currency.USD)}
                checked={currency === Currency.USD}
              >
                <span>USD</span>
              </DropdownMenuCheckMotionItem>
              <DropdownMenuCheckMotionItem
                className="min-h-10"
                onClick={() => setCurrency(Currency.KRW)}
                checked={currency === Currency.KRW}
              >
                <span>KRW</span>
              </DropdownMenuCheckMotionItem>
              <DropdownMenuCheckMotionItem
                className="min-h-10"
                onClick={() => setCurrency(Currency.JPY)}
                checked={currency === Currency.JPY}
              >
                <span>JPY</span>
              </DropdownMenuCheckMotionItem>
            </DropdownMenuGroup>
          )}

          {user && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  className="min-h-10 pl-4"
                  onClick={() => handleDialogOpenChange('login')}
                >
                  {t.header.session.anotherAccount}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-10 pl-4"
                  onClick={() => setLogoutDialogOpen(true)}
                >
                  {t.header.session.logout}
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 로그인/회원가입 다이얼로그 */}
      <UserFormDialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        {userDialog === 'login' && <LoginForm />}
      </UserFormDialog>

      {/* 로그아웃 다이얼로그 */}
      <LogoutDialog open={logoutDialogOpen} onOpenChange={handleLogoutDialogOpenChange} />
    </>
  );
}

interface LogoutProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function LogoutDialog({ open, onOpenChange }: LogoutProps) {
  const { t } = useRootLoaderData();
  // * 로그아웃
  const { fetcher, isLoading } = useEasyFetcher();
  const handleLogout = () => {
    fetcher.submit(
      {},
      {
        method: 'post',
        action: '/api/user/logout',
      },
    );
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.header.session.logout}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.header.session.confirmLogout}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" disabled={isLoading} {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleLogout}
            disabled={isLoading}
          >
            {isLoading && (
              <LoadingCheck checked={false} isLoading={isLoading} className="pr-4" />
            )}
            {t.header.session.logout}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
