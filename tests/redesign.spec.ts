import { test, expect, type Page } from "@playwright/test";

function createSupabaseStub() {
  const userId = "11111111-1111-4111-8111-111111111111";
  const userEmail = "student@example.com";
  const tables: Record<string, Record<string, any>[]> = {
    workspaces: [],
    workspace_members: [],
    subjects: [],
    chapters: [],
    topics: [],
    tasks: [],
    study_sessions: [],
    active_timers: [],
    daily_goal_history: [],
    test_series: [],
    mocks: [],
    mistakes: [],
    revision_reviews: [],
    college_targets: [],
    activity_log: [],
    workspace_invites: [],
  };

  function applyFilters(
    rows: Record<string, any>[],
    params: URLSearchParams,
  ): Record<string, any>[] {
    return rows.filter((row) => {
      for (const [key, val] of params.entries()) {
        if (["select", "order", "limit", "offset"].includes(key)) continue;
        if (val.startsWith("eq.")) {
          const expected = val.slice(3);
          if (String(row[key]) !== expected) return false;
        }
      }
      return true;
    });
  }

  return async (page: Page) => {
    await page.route("http://127.0.0.1:54321/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();
      const headers = {
        "access-control-allow-origin": "*",
        "content-type": "application/json",
      };

      if (method === "OPTIONS") {
        return route.fulfill({ status: 204, headers });
      }

      if (path === "/auth/v1/token") {
        const body = req.postDataJSON() as { email?: string };
        return route.fulfill({
          status: 200,
          headers,
          body: JSON.stringify({
            access_token: "test-access-token",
            token_type: "bearer",
            expires_in: 3600,
            refresh_token: "test-refresh-token",
            user: {
              id: userId,
              email: body.email ?? userEmail,
              aud: "authenticated",
              role: "authenticated",
            },
          }),
        });
      }

      if (path === "/auth/v1/user") {
        return route.fulfill({
          status: 200,
          headers,
          body: JSON.stringify({
            id: userId,
            email: userEmail,
            aud: "authenticated",
            role: "authenticated",
          }),
        });
      }

      if (path === "/auth/v1/logout") {
        return route.fulfill({ status: 204, headers });
      }

      if (path.startsWith("/rest/v1/rpc/")) {
        const fn = path.replace("/rest/v1/rpc/", "");
        const args = (req.postDataJSON() ?? {}) as Record<string, any>;

        if (fn === "create_workspace") {
          const wId = crypto.randomUUID();
          const learner = String(args.learner).trim();
          tables.workspaces.push({
            id: wId,
            name: `${learner}'s preparation`,
            learner_name: learner,
            exam_year: args.target_year,
            exam_date: args.target_date ?? null,
            timezone: args.tz ?? "Asia/Kolkata",
            mock_target: 20,
            mock_types: ["full"],
            version: 1,
          });
          tables.workspace_members.push({
            workspace_id: wId,
            user_id: userId,
            email: userEmail,
          });
          tables.subjects.push(
            {
              id: crypto.randomUUID(),
              workspace_id: wId,
              name: "Biology",
              color: "green",
              version: 1,
            },
            {
              id: crypto.randomUUID(),
              workspace_id: wId,
              name: "Physics",
              color: "blue",
              version: 1,
            },
            {
              id: crypto.randomUUID(),
              workspace_id: wId,
              name: "Chemistry",
              color: "amber",
              version: 1,
            },
            {
              id: crypto.randomUUID(),
              workspace_id: wId,
              name: "English",
              color: "purple",
              version: 1,
            },
          );
          tables.daily_goal_history.push({
            id: crypto.randomUUID(),
            workspace_id: wId,
            effective_date: new Date().toISOString().slice(0, 10),
            minutes: args.daily_minutes,
            version: 1,
          });
          return route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify(wId),
          });
        }

        if (fn === "update_workspace") {
          const w = tables.workspaces.find(
            (x) => x.id === args.w && x.version === args.expected_version,
          );
          if (!w) {
            return route.fulfill({
              status: 400,
              headers,
              body: JSON.stringify({
                message: "This workspace changed. Reload and retry.",
              }),
            });
          }
          w.learner_name = String(args.learner).trim();
          w.name = `${w.learner_name}'s preparation`;
          w.exam_year = args.target_year;
          w.exam_date = args.target_date;
          w.timezone = args.tz;
          w.mock_target = args.target_mocks;
          w.mock_types = args.types;
          w.version += 1;
          return route.fulfill({ status: 200, headers, body: "null" });
        }

        if (fn === "finish_timer") {
          const idx = tables.active_timers.findIndex(
            (t) =>
              t.id === args.timer_id &&
              t.workspace_id === args.w &&
              t.version === args.expected_version,
          );
          if (idx < 0) {
            return route.fulfill({
              status: 400,
              headers,
              body: JSON.stringify({
                message: "Timer changed. Reload and retry.",
              }),
            });
          }
          const t = tables.active_timers[idx];
          const segs = [...t.segments];
          if (t.running_since) {
            segs.push({
              start: t.running_since,
              end: new Date().toISOString(),
            });
          }
          tables.study_sessions.push({
            id: t.id,
            workspace_id: t.workspace_id,
            subject_id: t.subject_id,
            chapter_id: t.chapter_id,
            segments: segs,
            notes: "Focus session",
            version: 1,
          });
          tables.active_timers.splice(idx, 1);
          return route.fulfill({ status: 200, headers, body: "null" });
        }

        if (fn === "get_pending_invites") {
          return route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify([]),
          });
        }

        return route.fulfill({ status: 200, headers, body: "null" });
      }

      if (path.startsWith("/rest/v1/")) {
        const table = path.replace("/rest/v1/", "");
        const rows = tables[table];
        if (!rows) {
          return route.fulfill({
            status: 404,
            headers,
            body: JSON.stringify({ message: "Not found" }),
          });
        }

        if (method === "GET") {
          const filtered = applyFilters(rows, url.searchParams);
          return route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify(filtered),
          });
        }

        if (method === "POST") {
          const payload = req.postDataJSON();
          const items = Array.isArray(payload) ? payload : [payload];
          const inserted = items.map((item) => {
            const row = {
              ...item,
              id: item.id ?? crypto.randomUUID(),
              version: 1,
              updated_at: new Date().toISOString(),
            };
            rows.push(row);
            return row;
          });
          return route.fulfill({
            status: 201,
            headers,
            body: JSON.stringify(inserted),
          });
        }

        if (method === "PATCH") {
          const payload = req.postDataJSON() as Record<string, any>;
          const matched = applyFilters(rows, url.searchParams);
          for (const row of matched) {
            Object.assign(row, payload, {
              version: (row.version ?? 1) + 1,
              updated_at: new Date().toISOString(),
            });
          }
          return route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify(matched),
          });
        }

        if (method === "DELETE") {
          const matched = applyFilters(rows, url.searchParams);
          const ids = new Set(matched.map((m) => m.id));
          tables[table] = rows.filter((r) => !ids.has(r.id));
          return route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify(matched),
          });
        }
      }

      return route.fulfill({ status: 404, headers, body: "{}" });
    });
  };
}

