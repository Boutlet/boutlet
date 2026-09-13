import { Currency, Language } from '~/common/config';
import { SettingsIcon } from '~/components/icons';
import {
  Menu,
  MenuGroup,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSubmenu,
  MenuSubmenuTrigger,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { Theme, useTheme } from '~/hooks/use-theme';

import SideMenuItem from './side-menu-item';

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

type SettingSubmenuProps<Value extends string> = {
  label: string;
  value: Value | null;
  options: readonly { value: Value; label: string }[];
  onValueChange: (value: Value) => void;
  isLoading?: boolean;
};

function SettingSubmenu<Value extends string>({
  label,
  value,
  options,
  onValueChange,
  isLoading = false,
}: SettingSubmenuProps<Value>) {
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

export default function SideMenuSettings() {
  const [theme, setTheme] = useTheme();
  const [language, setLanguage, isLanguageLoading] = useLanguage();
  const [currency, setCurrency, isCurrencyLoading] = useCurrency();

  return (
    <Menu>
      <MenuTrigger
        appearance="unstyled"
        render={<SideMenuItem icon={SettingsIcon} label="설정" />}
        className="data-popup-open:bg-muted/60 data-popup-open:text-foreground"
      />
      <MenuPortal>
        <MenuPositioner side="top" align="start" sideOffset={8}>
          <MenuPopup className="w-64">
            <MenuGroup aria-label="사이트 설정">
              <SettingSubmenu<Theme>
                label="테마"
                value={theme}
                options={themeOptions}
                onValueChange={setTheme}
              />
              <SettingSubmenu<Language>
                label="언어"
                value={language}
                options={languageOptions}
                onValueChange={setLanguage}
                isLoading={isLanguageLoading}
              />
              <SettingSubmenu<Currency>
                label="통화"
                value={currency}
                options={currencyOptions}
                onValueChange={setCurrency}
                isLoading={isCurrencyLoading}
              />
            </MenuGroup>
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
