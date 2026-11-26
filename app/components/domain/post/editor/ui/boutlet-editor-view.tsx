import '@boutlet/blocknote-react/style.css';
import '../styles/editor.css';

import type {
  BlockNoteEditor,
  BlockSchema,
  InlineContentSchema,
  StyleSchema,
} from '@boutlet/blocknote-core';
import {
  FilePanelExtension,
  filterSuggestionItems,
  FormattingToolbarExtension,
  getDefaultSlashMenuItems,
  LinkToolbarExtension,
  SideMenuExtension,
  TableHandlesExtension,
} from '@boutlet/blocknote-core/extensions';
import {
  type BlockNoteViewProps,
  BlockNoteViewRaw,
  type DefaultReactSuggestionItem,
  FilePanelController,
  FormattingToolbarController,
  LinkToolbarController,
  SideMenuController,
  SuggestionMenuController,
  TableHandlesController,
} from '@boutlet/blocknote-react';
import {
  CheckSquareIcon,
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  Heading4Icon,
  Heading5Icon,
  Heading6Icon,
  ImageIcon,
  ImagesIcon,
  ListIcon,
  ListOrderedIcon,
  MinusIcon,
  PilcrowIcon,
  QuoteIcon,
  TableIcon,
  VideoIcon,
} from 'lucide-react';
import { useCallback } from 'react';
import { cn } from 'tailwind-variants';

import { LockIcon } from '~/components/icons/lock-icon';
import { MarketIcon } from '~/components/icons/market-icon';
import { ServiceProductIcon } from '~/components/icons/service-product-icon';
import { TooltipProvider } from '~/components/ui/primitives/tooltip';
import { browserUiLanguage, uiText } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';

import {
  type PaywallEditorActions,
  usePaywallEditorContext,
} from '../paywall/paywall-context';
import { paywallCopy } from '../paywall/paywall-copy';
import {
  type PaidServiceEditorActions,
  usePaidServiceEditor,
} from '../service/service-context';
import {
  type CryptoTickerEditorActions,
  useCryptoTickerEditor,
} from '../ticker/crypto-ticker-context';
import { EditorFilePanel } from './editor-file-panel';
import { EditorFormattingToolbar } from './editor-formatting-toolbar';
import { EditorLinkToolbar } from './editor-link-toolbar';
import { EditorSideMenu } from './editor-side-menu';
import { EditorSuggestionMenu } from './editor-suggestion-menu';
import {
  EditorTableCellHandle,
  EditorTableExtendButton,
  EditorTableHandle,
} from './editor-table-handles';

const slashIcons = {
  paragraph: PilcrowIcon,
  heading: Heading1Icon,
  heading_2: Heading2Icon,
  heading_3: Heading3Icon,
  heading_4: Heading4Icon,
  heading_5: Heading5Icon,
  heading_6: Heading6Icon,
  bullet_list: ListIcon,
  numbered_list: ListOrderedIcon,
  check_list: CheckSquareIcon,
  quote: QuoteIcon,
  image: ImageIcon,
  video: VideoIcon,
  table: TableIcon,
  code_block: CodeIcon,
  divider: MinusIcon,
};

export type BoutletEditorViewProps<
  B extends BlockSchema,
  I extends InlineContentSchema,
  S extends StyleSchema,
> = Pick<
  BlockNoteViewProps<B, I, S>,
  'editor' | 'theme' | 'editable' | 'onChange' | 'onSelectionChange'
> & {
  className?: string;
  getMentionItems?: (query: string) => Promise<DefaultReactSuggestionItem[]>;
  getSlashMenuItems?: (query: string) => Promise<DefaultReactSuggestionItem[]>;
};

export function getBoutletSlashMenuItems<
  B extends BlockSchema,
  I extends InlineContentSchema,
  S extends StyleSchema,