async function signUpAndCreate(page: Page) {
  await page.goto("/");
  await page.getByLabel("Email address").fill("student@example.com");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Learner’s name").fill("Diya");
  await page.getByLabel("Target CUET year").fill("2027");
  await page.getByLabel(/Add CUET UG chapters/).uncheck();
  await page.getByRole("button", { name: "Create study workspace" }).click();
  await expect(page.getByText("Let’s make today count")).toBeVisible();
}

test("one-tap study, quick log with undo, and day history", async ({
  page,
}) => {
  await createSupabaseStub()(page);
  await signUpAndCreate(page);

  // Tap a subject to start, tap again to stop. Under a minute is discarded as a mis-tap.
  await page.getByRole("button", { name: "Start studying Biology" }).click();
  await expect(
    page.getByRole("button", { name: "Stop and save Biology timer" }),
  ).toBeVisible();
  // Switching subjects moves the timer.
  await page.getByRole("button", { name: "Start studying Physics" }).click();
  await expect(
    page.getByRole("button", { name: "Stop and save Physics timer" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Stop and save Physics timer" })
    .click();
  await expect(
    page.getByRole("button", { name: "Start studying Physics" }),
  ).toBeVisible();

  // Quick log 30m of Chemistry, then undo, then log 60m for real.
  await page
    .getByLabel("Subject for quick log")
    .selectOption({ label: "Chemistry" });
  await page
    .getByRole("button", { name: "Log 30 minutes just studied" })
    .click();
  await page.getByRole("button", { name: /Undo \+30m Chemistry/ }).click();
  await page
    .getByRole("button", { name: "Log 60 minutes just studied" })
    .click();
  await expect(
    page.getByRole("button", { name: "Start studying Chemistry" }),
  ).toContainText("1h 0m today");

  // Streak card opens History, which shows today's session with its time range.
  await page
    .getByRole("button", { name: /day streak. Open study history/ })
    .click();
  await expect(page.getByText("Every day you showed up.")).toBeVisible();
  const timeline = page.locator(".timeline-item");
  await expect(timeline).toHaveCount(1);
  await expect(timeline.first()).toContainText("Chemistry");
  await expect(timeline.first()).toContainText("1h 0m");

  // Add a session to yesterday from the calendar.
  const yesterday = page
    .locator(".calendar-day.is-today")
    .locator("xpath=preceding-sibling::button[1]");
  if (await yesterday.count()) {
    await yesterday.click();
    await page
      .getByLabel("Subject", { exact: true })
      .selectOption({ label: "Biology" });
    await page.getByLabel("Start time").fill("10:00");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.locator(".timeline-item").first()).toContainText(
      "Biology",
    );
  }
});

test("adds a subject inline without a form and shows its studied time", async ({
  page,
}) => {
  await createSupabaseStub()(page);
  await signUpAndCreate(page);
  await page
    .getByRole("button", { name: "Syllabus", exact: true })
    .first()
    .click();
  await page.getByLabel("New subject name").fill("Mathematics");
  await page.getByRole("button", { name: "Add subject" }).click();
  await expect(
    page.getByRole("heading", { name: "Mathematics" }),
  ).toBeVisible();
  await expect(page.getByLabel("New subject name")).toHaveValue("");
  // Duplicate names are caught before hitting the database.
  await page.getByLabel("New subject name").fill("biology");
  await page.getByRole("button", { name: "Add subject" }).click();
  await expect(
    page.getByText("biology is already in your subjects."),
  ).toBeVisible();
  // The new subject is a one-tap tile on Today.
  await page
    .getByRole("button", { name: "Today", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Start studying Mathematics" }),
  ).toBeVisible();
});
