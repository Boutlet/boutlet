import { useEffect, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FiMoon, FiSun } from 'react-icons/fi';
import { MdOutlineChevronLeft, MdOutlineChevronRight } from 'react-icons/md';
import { Link, useNavigate } from 'react-router';

import { Currency } from '~/common/config';
import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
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
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { Theme, useTheme } from '~/hooks/use-theme';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import EditProfileDialog from './user-form/edit-profile-dialog';
import LoginForm from './user-form/login-form';
import LogoutDialog from './user-form/logout-dialog';
import UserFormDialog from './user-form/user-form-dialog';

type ProfileStep = 'main' | 'language' | 'currency';

export default function Profile() {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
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

  // * 로그인/회원가입 다이얼로그
  const sideBarStore = useSideBarStore();
  const handleDialogOpenChange = (isOpen: boolean) => {
    if (open) setOpen(false);
    sideBarStore.setLoginOpen(isOpen);
  };

  // * 마이페이지
  const navigate = useNavigate();
  const handleMyPage = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}`);
  };
  const handleMyAccounts = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}/accounts`);
  };
  const handleMyPurchases = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}/purchases`);
  };
  const handleMyCurations = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}/curations`);
  };

  // * 프로필 수정 다이얼로그
  const [editProfileDialogOpen, setEditProfileDialogOpen] = useState(false);
  const handleEditProfileDialogOpenChange = (isOpen: boolean) => {
    setEditProfileDialogOpen(isOpen);
    if (isOpen && open) {
      setOpen(false);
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

  const avatarRenderCache = user?.currentAvatar?.renderCache;

  return (
    <>
      <DropdownMenu open={open} onOpenChange={handleOpenChange}>
        <DropdownMenuTrigger
          delay={100}
          openOnHover
          render={(props) => (
            <Avatar
              {...props}
              src={
                avatarRenderCache?.derivatives?.sm?.url ||
                avatarRenderCache?.original?.url
              }
              fallback={
                avatarRenderCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                ) : user ? (
                  <DefaultProfileAvatar handle={user.handle} />
                ) : (
                  <CgProfile className="text-muted-foreground/90" />
                )
              }
              className="size-8 rounded-xl"
            />
          )}
        />
        <DropdownMenuContent sideOffset={8} className="mr-4 min-w-72 p-4 outline-none">
          {step === 'main' && (
            <>
              {user && (
                <DropdownMenuGroup>
                  <DropdownMenuItem className="flex flex-col items-start justify-between gap-4 focus:bg-transparent">
                    <div className="flex items-center gap-3.5">
                      <Avatar
                        src={
                          avatarRenderCache?.derivatives?.md?.url ||
                          avatarRenderCache?.original?.url
                        }
                        fallback={
                          avatarRenderCache?.original?.blurhash ? (
                            <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                          ) : (
                            <DefaultProfileAvatar handle={user.handle} />
                          )
                        }
                        className="size-12 rounded-2xl"
                      />
                      <div>
                        <p className="text-base font-semibold">{user.displayName}</p>
                        {user.handle && (
                          <p className="text-sm font-medium text-muted-foreground">
                            @{user.handle}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-medium text-muted-foreground">
                      {user.email}
                    </p>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-10 pl-2" onClick={handleMyPage}>
                    {t.profile.myPosts}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-10 pl-2"
                    onClick={() => setEditProfileDialogOpen(true)}
                  >
                    {t.profile.editProfileShort}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-10 pl-2" onClick={handleMyAccounts}>
                    {t.profile.walletAddressManagement}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-10 pl-2" onClick={handleMyPurchases}>
                    {t.profile.purchases}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-10 pl-2" onClick={handleMyCurations}>
                    {t.profile.curations}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              )}
              {!user && (
                <DropdownMenuGroup className="grid grid-cols-1 gap-2 pb-2">
                  <Button variant="primary" onClick={() => handleDialogOpenChange(true)}>
                    {t.header.login.login}
                  </Button>
                </DropdownMenuGroup>
              )}
              <DropdownMenuSeparator className="my-2" />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  closeOnClick={false}
                  className="flex min-h-10 items-center justify-between pl-2 focus:bg-transparent"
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
                  className="flex min-h-10 items-center justify-between pl-2"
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
                  className="flex min-h-10 items-center justify-between pl-2"
                  onClick={() => setStep('currency')}
                >
                  {t.words.currency}
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{currency}</span>
                    <MdOutlineChevronRight size={2} className="text-muted-foreground" />
                  </div>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              {user && (
                <>
                  <DropdownMenuSeparator className="my-2" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      className="min-h-10 pl-2"
                      onClick={() => handleDialogOpenChange(true)}
                    >
                      {t.header.session.anotherAccount}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="min-h-10 pl-2"
                      onClick={() => setLogoutDialogOpen(true)}
                    >
                      {t.header.session.logout}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </>
              )}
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
              <Link to="/en">
                <DropdownMenuCheckMotionItem
                  checked={language === 'en'}
                  aria-label="English"
                  className="min-h-10"
                >
                  <span>English</span>
                </DropdownMenuCheckMotionItem>
              </Link>
              <Link to="/ja">
                <DropdownMenuCheckMotionItem
                  checked={language === 'ja'}
                  aria-label="日本語"
                  className="min-h-10"
                >
                  <span>日本語</span>
                </DropdownMenuCheckMotionItem>
              </Link>
              <Link to="/ko">
                <DropdownMenuCheckMotionItem
                  checked={language === 'ko'}
                  aria-label="한국어"
                  className="min-h-10"
                >
                  <span>한국어</span>
                </DropdownMenuCheckMotionItem>
              </Link>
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
                onClick={() => setCurrency(Currency.JPY)}
                checked={currency === Currency.JPY}
              >
                <span>JPY</span>
              </DropdownMenuCheckMotionItem>
              <DropdownMenuCheckMotionItem
                className="min-h-10"
                onClick={() => setCurrency(Currency.KRW)}
                checked={currency === Currency.KRW}
              >
                <span>KRW</span>
              </DropdownMenuCheckMotionItem>
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 로그인/회원가입 다이얼로그 */}
      <UserFormDialog
        open={sideBarStore.loginOpen}
        onOpenChange={sideBarStore.setLoginOpen}
      >
        <LoginForm />
      </UserFormDialog>

      {/* 프로필 수정 다이얼로그 */}
      <EditProfileDialog
        open={editProfileDialogOpen}
        onOpenChange={handleEditProfileDialogOpenChange}
      />

      {/* 로그아웃 다이얼로그 */}
      <LogoutDialog open={logoutDialogOpen} onOpenChange={handleLogoutDialogOpenChange} />
    </>
  );
}
