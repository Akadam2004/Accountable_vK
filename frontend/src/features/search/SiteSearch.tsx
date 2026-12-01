import { Search } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { StageBadge } from "../../ui/StageBadge";
import { useSearch } from "./api";
import { announcement, groupsOf, noMatches, type Group, type Option } from "./results";
import "./search.css";

export const SEARCH_LABEL = "Search organizations, contacts and deals";

/** The next row to highlight going down (1) or up (-1), round from the end to the start. */
function step(current: number, by: 1 | -1, count: number): number {
  if (count === 0) return -1;
  if (current === -1) return by === 1 ? 0 : count - 1;
  return (current + by + count) % count;
}

type ResultsProps = {
  id: string;
  groups: Group[];
  highlighted: Option | undefined;
  optionId: (option: Option) => string;
  onHighlight: (option: Option) => void;
  onOpen: (option: Option) => void;
};

/** The panel's groups, each with its label, then its rows (4.6 Search results). */
function Results({ id, groups, highlighted, optionId, onHighlight, onOpen }: ResultsProps) {
  return (
    <div className="site-search__panel" id={id} role="listbox" aria-label="Search results">
      {groups.map((group) => (
        <ul key={group.kind} role="group" aria-labelledby={`${id}-${group.kind}`}>
          <li role="presentation" id={`${id}-${group.kind}`} className="site-search__label">
            {group.label}
          </li>
          {group.options.map((option) => (
            <li
              key={option.key}
              id={optionId(option)}
              role="option"
              tabIndex={-1}
              aria-selected={option === highlighted}
              className="site-search__option"
              onMouseMove={() => onHighlight(option)}
              onClick={() => onOpen(option)}
              // A row pressed with the mouse takes the focus, so Enter opens it from there too.
              onKeyDown={(event) => {
                if (event.key === "Enter") onOpen(option);
              }}
            >
              {option.type === "record" ? (
                <>
                  <span className="site-search__name">{option.name}</span>
                  {option.detail && <span className="site-search__detail">{option.detail}</span>}
                  {option.stage && (
                    <span className="site-search__stage">
                      <StageBadge stage={option.stage} />
                    </span>
                  )}
                </>
              ) : (
                <span className="site-search__all">{option.label}</span>
              )}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/**
 * The search in the top bar, which finds any organization, contact or deal by part of its name
 * (spec 2.9). It follows the WAI-ARIA combobox pattern: the focus stays in the box, and the
 * highlighted row is named by `aria-activedescendant` (S5).
 */
export function SiteSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const id = useId();
  const panelId = `${id}-results`;

  const typed = text.trim();
  const search = useSearch(typed);
  const found = typed ? search.data : undefined;
  const groups = found ? groupsOf(found, typed) : [];
  const options = groups.flatMap((group) => group.options);
  const shown = open && found !== undefined;
  const highlighted = shown ? options[active] : undefined;
  const optionId = (option: Option) => `${id}-${option.key}`;
  // A reply for an earlier text stays on screen until this one's arrives, but isn't announced.
  const current = shown && !search.isPlaceholderData;

  const highlightedId = highlighted ? optionId(highlighted) : undefined;
  useEffect(() => {
    if (highlightedId)
      document.getElementById(highlightedId)?.scrollIntoView?.({ block: "nearest" });
  }, [highlightedId]);

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function openOption(option: Option) {
    setText("");
    close();
    navigate(option.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!shown) setOpen(true);
      else
        setActive((current) => step(current, event.key === "ArrowDown" ? 1 : -1, options.length));
    } else if (event.key === "Enter" && highlighted) {
      event.preventDefault();
      openOption(highlighted);
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (shown) close();
      else setText("");
    }
  }

  return (
    // The results close when the focus leaves the box and its results, such as on a click
    // anywhere else. A row pressed with the mouse takes the focus, so they stay open for it.
    <div
      className="site-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <Search size={16} aria-hidden="true" className="search__icon" />
      <input
        type="text"
        role="combobox"
        className="search__input site-search__input"
        placeholder={SEARCH_LABEL}
        aria-label={SEARCH_LABEL}
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? panelId : undefined}
        aria-activedescendant={highlightedId}
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
      />
      {shown &&
        (groups.length > 0 ? (
          <Results
            id={panelId}
            groups={groups}
            highlighted={highlighted}
            optionId={optionId}
            onHighlight={(option) => setActive(options.indexOf(option))}
            onOpen={openOption}
          />
        ) : (
          <div className="site-search__panel" id={panelId}>
            <p className="site-search__none">{current ? noMatches(typed) : null}</p>
          </div>
        ))}
      <div role="status" className="visually-hidden">
        {current ? announcement(found, typed) : ""}
      </div>
    </div>
  );
}
