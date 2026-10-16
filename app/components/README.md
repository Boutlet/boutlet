# Boutlet Components V2

Boutlet Components V2 is the new product-owned UI system. Existing components remain in
`app/components` while screens migrate incrementally to this directory.

## Boundaries

- `styles`: semantic design tokens shared by V2 components.
- `utils`: shared adapters that preserve headless component APIs.
- `ui/primitives`: accessible, domain-free components built on Base UI.
- `ui/patterns`: reusable compositions made only from V2 primitives.
- Domain models, product hooks, route modules, and legacy UI components must not be imported
  by V2 primitives.
- Component variants are defined with `tailwind-variants`.
- Prefer existing BUI icons in `app/components/icons` over equivalent icons from external
  libraries such as Lucide. Match icon sizes and color tokens within the same control group.

The dependency direction is:

```text
Base UI -> V2 primitives -> V2 patterns -> product features
```

## Color tokens

`styles/tokens.css` is the source of truth for global semantic colors. Product code should
use its public Tailwind API instead of referencing `--bui-*` variables directly:

```tsx
<main className="bg-background text-foreground">
  <section className="border-border bg-surface text-muted-foreground" />
  <button className="bg-brand text-brand-fg hover:bg-brand-hover active:bg-brand-active" />
  <aside className="border-danger-border bg-danger-soft text-danger-text" />
</main>
```

The `brand`, `neutral`, and `danger` families share these roles: base, `hover`, `active`,
`fg`, `soft`, `soft-hover`, `text`, `border`, and `ring`. `fg` is content placed on the
strong base color; `text` is colored content placed on transparent or soft backgrounds.
Component-only aliases such as `--button-*` stay private to that primitive.

## Overlay layers

Overlay portals create isolated stacking contexts. The portal sets the overlay's page
layer (50 for selection/menu popups, 60 for informational popups, and 70 for modals).
Inside each portal, the backdrop uses layer 0 and the positioner or viewport uses layer 10.
Base UI nests child portals inside the parent portal, so a Select, Menu, or another Dialog
opened inside a popup appears above its parent without per-screen z-index fixes.

To raise an entire overlay above another page layer, set `className` on its Portal, or
`portalProps.className` on a convenience Content/Panel component. A z-index override on a
Backdrop, Viewport, or Positioner only changes its order inside that portal.

## Primitives

### Alert Dialog

```tsx
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/primitives/alert-dialog';

<AlertDialog>
  <AlertDialogTrigger appearance="soft" tone="danger">
    Discard draft
  </AlertDialogTrigger>
  <AlertDialogContent tone="danger">
    <AlertDialogHeader>
      <AlertDialogIcon />
      <AlertDialogHeading>
        <AlertDialogTitle>Discard this draft?</AlertDialogTitle>
        <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
      </AlertDialogHeading>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogClose appearance="outline" tone="neutral">
        Cancel
      </AlertDialogClose>
      <AlertDialogClose tone="danger">Discard</AlertDialogClose>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>;
```

Alert Dialog is for a blocking decision, not general modal content. Base UI always makes it
modal and prevents pointer dismissal, while Escape and an explicit `AlertDialogClose` request
closure. Put the safe action first so it receives initial focus; use Popup's `initialFocus`
when a different focus target is intentional. `onOpenChange` keeps its cancellable details and
reason (`trigger-press`, `escape-key`, `close-press`, and others), and Popup preserves
`initialFocus` and `finalFocus`.

`AlertDialogContent` is the common Portal + Backdrop + Viewport + Popup composition. Its
`portalProps`, `backdropProps`, and `viewportProps` expose configuration for the generated
parts; use `AlertDialogPortal`, `AlertDialogBackdrop`, `AlertDialogViewport`, and
`AlertDialogPopup` directly for custom anatomy. Popup adds
`appearance="raised" | "soft"`, `tone="neutral" | "brand" | "success" | "danger"`, and
`size="sm" | "md" | "lg"`. Trigger and Close share the V2 Button appearance, tone, and size
language without removing Base UI's `render`, refs, or state-based class names.

`createAlertDialogHandle<Payload>()` connects detached or multiple triggers and passes typed
payloads to the Root render function. Root also preserves controlled state, `actionsRef`,
trigger association, animation-complete callbacks, and focus restoration.

When Alert Dialog is nested inside another Base UI dialog, Base UI supplies
`--nested-dialogs` and `data-nested-dialog-open` to the parent popup. The V2 popup variants
use those values for stack translation, scale, and dimming; they do not use the legacy
`.nested-dialogs` utility class. A nested child backdrop is omitted by Base UI unless its
`forceRender` prop is enabled.

### Dialog

```tsx
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/primitives/dialog';

<Dialog>
  <DialogTrigger appearance="soft" tone="brand">
    Edit portfolio note
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Portfolio note</DialogTitle>
      <DialogDescription>Add context for your collaborators.</DialogDescription>
    </DialogHeader>
    <DialogBody>{/* Form or general modal content */}</DialogBody>
    <DialogFooter>
      <DialogClose appearance="outline" tone="neutral">
        Cancel
      </DialogClose>
      <DialogClose>Save</DialogClose>
    </DialogFooter>
  </DialogContent>
</Dialog>;
```

Dialog is for general modal content and dismissible tasks. Use Alert Dialog when the user must
make an explicit, blocking decision. Base UI Dialog preserves controlled and uncontrolled state,
`modal={true | false | 'trap-focus'}`, pointer dismissal, cancellable `onOpenChange` details,
animation-complete callbacks, `actionsRef`, and Popup's `initialFocus` and `finalFocus` options.
When modal focus is trapped, keep a `DialogClose` or the default icon close button inside the
Popup so touch screen readers can escape it.

`DialogContent` is the common Portal + Backdrop + Viewport + Popup composition and adds an
accessible icon close button by default. Use `showCloseButton={false}` when the design supplies
another visible close control, and use `portalProps`, `backdropProps`, `viewportProps`, and
`closeButtonProps` to configure generated parts. For custom anatomy, compose `DialogPortal`,
`DialogBackdrop`, `DialogViewport`, `DialogPopup`, and `DialogCloseButton` directly.

Popup supports `appearance="raised" | "soft"` and `size="sm" | "md" | "lg" | "full"`.
Tone is intentionally reserved for Alert Dialog; general Dialog surfaces use the shared neutral
surface and focus tokens. Trigger and text Close parts still share the V2 Button appearance,
tone, and size language while retaining Base UI refs, `render`, state-based `className`, and
native button semantics. `createDialogHandle<Payload>()` connects detached or multiple triggers
to a shared Root and keeps each trigger payload typed.

Nested dialogs use Base UI's `data-nested-dialog-open` and `--nested-dialogs` state to translate,
scale, and dim the parent Popup. Base UI omits a nested child's Backdrop by default; pass
`forceRender` only when a distinct nested backdrop is intentional. V2 Dialog does not use the
legacy `.nested-dialogs` utility class.

### Drawer

```tsx
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';

<Drawer swipeDirection="down">
  <DrawerTrigger appearance="soft" tone="brand">
    Open activity
  </DrawerTrigger>
  <DrawerPanel>
    <DrawerContent>
      <DrawerHeader>
        <DrawerTitle>Portfolio activity</DrawerTitle>
        <DrawerDescription>Swipe down or use a close control.</DrawerDescription>
      </DrawerHeader>
      <DrawerBody>{/* Scrollable drawer content */}</DrawerBody>
      <DrawerFooter>
        <DrawerClose appearance="outline" tone="neutral">
          Close
        </DrawerClose>
      </DrawerFooter>
    </DrawerContent>
  </DrawerPanel>
</Drawer>;
```

Drawer extends Dialog with swipe-to-dismiss gestures, snap points, edge swipe opening, nested
stacking, and optional virtual-keyboard handling. Use Dialog for a panel that only needs a
positioned open/close animation. `swipeDirection="down" | "up" | "right" | "left"` is both
the dismissal direction and the BUI panel position: down is a bottom sheet, up is a top sheet,
right is a right-side panel, and left is a left-side panel.

Base UI's `DrawerContent` remains a distinct primitive because it coordinates text selection
with swipe gestures. `DrawerPanel` is the BUI convenience composition for Portal + Backdrop +
Viewport + Popup; it adds a directional grip and accessible icon close button by default. Use
`showGrip={false}` or `showCloseButton={false}` when a design supplies alternatives, configure
generated parts through `portalProps`, `backdropProps`, `viewportProps`, `gripProps`, and
`closeButtonProps`, or compose every part explicitly.

