import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Echoes } from "../lib/echoes";

type Props = { label: string; value: string; onChange: (value: string) => void };

/** "Search deals", matching as you type (spec T1). */
export function SearchBox({ label, value, onChange }: Props) {
  // The box keeps its own text, and the address catches up behind it. Only a change made
  // elsewhere, such as Back, replaces what's in the box.
  const [text, setText] = useState(value);
  const echoes = useRef(new Echoes());
  useEffect(() => {
    if (!echoes.current.isEcho(value)) setText(value);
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
          echoes.current.sent(event.target.value);
          setText(event.target.value);
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
