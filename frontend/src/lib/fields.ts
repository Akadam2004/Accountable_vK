// The Zod pieces the forms share. They mirror `backend/crm/fields.py`, with the same
// messages, so the browser and the server word every error the same way.
// Form values are strings; these parse them into what the API takes.

import { z } from "zod";

export const MESSAGES = {
  nameRequired: "Name is required.",
  descriptionRequired: "Description is required.",
  email: "Enter an email address like name@company.com.",
  website: "Enter a website like company.com.",
  valueRequired: "Value is required.",
  dollars: "Enter a whole number of dollars, 0 or more.",
  percent: "Enter a whole number from 0 to 100.",
  dateRequired: "Date is required.",
  closedAfterToday: "A won or lost deal can't close after today.",
  closedNeedsDate: "A won or lost deal needs the day it closed.",
} as const;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const WEBSITE =
  /^(https?:\/\/)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d+)?(\/\S*)?$/i;

/** Trimmed, and required. */
export const name = z.string().trim().min(1, MESSAGES.nameRequired);

export const description = z.string().trim().min(1, MESSAGES.descriptionRequired);

/** Trimmed, with an empty string sent as nothing. */
export const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value));

/** Checked only when filled in (spec 2.1c). */
export const email = optionalText.refine(
  (value) => value === null || EMAIL.test(value),
  MESSAGES.email,
);

/** Checked only when filled in (spec 2.1c). */
export const website = optionalText.refine(
  (value) => value === null || WEBSITE.test(value),
  MESSAGES.website,
);

/** A whole number of dollars, 0 or more. "$48,500" is read as 48500. */
export const dollars = z
  .string()
  .transform((value) => value.replace(/[\s$,]/g, ""))
  .pipe(z.string().min(1, MESSAGES.valueRequired).regex(/^\d+$/, MESSAGES.dollars))
  .transform(Number);

/** A whole number from 0 to 100, or nothing for the stage's usual one. */
export const percent = z
  .string()
  .transform((value) => value.replace(/[\s%]/g, ""))
  .refine(
    (value) => value === "" || (/^\d+$/.test(value) && Number(value) <= 100),
    MESSAGES.percent,
  )
  .transform((value) => (value === "" ? null : Number(value)));

/** A link to another record, from a <select>: "" is none. */
export const optionalId = z.string().transform((value) => (value === "" ? null : Number(value)));

/** A link to another record, for a <select>: none is "". */
export const idValue = (id: number | null | undefined) => String(id ?? "");

/** A date from a date input, or nothing. */
export const optionalDate = z.string().transform((value) => (value === "" ? null : value));