Popup supports only `appearance="raised" | "soft"`. Tone is reserved for Alert Dialog, and
Drawer dimensions are determined by direction: top and bottom drawers span the viewport width
with an 80dvh maximum, while side drawers use responsive viewport percentages. Trigger and text
Close parts still use the complete V2 Button variants. All wrappers retain Base UI refs,
`render`, state-based `className` and `style`, controlled state,
`modal={true | false | 'trap-focus'}`, pointer dismissal, `actionsRef`, focus targets, animation
callbacks, and cancellable change reasons including `swipe`.

For a snap-point bottom sheet, pass fractions, pixel values, or `px`/`rem` strings and give the
Popup enough height for its expanded state:

```tsx
const snapPoints = ['18rem', 1];

<Drawer snapPoints={snapPoints} defaultSnapPoint={snapPoints[0]}>
  <DrawerPanel className="h-[calc(100dvh-1rem)]">
    <DrawerContent>{/* ... */}</DrawerContent>
  </DrawerPanel>
</Drawer>;
```

Use `DrawerVirtualKeyboardProvider` around the portal composition for a form-heavy bottom sheet.
The provider exposes `--drawer-keyboard-inset`; BUI Footer uses a `0px` fallback automatically.
Add `data-base-ui-swipe-ignore` to controls that must never initiate a swipe. `DrawerSwipeArea`
provides an optional fixed edge target for swipe-to-open behavior.

Nested drawers react to `data-nested-drawer-open`, `data-nested-drawer-swiping`, and
`--nested-drawers`; child backdrops are omitted unless `forceRender` is set. For a global indent
effect, wrap the relevant app surface with `DrawerProvider`, place `DrawerIndentBackground`
before `DrawerIndent`, and render Drawer roots inside the Indent. Detached triggers remain
available through `createDrawerHandle<Payload>()`.

### Avatar

```tsx
import { Avatar } from '~/components/ui/primitives/avatar';

<Avatar
  size="md"
  src={user.avatarUrl}
  alt={`${user.handle}'s profile`}
  width={80}
  height={80}
  delay={200}
  fallback={user.initials}
/>;
```

`Avatar` is the convenient composition of `AvatarRoot`, `AvatarImage`, and `AvatarFallback`.
It accepts the common image props, fallback content, fallback delay, and
`onLoadingStatusChange` directly. Use `imageProps` and `fallbackProps` when one of the generated
parts needs a ref, state-based class name, render override, or another advanced Base UI prop.
The image uses Base UI transition attributes for a short fade and scale entrance, while the
fallback is shown when the source is idle, loading, or has failed. Use `delay` when a cached
image should not briefly flash its fallback.

The explicit anatomy remains available when the generated structure is not sufficient:

```tsx
import {
  AvatarFallback,
  AvatarImage,
  AvatarRoot,
} from '~/components/ui/primitives/avatar';

<AvatarRoot size="md">
  <AvatarImage src={user.avatarUrl} alt="" />
  <AvatarFallback>{user.initials}</AvatarFallback>
</AvatarRoot>;
```

Root, Image, and Fallback preserve refs, `render`, state-based `className` and `style`.
`onLoadingStatusChange` exposes `idle | loading | loaded | error`.

The public size scale is `2xs`, `xs`, `sm`, `md`, `lg`, `xl`, and `2xl`, matching the
existing Boutlet avatar density. Images still need an appropriate `alt`: use descriptive
text when the avatar carries meaning, or `alt=""` when adjacent text already identifies
the person.

Boutlet's existing BlurHash placeholder remains available as an optional fallback part:

```tsx
<Avatar
  role="img"
  aria-label={user.handle}
  src={user.avatarUrl}
  alt=""
  fallback={<AvatarBlurhash hash={user.avatarBlurhash} />}
/>
```

`AvatarBlurhash` is always hidden from assistive technologies because it is visual-only.
When no readable fallback or adjacent name exists, combine `role="img"` and `aria-label`
on Avatar while keeping the image's `alt` empty.

### Autocomplete

```tsx
import {
  Autocomplete,
  AutocompleteClear,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompletePortal,
  AutocompletePositioner,
  AutocompleteTrigger,
} from '~/components/ui/primitives/autocomplete';

const tags = [
  { id: 'feature', label: 'Feature' },
  { id: 'bug', label: 'Bug' },
  { id: 'docs', label: 'Documentation' },
];

