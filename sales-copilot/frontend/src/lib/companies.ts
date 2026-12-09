export function parseCompanies(text: string) {
  const entries = text
    .split(/[\n,]/)
    .map((name) => name.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const companies = entries.filter((name) => {
    const key = name.toLocaleLowerCase("en-US");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const error =
    companies.length > 50
      ? "A batch can include up to 50 companies."
      : companies.some((name) => name.length > 200)
        ? "Each company name must be 200 characters or fewer."
        : "";
  return { companies, duplicates: entries.length - companies.length, error };
}
