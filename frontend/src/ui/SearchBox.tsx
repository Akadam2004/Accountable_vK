import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = { label: string; value: string; onChange: (value: string) => void };

/** "Search deals", matching as you type (spec T1). */
export function SearchBox({ label, value, onChange }: Props) {
  // The box keeps its own text. The address it's saved in updates a moment later, and
  // taking each keystroke back from it would drop letters typed quickly.
  const [text, setText] = useState(value);
  const sent = useRef(value);
  useEffect(() => {
    // A change from elsewhere, such as Back, replaces what's in the box.
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  return (
    <div className="search">
      <Search size={16} aria-hidden="true" className="search__icon" />
      <input
        type="search"
        className="search__input"
        placeholder={label}
        aria-label={label}
        value={text}
        onChange={(event) => {
          sent.current = event.target.value;
          setText(event.target.value);
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
