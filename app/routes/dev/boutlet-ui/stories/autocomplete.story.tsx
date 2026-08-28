import { SearchIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Autocomplete,
  AutocompleteArrow,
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
  AutocompleteValue,
} from '~/components-v2/ui/primitives/autocomplete';
import { Field, FieldDescription, FieldLabel } from '~/components-v2/ui/primitives/field';

import { PreviewCanvas, StorySection } from '../components/component-preview';

type ComponentOption = {
  name: string;
  category: string;
};

const componentOptions: ComponentOption[] = [
  { name: 'Accordion', category: 'Disclosure' },
  { name: 'Autocomplete', category: 'Input' },
  { name: 'Button', category: 'Action' },
  { name: 'Combobox', category: 'Input' },
  { name: 'Field', category: 'Form' },
  { name: 'Fieldset', category: 'Form' },
  { name: 'Input', category: 'Input' },
  { name: 'Number Field', category: 'Input' },
  { name: 'Select', category: 'Input' },
  { name: 'Separator', category: 'Layout' },
];

export function AutocompleteStory() {
  const [query, setQuery] = useState('');

  return (
    <StorySection
      title="Suggestions"
      description="Type a free-form value or accept a matching component suggestion with pointer or keyboard navigation."
    >
      <PreviewCanvas>
        <Field name="component-search" className="mx-auto max-w-sm">
          <FieldLabel>Find a component</FieldLabel>

          <Autocomplete
            items={componentOptions}
            value={query}
            itemToStringValue={(item) => item.name}
            openOnInputClick
            onValueChange={setQuery}
          >
            <AutocompleteInputGroup>
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <AutocompleteInput className="pl-9" placeholder="e.g. Field" />
              <AutocompleteClear aria-label="Clear search" />
              <AutocompleteTrigger aria-label="Show suggestions" />
            </AutocompleteInputGroup>

            <AutocompletePortal>
              <AutocompletePositioner sideOffset={6}>
                <AutocompletePopup>
                  <AutocompleteArrow />
                  <AutocompleteEmpty>No components found.</AutocompleteEmpty>
                  <AutocompleteList>
                    {(item: ComponentOption) => (
                      <AutocompleteItem key={item.name} value={item}>
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {item.name}
                        </span>
                        <span className="rounded-full bg-neutral-soft px-2 py-0.5 text-[10px] font-semibold text-neutral-text">
                          {item.category}
                        </span>
                      </AutocompleteItem>
                    )}
                  </AutocompleteList>
                </AutocompletePopup>
              </AutocompletePositioner>
            </AutocompletePortal>

            <AutocompleteValue>
              {(value) => (
                <FieldDescription>
                  Free-form value: {value || 'empty'} · Suggestions do not create
                  selection state.
                </FieldDescription>
              )}
            </AutocompleteValue>
          </Autocomplete>
        </Field>
      </PreviewCanvas>
    </StorySection>
  );
}