<Autocomplete items={tags} itemToStringValue={(tag) => tag.label} openOnInputClick>
  <AutocompleteInputGroup>
    <AutocompleteInput aria-label="Search tags" placeholder="Search tags" />
    <AutocompleteClear aria-label="Clear search" />
    <AutocompleteTrigger aria-label="Show suggestions" />
  </AutocompleteInputGroup>

  <AutocompletePortal>
    <AutocompletePositioner sideOffset={6}>
      <AutocompletePopup>
        <AutocompleteEmpty>No tags found.</AutocompleteEmpty>
        <AutocompleteList>
          {(tag: (typeof tags)[number]) => (
            <AutocompleteItem key={tag.id} value={tag}>
              {tag.label}
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </AutocompletePopup>
    </AutocompletePositioner>
  </AutocompletePortal>
</Autocomplete>;
```

Autocomplete keeps the input as free-form text; accepting a suggestion completes that
text but does not create persistent selection state. Use Select for a small closed set and
Combobox when the selected item itself must be remembered. `AutocompleteInput` shares
`inputVariants` and `controlSize` with the V2 Input. Root's `value` and `onValueChange`
control that text directly; `AutocompleteValue` exposes the same string through a render
prop without rendering an extra element. The explicit anatomy preserves Base UI's grouped
and grid collections, async `Status`, custom filtering, inline modes, positioning,
backdrop, arrow, transitions, and `render` APIs. `AutocompleteStatus` and
`AutocompleteEmpty` should remain mounted so screen readers can announce content changes;
update their children rather than conditionally mounting the parts. Use
`useAutocompleteFilter` and `useAutocompleteFilteredItems` for custom filtering and
collection rendering.

### Combobox

```tsx
import { Field, FieldLabel } from '~/components/ui/primitives/field';
import {
  Combobox,
  ComboboxClear,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxTrigger,
} from '~/components/ui/primitives/combobox';

const markets = [
  { label: 'Bitcoin', value: 'btc' },
  { label: 'Ethereum', value: 'eth' },
  { label: 'Gold', value: 'xau' },
];

<Field name="market">
  <FieldLabel>Market</FieldLabel>
  <Combobox items={markets} defaultValue={markets[0]}>
    <ComboboxInputGroup>
      <ComboboxInput placeholder="Search markets" />
      <ComboboxClear aria-label="Clear selected market" />
      <ComboboxTrigger aria-label="Show markets" />
    </ComboboxInputGroup>

    <ComboboxPortal>
      <ComboboxPositioner sideOffset={6}>
        <ComboboxPopup>
          <ComboboxEmpty>No markets found.</ComboboxEmpty>
          <ComboboxList>
            {(market: (typeof markets)[number]) => (
              <ComboboxItem key={market.value} value={market}>
                {market.label}
                <ComboboxItemIndicator />
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxPopup>
      </ComboboxPositioner>
    </ComboboxPortal>
  </Combobox>
</Field>;
```

Combobox is the filterable counterpart to Select: text entered in the visible input narrows
a predefined collection, while `value` retains the accepted item. It is not intended for
free-form search text; use Autocomplete when selecting a suggestion must not create
persistent selection state.

The generic root preserves single and multiple value inference. Multiple selection uses
the explicit `ComboboxValue`, `ComboboxChips`, `ComboboxChip`, and
`ComboboxChipRemove` parts; set `appearance="embedded"` on `ComboboxInput` when it lives
inside the chips control. `ComboboxInput` otherwise shares V2 Input's `controlSize` API.
`ComboboxTrigger` defaults to the icon-button presentation used beside an input and also
supports `appearance="control"` for the input-inside-popup pattern. Keep `ComboboxStatus`
and `ComboboxEmpty` mounted for reliable screen-reader announcements. Positioning,
grouped/grid collections, controlled filtering, async and virtualized lists, `render`,
refs, and state-based styling remain available through the underlying Base UI parts.

### Button

```tsx
import { Button } from '~/components/ui/primitives/button';

<Button>Continue</Button>
<Button appearance="soft" tone="neutral">Cancel</Button>
<Button appearance="outline" tone="danger">Remove</Button>
<Button loading>Publishing</Button>
<Button iconOnly appearance="ghost" tone="neutral" size="sm" aria-label="Close">
  <XIcon />
</Button>
```

Buttons use `type="button"` by default through Base UI. Use `type="submit"` explicitly for
form submission. Links that look like buttons must keep link semantics and should not be
rendered through this component.

Use `iconOnly` for an icon without visible text and provide an accessible name with
`aria-label` or `aria-labelledby`. It keeps the same `appearance`, `tone`, and
`size="xs" | "sm" | "md" | "lg"` API and makes the button square (28/32/36/44px).
SVGs use the size-specific default unless they declare their own `size-*`, `w-*`,
`h-*`, or inline dimensions. This also preserves `h-full w-full` icons inside animated
wrappers. Icons beside text need no extra prop; the content slot handles their spacing
and alignment. Dialog, Alert Dialog, Drawer, and Popover Trigger/Close parts share
`iconOnly` through the same button variants.

### Checkbox

```tsx
import { Checkbox } from '~/components/ui/primitives/checkbox';
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';

<Field name="notifications">
  <FieldLabel className="flex items-center gap-2.5">
    <Checkbox defaultChecked />
    Enable notifications
  </FieldLabel>
  <FieldDescription>Receive portfolio and market alerts.</FieldDescription>
</Field>;
```

`Checkbox` renders Base UI's wrapping-label-friendly `<span>` control and adjacent hidden
native input. It supplies a state-aware check/minus indicator by default; pass custom
children to replace it or `null` to hide it. `checked`, `defaultChecked`,
`onCheckedChange`, `indeterminate`, `readOnly`, `required`, `inputRef`, form values,
`render`, and state-based styling remain available. Use `size="sm" | "md" | "lg"` for
visual sizing. When a sibling label uses `htmlFor`, follow Base UI's native-button pattern
with `nativeButton` and `render={<button />}` instead of relying on the default span.

### Checkbox Group

```tsx
import { Checkbox } from '~/components/ui/primitives/checkbox';
import { CheckboxGroup } from '~/components/ui/primitives/checkbox-group';
import { Field, FieldItem, FieldLabel } from '~/components/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components/ui/primitives/fieldset';

const values = ['price', 'portfolio', 'editorial'];

<Field name="alert-signals">
  <Fieldset render={<CheckboxGroup defaultValue={['price']} allValues={values} />}>
    <FieldsetLegend>Alert signals</FieldsetLegend>

    <FieldItem>
      <FieldLabel className="flex items-center gap-2.5">
        <Checkbox parent />
        All signals
      </FieldLabel>
    </FieldItem>

    {values.map((value) => (
      <FieldItem key={value}>
        <FieldLabel className="flex items-center gap-2.5">
          <Checkbox value={value} />
          {value}
        </FieldLabel>
      </FieldItem>
    ))}
  </Fieldset>
</Field>;
```

Checkbox Group owns a controlled or uncontrolled `string[]` and synchronizes every nested
Checkbox by its `value`. `allValues` plus `parent` enables select-all behavior and lets Base
UI calculate the parent's indeterminate state. Wrapping the group with V2 `Field` and
rendering it through `Fieldset` supplies the form name, accessible legend, description,
validation state, and form-library integration. Without `Field`, give the individual
checkboxes a shared `name` for native form submission.

### Collapsible

```tsx
import {
  Collapsible,
  CollapsibleContent,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '~/components/ui/primitives/collapsible';

<Collapsible defaultOpen>
  <CollapsibleTrigger>Portfolio risk details</CollapsibleTrigger>
  <CollapsiblePanel>
    <CollapsibleContent>
      Volatility increased while the portfolio became more concentrated.
    </CollapsibleContent>
  </CollapsiblePanel>
</Collapsible>;
```

Collapsible represents one independent disclosure; use Accordion when several related
sections need shared keyboard navigation or coordinated open state. Root preserves
controlled and uncontrolled state, `disabled`, cancellable `onOpenChange` event details,
`render`, refs, and state-based styling. Panel preserves `keepMounted`,
`hiddenUntilFound`, the measured `--collapsible-panel-height` and
`--collapsible-panel-width` variables, and transition state attributes.

`CollapsibleTrigger` includes a decorative indicator by default. Pass `indicator={null}`
to hide it or provide another node to replace it. `CollapsibleContent` is a BUI layout
helper for the panel's border, spacing, and typography; it is not required by Base UI.

### Menu

```tsx
import {
  Menu,
  MenuArrow,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from '~/components/ui/primitives/menu';

<Menu>
  <MenuTrigger>Portfolio actions</MenuTrigger>
  <MenuPortal>
    <MenuPositioner align="start" sideOffset={10}>
      <MenuPopup>
        <MenuArrow />
        <MenuItem>
          Rename
          <MenuShortcut>⌘R</MenuShortcut>
        </MenuItem>
        <MenuItem>Duplicate</MenuItem>
        <MenuSeparator />
        <MenuItem tone="danger">Delete</MenuItem>
      </MenuPopup>
    </MenuPositioner>
  </MenuPortal>
</Menu>;
```

Menu preserves Base UI's explicit Root, Trigger, Portal, Backdrop, Positioner, Popup,
Arrow, Viewport, Group, Item, LinkItem, Separator, Submenu, Checkbox, and Radio anatomy.
Use it for actions and settings; use `MenuLinkItem` when an item performs navigation. A
regular item closes on click by default, while link, checkbox, and radio items retain Base
UI's non-closing defaults. Set `closeOnClick` explicitly when the interaction needs the
opposite behavior.

`MenuTrigger` defaults to `appearance="control"` and supports `icon` and `unstyled`.
The unstyled appearance is intended for Base UI's `render` composition with another BUI
primitive:

```tsx
<MenuTrigger
  appearance="unstyled"
  render={<Button appearance="outline" tone="neutral" />}
>
  Actions
</MenuTrigger>
```

Checkbox and radio indicators remain explicit children, but their indicator parts supply
BUI's default check and dot. Submenu triggers supply a chevron that can be replaced with
`icon` or hidden with `icon={null}`. `createMenuHandle<Payload>()`, generic root/trigger
payloads, `triggerId`, controlled state, root actions, hover opening, modal behavior,
`finalFocus`, positioning options, and state-based `className` all pass through unchanged.
Use `MenuViewport` only when one root changes content between multiple triggers and that
content should animate.

### Meter

```tsx
import {
  Meter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
} from '~/components/ui/primitives/meter';

<Meter value={0.64} min={0} max={1} format={{ style: 'percent' }} tone="brand" size="md">
  <MeterLabel>Portfolio diversification</MeterLabel>
  <MeterValue />
  <MeterTrack>
    <MeterIndicator />
  </MeterTrack>
</Meter>;
```

Meter is a read-only measurement within a known range, such as storage usage, a score, or
risk exposure. It is not an input like Slider and should not represent task completion;
use Progress for an operation that is advancing toward completion.

The explicit Root, Label, Value, Track, and Indicator anatomy preserves Base UI's refs,
`render`, state-based `className` and `style`, `min`, `max`, `locale`, `format`,
`aria-valuetext`, and `getAriaValueText` APIs. `MeterValue` can use the root formatter or
accept a render function for visible text such as `42 / 100`. Keep an accessible
`MeterLabel`, or provide `aria-label` on Meter when no visible label is appropriate.

BUI adds `size="sm" | "md" | "lg"` and
`tone="brand" | "neutral" | "success" | "warning" | "danger"`. Tone is intentionally independent of
the numeric value: product logic decides whether a measurement is neutral, emphasized,
successful, warning, or dangerous.

### Progress

```tsx
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from '~/components/ui/primitives/progress';

<Progress value={64} tone="brand" size="md">
  <ProgressLabel>Export account data</ProgressLabel>
  <ProgressValue />
  <ProgressTrack>
    <ProgressIndicator />
  </ProgressTrack>
</Progress>;
```

Progress communicates the completion status of a task. Use a finite `value` for a known
amount of work and `value={null}` when the duration cannot yet be estimated. Unlike Meter,
Progress can be indeterminate and represents an operation moving toward completion rather
than a read-only measurement such as capacity or risk.

The explicit Root, Label, Value, Track, and Indicator anatomy preserves Base UI's refs,
`render`, state-based `className` and `style`, `min`, `max`, `locale`, `format`,
`aria-valuetext`, and `getAriaValueText` APIs. The root exposes `data-indeterminate`,
`data-progressing`, or `data-complete`; every part receives the same status. Keep a visible
`ProgressLabel`, or provide `aria-label` on Progress when the label must be visually hidden.

`ProgressValue` uses Base UI's formatted percentage by default and accepts a render function
for custom visible text. Indeterminate progress uses a travelling indicator and falls back to
a static fill when reduced motion is requested. BUI adds `size="sm" | "md" | "lg"` and
`tone="brand" | "neutral" | "success" | "warning" | "danger"` without changing the accessible numeric
model.

### OTP Field

```tsx
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import { OTPField, OTPFieldInput } from '~/components/ui/primitives/otp-field';

<Field name="verificationCode">
  <FieldLabel>Verification code</FieldLabel>
  <OTPField length={6} required>
    {Array.from({ length: 6 }, (_, index) => (
      <OTPFieldInput
        key={index}
        aria-label={index === 0 ? undefined : `Digit ${index + 1} of 6`}
      />
    ))}
  </OTPField>
  <FieldDescription>Enter the code sent to your device.</FieldDescription>
</Field>;
```

OTP Field owns one string value while rendering a real input for every character. Base UI
coordinates typing, arrow and deletion keys, focus movement, native one-time-code
autocomplete, autofill, paste distribution, hidden form validation, and form submission.
Do not replace the inputs with visual-only spans or manage each slot as independent state.

Every form control needs an accessible name. When using V2 Field, the first input receives
the Field label association; provide a positional `aria-label` for every remaining slot.
With a native label, pass an `id` to OTPField and match it with `htmlFor`. Use
`aria-describedby` when supporting text lives outside Field.

Root preserves controlled and uncontrolled values, `validationType`, `inputMode`,
`normalizeValue`, `mask`, `autoSubmit`, `onValueChange`, `onValueInvalid`,
`onValueComplete`, disabled/read-only/required state, refs, `render`, and state-based
styling. `validationType` supports `numeric`, `alpha`, `alphanumeric`, and `none`; custom
normalizers should be idempotent. `autoSubmit` submits the owning form only after all
slots are complete.

BUI adds `size="sm" | "md" | "lg"`. `OTPFieldGroup` is an optional visual layout helper,
and `OTPFieldSeparator` preserves the accessible Base UI Separator for codes displayed as
`123-456`. These parts do not split or alter the root value.

### Popover

```tsx
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';

<Popover>
  <PopoverTrigger appearance="soft" tone="brand">
    Notifications
  </PopoverTrigger>
  <PopoverContent side="bottom" appearance="raised">
    <PopoverCloseButton />
    <PopoverHeader>
      <PopoverTitle>Notifications</PopoverTitle>
      <PopoverDescription>You are all caught up.</PopoverDescription>
    </PopoverHeader>
  </PopoverContent>
</Popover>;
```

Popover preserves Base UI's controlled and uncontrolled state, cancellable change details,
imperative actions, `modal` and `modal="trap-focus"` behavior, focus restoration, hover
opening, collision-aware positioning, custom anchors, portals, refs, `render`, and state-based
styling. `createPopoverHandle<Payload>()` connects detached or multiple triggers to one root
without losing payload types, and `PopoverViewport` enables direction-aware transitions when
that shared popup changes content.

`PopoverContent` is the common-case composition of Portal, Positioner, Popup, and the default
12×6 Arrow. It accepts `side`, `align`, their offsets, `container`, a custom `arrow`, and
advanced `portalProps` or `positionerProps`; pass `arrow={null}` to hide the arrow. Popup
surfaces use `appearance="raised" | "soft"`. They intentionally do not expose a semantic
`tone`, while Trigger and Close retain the standard Button variants.

For modal popovers, compose `PopoverPortal`, `PopoverBackdrop`, `PopoverPositioner`, and
`PopoverPopup` explicitly and render `PopoverClose` or `PopoverCloseButton` inside the Popup.
Base UI uses the presence of Close to enable focus trapping for `modal={true}`, and it gives
touch screen-reader users a way to leave `modal="trap-focus"`. Keep Backdrop explicit because
ordinary non-modal popovers must not intercept interaction with the page.

For tutorial-style guidance, use `<PopoverBackdrop highlightTrigger />` inside the same
Popover as the Popup. This option accepts `boolean | PopoverTriggerHighlightOptions` and
defaults to `false`. Passing `true` or `{}` uses 4px of padding; `{ padding: 0 }` fits the
Trigger's bounds and rounded corners, while `{ padding: 8 }` leaves more space. Padding is
measured in CSS pixels; negative values clamp to zero and non-finite values use the 4px
default. The rounded cutout keeps the actual button and Popup clear while the rest of the
page is dimmed and blurred. The original Trigger stays in place
and remains clickable; it is not cloned, reparented, or elevated through ancestor stacking
contexts. The option does not change Base UI's modal, focus, or dismissal behavior.

The cutout follows the active Trigger's public `aria-controls`/`aria-expanded` association,
including detached handles, controlled `triggerId`, and initially open popovers. Position
tracking runs only while highlighting an open Popup, accounts for scroll/overflow clipping,
and updates the path only when its geometry changes. If no visible associated Trigger is
available, the regular full Backdrop remains. Custom `render` elements must forward the Base
UI props/ref, including the Popup ID and Trigger ARIA attributes. Use the normal full-screen
Backdrop geometry; a custom `clipPath` is superseded while highlighting is active.

### Preview Card

```tsx
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/primitives/preview-card';

<PreviewCard>
  <PreviewCardTrigger href="/markets/bitcoin">Bitcoin</PreviewCardTrigger>
  <PreviewCardContent side="top" appearance="raised">
    <strong>Bitcoin</strong>
    <p>Market details available on the linked page.</p>
  </PreviewCardContent>
</PreviewCard>;
```

Preview Card preserves Base UI's controlled and uncontrolled state, cancellable change
details, imperative actions, per-trigger `delay` and `closeDelay`, collision-aware positioning,
custom anchors, portals, Backdrop, refs, `render`, and state-based styling.
`createPreviewCardHandle<Payload>()` connects detached or multiple links to one root without
losing payload types, while `PreviewCardViewport` enables direction-aware content and size
transitions between active links.

`PreviewCardContent` combines Portal, Positioner, Popup, and the default 12×6 Arrow. It accepts
`side`, `align`, their offsets, `container`, a custom `arrow`, and advanced `portalProps` or
`positionerProps`; pass `arrow={null}` to hide the arrow. Popup surfaces use
`appearance="raised" | "soft"` and intentionally do not expose a semantic `tone`. Use the
explicit parts when adding Backdrop or arranging an animated Viewport.

The Trigger remains a real `<a>` element and should have an actual `href`. Preview Card is only
a visual enhancement for sighted mouse and keyboard users: its content must reflect information
available at the link destination. Do not place unique, essential information or required
controls only inside the popup. Use Popover when the floating content itself must be discoverable
and interactive across input and assistive-technology modes.

### Accordion

```tsx
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '~/components/ui/primitives/accordion';

<Accordion defaultValue={['base-ui']}>
  <AccordionItem value="base-ui">
    <AccordionHeader>
      <AccordionTrigger>What is Base UI?</AccordionTrigger>
    </AccordionHeader>
    <AccordionPanel>
      <AccordionContent>
        Base UI provides accessible, unstyled primitives.
      </AccordionContent>
    </AccordionPanel>
  </AccordionItem>
</Accordion>;
```

The wrappers preserve Base UI's controlled and uncontrolled state, `multiple`, item-level
`onOpenChange`, `render`, state-based `className` and `style`, `keepMounted`, and
`hiddenUntilFound` APIs. Pass `indicator={null}` to `AccordionTrigger` to remove its default
indicator, or provide another node to replace it.

### Select

```tsx
import {
  Select,
  SelectArrow,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectScrollDownArrow,
  SelectScrollUpArrow,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';

const plans = [
  { label: 'Starter', value: 'starter' },
  { label: 'Pro', value: 'pro' },
  { label: 'Studio', value: 'studio' },
];

<Select items={plans} defaultValue="pro">
  <SelectLabel>Plan</SelectLabel>
  <SelectTrigger>
    <SelectValue placeholder="Choose a plan" />
  </SelectTrigger>
  <SelectPortal>
    <SelectPositioner>
      <SelectPopup>
        <SelectScrollUpArrow />
        <SelectArrow />
        <SelectList>
          {plans.map((plan) => (
            <SelectItem key={plan.value} value={plan.value}>
              <SelectItemText>{plan.label}</SelectItemText>
              <SelectItemIndicator />
            </SelectItem>
          ))}
        </SelectList>
        <SelectScrollDownArrow />
      </SelectPopup>
    </SelectPositioner>
  </SelectPortal>
</Select>;
```

The popup anatomy remains explicit so callers can use Base UI's positioning, backdrop,
arrow, grouping, multiple selection, transition, `render`, and state-based styling APIs
without a V2 composition hiding them. `SelectTrigger` provides a default chevron; pass
`icon={null}` to remove it. Keep `SelectItemText` and `SelectItemIndicator` explicit so an
item can contain richer content without changing its accessible text. For large,
filterable datasets, use a Combobox rather than Select.

### Input

```tsx
import { Input } from '~/components/ui/primitives/input';

<label htmlFor="display-name" className="grid gap-1.5">
  <span className="text-xs font-semibold">Display name</span>
  <Input
    id="display-name"
    controlSize="md"
    placeholder="Enter a display name"
    onValueChange={(value) => console.log(value)}
  />
</label>;
```

Inputs must have an accessible name through a native `label`, `aria-label`, or Base UI
Field. `controlSize` controls the visual size without hiding the native numeric `size`
attribute. The wrapper preserves Base UI's controlled and uncontrolled values,
`onValueChange`, `render`, ref, Field state attributes, and state-based `className` and
`style` APIs.

### Text Area

```tsx
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import { TextArea } from '~/components/ui/primitives/text-area';

<Field name="bio">
  <FieldLabel>Profile bio</FieldLabel>
  <TextArea
    controlSize="md"
    resize="vertical"
    rows={4}
    maxLength={240}
    placeholder="Share what you are building"
    onValueChange={(value) => console.log(value)}
  />
  <FieldDescription>Up to 240 characters.</FieldDescription>
</Field>;
```

Text Area uses a native `<textarea>` because Base UI does not provide a dedicated primitive.
It renders that element through `Field.Control`, matching Input's controlled `value`,
uncontrolled `defaultValue`, `onValueChange`, Field registration, validation, state data
attributes, and ref behavior. Native textarea attributes and events—including `rows`, `wrap`,
`minLength`, `maxLength`, `onChange`, and form submission—remain available.

`controlSize="sm" | "md" | "lg"` reuses `inputVariants` for the same surface, border,
focus, invalid, disabled, and read-only language while applying multiline padding and minimum
height. `resize="vertical" | "horizontal" | "both" | "none"` controls only the CSS resize
behavior and defaults to `vertical`. Every Text Area needs an accessible name through a native
label, `aria-label`, or V2 Field.

### Number Field

```tsx
import { Field, FieldLabel } from '~/components/ui/primitives/field';
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from '~/components/ui/primitives/number-field';

<Field name="amount">
  <NumberField
    defaultValue={100}
    min={0}
    max={1000}
    step={10}
    format={{ style: 'currency', currency: 'USD' }}
  >
    <NumberFieldScrubArea>
      <FieldLabel>Amount</FieldLabel>
      <NumberFieldScrubAreaCursor />
    </NumberFieldScrubArea>

    <NumberFieldGroup>
      <NumberFieldDecrement />
      <NumberFieldInput />
      <NumberFieldIncrement />
    </NumberFieldGroup>
  </NumberField>
</Field>;
```

`NumberFieldInput` shares `inputVariants` and `controlSize` with V2 Input. Root owns the
raw `number | null` value and supports locale-aware `Intl.NumberFormatOptions`, min/max,
small/default/large steps, wheel scrubbing, pointer scrubbing, controlled state, and
separate `onValueChange` and `onValueCommitted` events. All rendered parts preserve Base
UI's refs, `render`, and state-based styling APIs and integrate with V2 Field state.

This is not a prop-compatible replacement for the legacy `NumberInput` based on
`react-number-format`. Prefer `format` for currency, percent, units, grouping, and decimal
precision. Product-specific arbitrary prefixes, suffixes, or numeric-string behavior
should be handled by an explicit higher-level pattern rather than added to this primitive.

### Radio

```tsx
import { Field, FieldItem, FieldLabel } from '~/components/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components/ui/primitives/fieldset';
import { Radio, RadioGroup } from '~/components/ui/primitives/radio';

<Field name="delivery">
  <Fieldset render={<RadioGroup defaultValue="daily" />}>
    <FieldsetLegend>Alert delivery</FieldsetLegend>

    <FieldItem>
      <FieldLabel className="flex items-center gap-2.5">
        <Radio value="instant" />
        Instant
      </FieldLabel>
    </FieldItem>
    <FieldItem>
      <FieldLabel className="flex items-center gap-2.5">
        <Radio value="daily" />
        Daily digest
      </FieldLabel>
    </FieldItem>
  </Fieldset>
</Field>;
```

Radio is always used inside `RadioGroup`. The generic group owns one controlled or
uncontrolled value and preserves Base UI's roving keyboard focus, hidden native inputs,
form name, `required`, `readOnly`, `disabled`, and change event details. Compose it through
V2 `Field` and `Fieldset` for accessible group labeling, descriptions, validation, and
form-library integration.

`Radio` supplies a state-aware `RadioIndicator` by default; custom children replace it and
`null` hides it. BUI adds `size="sm" | "md" | "lg"` and
`tone="brand" | "neutral" | "danger"`. Base UI's generic `value`, `nativeButton`,
`inputRef`, `render`, refs, and state-based styling remain available. Use `nativeButton`
with `render={<button />}` for sibling labels using `htmlFor`.

### Field

```tsx
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Input } from '~/components/ui/primitives/input';

<Field name="email" validationMode="onBlur">
  <FieldLabel>Email</FieldLabel>
  <Input type="email" required placeholder="you@example.com" />
  <FieldDescription>Used for account notifications.</FieldDescription>
  <FieldError match="valueMissing">Enter your email address.</FieldError>
  <FieldError match="typeMismatch">Enter a valid email address.</FieldError>
</Field>;
```

Any Base UI form control, including the V2 `Input` and `Select`, registers with `Field`
automatically. `FieldControl` is the native input shortcut and uses the exact same
`inputVariants` and `controlSize` API as `Input`. `FieldItem` supports individual checkbox
or radio items, while `FieldValidity` exposes custom validity data through its render prop.

#### React Hook Form

Keep React Hook Form as the source of truth and forward every controller binding. In
particular, forwarding `ref` lets React Hook Form focus an invalid input.

```tsx
<Controller
  name="email"
  control={control}
  rules={{ required: 'Email is required' }}
  render={({
    field: { name, ref, value, onBlur, onChange },
    fieldState: { invalid, isTouched, isDirty, error },
  }) => (
    <Field name={name} invalid={invalid} touched={isTouched} dirty={isDirty}>
      <FieldLabel>Email</FieldLabel>
      <Input ref={ref} value={value} onBlur={onBlur} onValueChange={onChange} />
      <FieldError match={!!error}>{error?.message}</FieldError>
    </Field>
  )}
/>
```

#### TanStack Form

TanStack Form also owns validation state. A Base UI `Form` wrapper is not required.

```tsx
<form.Field name="email">
  {(field) => (
    <Field
      name={field.name}
      invalid={!field.state.meta.isValid}
      touched={field.state.meta.isTouched}
      dirty={field.state.meta.isDirty}
    >
      <FieldLabel>Email</FieldLabel>
      <Input
        value={field.state.value}
        onBlur={field.handleBlur}
        onValueChange={field.handleChange}
      />
      <FieldError match={!field.state.meta.isValid}>
        {field.state.meta.errors.join(', ')}
      </FieldError>
    </Field>
  )}
</form.Field>
```

### Fieldset

```tsx
import { Field, FieldControl, FieldLabel } from '~/components/ui/primitives/field';
import { Fieldset, FieldsetLegend } from '~/components/ui/primitives/fieldset';

<Fieldset>
  <FieldsetLegend>Billing details</FieldsetLegend>

  <Field name="company">
    <FieldLabel>Company</FieldLabel>
    <FieldControl placeholder="Enter company name" />
  </Field>

  <Field name="taxId">
    <FieldLabel>Tax ID</FieldLabel>
    <FieldControl placeholder="Enter fiscal number" />
  </Field>
</Fieldset>;
```

`Fieldset` renders a native `<fieldset>` and resets its browser-default border, padding,
and intrinsic minimum width. `FieldsetLegend` renders a stylable `<div>` whose generated
ID is connected to the root through `aria-labelledby`. Setting `disabled` on `Fieldset`
disables all nested native controls and propagates Base UI's `data-disabled` state to V2
`Field` parts. Both parts preserve Base UI's `render`, ref, state-based `className`, and
state-based `style` APIs.

### Form

```tsx
import { Button } from '~/components/ui/primitives/button';
import {
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { Form, type FormProps } from '~/components/ui/primitives/form';

type AccountValues = {
  email: string;
  username: string;
};

const [errors, setErrors] = useState<FormProps<AccountValues>['errors']>({});

<Form<AccountValues>
  errors={errors}
  validationMode="onBlur"
  onFormSubmit={async (values) => {
    const result = await createAccount(values);
    setErrors(result.errors);
  }}
  className="grid gap-4"
>
  <Field name="email">
    <FieldLabel>Email</FieldLabel>
    <FieldControl type="email" required />
    <FieldError />
  </Field>

  <Field name="username">
    <FieldLabel>Username</FieldLabel>
    <FieldControl required minLength={3} />
    <FieldError />
  </Field>

  <Button type="submit">Create account</Button>
</Form>;
```

Form renders Base UI's native `<form>` and intentionally adds no opinionated field layout;
compose spacing with `className`. It preserves `validationMode`, field-name-keyed `errors`,
typed `onFormSubmit`, native `onSubmit` and `action`, `actionsRef.validate`, `render`, ref,
and state-based `className` and `style`. `onFormSubmit` prevents native navigation and
returns the values registered by nested Base UI Fields. Use native `onSubmit` when the
consumer needs `FormData`, a framework form action, or an external form library.

Choose one validation owner for a form. Combining Base UI custom validation and an
external library's validation for the same field can produce competing error and focus
state.

#### React Hook Form

React Hook Form can use BUI `Form` directly. Connect `handleSubmit` to native `onSubmit`,
then forward the complete Controller contract so React Hook Form remains the source of
truth. The control ref is required for focusing the first invalid field.

```tsx
const { control, handleSubmit } = useForm<AccountValues>({
  defaultValues: { email: '', username: '' },
});

<Form onSubmit={handleSubmit(saveAccount)}>
  <Controller
    name="email"
    control={control}
    rules={{ required: 'Email is required.' }}
    render={({
      field: { name, ref, value, onBlur, onChange },
      fieldState: { invalid, isDirty, isTouched, error },
    }) => (
      <Field name={name} invalid={invalid} dirty={isDirty} touched={isTouched}>
        <FieldLabel>Email</FieldLabel>
        <FieldControl ref={ref} value={value} onBlur={onBlur} onValueChange={onChange} />
        <FieldError match={invalid}>{error?.message}</FieldError>
      </Field>
    )}
  />
</Form>;
```

#### TanStack Form

The Base UI handbook recommends a native `<form>` for TanStack Form because TanStack owns
submission and validation orchestration. BUI Field and control primitives remain fully
usable inside it; do not add the Base UI `errors`, `onFormSubmit`, or `validationMode`
pipeline around the same fields.

```tsx
<form
  className="w-full min-w-0"
  onSubmit={(event) => {
    event.preventDefault();
    form.handleSubmit();
  }}
>
  <form.Field name="email">
    {(field) => (
      <Field
        name={field.name}
        invalid={!field.state.meta.isValid}
        dirty={field.state.meta.isDirty}
        touched={field.state.meta.isTouched}
      >
        <FieldLabel>Email</FieldLabel>
        <FieldControl
          value={field.state.value}
          onBlur={field.handleBlur}
          onValueChange={field.handleChange}
        />
        <FieldError match={!field.state.meta.isValid}>
          {field.state.meta.errors.join(', ')}
        </FieldError>
      </Field>
    )}
  </form.Field>

  <Button type="submit">Save</Button>
</form>
```

### Scroll Area

```tsx
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '~/components/ui/primitives/scroll-area';

<ScrollArea className="h-64 w-80" size="md" tone="neutral">
  <ScrollAreaViewport fade="vertical">
    <ScrollAreaContent>{/* scrollable content */}</ScrollAreaContent>
  </ScrollAreaViewport>
  <ScrollAreaScrollbar>
    <ScrollAreaThumb />
  </ScrollAreaScrollbar>
</ScrollArea>;
```

Scroll Area keeps the viewport as a native browser scroll container while replacing only the
visual scrollbar. Keyboard scrolling, touch momentum, wheel chaining at an edge, programmatic
scrolling, RTL offsets, focusability, and browser accessibility behavior remain managed by Base
UI. `ScrollAreaContent` also observes size changes so thumb geometry stays synchronized with
dynamic content.

All six Base UI parts remain explicit. Add a second `ScrollAreaScrollbar` with
`orientation="horizontal"` for horizontal overflow, and include `ScrollAreaCorner` when both
axes are present. Root preserves `overflowEdgeThreshold`, refs, `render`, state-based
`className` and `style`, overflow data attributes, and corner CSS variables. Scrollbar preserves
`keepMounted`; Viewport exposes the overflow-distance CSS variables used by edge fades.

BUI adds `size="sm" | "md" | "lg"` and `tone="neutral" | "brand"` to Root. Scrollbar adds
`visibility="auto" | "scroll" | "always"`; `auto` appears while the area is hovered or its
axis is scrolling. Viewport adds `fade="none" | "vertical" | "horizontal"`, driven by Base
UI's live overflow distances. Horizontal fade follows logical start/end edges in both LTR and
RTL. Class names can still override every default independently.

### Drag Scroll Y

```tsx
import { DragScrollY } from '~/components/ui/patterns/drag-scroll-y';

<DragScrollY
  className="h-full rounded-none"
  contentClassName="p-6"
  viewportLabel="사이드 패널 스크롤"
  scrollbar="hidden"
>
  {/* page-specific panel content */}
</DragScrollY>;
```

This vertical pattern composes Scroll Area with mouse dragging. Give the root a bounded
height; native wheel, touch momentum, and keyboard scrolling stay available. Edge fades
follow the actual overflow distance and update when content or viewport size changes.
`showEdgeFade={false}` disables the mask. `scrollbar` defaults to `hidden`; `scroll`
shows a fading thumb only while scrolling, `auto` also reveals it on hover, and `always`
keeps it visible when content overflows. The SidePanel uses `hidden`.

`drag={false}` disables mouse dragging and keeps ordinary text selection. With dragging
enabled, vertical movement must cross 5px before scrolling; a normal link click still
works, and releasing a drag does not activate the link. Form controls, editable content,
and `[data-drag-scroll-ignore]` opt out of mouse dragging. No custom touch inertia is
applied. Root props and refs pass through to Scroll Area; `viewportClassName` and
`contentClassName` style its inner parts. Keep padding on content so masks cover the
scrolling edges instead of the panel border.

### Separator

```tsx
import { Separator } from '~/components/ui/primitives/separator';

<section>
  <p>Overview</p>
  <Separator className="my-4" />
  <p>Details</p>
</section>;

<nav className="flex h-5 items-center gap-3">
  <a href="/about">About</a>
  <Separator orientation="vertical" />
  <a href="/support">Support</a>
</nav>;
```

The default orientation is `horizontal`. Base UI supplies the separator semantics,
`aria-orientation`, `data-orientation`, `render`, and state-based `className` and `style`
APIs. A vertical separator stretches across the cross-axis of its flex or grid container;
set an explicit height with `className` when it is used in another layout context.

### Skeleton

```tsx
import { Skeleton } from '~/components/ui/primitives/skeleton';

<div aria-busy="true" className="flex gap-3">
  <span className="sr-only" role="status">
    Loading profile
  </span>
  <Skeleton className="size-10" radius="full" />
  <div className="flex-1 space-y-2">
    <Skeleton className="h-4 w-2/5" />
    <Skeleton className="h-3 w-full" />
  </div>
</div>;
```

Skeleton is a decorative native `div` and defaults to `aria-hidden="true"`. Put loading
semantics such as `aria-busy`, a live status, or an accessible label on the region whose
content is loading rather than announcing every placeholder. Width and height remain owned by
the surrounding layout through `className`.

BUI uses the shared `muted` surface instead of the legacy `accent` color. It provides
`motion="shimmer" | "pulse" | "none"` and
`radius="none" | "sm" | "md" | "lg" | "full"`; shimmer and pulse automatically stop when
reduced motion is preferred. `shimmer` and `md` are the defaults.

### Slider

```tsx
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderLabel,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from '~/components/ui/primitives/slider';

<Slider name="volume" defaultValue={40} tone="brand" size="md">
  <SliderLabel>Volume</SliderLabel>
  <SliderValue />
  <SliderControl>
    <SliderTrack>
      <SliderIndicator />
      <SliderThumb />
    </SliderTrack>
  </SliderControl>
</Slider>;
```

`Slider` preserves Base UI's scalar and array value inference, nested native range input,
form integration, locale/number formatting, vertical orientation, thumb alignment,
collision behavior, `onValueChange`, and `onValueCommitted` APIs. Its BUI-only variants
are `size="sm" | "md" | "lg"` and
`tone="brand" | "neutral" | "success" | "warning" | "danger"`.

Range sliders use one explicit thumb per value. Give every thumb its matching numeric
`index` for stable server rendering and a distinct `aria-label` when the shared label does
not distinguish the minimum and maximum controls:

```tsx
<Slider defaultValue={[20, 80]} thumbAlignment="edge">
  <SliderLabel>Price range</SliderLabel>
  <SliderControl>
    <SliderTrack>
      <SliderIndicator />
      <SliderThumb index={0} aria-label="Minimum price" />
      <SliderThumb index={1} aria-label="Maximum price" />
    </SliderTrack>
  </SliderControl>
</Slider>
```

### Switch

```tsx
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';
import { Switch } from '~/components/ui/primitives/switch';

<Field name="live-prices">
  <FieldLabel className="flex items-center justify-between gap-4">
    Live price updates
    <Switch defaultChecked />
  </FieldLabel>
  <FieldDescription>Refresh prices as new trades arrive.</FieldDescription>
</Field>;
```

Use Switch for an on/off setting that takes effect immediately; use Checkbox when the
value is one selection within a form or group. `Switch` renders Base UI's
wrapping-label-friendly `<span>` control and adjacent hidden native input, and supplies a
`SwitchThumb` by default. Pass custom children to replace it or `null` to hide it.

`checked`, `defaultChecked`, `onCheckedChange`, `readOnly`, `required`, `inputRef`, form
values, `render`, refs, and state-based styling remain available. BUI adds
`size="sm" | "md" | "lg"` and `tone="brand" | "neutral" | "danger"`. For sibling labels
using `htmlFor`, use Base UI's `nativeButton` with `render={<button />}` rather than the
default span.

### Tabs

```tsx
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from '~/components/ui/primitives/tabs';

<Tabs defaultValue="overview" appearance="pill" size="md" tone="brand">
  <TabsList>
    <TabsTab value="overview">Overview</TabsTab>
    <TabsTab value="activity">Activity</TabsTab>
    <TabsIndicator />
  </TabsList>
  <TabsPanel value="overview">Workspace overview</TabsPanel>
  <TabsPanel value="activity">Recent activity</TabsPanel>
</Tabs>;
```

Tabs preserves Base UI's controlled and uncontrolled values, automatic fallback reasons,
horizontal and vertical orientation, RTL-aware navigation, `activateOnFocus`, `loopFocus`,
disabled tabs, refs, `render`, state-based styling, and panel `keepMounted` transitions. Use
`nativeButton={false}` with `render={<a />}` when a tab must render as a link.

Indicator remains an explicit child of `TabsList`. This keeps custom indicators and Base UI's
`renderBeforeHydration` option available, and exposes `--active-tab-left`,
`--active-tab-top`, `--active-tab-width`, and `--active-tab-height` for complete geometry
control. Panel transitions use `data-starting-style`, `data-ending-style`, and
`data-activation-direction`, with directional movement removed under reduced-motion settings.

BUI adds `appearance="pill" | "underline"`, `size="sm" | "md" | "lg"`, and
`tone="brand" | "neutral"` to Root. Vertical orientation automatically changes the root flow,
list border, indicator axis, and keyboard direction. For long horizontal lists, render
`TabsList` as V2 `ScrollAreaViewport` and place it inside `ScrollArea`; the element remains both
the semantic tab list and native scroll viewport.

### Toggle

```tsx
import { Toggle } from '~/components/ui/primitives/toggle';

<Toggle aria-label="Favorite market" defaultPressed appearance="ghost" tone="brand">
  <HeartIcon />
</Toggle>;
```

Toggle is a two-state action button and exposes its state through `aria-pressed` and
`data-pressed`. Controlled `pressed`, uncontrolled `defaultPressed`, `onPressedChange`,
disabled state, `nativeButton`, refs, `render`, and state-based `className` and `style` remain
Base UI APIs. The render function receives the current pressed state and can swap icons or
content without duplicating state.

BUI adds `appearance="ghost" | "soft" | "outline"`,
`size="xs" | "sm" | "md" | "lg"`, and
`tone="brand" | "neutral" | "danger"`. Icon-only toggles require an `aria-label`. Toggle is
an immediate UI control rather than a native form value; use Checkbox or Switch when the state
must participate in form submission.

### Toggle Group

```tsx
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';

<ToggleGroup defaultValue={['left']} aria-label="Text alignment">
  <Toggle value="left" aria-label="Align left" />
  <Toggle value="center" aria-label="Align center" />
  <Toggle value="right" aria-label="Align right" />
</ToggleGroup>;
```

Toggle Group owns a typed string-array value even in single-selection mode. Set `multiple` for
independent selections. Controlled and uncontrolled values, cancellable change details,
horizontal or vertical orientation, `loopFocus`, Home and End navigation, disabled state,
generic value inference, refs, `render`, and state-based styling remain available. A Toggle
inside the group should always have an explicit unique `value`.

Group-level appearance, size, and tone are inherited by child Toggles; an individual Toggle
prop overrides the inherited value. `attached={true}` renders a compact segmented container,
while `attached={false}` leaves spacing between independent controls. The group does not add a
separate item abstraction, so standalone and grouped controls use the same Toggle API.

### Toolbar

```tsx
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
} from '~/components/ui/primitives/toolbar';

<Toolbar aria-label="Editor tools" appearance="raised" tone="brand">
  <ToolbarGroup aria-label="History">
    <ToolbarButton aria-label="Undo">Undo</ToolbarButton>
    <ToolbarButton aria-label="Redo">Redo</ToolbarButton>
  </ToolbarGroup>
  <ToolbarSeparator />
  <ToolbarButton aria-label="More actions">More</ToolbarButton>
</Toolbar>;
```

Toolbar preserves Base UI's roving focus, horizontal and vertical navigation, `loopFocus`,
disabled and focusable-when-disabled behavior, automatic perpendicular separators, refs,
`render`, and state-based `className` and `style`. `ToolbarButton` can render Toggle, Menu,
Select, Dialog, and other popup triggers; for Tooltip, render `ToolbarButton` through
`TooltipTrigger`. `ToolbarInput` can render a Number Field input, and `ToolbarLink` participates
in the same keyboard sequence.

BUI adds `appearance="raised" | "soft" | "plain"`,
`size="sm" | "md" | "lg"`, and `tone="neutral" | "brand" | "danger"` to Root. Size and tone
are inherited by Button, Input, and Link and can be overridden locally. Buttons add
`appearance="ghost" | "soft" | "outline"`; Input supports `outline`, `soft`, and `ghost`;
Link supports `plain` and `ghost`.

Give each toolbar an accessible label. In a horizontal toolbar, use no more than one text input
and place it last because Left and Right Arrow otherwise conflict with text-cursor navigation.

### Toast

```tsx
import { ToastProvider, useToast } from '~/components/ui/primitives/toast';

function SaveButton() {
  const toast = useToast();

  return (
    <button
      onClick={() =>
        toast.add({
          title: 'Portfolio saved',
          description: 'Your allocation changes are now live.',
          appearance: 'soft',
          tone: 'brand',
          size: 'md',
        })
      }
    >
      Save
    </button>
  );
}

<ToastProvider limit={5} timeout={5000}>
  <SaveButton />
</ToastProvider>;
```

The existing `~/hooks/use-toast` implementation remains valid in Base UI 1.7:
`Toast.createToastManager()` and `Toast.useToastManager` are still the official global-manager
and reactive hook APIs. V2 `ToastProvider` uses that same exported manager by default, so the
root provider can move to V2 without changing existing `useToast` call sites. Import the V2
`useToast` when new calls need top-level `appearance`, `tone`, `size`, or `icon` options. The V2
hook stores these fields under `toast.data.bui` and otherwise preserves Base UI's data and
manager contract. The exported `toast` helper provides the same typed API outside React. Set
`useGlobalManager={false}` to retain Base UI's provider-local manager behavior when isolation is
preferred.

Toast preserves Base UI's Provider, Portal, Viewport, Root, Content, Title, Description, Close,
Action, Positioner, and Arrow parts, plus add, update, close, promise, deduplication by `id`,
timeouts, priority announcements, limits, F6 focus navigation, swipe dismissal, actions, and
custom data. `layout="stacked"` is the default; use a separate Provider and manager with
`layout="anchored"` for feedback positioned against an element.

Stacked toasts combine opacity with a bottom-up transform when entering and return below the
viewport when closing normally. Swipe dismissal continues in the gesture direction, while
reduced-motion preferences keep the transition minimal. Passing `actionProps` adds actions such
as Undo. Adding the same `id` updates the mounted toast, resets its timeout, and uses Base UI's
incrementing `updateKey` to replay a short pulse without creating a duplicate.

BUI currently provides `appearance="solid" | "soft" | "outline"`,
`tone="neutral" | "brand" | "success" | "warning" | "danger"`, and
`size="sm" | "md" | "lg"`. Base UI's free-form `type` remains available. A
`type="success"` toast automatically uses the success tone and default check icon unless an
explicit `tone` or `icon` is supplied. This also styles the success state produced by
`toast.promise()`. Other status types are not yet mapped automatically; `loading`, `info`, and
`error` tone/icon policies can be added without changing the manager API. In particular,
`type="warning"` is not yet automatically mapped to `tone="warning"`.

### Tooltip

```tsx
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';

<TooltipProvider>
  <Tooltip>
    <TooltipTrigger aria-label="Copy address">Copy</TooltipTrigger>
    <TooltipContent side="top">Copy address</TooltipContent>
  </Tooltip>
</TooltipProvider>;
```

Tooltip preserves Base UI's controlled and uncontrolled open state, cancellable change
details, shared Provider delays, hoverable popup option, cursor tracking, imperative actions,
collision-aware positioning, custom anchors, portals, refs, `render`, and state-based styling.
`createTooltipHandle<Payload>()` connects detached or multiple triggers to one root while
keeping payloads typed. `TooltipViewport` enables direction-aware transitions when that shared
popup changes content.

BUI adds `appearance="solid" | "soft"`,
`tone="neutral" | "brand" | "warning" | "danger"`, and `size="sm" | "md"` to
`TooltipPopup`; positioning and trigger composition remain independent.
`TooltipContent` combines Portal, Positioner, Popup, and the correctly positioned default Arrow
for common cases. It accepts `side`, `align`, their offsets, `container`, custom `arrow`, and
advanced `portalProps` or `positionerProps`; use the explicit parts when arranging custom popup
content or `TooltipViewport`.
When animating content between multiple triggers, set the Positioner's width and height from
`--positioner-width` and `--positioner-height` as shown in the BUI workshop.

Tooltips are supplementary visual labels, not accessible names or containers for essential
information. Give every trigger an `aria-label` matching the tooltip text. Use inline
description text or a Popover when touch and screen-reader users must be able to discover the
content.

## Patterns

### Lazy Image

```tsx
import { LazyImage } from '~/components/ui/patterns/lazy-image';

<LazyImage
  src={image.url}
  srcSet={image.srcSet}
  sizes="(max-width: 768px) 100vw, 720px"
  alt={image.alt}
  placeholder={<Blurhash hash={image.blurhash} width="100%" height="100%" />}
  refreshUrl={() => refreshSignedUrl(image.id)}
  className="aspect-video w-full rounded-lg"
  imageClassName="h-full w-full object-cover"
/>;
```

Lazy Image belongs to `ui/patterns`, not `ui/primitives`: it composes the native image
element, Skeleton, loading transitions, and expired-URL recovery into a reusable behavior.
It preserves native image props such as `srcSet`, `sizes`, `loading`, `decoding`, refs, and
load/error handlers. Its `data-status` is `loading`, `refreshing`, `loaded`, or `error`;
`onStatusChange` exposes the same lifecycle to product code. URL refresh is attempted once by
default and can either return a replacement URL or update the controlled `src` in the parent.
Use `placeholder` for a BlurHash or custom loading preview and `errorFallback` for a terminal
failure state.

## Post renderer

The Post renderer is a domain component that reads stored `PostDocumentV1` documents.
It uses interactive components from `ui/primitives` and public semantic color tokens,
while preserving semantic HTML for document structures such as headings, paragraphs,
lists, and tables.

```tsx
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';

<PostDocumentRenderer
  document={document}
  assets={{ filesById, codeHtmlsById }}
  presentation={{ variant: 'feed', mentionMode: 'link' }}
  media={{
    maxHeight: 360,
    linkPreviewMaxHeight: 180,
    onImageFullscreen: ({ url, fileId }) => openImage({ url, fileId }),
    onRefreshFile: (fileId) => refreshFile(fileId),
  }}
  clamp={{
    lines: 8,
    showExpand: true,
    blockMaxHeight: { table: 180, code: 180 },
  }}
/>;
```

Options are grouped by responsibility. `assets` contains files and highlighted code
HTML. `media` controls media presentation and external callbacks. `presentation`
selects the `article` or `feed` layout and the `link` or `none` mention mode. When a
callback refreshes file URLs, pass updated `assets.filesById` to reflect the changes.
The renderer does not call file APIs or global stores directly.

Clicking an image opens the built-in viewer over a dark backdrop. The viewer preserves
the image's natural size and scales it down proportionally only when it exceeds the
viewport. Close it with the top-right X button, Escape, or a click outside the image.
Providing `media.onImageFullscreen` invokes that callback instead of the built-in viewer.

Code highlighting defaults to `presentation.codeHighlight: 'auto'`. HTML supplied through
`assets.codeHtmlsById` by the trusted server highlighter is displayed immediately. Without
server HTML, the renderer outputs plain code during SSR, then highlights visible blocks
sequentially in a single browser Worker. Hidden measurement blocks never start Worker
jobs. `presentation.codeHighlight: 'plain'` displays plain code even when server HTML exists.

The server and Worker share the language registry in `app/lib/shiki`, the JavaScript
ES2018 regex engine, and the `one-light`/`tokyo-night` dual themes. CSS variables switch
the theme without re-highlighting. Plain code and highlighted HTML share font metrics and
line height, and the copy action always uses the full original source. The existing
`buildCodeHtmlsById` return shape remains unchanged. Its optional single-theme argument
is accepted for compatibility, but the result always includes both themes.

The server keeps a process-local result cache of up to 128 entries/8 MiB and shares
identical in-flight requests. The browser reuses up to 32 entries/1,000,000 characters,
including source keys, and limits queued jobs to 16. Missing or unsupported languages,
code exceeding 50,000 characters, 1,000 lines, or 2,000 characters per line, Worker loading
failures, and jobs exceeding the 8-second deadline all fall back to plain code. A timeout
stops only the affected job; Worker creation or loading failures disable repeated retries
for the current page. Bump `CODE_HIGHLIGHT_VERSION` when changing Shiki, grammars, themes,
or engine settings.

Omit `clamp` or pass `false` to display the full document. `clamp.lines` is the preview
budget combining text lines and media block costs; its default is 5. `blockMaxHeight`
limits code and table heights, with a default of 240px for each. `showExpand: false`
hides the expand button. Changes to the document's block IDs reset the expanded state.
Use a React `key` to distinguish separate documents that reuse the same block IDs. The
renderer remeasures actual heights when the parent changes the content width or media loads.

To display existing post translations, pass
`translation={{ byBlockId, postLang, locale }}`. Omitting `locale` displays the original
content. The caller chooses and supplies the user's preferred language; the renderer
does not read it automatically from the root loader or a locale hook. Buttons and status
messages currently use Korean literals. For arbitrary HTML/Embed content, SSR returns a
safe loading placeholder, and the browser renders DOMPurify-sanitized content after hydration.

Render individual blocks with `PostBlockRenderer`, passing `block` and the same option
groups. Checklists read `ListBlock.kind: 'check'` and each item's `checked` value and display
them as read-only. Paywall behavior and the editor are separate areas outside the scope
of this renderer redesign.

## Development workshop

Run the development server and open `/__bui`. The workshop route only exists when
`NODE_ENV` is `development`; production route manifests exclude it.

The code-based component tree lives in
`app/routes/dev/boutlet-ui/component-catalog.ts`. Add a route-local story component and
register it in that catalog to expose a new primitive or pattern. Every story owns its
typed controls so component-specific props are not forced into a global control model.
Keep this README in English. Write workshop story descriptions, control labels, example
content, feedback, and accessible labels in Korean for developers and stakeholders.
Component names, API identifiers, navigation labels, and the workshop header may remain
in English. Primitive stories live in `stories/primitives`; Post stories live in `stories/post`.

The `Post` menu below `Primitives` exposes individual blocks and complete documents.
Open routes such as `/__bui/post/heading`, `/__bui/post/image`, or `/__bui/post/document`
directly. Post stories use typed local fixtures from `stories/post`. Media examples use
SVGs and generated video from `public/__bui/fixtures`. Story callbacks and the refresh
completion button simulate image URL renewal without calling external media or file APIs.
The Document story lets you change width, theme, and preview line count, and verify that
switching documents resets the expanded state.

The Code story (`/__bui/post/code`) compares server-generated HTML, browser Worker
highlighting, and plain text for the same language and source length. It also provides
theme, width, and height-limit controls. Server examples are static fixtures generated by
the actual shared highlighter. After changing its configuration, regenerate them with
`yarn fixtures:code-highlight`. Run `yarn test:code-highlight` to check language handling,
cache behavior, Worker scheduling, and server builder regressions.

Run the renderer regression tests with `yarn test:post-renderer`. The tests cover
mixed-block clamp planning, nested checklist height bounds, document normalization,
SSR output, content-translation validation, and media metadata fallbacks.
