const ko = {
  accountMenu: '계정 관리',
  switchAccount: '다른 계정으로 로그인',
  logout: '로그아웃',
  title: '로그아웃할까요?',
  description: '현재 계정에서 로그아웃합니다. 언제든 다시 로그인할 수 있어요.',
  cancel: '취소',
  failed: '로그아웃하지 못했어요. 잠시 후 다시 시도해주세요.',
  success: '로그아웃했어요.',
};
const en: typeof ko = {
  accountMenu: 'Account',
  switchAccount: 'Log in with another account',
  logout: 'Log out',
  title: 'Log out?',
  description:
    'You will be logged out of this account. You can log in again at any time.',
  cancel: 'Cancel',
  failed: 'We could not log you out. Please try again shortly.',
  success: 'You are now logged out.',
};
const ja: typeof ko = {
  accountMenu: 'アカウント管理',
  switchAccount: '別のアカウントでログイン',
  logout: 'ログアウト',
  title: 'ログアウトしますか？',
  description: '現在のアカウントからログアウトします。いつでも再度ログインできます。',
  cancel: 'キャンセル',
  failed: 'ログアウトできませんでした。しばらくしてから再度お試しください。',
  success: 'ログアウトしました。',
};
export const logoutCopy = (language: string) =>
  language === 'ko' ? ko : language === 'ja' ? ja : en;
