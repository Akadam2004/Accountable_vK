import { describe, expect, it } from "vitest";
import { countOf, deleteButtonLabel, deletedMessage, deleteSentence } from "./deleteMessage";

describe("deleteSentence", () => {
  it("for an organization", () => {
    expect(deleteSentence("organization", { contacts: 4, deals: 2 })).toBe(
      "Its 4 contacts and 2 deals will be kept, with no organization.",
    );
    expect(deleteSentence("organization", { contacts: 1, deals: 2 })).toBe(
      "Its 1 contact and 2 deals will be kept, with no organization.",
    );
    expect(deleteSentence("organization", { contacts: 0, deals: 1 })).toBe(
      "Its 1 deal will be kept, with no organization.",
    );
    expect(deleteSentence("organization", { contacts: 0, deals: 0 })).toBe(
      "It has no contacts or deals.",
    );
  });

  it("for a contact", () => {
    expect(deleteSentence("contact", { activities_deleted: 3, activities_kept: 1, deals: 2 })).toBe(
      "Its 3 activities will be deleted. 1 activity also linked to a deal will be kept, with the deal. " +
        "Its 2 deals will be kept, with no main contact.",
    );
    expect(deleteSentence("contact", { activities_deleted: 1, activities_kept: 0, deals: 0 })).toBe(
      "Its 1 activity will be deleted.",
    );
    expect(deleteSentence("contact", { activities_deleted: 0, activities_kept: 2, deals: 1 })).toBe(
      "2 activities also linked to a deal will be kept, with the deal. Its 1 deal will be kept, with no main contact.",
    );
    expect(deleteSentence("contact", { activities_deleted: 0, activities_kept: 0, deals: 0 })).toBe(
      "Nothing else is linked to this contact.",
    );
  });

  it("for a deal", () => {
    expect(
      deleteSentence("deal", { activities_deleted: 2, stage_changes: 3, activities_kept: 1 }),
    ).toBe(
      "Its 2 activities and 3 stage changes will be deleted. 1 activity also linked to a contact will be kept, with the contact.",
    );
    expect(
      deleteSentence("deal", { activities_deleted: 0, stage_changes: 1, activities_kept: 0 }),
    ).toBe("Its 1 stage change will be deleted.");
    expect(
      deleteSentence("deal", { activities_deleted: 0, stage_changes: 0, activities_kept: 0 }),
    ).toBe("Nothing else is linked to this deal.");
  });

  it("for an activity", () => {
    expect(deleteSentence("activity", {})).toBe("This can't be undone.");
  });
});

describe("the button and the toast", () => {
  it("name the kind of record", () => {
    expect(deleteButtonLabel("organization")).toBe("Delete organization");
    expect(deleteButtonLabel("deal")).toBe("Delete deal");
    expect(deletedMessage("contact")).toBe("Contact deleted");
    expect(deletedMessage("activity")).toBe("Activity deleted");
  });
});

describe("countOf", () => {
  it("uses the right plural", () => {
    expect(countOf(1, "activity")).toBe("1 activity");
    expect(countOf(2, "activity")).toBe("2 activities");
    expect(countOf(0, "deal")).toBe("0 deals");
  });
});
