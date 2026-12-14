export type DayState = "read" | "missed" | "today" | "upcoming";

/** Mon–Sun states for the week view. `read` is Mon..Sun, `todayIndex` is 0 (Mon) to 6 (Sun). */
export function weekDays(read: boolean[], todayIndex: number): DayState[] {
  return read.map((r, i) => {
    if (r) return "read";
    if (i < todayIndex) return "missed";
    return i === todayIndex ? "today" : "upcoming";
  });
}
