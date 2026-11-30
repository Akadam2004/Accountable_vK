// The words in the delete dialog (spec 2.3).

export type RecordKind = "organization" | "contact" | "deal" | "activity";

export type DeleteImpact = {
  contacts?: number;
  deals?: number;
  activities_deleted?: number;
  activities_kept?: number;
  stage_changes?: number;
};

const PLURALS: Record<string, string> = { activity: "activities" };

/** "1 contact", "4 contacts", "2 activities". */
export function countOf(n: number, noun: string): string {
  return `${n} ${n === 1 ? noun : (PLURALS[noun] ?? `${noun}s`)}`;
}

const and = (parts: string[]) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];

function organizationSentence(impact: DeleteImpact): string {
  const kept = [];
  if (impact.contacts) kept.push(countOf(impact.contacts, "contact"));
  if (impact.deals) kept.push(countOf(impact.deals, "deal"));
  return kept.length
    ? `Its ${and(kept)} will be kept, with no organization.`
    : "It has no contacts or deals.";
}

function contactSentence(impact: DeleteImpact): string {
  const sentences = [];
  if (impact.activities_deleted) {
    sentences.push(`Its ${countOf(impact.activities_deleted, "activity")} will be deleted.`);
  }
  if (impact.activities_kept) {
    const n = impact.activities_kept;
    sentences.push(`${countOf(n, "activity")} also linked to a deal will be kept, with the deal.`);
  }
  if (impact.deals) {
    sentences.push(`Its ${countOf(impact.deals, "deal")} will be kept, with no main contact.`);
  }
  return sentences.length ? sentences.join(" ") : "Nothing else is linked to this contact.";
}

function dealSentence(impact: DeleteImpact): string {
  const sentences = [];
  const deleted = [];
  if (impact.activities_deleted) deleted.push(countOf(impact.activities_deleted, "activity"));
  if (impact.stage_changes) deleted.push(countOf(impact.stage_changes, "stage change"));
  if (deleted.length) sentences.push(`Its ${and(deleted)} will be deleted.`);
  if (impact.activities_kept) {
    const n = impact.activities_kept;
    sentences.push(
      `${countOf(n, "activity")} also linked to a contact will be kept, with the contact.`,
    );
  }
  return sentences.length ? sentences.join(" ") : "Nothing else is linked to this deal.";
}

const SENTENCES: Record<RecordKind, (impact: DeleteImpact) => string> = {
  organization: organizationSentence,
  contact: contactSentence,
  deal: dealSentence,
  activity: () => "This can't be undone.",
};

/** What happens to the linked records, as one or two plain sentences. */
export function deleteSentence(kind: RecordKind, impact: DeleteImpact): string {
  return SENTENCES[kind](impact);
}

const KIND_NAMES: Record<RecordKind, string> = {
  organization: "organization",
  contact: "contact",
  deal: "deal",
  activity: "activity",
};

/** "Delete organization". */
export function deleteButtonLabel(kind: RecordKind): string {
  return `Delete ${KIND_NAMES[kind]}`;
}

/** "Organization deleted". */
export function deletedMessage(kind: RecordKind): string {
  const name = KIND_NAMES[kind];
  return `${name[0].toUpperCase()}${name.slice(1)} deleted`;
}
