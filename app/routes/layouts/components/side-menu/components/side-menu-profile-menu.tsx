import { MenuGroup, MenuItem } from '~/components/ui/primitives/menu';

export default function SideMenuProfileMenu() {
  return (
    <MenuGroup aria-label="계정 관리">
      {/* V2 인증 화면이 연결되면 활성화합니다. */}
      <MenuItem disabled>다른 계정으로 로그인</MenuItem>
      <MenuItem disabled>로그아웃</MenuItem>
    </MenuGroup>
  );
}