>(
  editor: BlockNoteEditor<B, I, S>,
  paywall?: PaywallEditorActions | null,
  ticker?: CryptoTickerEditorActions | null,
  service?: PaidServiceEditorActions | null,
): DefaultReactSuggestionItem[] {
  const defaults: DefaultReactSuggestionItem[] = getDefaultSlashMenuItems(editor)
    .filter((item) => item.key in slashIcons)
    .map((item) => {
      const Icon = slashIcons[item.key as keyof typeof slashIcons];
      return { ...item, icon: <Icon className="size-5" /> };
    });
  if ('imageCarousel' in editor.schema.blockSpecs) {
    const mediaGroup = editor.dictionary.slash_menu.image.group;
    const lastMediaIndex = defaults.map((item) => item.group).lastIndexOf(mediaGroup);
    // SuggestionMenu renders headers when adjacent group names differ. Insert
    // beside the existing media items instead of appending a second media group.
    defaults.splice(lastMediaIndex < 0 ? defaults.length : lastMediaIndex + 1, 0, {
      title: uiText('editor.imageSlider'),
      subtext: uiText('editor.addPhotos'),
      aliases: ['carousel', 'slider', 'gallery'],
      group: mediaGroup,
      icon: <ImagesIcon className="size-5" />,
      onItemClick: () => {
        const anchor = editor.getTextCursorPosition().block;
        editor.insertBlocks(
          [{ type: 'imageCarousel', props: { itemsJson: '[]' } } as never],
          anchor,
          'after',
        );
      },
    });
  }
  if ('cryptoTicker' in editor.schema.blockSpecs && ticker && !ticker.disabled)
    defaults.push({
      title: uiText('cryptoTicker.toolbar'),
      subtext: uiText('cryptoTicker.pickerDescription'),
      aliases: ['ticker', 'crypto', 'price', '시세', '티커', '가격', '暗号資産', '相場'],
      group: uiText('cryptoTicker.toolsGroup'),
      icon: <MarketIcon className="size-5" />,
      onItemClick: () => ticker.create(),
    });
  if (
    'paywall' in editor.schema.blockSpecs &&
    paywall?.enabled &&
    !paywall.published &&
    !paywall.disabled &&
    paywall.create
  )
    defaults.push({
      title: paywallCopy(browserUiLanguage()).section,
      aliases: ['paywall', 'paid', 'premium', '유료', '유료 구간', '有料'],
      group: uiText('editor.paidContent_db984'),
      icon: <LockIcon className="size-5" />,
      onItemClick: () => paywall.create?.(),
    });
  if ('paidService' in editor.schema.blockSpecs && service?.enabled && !service.disabled)
    defaults.push({
      title: serviceCopy(browserUiLanguage()).service,
      group: uiText('editor.paidContent_db984'),
      aliases: ['service', '유료 서비스', '有料サービス'],
      icon: <ServiceProductIcon className="size-5" />,
      onItemClick: service.create,
    });
  return defaults;
}

/** BlockNote owns selection and floating positions; V2 owns the visible controls. */
export function BoutletEditorView<
  B extends BlockSchema,
  I extends InlineContentSchema,
  S extends StyleSchema,
>({
  editor,
  theme,
  editable = true,
  onChange,
  onSelectionChange,
  className,
  getMentionItems,
  getSlashMenuItems,
}: BoutletEditorViewProps<B, I, S>) {
  const paywall = usePaywallEditorContext();
  const ticker = useCryptoTickerEditor();
  const service = usePaidServiceEditor();
  const getDefaultItems = useCallback(
    async (query: string) =>
      filterSuggestionItems(
        getBoutletSlashMenuItems(editor, paywall, ticker, service),
        query,
      ),
    [editor, paywall, ticker, service],
  );
  return (
    <TooltipProvider>
      <BlockNoteViewRaw
        editor={editor}
        theme={theme}
        editable={editable}
        onChange={onChange}
        onSelectionChange={onSelectionChange}
        className={cn('boutlet-editor', className)}
        formattingToolbar={false}
        linkToolbar={false}
        slashMenu={false}
        emojiPicker={false}
        sideMenu={false}
        filePanel={false}
        tableHandles={false}
        comments={false}
      >
        {editable && (
          <>
            {editor.getExtension(FormattingToolbarExtension) && (
              <FormattingToolbarController formattingToolbar={EditorFormattingToolbar} />
            )}
            {editor.getExtension(LinkToolbarExtension) && (
              <LinkToolbarController linkToolbar={EditorLinkToolbar} />
            )}
            {editor.getExtension(SideMenuExtension) && (
              <SideMenuController
                sideMenu={EditorSideMenu}
                floatingUIOptions={{
                  useFloatingOptions: {
                    placement: 'left-end',
                  },
                }}
              />
            )}
            {editor.getExtension(FilePanelExtension) && (
              <FilePanelController filePanel={EditorFilePanel} />
            )}
            {editor.getExtension(TableHandlesExtension) && (
              <TableHandlesController
                tableHandle={EditorTableHandle}
                tableCellHandle={EditorTableCellHandle}
                extendButton={EditorTableExtendButton}
              />
            )}
            <SuggestionMenuController
              triggerCharacter="/"
              getItems={getSlashMenuItems ?? getDefaultItems}
              suggestionMenuComponent={EditorSuggestionMenu}
            />
            {getMentionItems && (
              <SuggestionMenuController
                triggerCharacter="@"
                getItems={getMentionItems}
                suggestionMenuComponent={EditorSuggestionMenu}
              />
            )}
          </>
        )}
      </BlockNoteViewRaw>
    </TooltipProvider>
  );
}
