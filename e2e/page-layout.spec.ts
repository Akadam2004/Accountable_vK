import { expect, test } from "./fixtures";
import { api } from "./helpers";

const RECORD_KINDS = ["organizations", "contacts", "deals"];

for (const kind of RECORD_KINDS) {
  test(`${kind} record pages title their panels as section titles, 18px / 600 (spec 4.3)`, async ({
    page,
  }) => {
    const [first] = await api(page).get<{ id: number }[]>(`/${kind}`);
    await page.goto(`/${kind}/${first.id}`);
    const titles = page.locator(".record .panel__head h2");
    await expect(titles.first()).toBeVisible();
    const looks = await titles.evaluateAll((headings) =>
      headings.map((h) => {
        const style = getComputedStyle(h);
        return `${style.fontSize} / ${style.fontWeight}`;
      }),
    );
    expect(looks.length).toBeGreaterThan(0);
    expect(new Set(looks)).toEqual(new Set(["18px / 600"]));
  });
}
