export async function loadAll<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
): Promise<T[]> {
  const result: T[] = [];
  const size = 500;
  for (let from = 0; ; from += size) {
    const page = await fetchPage(from, from + size - 1);
    result.push(...page);
    if (page.length < size) return result;
  }
}
