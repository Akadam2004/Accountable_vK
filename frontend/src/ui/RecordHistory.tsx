import { formatDate } from "../lib/dates";
import "./recordHistory.css";

/** Who added a record and who last changed it, as every record sends them (spec 2.1b). */
export type Recorded = {
  created_at: string;
  updated_at: string;
  created_by_name: string | null;
  updated_by_name: string | null;
  version: number;
};

function line(what: string, name: string | null, when: string) {
  return name ? `${what} by ${name}, ${formatDate(when)}` : `${what} ${formatDate(when)}`;
}

/**
 * The end of a record page's details (spec R5, 4.7): "Added by Alex Morgan, 12 Mar 2026",
 * then, once it has changed since, "Last changed by Jordan Blake, 28 Nov 2026". When no one
 * is known, the name is left out.
 */
export function RecordHistory({ record }: { record: Recorded }) {
  return (
    <div className="record-history">
      <p>{line("Added", record.created_by_name, record.created_at)}</p>
      {record.version > 1 && (
        <p>{line("Last changed", record.updated_by_name, record.updated_at)}</p>
      )}
    </div>
  );
}
