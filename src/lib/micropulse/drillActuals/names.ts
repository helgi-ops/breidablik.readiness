/** Loose name key so "Rondo 4v4" ≈ "rondo 4v4" ≈ "Rondo-4v4". */
export function normPeriodName(s: string): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[_\-.,/()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
