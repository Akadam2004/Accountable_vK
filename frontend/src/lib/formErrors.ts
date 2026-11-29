import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "./api";

/**
 * Puts the server's per-field messages under their fields. Returns the message for the
 * top of the form when some error has no field to go under, or null when all were placed.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  let unplaced = error.errors.length === 0;
  for (const { field, message } of error.errors) {
    if (fields.includes(field)) setError(field as Path<T>, { type: "server", message });
    else unplaced = true;
  }
  return unplaced ? error.detail : null;
}
