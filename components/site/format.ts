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

/** "Finnovation Tech Solutions Pvt Ltd" -> "Finnovation Tech Solutions" */
export const withoutLtd = (company: string) => company.replace(/\s+(pvt\.?\s+)?(ltd|limited|inc|gmbh)\.?$/i, '')

/** The part that fits on a signpost: "Wandertrails Services Pvt Ltd" -> "Wandertrails" */
export const signName = (company: string) => withoutLtd(company).replace(/(\s+(tech|technologies|solutions|services))+$/i, '')

/**
 * The part of a job's bullet worth reading from afar, or null.
 * "…, reducing runtime errors by ~40%" -> ~40% fewer runtime errors
 */
export function highlight(text: string): { value: string; label: string } | null {
  const less = text.match(/(?:cutting|reducing) (.+?) by (~?\d+%)/i)
  if (less) return { value: less[2], label: `${/s$/.test(less[1]) ? 'fewer' : 'less'} ${less[1]}` }
  const team = text.match(/^(Lead|Led) an? (\d+)-(\w+)/)
  if (team) return { value: team[2], label: `${team[3]}s I ${team[1] === 'Led' ? 'led' : 'lead'}` }
  const sites = /^(Built|Developed)/.test(text) ? text.match(/\b[a-z]+\.(?:com|in)\b/g) : null
  if (sites) return sites.length > 1 ? { value: String(sites.length), label: 'sites built from scratch' } : { value: sites[0], label: 'built end to end' }
  return null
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
