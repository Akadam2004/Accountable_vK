import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { get, remove } from "../lib/api";
import { refusal, type FormProblem } from "../lib/formErrors";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  deleteButtonLabel,
  deletedMessage,
  deleteSentence,
  type DeleteImpact,
  type RecordKind,
} from "./deleteMessage";
import { SaveConflict } from "./SaveConflict";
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
  /** The version on screen, which the delete sends (spec 2.1h). */
  version: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * The delete dialog every record uses (spec 2.3a). It says what happens to the linked
 * records, deletes, toasts, and goes back to the list when the open record was deleted.
 * A delete refused because someone else changed the record says who, with "Reload".
 */
export function DeleteRecordDialog({ kind, id, name, version, open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const recordPath = `${LIST_PATHS[kind]}/${id}`;

  // The version the delete starts from is the one on screen when the dialog opened.
  const [opening, setOpening] = useState({ open, version });
  const [problem, setProblem] = useState<FormProblem | null>(null);
  if (opening.open !== open) {
    setOpening({ open, version });
    setProblem(null);
  }

  const impact = useQuery({
    queryKey: ["delete-impact", kind, id],
    queryFn: () => get<DeleteImpact>(`${recordPath}/delete-impact`),
    enabled: open,
    gcTime: 0,
  });

  const deletion = useMutation({
    mutationFn: () => remove(`${recordPath}?version=${opening.version}`),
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
    onError: (error) => {
      const refused = refusal(error, kind);
      if (refused) setProblem(refused);
      else toast(error.message, "error");
    },
  });

  /** Their changes, the new version and the counts, so the delete can be made again. */
  async function reload() {
    try {
      const latest = await get<{ version: number }>(recordPath);
      setOpening({ open, version: latest.version });
      setProblem(null);
      await queryClient.invalidateQueries();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Try again.";
      setProblem(refusal(error, kind) ?? { message, reload: false });
    }
  }

  const description = problem ? (
    <SaveConflict problem={problem} onReload={reload} />
  ) : impact.isPending ? (
    "Checking what's linked to it."
  ) : impact.isError ? (
    impact.error.message
  ) : (
    deleteSentence(kind, impact.data)
  );

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${name}?`}
      description={description}
      confirmLabel={deleteButtonLabel(kind)}
      onConfirm={() => deletion.mutate()}
      busy={deletion.isPending || impact.isPending || problem !== null}
    />
  );
}
