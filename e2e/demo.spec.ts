import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 21, 17, 55));
});
test("a past save-error link guides users to a bookable date and retry", async ({
  page,
}) => {
  await page.goto("./?demo=save-error&date=2026-09-19");
  const banner = page.getByRole("region", { name: /Demo mode · Save error/ });
  await expect(banner).toBeInViewport();
  await expect(banner).toContainText("The first save fails");
  await banner.getByRole("button", { name: "Find another day" }).click();
  const create = page.getByRole("button", { name: "New booking" });
  await expect(create).toBeEnabled();
  await expect(page).toHaveURL(/demo=save-error/);
  await create.click();
  const title = page.getByLabel("Meeting title");
  await title.fill("Demo booking");
  const submit = page.getByRole("button", { name: "Create booking" });
  await submit.click();
  await expect(page.getByText(/Could not save/)).toBeVisible();
  await expect(page.locator("#demo-title")).toHaveCount(0);
  await expect(page).toHaveURL(/\?date=2026-12-22$/);
  await expect(title).toHaveValue("Demo booking");
  await submit.click();
  await expect(page.getByText("Demo booking", { exact: true })).toBeVisible();
  await expect(banner).toHaveCount(0);

  await create.click();
  await title.fill("Second booking");
  await submit.click();
  await expect(page.getByText("Second booking", { exact: true })).toBeVisible();
});
for (const resetLink of ["Roomly home", "Exit demo"]) {
  test(`${resetLink} resets to today without a reload and keeps bookings`, async ({
    page,
    baseURL,
  }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 21, 10, 20));
    await page.goto("./");
    await expect(page).toHaveURL(/\?date=2026-12-21$/);
    await page.getByRole("button", { name: "New booking" }).click();
    await page.getByLabel("Meeting title").fill("Keep this booking");
    await page.getByRole("button", { name: "Create booking" }).click();
    await expect(
      page.getByText("Keep this booking", { exact: true }),
    ).toBeVisible();

    await page.goto("./?demo=save-error&date=2026-12-22&extra=1#schedule");
    await expect(page.getByRole("region", { name: /Demo mode/ })).toBeVisible();
    await page
      .getByRole("button", { name: /free/, pressed: false })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: /not booked yet/i, pressed: true }),
    ).toBeVisible();
    const documentHandle = await page.evaluateHandle(() => document);
    const link = page.getByRole("link", { name: resetLink });
    await link.focus();
    await link.press("Enter");
    await expect(page.getByRole("link", { name: "Roomly home" })).toBeFocused();
    expect(await documentHandle.evaluate((before) => before === document)).toBe(
      true,
    );

    await expect(
      page.getByText("Monday, December 21", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Keep this booking", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: /Demo mode/ })).toHaveCount(
      0,
    );
    await expect(page).toHaveURL(baseURL!);
    await expect(
      page.getByRole("button", { name: /not booked yet/i, pressed: true }),
    ).toHaveCount(0);

    // The next write must succeed on the first try, not use the old demo handler.
    await page.getByRole("button", { name: "New booking" }).click();
    await page.getByLabel("Meeting title").fill("Booking after reset");
    await page.getByRole("button", { name: "Create booking" }).click();
    await expect(
      page.getByText("Booking after reset", { exact: true }),
    ).toBeVisible();
    await page.getByLabel("Next day").click();
    await expect(page).toHaveURL(/\?date=2026-12-22$/);
  });
}
test("loading error keeps the demo active until manual exit", async ({
  page,
  baseURL,
}) => {
  await page.goto("./?demo=load-error&date=2026-12-22&extra=1#schedule");
  const banner = page.getByRole("region", {
    name: "Demo mode · Loading error",
  });
  const failure = page.getByText("Unable to load schedule.");
  await expect(failure).toBeVisible();
  await expect(banner).toBeVisible();
  await expect(page).toHaveURL(
    /\?demo=load-error&date=2026-12-22&extra=1#schedule$/,
  );
  const documentHandle = await page.evaluateHandle(() => document);

  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("Team sync")).toBeVisible();
  await expect(failure).toHaveCount(0);
  await expect(banner).toBeVisible();
  await expect(page).toHaveURL(
    /\?demo=load-error&date=2026-12-22&extra=1#schedule$/,
  );

  await page.getByLabel("Previous day").click();
  await expect(page.getByText("Daily standup")).toBeVisible();
  await expect(failure).toHaveCount(0);
  await expect(banner).toBeVisible();
  await expect(page).toHaveURL(
    /\?demo=load-error&date=2026-12-21&extra=1#schedule$/,
  );

  await banner.getByRole("link", { name: "Exit demo" }).click();
  await expect(banner).toHaveCount(0);
  await expect(page).toHaveURL(baseURL!);
  expect(await documentHandle.evaluate((before) => before === document)).toBe(
    true,
  );
  await documentHandle.dispose();

  await page.getByRole("button", { name: "Demo options" }).click();
  await page.getByRole("link", { name: "Loading error" }).click();
  await expect(failure).toBeVisible();
  await expect(banner).toBeVisible();
});
test("slow demo explains the delay while loading and submitting", async ({
  page,
}) => {
  await page.goto("./?demo=slow&date=2026-12-22");
  const banner = page.getByRole("region", {
    name: /Demo mode · Slow connection/,
  });
  await expect(banner).toContainText("2.2 seconds");
  await expect(page.getByLabel("Loading schedule")).toBeVisible();
  await page.getByRole("button", { name: "New booking" }).click();
  const dialog = page.getByRole("dialog", { name: "New booking" });
  const validation = await dialog.evaluateHandle((form) => {
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      const warning = form.querySelector('[role="alert"]')?.textContent?.trim();
      if (warning) seen.push(warning);
      for (const input of form.querySelectorAll('[aria-invalid="true"]')) {
        seen.push(`Invalid: ${input.getAttribute("name")}`);
      }
    });
    observer.observe(form, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-invalid"],
    });
    return { observer, seen };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const submit = dialog.getByRole("button", { name: "Create booking" });
  await expect(submit.locator("svg")).toHaveCount(0);
  await submit.click();
  const saving = dialog.getByRole("button", { name: "Saving…" });
  await expect(saving).toBeDisabled();
  const icon = saving.locator("svg");
  await expect(icon).toHaveCSS("animation-duration", "1.8s");
  await expect(icon).toHaveCSS("animation-iteration-count", "infinite");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(icon).toHaveCSS("animation-name", "none");
  await expect(page.getByText("Untitled meeting", { exact: true })).toBeVisible(
    { timeout: 10000 },
  );
  await expect(dialog).toHaveCount(0);
  expect(
    await validation.evaluate(({ observer, seen }) => {
      observer.disconnect();
      return seen;
    }),
  ).toEqual([]);
  await validation.dispose();

  await page.getByLabel("Next day").click();
  await expect(page.getByLabel("Loading schedule")).toBeVisible();
  await expect(page.getByLabel("Loading schedule")).toHaveCount(0);
  await expect(banner).toBeVisible();
  await expect(page).toHaveURL(/demo=slow/);
  await banner.getByRole("link", { name: "Exit demo" }).click();
  await expect(page.getByText("Daily standup")).toBeVisible();
  await expect(banner).toHaveCount(0);
  await expect(page).not.toHaveURL(/demo=/);
});
test("leaving a slow demo restarts the pending next-opening search", async ({
  page,
  baseURL,
}) => {
  await page.goto("./?date=2026-12-21&demo=slow");
  await expect(page.getByText("Searching…", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Exit demo" }).click();
  await expect(page).toHaveURL(baseURL!);
  await expect(
    page.getByRole("button", { name: "Next opening · Dec 22" }),
  ).toBeVisible();
});

test("conflict instructions remain visible late in the day and lead to a successful retry", async ({
  page,
}) => {
  await page.goto("./?demo=conflict");
  const banner = page.getByRole("region", {
    name: /Demo mode · Booking conflict/,
  });
  await expect(banner).toContainText("409");
  await banner.getByRole("button", { name: "Find another day" }).click();
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByLabel("Meeting title").fill("Rescheduled");
  const submit = page.getByRole("button", { name: "Create booking" });
  await submit.click();
  await expect(page.getByText(/Simulated booking conflict/)).toBeVisible();
  await expect(page.locator("#demo-title")).toHaveText(
    "Demo mode · Booking conflict",
  );
  await expect(page).toHaveURL(/demo=conflict/);
  await expect(
    page.getByText("Simulated competing booking", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog").getByText("Available alternatives"),
  ).toBeVisible();
  await submit.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    /conflict|overlaps/i,
  );
  await expect(page.getByLabel("Meeting title")).toHaveValue("Rescheduled");
  await page
    .getByRole("dialog")
    .getByText("10:00 – 10:30", { exact: true })
    .click();
  await submit.click();
  await expect(page.getByText("Rescheduled", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(banner).toHaveCount(0);
  await expect(page).toHaveURL(/\?date=2026-12-22$/);
  await expect(
    page.getByText("Simulated competing booking", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "New booking" }).press("Enter");
  await page.getByLabel("Meeting title").fill("After the conflict");
  await submit.click();
  await expect(
    page.getByText("After the conflict", { exact: true }),
  ).toBeVisible();
});
for (const [mode, failure] of [
  ["conflict", /Simulated booking conflict/],
  ["save-error", /Could not save/],
] as const) {
  test(`${mode} leaves no booking after a rejected create and page reload`, async ({
    page,
  }) => {
    await page.goto(`./?date=2026-12-25&demo=${mode}`);
    const empty = page.getByText("No bookings yet. Choose a time below.");
    await expect(empty).toBeVisible();
    const storedBookings = () =>
      page.evaluate(() => localStorage.getItem("roomly.bookings.v1"));
    const before = await storedBookings();

    await page.getByRole("button", { name: "New booking" }).click();
    const title = page.getByLabel("Meeting title");
    await title.fill("Rejected booking");
    await page.getByRole("button", { name: "Create booking" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
      failure,
    );
    await expect(title).toHaveValue("Rejected booking");
    const simulated = page.getByText("Simulated competing booking", {
      exact: true,
    });
    if (mode === "conflict") await expect(simulated).toBeVisible();
    expect(await storedBookings()).toBe(before);

    await page.reload();
    await expect(empty).toBeVisible();
    await expect(
      page.getByText("Rejected booking", { exact: true }),
    ).toHaveCount(0);
    await expect(simulated).toHaveCount(0);
    await expect(page.getByText("Team meeting", { exact: true })).toHaveCount(
      0,
    );
    expect(await storedBookings()).toBe(before);
  });
}

test("exiting a conflict demo releases the temporary competing booking", async ({
  page,
  baseURL,
}) => {
  await page.goto("./?date=2026-12-25&demo=conflict");
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByRole("button", { name: "Create booking" }).click();
  const temporary = page.getByText("Simulated competing booking", {
    exact: true,
  });
  await expect(temporary).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("link", { name: "Exit demo" }).click();
  await expect(page).toHaveURL(baseURL!);

  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Next day" }).click();
  await expect(
    page.getByText("No bookings yet. Choose a time below."),
  ).toBeVisible();
  await expect(temporary).toHaveCount(0);
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByRole("button", { name: "Create booking" }).click();
  await expect(
    page.getByText("Untitled meeting", { exact: true }),
  ).toBeVisible();
});

test("the demo options open every scenario on the selected date", async ({
  page,
}) => {
  await page.goto("./?date=2026-12-22");
  const options = page.getByRole("button", { name: "Demo options" });
  for (const [title, mode] of [
    ["Save error", "save-error"],
    ["Booking conflict", "conflict"],
    ["Slow connection", "slow"],
    ["Loading error", "load-error"],
  ]) {
    await options.click();
    await page.getByRole("link", { name: title, exact: true }).click();
    await expect(
      page.getByRole("region", { name: `Demo mode · ${title}` }),
    ).toBeVisible();
    const params = new URL(page.url()).searchParams;
    expect(params.get("demo")).toBe(mode);
    expect(params.get("date")).toBe("2026-12-22");
  }
  await expect(page.getByText("Unable to load schedule.")).toBeVisible();
  await options.click();
  await expect(
    page.getByRole("link", { name: "Loading error" }),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    page.getByRole("button", { name: "Reset demo data" }),
  ).toBeVisible();
});
for (const action of ["edit", "delete"] as const) {
  test(`save-error handles ${action} once without losing the booking`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 21, 10, 20));
    await page.goto("./?demo=save-error");
    const booking = page.getByText("1:1 meeting", { exact: true });
    await booking.click();
    const title = page.getByLabel("Meeting title");
    if (action === "edit") {
      await title.fill("Updated meeting");
    } else {
      await page.getByRole("button", { name: "Delete booking" }).click();
    }
    const submit =
      action === "edit"
        ? page.getByRole("button", { name: "Save changes", exact: true })
        : page
            .getByRole("alertdialog")
            .getByRole("button", { name: "Delete", exact: true });
    await submit.click();
    await expect(
      page.getByText(action === "edit" ? /Could not save/ : /Could not delete/),
    ).toBeVisible();
    await expect(page.locator("#demo-title")).toHaveCount(0);
    await expect(page).not.toHaveURL(/demo=/);
    if (action === "edit") {
      await expect(title).toHaveValue("Updated meeting");
    } else {
      await page.getByRole("button", { name: "Delete booking" }).click();
    }
    await submit.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(booking).toHaveCount(0);
    if (action === "edit")
      await expect(
        page.getByText("Updated meeting", { exact: true }),
      ).toBeVisible();
  });
}

test("normal and unrecognized links show no demo banner", async ({ page }) => {
  for (const path of ["./", "./?demo=unknown"]) {
    await page.goto(path);
    await expect(page.getByText("Daily standup")).toBeVisible();
    await expect(page.getByText(/Demo mode ·/)).toHaveCount(0);
  }
});

test("resetting demo data from the header requires confirmation", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 21, 10, 20));
  await page.goto("./");
  await page.getByRole("button", { name: "New booking" }).click();
  await page.getByLabel("Meeting title").fill("Keep until reset");
  await page.getByRole("button", { name: "Create booking" }).click();
  const booking = page.getByText("Keep until reset", { exact: true });
  await expect(booking).toBeVisible();

  const options = page.getByRole("button", { name: "Demo options" });
  const reset = page.getByRole("button", { name: "Reset demo data" });
  const dialog = page.getByRole("alertdialog", { name: "Reset demo data?" });
  await options.click();
  await reset.click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(booking).toBeVisible();

  await options.click();
  await reset.click();
  await dialog.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(
    page.getByText("Demo data reset", { exact: true }),
  ).toBeVisible();
  await expect(booking).toHaveCount(0);
});
