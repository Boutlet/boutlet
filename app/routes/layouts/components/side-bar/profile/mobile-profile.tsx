/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useRef, useState } from 'react';
import { FiMoon, FiSun } from 'react-icons/fi';
import { MdOutlineChevronRight } from 'react-icons/md';
import { useNavigate } from 'react-router';

import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Separator } from '~/components/ui/separator';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { Theme, useTheme } from '~/hooks/use-theme';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import EditProfileDialog from '../../header/components/user-form/edit-profile-dialog';
import LoginForm from '../../header/components/user-form/login-form';
import LogoutDialog from '../../header/components/user-form/logout-dialog';
import UserFormDialog from '../../header/components/user-form/user-form-dialog';
import BookmarkSheet from '../../me/bookmark/bookmark-sheet';

export default function MobileProfile() {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();
  const [theme, setTheme] = useTheme();
  const [currency, setCurrency] = useCurrency();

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
    sideBarStore.setLoginOpen(isOpen);
  };

  // * 마이페이지
  const navigate = useNavigate();
  const handleMyPage = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}`);
    sideBarStore.handleTabChange(null);
  };
  const handleMyAccounts = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}/accounts`);
    sideBarStore.handleTabChange(null);
  };
  const handleMyPurchases = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}/purchases`);
    sideBarStore.handleTabChange(null);
  };
  const handleMyCurations = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    navigate(`/@${user.handle}/curations`);
    sideBarStore.handleTabChange(null);
  };
  const handleBookmark = () => {
    navigate('/bookmarks');
    sideBarStore.handleTabChange(null);
  };

  // * 프로필 수정 다이얼로그
  const [editProfileDialogOpen, setEditProfileDialogOpen] = useState(false);
  const handleEditProfileDialogOpenChange = (isOpen: boolean) => {
    setEditProfileDialogOpen(isOpen);
  };

  // * 포스트 작성
  const { setLoginOpen: setLoginOpenMenu } = useSideMenuStore();
  const handleWritePost = () => {
    if (!user) {
      sideBarStore.setLoginOpen(true);
      setLoginOpenMenu(true);
      return;
    }
    navigate('/compose');
    sideBarStore.handleTabChange(null);
  };

  // * 로그아웃
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const handleLogoutDialogOpenChange = (isOpen: boolean) => {
    setLogoutDialogOpen(isOpen);
  };

  const avatarRenderCache = user?.currentAvatar?.renderCache;

  return (
    <div className="h-[calc(100dvh-48px)] w-full overflow-y-auto pt-8 pb-6">
      {user && (
        <>
          <div className="flex items-center gap-2 px-5">
            <div className="flex items-center gap-3.5">
              <Avatar
                src={
                  avatarRenderCache?.derivatives?.lg?.url ||
                  avatarRenderCache?.original?.url
                }
                fallback={
                  avatarRenderCache?.original?.blurhash ? (
                    <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                  ) : (
                    <DefaultProfileAvatar handle={user.handle} />
                  )
                }
                className="size-14 rounded-2xl"
              />
              <div>
                <p className="text-lg font-semibold">{user.displayName}</p>
                {user.handle && (
                  <p className="text-base font-medium text-muted-foreground">
                    @{user.handle}
                  </p>
                )}
              </div>
            </div>
          </div>
          <p className="mt-4 px-5 text-sm font-medium text-muted-foreground">
            {user.email}
          </p>

          <div
            className="mt-4 flex h-12 items-center justify-between px-5"
            onClick={handleMyPage}
          >
            {t.profile.myPosts}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={handleBookmark}
          >
            {t.sideBar.tools.bookmarks}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={handleWritePost}
          >
            {t.sideBar.tools.writePost}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={() => setEditProfileDialogOpen(true)}
          >
            {t.profile.editProfileShort}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={handleMyAccounts}
          >
            {t.profile.walletAddressManagement}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={handleMyPurchases}
          >
            {t.profile.purchases}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={handleMyCurations}
          >
            {t.profile.curations}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
        </>
      )}
      {!user && (
        <div className="w-full px-5">
          <div className="grid grid-cols-1 gap-2 pb-2">
            <Button variant="primary" onClick={() => handleDialogOpenChange(true)}>
              {t.header.login.login}
            </Button>
          </div>
        </div>
      )}
      <Separator className="mt-6" />
      <div className="mt-6 flex h-12 items-center justify-between px-5">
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
            navigate(`/${value[0]}`);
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
            setCurrency(value[0] as any);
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
          <Separator className="mt-6" />
          <div
            className="mt-6 flex h-12 items-center justify-between px-5"
            onClick={() => handleDialogOpenChange(true)}
          >
            {t.header.session.anotherAccount}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
          <div
            className="flex h-12 items-center justify-between px-5"
            onClick={() => setLogoutDialogOpen(true)}
          >
            {t.header.session.logout}
            <MdOutlineChevronRight size={24} className="text-muted-foreground" />
          </div>
        </>
      )}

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

      {/* 북마크 시트 */}
      <BookmarkSheet
        open={sideBarStore.bookmarkOpen}
        onOpenChange={sideBarStore.setBookmarkOpen}
      />

      {/* 로그아웃 다이얼로그 */}
      <LogoutDialog open={logoutDialogOpen} onOpenChange={handleLogoutDialogOpenChange} />
    </div>
  );
}
