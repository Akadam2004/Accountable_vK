import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { get, remove } from "../lib/api";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  deleteButtonLabel,
  deletedMessage,
  deleteSentence,
  type DeleteImpact,
  type RecordKind,
} from "./deleteMessage";
import { useToast } from "./Toaster";

const LIST_PATHS: Record<RecordKind, string> = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
  activity: "/activities",
};

const QUERY_KEYS: Record<RecordKind, string> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
  activity: "activities",
};

type Props = {
  kind: RecordKind;
  id: number;
  /** "Northwind Ltd", or "this call" for an activity. */
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * The delete dialog every record uses (spec 2.3a). It says what happens to the linked
 * records, deletes, toasts, and goes back to the list when the open record was deleted.
 */
export function DeleteRecordDialog({ kind, id, name, open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const recordPath = `${LIST_PATHS[kind]}/${id}`;

  const impact = useQuery({
    queryKey: ["delete-impact", kind, id],
    queryFn: () => get<DeleteImpact>(`${recordPath}/delete-impact`),
    enabled: open,
    gcTime: 0,
  });

  const deletion = useMutation({
    mutationFn: () => remove(recordPath),
    // Neither the deleted record's page nor this dialog may fetch it again on the refresh
    // after this change: it's gone, and the 404 would only be noise.
    meta: {
      skipRefresh: [
        [QUERY_KEYS[kind], id],
        ["delete-impact", kind, id],
      ],
    },
    onSuccess: () => {
      onOpenChange(false);
      toast(deletedMessage(kind));
      if (pathname === recordPath) navigate(LIST_PATHS[kind]);
    },
    onError: (error) => toast(error.message, "error"),
  });

  const description = impact.isPending
    ? "Checking what's linked to it."
    : impact.isError
      ? impact.error.message
      : deleteSentence(kind, impact.data);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${name}?`}
      description={description}
      confirmLabel={deleteButtonLabel(kind)}
      onConfirm={() => deletion.mutate()}
      busy={deletion.isPending || impact.isPending}
    />
  );
}
