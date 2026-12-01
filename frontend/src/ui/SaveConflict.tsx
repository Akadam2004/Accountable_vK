import { useState } from "react";
import { get } from "../lib/api";
import type { FormProblem } from "../lib/formErrors";
import { Button } from "./Button";

type Props = { problem: FormProblem | null; onReload: () => void };

/**
 * The form's error box. When someone else changed the record first, it says who and offers
 * "Reload", which brings in their changes in place of what was typed (spec 2.1h, 4.7).
 */
export function SaveConflict({ problem, onReload }: Props) {
  if (!problem) return null;
  return (
    <div className="form-error save-conflict" role="alert">
      <p>{problem.message}</p>
      {problem.reload && (
        <Button className="save-conflict__reload" onClick={onReload}>
          Reload
        </Button>
      )}
    </div>
  );
}

type Versioned = { id: number; version: number };

/**
 * An edit's footing (spec 2.1h, C26): the version it started from, which its save sends,
 * kept as it was when the form opened even if the record refreshes behind it; the problem
 * with its last save; and Reload, which takes the saved record from `path` and starts the
 * edit again from it with `restart`.
 */
export function useEdit<T extends Versioned>(
  record: T | undefined,
  path: string,
  restart: (latest: T) => void,
) {
  const [version, setVersion] = useState(record?.version);
  const [problem, setProblem] = useState<FormProblem | null>(null);

  async function reload() {
    if (!record) return;
    try {
      const latest = await get<T>(`${path}/${record.id}`);
      setVersion(latest.version);
      restart(latest);
      setProblem(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Try again.";
      setProblem({ message, reload: false });
    }
  }

  return { version, problem, setProblem, reload };
}
