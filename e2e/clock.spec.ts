import { test, expect } from "@playwright/test";

test.use({ timezoneId: "Europe/Kyiv" });

test("the header clock shows local time and updates every second", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-21T08:20:58Z") });
  await page.clock.pauseAt(new Date("2026-12-21T08:20:59Z"));
  await page.goto("./");
  const header = page.getByRole("banner");
  const time = header.locator("time");
  await expect(header.getByText("Local time", { exact: true })).toBeVisible();
  await expect(time).toBeInViewport();
  await expect(time).toHaveText("10:20:59");
  await page.clock.runFor(1000);
  await expect(time).toHaveText("10:21:00");
  await expect(time).toHaveAttribute("datetime", "10:21:00");
});
