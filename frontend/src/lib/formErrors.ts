import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "./api";

/** What a form or the delete dialog shows above its fields after a save goes wrong. */
export type FormProblem = {
  message: string;
  /** Someone else changed the record first, so "Reload" can bring in their changes. */
  reload: boolean;
};

/**
 * A save or a delete refused because of someone else (spec 2.1h, 4.7): they changed the
 * record after it was opened, and the API's message says who, or they deleted it.
 * `noun` is the kind of record, as in "This deal has been deleted."
 */
export function refusal(error: unknown, noun: string): FormProblem | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 409) return { message: error.detail, reload: true };
  if (error.status === 404) return { message: `This ${noun} has been deleted.`, reload: false };
  return null;
}

/**
 * Puts the server's per-field messages under their fields. Returns what to show at the top
 * of the form: a refusal, or a message with no field to go under, or null when every
 * message was placed.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  noun: string,
): FormProblem | null {
  const refused = refusal(error, noun);
  if (refused) return refused;
  if (!(error instanceof ApiError))
    return { message: "Something went wrong. Try again.", reload: false };
  let unplaced = error.errors.length === 0;
  for (const { field, message } of error.errors) {
    if (fields.includes(field)) setError(field as Path<T>, { type: "server", message });
    else unplaced = true;
  }
  return unplaced ? { message: error.detail, reload: false } : null;
}
