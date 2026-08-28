import {
  ChartNoAxesCombinedIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  EllipsisIcon,
  EyeIcon,
  ListIcon,
  LogOutIcon,
  SettingsIcon,
  Share2Icon,
  Trash2Icon,
  UserRoundIcon,
} from 'lucide-react';
import { useState } from 'react';

import {
  createMenuHandle,
  Menu,
  MenuArrow,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenu,
  MenuSubmenuTrigger,
  MenuTrigger,
  MenuViewport,
} from '~/components-v2/ui/primitives/menu';

import { PreviewCanvas, StorySection } from '../components/component-preview';

const marketMenus = {
  bitcoin: ['Open Bitcoin', 'Add BTC alert', 'Copy BTC address'],
  ethereum: ['Open Ethereum', 'Add ETH alert'],
  solana: ['Open Solana', 'Add SOL alert', 'View validators'],
} as const;

type MarketMenu = keyof typeof marketMenus;
type ViewMode = 'chart' | 'list';

const marketMenuHandle = createMenuHandle<MarketMenu>();

export function MenuStory() {
  const [lastAction, setLastAction] = useState('No action selected');
  const [showBalances, setShowBalances] = useState(true);
  const [showPerformance, setShowPerformance] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('chart');

  return (
    <>
      <StorySection
        title="Actions and submenu"
        description="Items, groups, shortcuts, destructive tone, and nested popup positioning remain explicit Base UI parts."
      >
        <PreviewCanvas>
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4">
            <Menu>
              <MenuTrigger>
                Account
                <ChevronDownIcon aria-hidden="true" className="size-4" />
              </MenuTrigger>
              <MenuPortal>
                <MenuPositioner align="start" sideOffset={10}>
                  <MenuPopup>
                    <MenuArrow />
                    <MenuGroup>
                      <MenuGroupLabel>Account</MenuGroupLabel>
                      <MenuItem onClick={() => setLastAction('Profile opened')}>
                        <UserRoundIcon aria-hidden="true" />
                        Profile
                        <MenuShortcut>⌘P</MenuShortcut>
                      </MenuItem>
                      <MenuItem onClick={() => setLastAction('Settings opened')}>
                        <SettingsIcon aria-hidden="true" />
                        Settings
                        <MenuShortcut>⌘,</MenuShortcut>
                      </MenuItem>
                      <MenuItem disabled>
                        <Share2Icon aria-hidden="true" />
                        Team sharing
                      </MenuItem>
                    </MenuGroup>

                    <MenuSeparator />

                    <MenuSubmenu>
                      <MenuSubmenuTrigger openOnHover>
                        <CopyIcon aria-hidden="true" />
                        Copy as
                      </MenuSubmenuTrigger>
                      <MenuPortal>
                        <MenuPositioner sideOffset={6} alignOffset={-6}>
                          <MenuPopup>
                            <MenuItem
                              inset
                              onClick={() => setLastAction('Copied as text')}
                            >
                              Plain text
                            </MenuItem>
                            <MenuItem
                              inset
                              onClick={() => setLastAction('Copied as JSON')}
                            >
                              JSON
                            </MenuItem>
                          </MenuPopup>
                        </MenuPositioner>
                      </MenuPortal>
                    </MenuSubmenu>

                    <MenuItem onClick={() => setLastAction('Signed out')}>
                      <LogOutIcon aria-hidden="true" />
                      Sign out
                    </MenuItem>
                    <MenuItem
                      tone="danger"
                      onClick={() => setLastAction('Delete requested')}
                    >
                      <Trash2Icon aria-hidden="true" />
                      Delete account
                    </MenuItem>
                  </MenuPopup>
                </MenuPositioner>
              </MenuPortal>
            </Menu>

            <span className="rounded-full bg-neutral-soft px-3 py-1 text-xs font-semibold text-neutral-text">
              {lastAction}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Checkbox and radio items"
        description="Checkbox and radio items keep their own controlled state and stay open by Base UI default so several preferences can be changed together."
      >
        <PreviewCanvas>
          <div className="mx-auto flex w-fit items-center gap-3">
            <Menu>
              <MenuTrigger appearance="icon" aria-label="Portfolio display options">
                <EllipsisIcon aria-hidden="true" />
              </MenuTrigger>
              <MenuPortal>
                <MenuPositioner align="end" sideOffset={8}>
                  <MenuPopup>
                    <MenuGroup>
                      <MenuGroupLabel>Visible data</MenuGroupLabel>
                      <MenuCheckboxItem
                        checked={showBalances}
                        onCheckedChange={setShowBalances}
                      >
                        <MenuCheckboxItemIndicator />
                        Show balances
                      </MenuCheckboxItem>
                      <MenuCheckboxItem
                        checked={showPerformance}
                        onCheckedChange={setShowPerformance}
                      >
                        <MenuCheckboxItemIndicator />
                        Show performance
                      </MenuCheckboxItem>
                    </MenuGroup>

                    <MenuSeparator />

                    <MenuRadioGroup<ViewMode>
                      value={viewMode}
                      onValueChange={setViewMode}
                    >
                      <MenuGroupLabel>View mode</MenuGroupLabel>
                      <MenuRadioItem value="chart">
                        <MenuRadioItemIndicator />
                        <ChartNoAxesCombinedIcon aria-hidden="true" />
                        Chart
                      </MenuRadioItem>
                      <MenuRadioItem value="list">
                        <MenuRadioItemIndicator />
                        <ListIcon aria-hidden="true" />
                        List
                      </MenuRadioItem>
                    </MenuRadioGroup>
                  </MenuPopup>
                </MenuPositioner>
              </MenuPortal>
            </Menu>

            <div className="grid gap-0.5 text-xs">
              <span className="font-semibold text-foreground">
                {viewMode === 'chart' ? 'Chart' : 'List'} view
              </span>
              <span className="text-muted-foreground">
                {showBalances ? 'Balances visible' : 'Balances hidden'} ·{' '}
                {showPerformance ? 'Performance visible' : 'Performance hidden'}
              </span>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and payload"
        description="One typed handle connects triggers outside the root; Viewport animates content when the active trigger changes."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
            {(Object.keys(marketMenus) as MarketMenu[]).map((market) => (
              <MenuTrigger
                key={market}
                handle={marketMenuHandle}
                payload={market}
                className="capitalize"
              >
                {market}
              </MenuTrigger>
            ))}

            <Menu<MarketMenu> handle={marketMenuHandle} modal={false}>
              {({ payload }) => (
                <MenuPortal>
                  <MenuPositioner align="start" sideOffset={8}>
                    <MenuPopup>
                      <MenuViewport>
                        {payload && (
                          <MenuGroup>
                            <MenuGroupLabel className="capitalize">
                              {payload}
                            </MenuGroupLabel>
                            {marketMenus[payload].map((item, index) => (
                              <MenuItem key={item} onClick={() => setLastAction(item)}>
                                {index === 0 ? (
                                  <EyeIcon aria-hidden="true" />
                                ) : index === 1 ? (
                                  <CheckIcon aria-hidden="true" />
                                ) : (
                                  <CopyIcon aria-hidden="true" />
                                )}
                                {item}
                              </MenuItem>
                            ))}
                          </MenuGroup>
                        )}
                      </MenuViewport>
                    </MenuPopup>
                  </MenuPositioner>
                </MenuPortal>
              )}
            </Menu>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
