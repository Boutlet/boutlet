import type { ComponentType } from 'react';

import { Currency, Language } from '~/common/config';
import { MoonIcon, SettingsIcon, SunIcon } from '~/components/icons';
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

import { useSideMenuUi } from '../side-menu-ui-context';
import SideMenuItem from './side-menu-item';

const themeOptions = [
  { value: Theme.light, label: '라이트', icon: SunIcon },
  { value: Theme.dark, label: '다크', icon: MoonIcon },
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
  options: readonly {
    value: Value;
    label: string;
    icon?: ComponentType<{ className?: string }>;
  }[];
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
  const { variant } = useSideMenuUi();
  const selectedOption = options.find((option) => option.value === value);
  const SelectedIcon = selectedOption?.icon;
  const isDrawer = variant === 'drawer';

  return (
    <MenuSubmenu>
      <MenuSubmenuTrigger openOnHover={!isDrawer}>
        <span className="flex-1">{label}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {SelectedIcon && <SelectedIcon className="size-3.5!" />}
          {selectedOption?.label}
        </span>
      </MenuSubmenuTrigger>
      <MenuPortal>
        <MenuPositioner
          side={isDrawer ? 'left' : undefined}
          sideOffset={6}
          alignOffset={-6}
          className={isDrawer ? 'z-80!' : undefined}
        >
          <MenuPopup>
            <MenuRadioGroup<Value>
              aria-label={label}
              aria-busy={isLoading}
              value={value}
              onValueChange={onValueChange}
            >
              {options.map(
                ({ value: optionValue, label: optionLabel, icon: OptionIcon }) => (
                  <MenuRadioItem
                    key={optionValue}
                    value={optionValue}
                    disabled={isLoading}
                  >
                    <MenuRadioItemIndicator />
                    {OptionIcon && <OptionIcon className="size-4" />}
                    {optionLabel}
                  </MenuRadioItem>
                ),
              )}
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
  const { variant } = useSideMenuUi();
  const isDrawer = variant === 'drawer';

  return (
    <Menu highlightItemOnHover={false}>
      <MenuTrigger
        appearance="unstyled"
        render={<SideMenuItem icon={SettingsIcon} label="설정" />}
        className="data-popup-open:bg-muted/60 data-popup-open:text-foreground"
        openOnHover={!isDrawer}
      />
      <MenuPortal>
        <MenuPositioner
          side="top"
          align="start"
          sideOffset={8}
          className={isDrawer ? 'z-80!' : undefined}
        >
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
