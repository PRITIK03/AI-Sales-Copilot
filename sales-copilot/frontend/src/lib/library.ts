import type { Research } from "../types";

export type LibrarySort = "recent" | "score" | "name";
export type LibraryScope = "all" | "live" | "demo";

export function matchesResearch(item: Research, query: string) {
  const text = [item.company_name, item.domain, item.industry, item.region]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
  return query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export function selectResearch(
  items: Research[],
  {
    query = "",
    scope = "all",
    sort = "recent",
    fitOnly = false,
  }: {
    query?: string;
    scope?: LibraryScope;
    sort?: LibrarySort;
    fitOnly?: boolean;
  } = {},
) {
  const date = (item: Research) => Date.parse(item.created_at || "") || 0;
  return items
    .filter(
      (item) =>
        matchesResearch(item, query) &&
        (scope === "all" || item.source_mode === scope) &&
        (!fitOnly || (item.lead_score?.score ?? -1) >= 70),
    )
    .sort((a, b) => {
      if (sort === "name") return a.company_name.localeCompare(b.company_name);
      if (sort === "score")
        return (b.lead_score?.score ?? -1) - (a.lead_score?.score ?? -1);
      return date(b) - date(a);
    });
}
