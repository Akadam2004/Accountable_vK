import { ToggleGroup } from "radix-ui";

type Option = { value: string; label: string };

type Props = {
  /** The group's name, or the id of the visible label that names it. */
  label?: string;
  labelledBy?: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
};

/** A row of toggle buttons, one always chosen: the status filter, the activity type. */
export function SegmentedControl({ label, labelledBy, value, options, onChange }: Props) {
  return (
    <ToggleGroup.Root
      type="single"
      className="segmented"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      {options.map((option) => (
        <ToggleGroup.Item key={option.value} value={option.value} className="segmented__item">
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
