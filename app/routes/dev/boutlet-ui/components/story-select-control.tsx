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
} from '~/components-v2/ui/primitives/select';

export type StorySelectOption<Value extends string> = {
  label: string;
  value: Value;
};

export type StorySelectControlProps<Value extends string> = {
  label: string;
  options: readonly StorySelectOption<Value>[];
  value: Value;
  onValueChange: (value: Value) => void;
};

export function StorySelectControl<Value extends string>({
  label,
  onValueChange,
  options,
  value,
}: StorySelectControlProps<Value>) {
  return (
    <Select<Value>
      items={options}
      value={value}
      onValueChange={(nextValue) => {
        if (nextValue !== null) {
          onValueChange(nextValue);
        }
      }}
    >
      <SelectLabel>{label}</SelectLabel>
      <SelectTrigger size="sm" className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectPortal>
        <SelectPositioner alignItemWithTrigger={false} sideOffset={6}>
          <SelectPopup>
            <SelectScrollUpArrow />
            <SelectArrow />
            <SelectList>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <SelectItemText>{option.label}</SelectItemText>
                  <SelectItemIndicator />
                </SelectItem>
              ))}
            </SelectList>
            <SelectScrollDownArrow />
          </SelectPopup>
        </SelectPositioner>
      </SelectPortal>
    </Select>
  );
}
