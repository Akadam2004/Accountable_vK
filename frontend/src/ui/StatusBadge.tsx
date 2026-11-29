import { STATUS_COLOURS, STATUS_NAMES, type Status } from "../lib/stages";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="badge" style={STATUS_COLOURS[status]}>
      {STATUS_NAMES[status]}
    </span>
  );
}
