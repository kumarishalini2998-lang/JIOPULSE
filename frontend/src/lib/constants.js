export const CONNECTION_TYPES = [
  { value: "fiber_broadband", label: "Fiber broadband", short: "Fiber" },
  { value: "home_broadband", label: "Home broadband (DSL / cable)", short: "Broadband" },
  { value: "fixed_wireless", label: "Fixed wireless (AirFiber)", short: "Fixed wireless" },
  { value: "mobile_5g", label: "5G mobile", short: "5G" },
  { value: "mobile_4g", label: "4G / LTE mobile", short: "4G" },
  { value: "campus_wifi", label: "Work or campus Wi-Fi", short: "Campus Wi-Fi" },
  { value: "public_wifi", label: "Public Wi-Fi", short: "Public Wi-Fi" },
];

export const connectionLabel = (value) =>
  CONNECTION_TYPES.find((c) => c.value === value)?.label || "Unspecified network";

export const connectionShort = (value) =>
  CONNECTION_TYPES.find((c) => c.value === value)?.short || "Other";

export const ISSUE_CATEGORIES = [
  { value: "slow_internet", label: "Slow internet", tone: "warning" },
  { value: "frequent_disconnects", label: "Frequent disconnections", tone: "critical" },
  { value: "high_latency", label: "High latency", tone: "warning" },
  { value: "no_connection", label: "No connection", tone: "critical" },
  { value: "poor_upload", label: "Poor upload", tone: "warning" },
  { value: "unstable_network", label: "Unstable network", tone: "critical" },
  { value: "poor_indoor", label: "Poor indoor connectivity", tone: "purple" },
  { value: "location_issue", label: "Location-specific issue", tone: "primary" },
  { value: "other", label: "Other network problem", tone: "muted" },
];

export const issueLabel = (value) =>
  ISSUE_CATEGORIES.find((i) => i.value === value)?.label || "Other network problem";

export const SEVERITIES = [
  { value: "low", label: "Low" },
  { value: "moderate", label: "Moderate" },
  { value: "high", label: "High" },
];

export const REPORT_STATUSES = [
  { value: "approved", label: "Approved" },
  { value: "resolved", label: "Resolved" },
  { value: "open", label: "Open (demo)" },
  { value: "reviewing", label: "Reviewing (demo)" },
];

export const QUALITY_ENUM = ["excellent", "good", "fair", "poor", "very_poor"];

export function qualityToEnum(label) {
  return String(label || "").toLowerCase().replace(/\s+/g, "_");
}

export const TIME_RANGES = [
  { value: "24h", label: "24h", hours: 24 },
  { value: "7d", label: "7 days", hours: 24 * 7 },
  { value: "30d", label: "30 days", hours: 24 * 30 },
  { value: "90d", label: "90 days", hours: 24 * 90 },
];

export const OFFICIAL_SUPPORT_LINKS = [
  { label: "Jio support centre", href: "https://www.jio.com/selfcare/help/", note: "Official help & FAQ" },
  { label: "Raise a service request", href: "https://www.jio.com/selfcare/help/raise-a-request/", note: "Operator portal" },
  { label: "Broadband troubleshooting", href: "https://www.jio.com/selfcare/help/", note: "Guided fixes" },
];