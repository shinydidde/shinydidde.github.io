// Small helpers shared by server and client components.

/** "OLD COMPANY PVT LTD" -> "Old Company Pvt Ltd"; leaves mixed-case names alone. */
export function tidyCase(s: string) {
  if (s !== s.toUpperCase()) return s
  return s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
}

/** "Principal Engineer @Isavari" -> { role: "Principal Engineer", company: "Isavari" } */
export function splitRole(raw: string) {
  const [role, ...rest] = raw.split('@')
  return { role: role.trim(), company: tidyCase(rest.join('@').trim()) }
}

function yearsIn(range: string) {
  return Array.from(range.matchAll(/'(\d{2})|\b((?:19|20)\d{2})\b/g), m => (m[2] ? +m[2] : 2000 + +m[1]))
}

/** First year in a range like "Aug '14 – Mar '16", as "2014". */
export const startYear = (range: string) => String(yearsIn(range)[0] ?? '')

/** Earliest year referenced by any of the ranges. */
export function earliestYear(ranges: string[]) {
  const years = ranges.flatMap(yearsIn)
  return years.length ? Math.min(...years) : null
}
