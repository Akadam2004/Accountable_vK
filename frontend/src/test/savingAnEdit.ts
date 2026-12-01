import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { changes, Reply, stubApi } from "./api";

type Case = {
  /** The kind of record, as in "This deal has been deleted." */
  noun: string;
  /** Where the record is, such as "/deals/3". */
  path: string;
  /** The version the form opens on. */
  version: number;
  /** A field to type in, its label, and what someone else saved in it. */
  field: RegExp;
  theirs: string;
  /** The record as someone else saved it, which Reload brings in. */
  latest: { version: number; [field: string]: unknown };
  saveButton: string;
  /** Other reads the form makes, such as the organizations in its picker. */
  routes?: Record<string, object>;
  render: () => void;
};

const changedBy = (noun: string) =>
  `Jordan Blake changed this ${noun} after you opened it. Reload to see their changes, then make yours again.`;

/**
 * An edit saved without overwriting someone else's (spec 2.1h, 4.7): it sends the version it
 * started from; a 409 keeps the form open saying who, and Reload brings in their changes in
 * place of what was typed; a 404 says the record has been deleted.
 */
export function describeSavingAnEdit(c: Case) {
  describe("saving an edit (spec 2.1h)", () => {
    it("sends the version it started from", async () => {
      const requests = stubApi({ ...c.routes, [`PATCH ${c.path}`]: c.latest });
      c.render();
      const user = userEvent.setup();
      await user.type(screen.getByLabelText(c.field), " more");
      await user.click(screen.getByRole("button", { name: c.saveButton }));
      await expect.poll(() => changes(requests).length).toBe(1);
      expect(changes(requests)[0]).toMatchObject({
        method: "PATCH",
        path: c.path,
        body: { version: c.version },
      });
    });

    it("keeps the form open saying who changed it, and Reload brings in their changes", async () => {
      let saves = 0;
      const requests = stubApi({
        ...c.routes,
        [`GET ${c.path}`]: c.latest,
        [`PATCH ${c.path}`]: () =>
          ++saves === 1 ? new Reply(409, { detail: changedBy(c.noun) }) : c.latest,
      });
      c.render();
      const user = userEvent.setup();
      await user.clear(screen.getByLabelText(c.field));
      await user.type(screen.getByLabelText(c.field), "Mine");
      await user.click(screen.getByRole("button", { name: c.saveButton }));

      expect(await screen.findByRole("alert")).toHaveTextContent(changedBy(c.noun));
      expect(screen.getByRole("button", { name: c.saveButton })).toBeVisible();

      await user.click(screen.getByRole("button", { name: "Reload" }));
      await expect
        .poll(() => (screen.getByLabelText(c.field) as HTMLInputElement).value)
        .toBe(c.theirs);
      expect(screen.queryByRole("alert")).toBeNull();

      await user.click(screen.getByRole("button", { name: c.saveButton }));
      await expect.poll(() => changes(requests).length).toBe(2);
      expect(changes(requests)[1].body).toMatchObject({ version: c.latest.version });
    });

    it(`says when the ${c.noun} has been deleted`, async () => {
      stubApi({
        ...c.routes,
        [`PATCH ${c.path}`]: new Reply(404, { detail: `That ${c.noun} doesn't exist.` }),
      });
      c.render();
      const user = userEvent.setup();
      await user.type(screen.getByLabelText(c.field), " more");
      await user.click(screen.getByRole("button", { name: c.saveButton }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        `This ${c.noun} has been deleted.`,
      );
      expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
    });
  });
}
