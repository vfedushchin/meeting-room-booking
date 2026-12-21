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
  const preview = page.getByRole("button", {
    name: /15:00 – 16:00 · Book room/,
  });
  const pending = preview.getByText("Not booked yet", { exact: true });
  await expect(preview).toBeInViewport();
  await expect(preview).toHaveCSS("border-top-style", "dashed");
  await expect(pending).toBeVisible();
  await expect(pending).toHaveCSS("color", "rgb(146, 64, 14)");
  const quickPending = page
    .getByRole("button", { name: /not booked yet/i, pressed: true })
    .getByText("Not booked yet", { exact: true });
  await expect(quickPending).toBeVisible();
  await expect(quickPending).toHaveCSS("color", "rgb(146, 64, 14)");
  await preview.press("Enter");
  await page.getByLabel("Meeting title").fill("After lunch");
  await page.getByRole("button", { name: "45 min", exact: true }).click();
  await page
    .getByRole("button", { name: "Create booking", exact: true })
    .click();
  await expect(page.getByText("15:45 – 16:15", { exact: true })).toBeVisible();
  await expect(pending).toHaveCount(0);
  await expect(page.getByText("After lunch", { exact: true })).toBeVisible();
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
  await page
    .getByRole("button", { name: "Create booking", exact: true })
    .click();
  await expect(page.getByText(/Simulated booking conflict/)).toBeVisible();
  await expect(page.getByLabel("Meeting title")).toHaveValue("Review notes");
  await page.getByText("13:00 – 14:00", { exact: true }).click();
  await page
    .getByRole("button", { name: "Create booking", exact: true })
    .click();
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

test("hover previews only the booking under the pointer", async ({ page }) => {
  await page.goto("./?date=2026-12-22");
  const gap = page
    .getByRole("region", { name: "Day schedule" })
    .getByTestId("free-interval")
    .nth(1);
  await gap.hover({ position: { x: 24, y: 96 } });
  await gap.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)),
  );
  await expect(gap).toHaveCSS("background-color", "rgba(0, 0, 0, 0)", {
    timeout: 600,
  });
  const hint = gap.locator("span");
  await expect(hint).toHaveText("Book 11:00 – 12:00");
  await expect(hint).toHaveCSS("height", "96px");
  const x = (await gap.boundingBox())!.width / 2;
  await gap.hover({ position: { x, y: 168 } });
  await expect(hint).toHaveText("Book 11:45 – 12:45");
  await gap.hover({ position: { x, y: 216 } });
  await expect(hint).toHaveText("Book 12:15 – 13:15");
  await expect(hint).toHaveCSS("top", "216px");
  await gap.hover({ position: { x, y: 288 } });
  await expect(hint).toHaveText("Book 13:00 – 13:30");
  await expect(hint).toHaveCSS("height", "48px");
  await gap.click({ position: { x, y: 288 } });
  const proposal = page.getByRole("button", {
    name: /13:00 – 13:30 · Book room/,
  });
  await expect(proposal.getByText("Not booked yet")).toBeVisible();
  expect(
    await proposal.evaluate(
      (el) =>
        el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth,
    ),
  ).toBe(true);
});

test("hover previews stay readable beside a selected booking", async ({
  page,
}) => {
  await page.goto("./?date=2026-12-22");
  const gap = page.getByTestId("free-interval").nth(1);
  await gap.click({ position: { x: 24, y: 72 } });
  const chosen = page.getByRole("button", {
    name: /10:45 – 11:45 · Book room/,
  });
  await expect(chosen).toBeVisible();
  for (const y of [24, 48, 68]) {
    await gap.hover({ position: { x: 24, y } });
    const hint = gap.locator("span");
    await expect(hint).toHaveText(
      y === 24 ? "Book 10:15 – 11:15" : "Book 10:30 – 11:30",
    );
    const box = (await hint.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(
      (await chosen.boundingBox())!.y,
    );
    expect(
      await hint.evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true);
  }
  await gap.hover({ position: { x: 24, y: 170 } });
  await expect(gap.locator("span")).toHaveText("Book 11:45 – 12:45");
  await chosen.click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue("10:45");
});
test("keyboard date selection preserves focus", async ({ page }, info) => {
  const compact = info.project.name !== "1280";
  await page.goto("./");
  if (compact)
    await page
      .getByRole("button", { name: "Monday, December 21", exact: true })
      .click();
  const today = page.getByRole("button", { name: /Monday, December 21st/ });
  await today.press("ArrowRight");
  const tomorrow = page.getByRole("button", { name: /Tuesday, December 22nd/ });
  await expect(tomorrow).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Team sync")).toBeVisible();
  await expect(
    compact
      ? page.getByRole("button", { name: "Tuesday, December 22", exact: true })
      : tomorrow,
  ).toBeFocused();
});
test("manual re-entry keeps the duration and releases a corrected conflict", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByText("1:1 meeting").click();
  const start = page.getByLabel("Start", { exact: true });
  await start.fill("");
  await expect(page.getByText(/Invalid time/)).toHaveCount(0);
  await page.getByLabel("End", { exact: true }).focus();
  await expect(start).toHaveAccessibleDescription(/Invalid time/);
  await start.fill("14:45");
  const end = page.getByLabel("End", { exact: true });
  await expect(end).toHaveValue("15:30");
  await page.getByText("Save changes").click();
  await expect(page.getByText(/Another booking overlaps/)).toBeVisible();
  await start.fill("15:00");
  await expect(end).toHaveValue("15:45");
  await expect(page.getByText(/Another booking overlaps/)).toHaveCount(0);
  await page.getByText("Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("15:00 – 15:45", { exact: true })).toBeVisible();
});

test("focus returns to the date when the last opening is booked", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 21, 17, 15));
  await page.goto("./");
  const trigger = page.getByRole("button", { name: "New booking" });
  await expect(trigger).toBeEnabled();
  await trigger.press("Enter");
  await page
    .getByRole("button", { name: "Create booking", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Monday, December 21", exact: true }),
  ).toBeFocused();
});

test("reconnecting never submits an offline draft without explicit retry", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.getByText("Design review").click();
  const title = page.getByLabel("Meeting title");
  await title.fill("Offline review");
  await context.setOffline(true);
  const save = page.getByText("Save changes");
  await save.click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "offline",
  );
  await expect(save).toBeEnabled();
  await expect(page.getByText("Cancel")).toBeEnabled();
  await context.setOffline(false);
  await expect(title).toHaveValue("Offline review");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Offline review")).toBeVisible();
});
