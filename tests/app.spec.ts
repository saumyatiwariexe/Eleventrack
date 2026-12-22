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
            { id: crypto.randomUUID(), workspace_id: wId, name: "Biology", color: "green", version: 1 },
            { id: crypto.randomUUID(), workspace_id: wId, name: "Physics", color: "blue", version: 1 },
            { id: crypto.randomUUID(), workspace_id: wId, name: "Chemistry", color: "amber", version: 1 },
            { id: crypto.randomUUID(), workspace_id: wId, name: "English", color: "purple", version: 1 },
          );
          tables.daily_goal_history.push({
            id: crypto.randomUUID(),
            workspace_id: wId,
            effective_date: new Date().toISOString().slice(0, 10),
            minutes: args.daily_minutes,
            version: 1,
          });
          return route.fulfill({ status: 200, headers, body: JSON.stringify(wId) });
        }

        if (fn === "update_workspace") {
          const w = tables.workspaces.find(
            (x) => x.id === args.w && x.version === args.expected_version,
          );
          if (!w) {
            return route.fulfill({
              status: 400,
              headers,
              body: JSON.stringify({ message: "This workspace changed. Reload and retry." }),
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
              body: JSON.stringify({ message: "Timer changed. Reload and retry." }),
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
          return route.fulfill({ status: 200, headers, body: JSON.stringify([]) });
        }

        return route.fulfill({ status: 200, headers, body: "null" });
      }

      if (path.startsWith("/rest/v1/")) {
        const table = path.replace("/rest/v1/", "");
        const rows = tables[table];
        if (!rows) {
          return route.fulfill({ status: 404, headers, body: JSON.stringify({ message: "Not found" }) });
        }

        if (method === "GET") {
          const filtered = applyFilters(rows, url.searchParams);
          return route.fulfill({ status: 200, headers, body: JSON.stringify(filtered) });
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
          return route.fulfill({ status: 201, headers, body: JSON.stringify(inserted) });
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
          return route.fulfill({ status: 200, headers, body: JSON.stringify(matched) });
        }

        if (method === "DELETE") {
          const matched = applyFilters(rows, url.searchParams);
          const ids = new Set(matched.map((m) => m.id));
          tables[table] = rows.filter((r) => !ids.has(r.id));
          return route.fulfill({ status: 200, headers, body: JSON.stringify(matched) });
        }
      }

      return route.fulfill({ status: 404, headers, body: "{}" });
    });
  };
}

