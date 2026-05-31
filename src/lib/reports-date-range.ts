export type ReportTimeframe = "today" | "week" | "month" | "all";

export function getReportsDateRange(timeframe: ReportTimeframe): { start: Date; end: Date } {
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const start = new Date();
  start.setHours(0, 0, 0, 0);

  switch (timeframe) {
    case "today":
      return { start, end };
    case "week":
      start.setDate(start.getDate() - 6);
      return { start, end };
    case "month":
      start.setDate(start.getDate() - 29);
      return { start, end };
    case "all":
      start.setFullYear(start.getFullYear() - 1);
      return { start, end };
    default:
      return { start, end };
  }
}

export function timeframeLabel(timeframe: ReportTimeframe): string {
  switch (timeframe) {
    case "today":
      return "Today";
    case "week":
      return "Last 7 days";
    case "month":
      return "Last 30 days";
    case "all":
      return "Last 12 months";
    default:
      return "Period";
  }
}
