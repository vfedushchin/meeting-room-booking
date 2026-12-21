import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 21, 10, 20));
});
test("Quick schedule persists, syncs between tabs and releases deleted time", async ({
  page,
  context,
}, info) => {
  await page.goto("./");
  const slot = page.getByRole("button", {
    name: /^15:00 – 16:15 1h/,
    pressed: false,
  });
  await expect(slot).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (info.project.name === "1280" && process.env.ROOMLY_PREVIEW) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "docs/preview.png", fullPage: true });
  }
  if (info.project.name === "320") await slot.tap();
  else await slot.press("Enter");
  const preview = page.getByText(/15:00 – 16:00 · Book room/);
  await expect(preview).toBeInViewport();
  await preview.press("Enter");
  await page.getByLabel("Meeting title").fill("After lunch");
  await page.getByRole("button", { name: "45 min", exact: true }).click();
  await page.getByText("Create booking").click();
  await expect(page.getByText("15:45 – 16:15", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("After lunch")).toBeVisible();
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date(2026, 11, 21, 10, 20));
  await other.goto("./");
  await other.getByText("After lunch").click();
  await other.getByLabel("Delete booking").click();
  await other.getByText("Delete", { exact: true }).click();
  await expect(slot).toBeVisible();
});
test("conflict retains title and allows a retry", async ({ page }) => {
  await page.goto("./?demo=conflict");
  await page.getByText("15:00 – 16:15", { exact: true }).click();
  await page.getByText(/15:00 – 16:00 · Book room/).click();
  await page.getByLabel("Meeting title").fill("Review notes");
  await page.getByText("Create booking").click();
  await expect(page.getByText(/just booked/)).toBeVisible();
  await expect(page.getByLabel("Meeting title")).toHaveValue("Review notes");
  await page.getByText("13:00 – 14:00", { exact: true }).click();
  await page.getByText("Create booking").click();
  await expect(page.getByText("Review notes")).toBeVisible();
});
test("keyboard dismissal protects edits and restores focus", async ({
  page,
}) => {
  await page.goto("./");
  const trigger = page.getByRole("button", { name: "New booking" });
  await expect(trigger).toBeEnabled();
  await trigger.press("Enter");
  const title = page.getByLabel("Meeting title");
  await title.fill("Keep me");
  await title.press("Escape");
  const confirm = page.getByRole("alertdialog");
  await confirm.getByText("Cancel").click();
  await expect(title).toHaveValue("Keep me");
  await title.press("Escape");
  await confirm.getByText("Discard changes", { exact: true }).click();
  await expect(trigger).toBeFocused();
});
