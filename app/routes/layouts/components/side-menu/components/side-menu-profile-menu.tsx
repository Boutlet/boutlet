import { Currency, Language } from '~/common/config';
import {
  MenuGroup,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuSubmenu,
  MenuSubmenuTrigger,
} from '~/components/ui/primitives/menu';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { Theme, useTheme } from '~/hooks/use-theme';

const themeOptions = [
  { value: Theme.light, label: '라이트' },
  { value: Theme.dark, label: '다크' },
];

const languageLabels: Record<Language, string> = {
  [Language.EN]: 'English',
  [Language.KO]: '한국어',
};
const languageOptions = Object.values(Language).map((value) => ({
  value,
  label: languageLabels[value],
}));
const currencyOptions = Object.values(Currency).map((value) => ({
  value,
  label: value,
}));

type ProfileSettingMenuProps<Value extends string> = {
  label: string;
  value: Value | null;
  options: readonly { value: Value; label: string }[];
  onValueChange: (value: Value) => void;
  isLoading?: boolean;
};

function ProfileSettingMenu<Value extends string>({
  label,
  value,
  options,
  onValueChange,
  isLoading = false,
}: ProfileSettingMenuProps<Value>) {
  return (
    <MenuSubmenu>
      <MenuSubmenuTrigger openOnHover>
        <span className="flex-1">{label}</span>
        <span className="text-xs text-muted-foreground">
          {options.find((option) => option.value === value)?.label}
        </span>
      </MenuSubmenuTrigger>
      <MenuPortal>
        <MenuPositioner sideOffset={6} alignOffset={-6}>
          <MenuPopup>
            <MenuRadioGroup<Value>
              aria-label={label}
              aria-busy={isLoading}
              value={value}
              onValueChange={onValueChange}
            >
              {options.map((option) => (
                <MenuRadioItem
                  key={option.value}
                  value={option.value}
                  disabled={isLoading}
                >
                  <MenuRadioItemIndicator />
                  {option.label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </MenuSubmenu>
  );
}

export default function SideMenuProfileMenu() {
  const [theme, setTheme] = useTheme();
  const [language, setLanguage, isLanguageLoading] = useLanguage();
  const [currency, setCurrency, isCurrencyLoading] = useCurrency();

  return (
    <>
      <MenuGroup>
        <ProfileSettingMenu<Theme>
          label="테마"
          value={theme}
          options={themeOptions}
          onValueChange={setTheme}
        />
        <ProfileSettingMenu<Language>
          label="언어"
          value={language}
          options={languageOptions}
          onValueChange={setLanguage}
          isLoading={isLanguageLoading}
        />
        <ProfileSettingMenu<Currency>
          label="통화"
          value={currency}
          options={currencyOptions}
          onValueChange={setCurrency}
          isLoading={isCurrencyLoading}
        />
      </MenuGroup>

      <MenuSeparator />

      <MenuGroup>
        {/* V2 인증 화면이 연결되면 활성화합니다. */}
        <MenuItem disabled>다른 계정으로 로그인</MenuItem>
        <MenuItem disabled>로그아웃</MenuItem>
      </MenuGroup>
    </>
  );
}