test("auth has no dummy demo button and supports workspace setup, syllabus, tasks, focus, mocks, and repeated settings saves", async ({
  page,
}) => {
  const attachStub = createSupabaseStub();
  await attachStub(page);

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Explore demo" })).toHaveCount(0);

  await page.getByLabel("Email address").fill("student@example.com");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByText("Make this space hers.")).toBeVisible();
  await page.getByLabel("Learner’s name").fill("Diya");
  await page.getByLabel("Target CUET year").fill("2027");
  await page.getByLabel(/Add CUET UG chapters/).uncheck();
  await page.getByRole("button", { name: "Create study workspace" }).click();

  await expect(page.getByText("Let’s make today count")).toBeVisible();

  // Syllabus starter import + numerical weightage + manual chapter persistence across reload
  await page.getByRole("button", { name: "Syllabus", exact: true }).first().click();
  await page.getByRole("button", { name: "Load CUET syllabus (46)" }).click();
  await page.getByRole("button", { name: "Apply 46 chapters" }).click();
  await expect(
    page.getByText("Molecular Basis of Inheritance", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Reading Comprehension: Factual, Narrative & Literary Passages", {
      exact: true,
    }).first(),
  ).toBeVisible();
  await expect(page.getByText("~36%").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Load CUET syllabus/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Add chapter" }).click();
  await page.getByLabel("Chapter name").fill("My test chapter");
  await page.getByRole("button", { name: "Save chapter", exact: true }).click();
  await expect(page.getByText("My test chapter", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText("My test chapter", { exact: true })).toBeVisible();

  // Verify 1-click inline chapter status update works without opening a form modal
  await page
    .getByRole("button", {
      name: "Status Not started for My test chapter. Click to change",
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Status Learning for My test chapter. Click to change",
    }),
  ).toBeVisible();

  // Today quick-add task inline + Upcoming tasks
  await page.getByRole("button", { name: "Today", exact: true }).first().click();
  await page.getByLabel("Quick task title").fill("Quick PYQ drill");
  await page.getByRole("button", { name: "+ Add", exact: true }).click();
  await expect(page.getByText("Quick PYQ drill", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Task name").fill("Revise new chapter");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(page.getByText("Revise new chapter", { exact: true })).toBeVisible();

  // Focus timer save
  // Focus lives under "More" on phones since one-tap study moved to Today.
  const focusNav = page.getByRole("button", { name: "Focus", exact: true }).first();
  if (!(await focusNav.isVisible())) {
    await page.getByRole("button", { name: "More", exact: true }).click();
  }
  await page.getByRole("button", { name: "Focus", exact: true }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Start focus", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Finish & save" }).click();
  await expect(page.getByText("Focus session", { exact: true }).first()).toBeVisible();

  // Mock validation preserves input + valid save
  await page.getByRole("button", { name: "Mocks", exact: true }).first().click();
  await page.getByRole("button", { name: "Add mock" }).click();
  await page.getByLabel("Mock name").fill("Practice A");
  await page.getByLabel("Status", { exact: true }).selectOption("completed");
  await page.getByLabel("Score", { exact: true }).fill("300");
  await page.getByLabel("Maximum score").fill("200");
  await page.getByRole("button", { name: "Save mock", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Score");
  await expect(page.getByLabel("Mock name")).toHaveValue("Practice A");
  await page.getByLabel("Score", { exact: true }).fill("160");
  await page.getByRole("button", { name: "Save mock", exact: true }).click();
  await expect(page.getByText("Practice A", { exact: true }).first()).toBeVisible();

  // Settings repeated save (verifies baseline version sync fix)
  if (test.info().project.name === "mobile") {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Workspace settings", exact: true }).click();
  }
  await page.getByLabel("April mock target").fill("25");
  await page.getByRole("button", { name: "Save workspace" }).click();
  await expect(page.getByText("Workspace settings saved")).toBeVisible();
  await expect(page.getByText("Settings changed since this form was opened")).toHaveCount(0);
  await page.getByLabel("April mock target").fill("30");
  await page.getByRole("button", { name: "Save workspace" }).click();
  await expect(page.getByText("Workspace settings saved")).toBeVisible();

  // Verify mock target propagates to Mocks headline
  await page.getByRole("button", { name: "Mocks", exact: true }).first().click();
  await expect(page.getByText("30 is the starting line.")).toBeVisible();

  // Verify DU B.Sc. directory renders multi-source cutoffs and shortlists a college
  if (test.info().project.name === "mobile") {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "DU shortlist", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "DU shortlist", exact: true }).first().click();
  }
  await expect(page.getByText("Hindu College", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Collegedunia, Careers360, Shiksha/).first()).toBeVisible();
  await page.getByRole("button", { name: "Shortlist", exact: true }).first().click();
  await expect(page.getByText("Shortlisted", { exact: true }).first()).toBeVisible();

  // Verify Upcoming tasks tab works for future-dated tasks
  await page.getByRole("button", { name: "Today", exact: true }).first().click();
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Task name").fill("Future task");
  await page.getByLabel("Study date").fill("2099-01-15");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await page.getByRole("button", { name: /Upcoming \(1\)/ }).click();
  await expect(page.getByText("Future task", { exact: true })).toBeVisible();

  // Verify Eleven study pet renders cleanly, walks like an NPC, and toggles sleep/wake
  const pet = page.getByTestId("study-pet");
  await expect(pet).toBeVisible();
  await expect(pet.getByText("Eleven", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next vibe" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Float tabs/ })).toHaveCount(0);
  const startBox = await pet.boundingBox();
  await page.waitForTimeout(800);
  const movedBox = await pet.boundingBox();
  expect(startBox && movedBox && movedBox.x !== startBox.x).toBeTruthy();
  const awakeBtn = page.getByRole("button", {
    name: "Eleven study pet. Drag anywhere or click to make it sleep",
  });
  const spriteBox = await awakeBtn.boundingBox();
  expect(spriteBox).toBeTruthy();
  const dragCx = spriteBox!.x + spriteBox!.width / 2;
  const dragCy = spriteBox!.y + spriteBox!.height / 2;
  const targetY = dragCy > 350 ? dragCy - 120 : dragCy + 120;
  await page.mouse.move(dragCx, dragCy);
  await page.mouse.down();
  await page.mouse.move(Math.max(45, dragCx - 45), targetY, {
    steps: 6,
  });
  await page.mouse.up();
  const droppedBox = await awakeBtn.boundingBox();
  expect(
    droppedBox && Math.abs(droppedBox.y - spriteBox!.y) > 50,
  ).toBeTruthy();
  await expect(awakeBtn).toBeVisible();

  await page.waitForTimeout(300);
  const currentBox = await awakeBtn.boundingBox();
  await page.mouse.click(
    currentBox!.x + currentBox!.width / 2,
    currentBox!.y + currentBox!.height / 2,
  );
  const sleepingBtn = page.getByRole("button", {
    name: "Eleven is sleeping. Drag anywhere or click to wake up",
  });
  await expect(sleepingBtn).toBeVisible();
  await expect(pet.getByText("zZz")).toBeVisible();
  await sleepingBtn.click();
  await expect(awakeBtn).toBeVisible();

  // Verify dark theme toggle styles app & Eleven pet cleanly (no bright-white cards)
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const darkBubbleBg = await pet
    .locator(".pet-bubble")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(darkBubbleBg).toBe("rgb(41, 22, 37)");
  const darkFooterBg = await page
    .locator(".task-footer")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(darkFooterBg).toBe("rgb(39, 21, 36)");
  const darkMockCellBg = await page
    .locator(".mock-grid span")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(darkMockCellBg).toBe("rgb(51, 25, 45)");

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
