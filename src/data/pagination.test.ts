import { it, expect } from "vitest";
import { loadAll } from "./pagination";
it("keeps records beyond a single API page", async () => {
  const rows = Array.from({ length: 1201 }, (_, id) => ({ id }));
  const result = await loadAll(async (from, to) => rows.slice(from, to + 1));
  expect(result).toHaveLength(1201);
  expect(result.at(-1)?.id).toBe(1200);
});
