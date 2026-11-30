import { computeScore, qualityLabel } from "@/lib/score";
import { qualityToEnum } from "@/lib/constants";

/**
 * SIMULATED DEMO DATA.
 * Every record produced here carries source: "demo" and is rendered with a DEMO
 * badge. It exists so the map, analytics and admin views can be demonstrated
 * before enough real measurements exist. It is never presented as Jio customer
 * data or as a real measurement.
 */

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261127);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => min + rand() * (max - min);
const round1 = (n) => Math.round(n * 10) / 10;

const AREAS = [
  { area: "Andheri West", city: "Mumbai", lat: 19.1136, lng: 72.8697, bias: 0.42 },
  { area: "Bandra East", city: "Mumbai", lat: 19.0596, lng: 72.8495, bias: 0.28 },
  { area: "Powai", city: "Mumbai", lat: 19.1176, lng: 72.906, bias: 0.65 },
  { area: "Dwarka Sector 12", city: "Delhi", lat: 28.5921, lng: 77.046, bias: 0.55 },
  { area: "Saket", city: "Delhi", lat: 28.5245, lng: 77.2066, bias: 0.32 },
  { area: "Rohini", city: "Delhi", lat: 28.7495, lng: 77.0565, bias: 0.7 },
  { area: "Whitefield", city: "Bengaluru", lat: 12.9698, lng: 77.75, bias: 0.48 },
  { area: "Koramangala", city: "Bengaluru", lat: 12.9352, lng: 77.6245, bias: 0.3 },
  { area: "HSR Layout", city: "Bengaluru", lat: 12.9121, lng: 77.6446, bias: 0.4 },
  { area: "Gachibowli", city: "Hyderabad", lat: 17.4401, lng: 78.3489, bias: 0.36 },
  { area: "Kukatpally", city: "Hyderabad", lat: 17.4948, lng: 78.3996, bias: 0.62 },
  { area: "Adyar", city: "Chennai", lat: 13.0012, lng: 80.2565, bias: 0.34 },
  { area: "Velachery", city: "Chennai", lat: 12.9791, lng: 80.221, bias: 0.58 },
  { area: "Kothrud", city: "Pune", lat: 18.5074, lng: 73.8077, bias: 0.3 },
  { area: "Hinjewadi Phase 2", city: "Pune", lat: 18.5913, lng: 73.7389, bias: 0.52 },
  { area: "Salt Lake Sector V", city: "Kolkata", lat: 22.5867, lng: 88.4171, bias: 0.44 },
  { area: "Satellite", city: "Ahmedabad", lat: 23.03, lng: 72.51, bias: 0.33 },
  { area: "Malviya Nagar", city: "Jaipur", lat: 26.8535, lng: 75.807, bias: 0.5 },
  { area: "Gomti Nagar", city: "Lucknow", lat: 26.852, lng: 81.005, bias: 0.66 },
  { area: "Kakkanad", city: "Kochi", lat: 10.015, lng: 76.342, bias: 0.31 },
  { area: "Vijay Nagar", city: "Indore", lat: 22.7533, lng: 75.8937, bias: 0.46 },
  { area: "Banjara Hills", city: "Hyderabad", lat: 17.4126, lng: 78.4392, bias: 0.26 },
];

const DESCRIPTIONS = {
  slow_internet: [
    "Pages take several seconds to load, worse after 8pm.",
    "Streaming drops to 480p during the evening.",
    "Large downloads crawl even when nothing else is running.",
  ],
  high_latency: [
    "Video calls lag by a second or more.",
    "Game ping spikes above 150 ms every evening.",
    "Clicks take a moment to register on every site.",
  ],
  frequent_disconnects: [
    "Router drops the link a few times an hour.",
    "Wi-Fi disconnects whenever another device joins.",
    "Calls drop repeatedly during the afternoon.",
  ],
  unstable_network: [
    "Speed swings wildly between consecutive tests.",
    "Video calls freeze every few minutes.",
    "Downloads stall and resume without reason.",
  ],
  poor_indoor: [
    "Signal collapses in the bedroom, fine near the window.",
    "Two rooms away the connection is unusable.",
    "Balcony works, indoors does not.",
  ],
  location_issue: [
    "Same network works fine two streets away.",
    "Signal drops consistently near the metro station.",
    "Coverage disappears in the basement parking.",
  ],
  other: ["Connection behaves oddly after a router restart.", "Support call needed to restore normal speed."],
};

const CATEGORY_POOL = [
  "slow_internet",
  "high_latency",
  "unstable_network",
  "frequent_disconnects",
  "poor_indoor",
  "location_issue",
  "other",
];

const NETWORK_MIX = ["fiber_broadband", "mobile_5g", "mobile_4g", "fixed_wireless", "campus_wifi", "public_wifi", "home_broadband"];

const now = Date.now();
const daysAgo = (days, hour) => {
  const d = new Date(now - days * 86400000);
  d.setHours(hour, Math.floor(rand() * 60), 0, 0);
  return d.toISOString();
};

function buildReport(index) {
  const area = AREAS[index % AREAS.length];
  const category =
    area.bias > 0.55 ? pick(["slow_internet", "high_latency", "frequent_disconnects", "unstable_network"]) : pick(CATEGORY_POOL);
  const roll = rand();
  const severity = area.bias > 0.55 ? (roll < 0.42 ? "high" : roll < 0.82 ? "moderate" : "low") : roll < 0.14 ? "high" : roll < 0.48 ? "moderate" : "low";
  const status = roll < 0.6 ? "open" : roll < 0.85 ? "reviewing" : "resolved";
  const down = round1(between(4, 95) * (1 - area.bias * 0.45));

  return {
    id: `demo-report-${index}`,
    issue_category: category,
    severity,
    area_label: `${area.area}, ${area.city}`,
    latitude: round1(area.lat + between(-0.012, 0.012) * 10) / 10,
    longitude: round1(area.lng + between(-0.012, 0.012) * 10) / 10,
    description: pick(DESCRIPTIONS[category]),
    occurred_at: daysAgo(Math.floor(rand() * 14), 8 + Math.floor(rand() * 14)),
    created_date: daysAgo(Math.floor(rand() * 14), 8 + Math.floor(rand() * 14)),
    connection_type: pick(NETWORK_MIX),
    measured_download: down,
    measured_ping: Math.round(between(18, 190)),
    status,
    source: "demo",
  };
}

const PROFILE = {
  fiber_broadband: { down: [140, 320], up: [55, 160], ping: [7, 20], jitter: [1, 5] },
  home_broadband: { down: [28, 92], up: [7, 26], ping: [16, 42], jitter: [2, 9] },
  fixed_wireless: { down: [38, 125], up: [9, 32], ping: [18, 56], jitter: [3, 13] },
  mobile_5g: { down: [55, 260], up: [14, 62], ping: [14, 42], jitter: [3, 15] },
  mobile_4g: { down: [8, 46], up: [3, 16], ping: [28, 92], jitter: [5, 26] },
  campus_wifi: { down: [18, 95], up: [7, 42], ping: [11, 40], jitter: [2, 11] },
  public_wifi: { down: [4, 30], up: [2, 12], ping: [24, 84], jitter: [6, 32] },
};

function buildTest(index) {
  const connection = pick(NETWORK_MIX);
  const p = PROFILE[connection];
  const area = AREAS[Math.floor(rand() * AREAS.length)];
  const day = Math.floor(rand() * 30);
  const hour = pick([8, 10, 12, 14, 16, 18, 19, 20, 21, 22]);
  const peak = hour >= 18;

  const download = round1(between(p.down[0], p.down[1]) * (peak ? between(0.55, 0.85) : between(0.92, 1.05)));
  const upload = round1(between(p.up[0], p.up[1]) * (peak ? between(0.6, 0.9) : 1));
  const ping = Math.round(between(p.ping[0], p.ping[1]) * (peak ? between(1.1, 1.7) : 1));
  const jitter = round1(between(p.jitter[0], p.jitter[1]) * (peak ? 1.3 : 1));
  const metrics = { download, upload, ping, jitter };
  const score = computeScore(metrics);

  return {
    id: `demo-test-${index}`,
    download_mbps: download,
    upload_mbps: upload,
    ping_ms: ping,
    jitter_ms: jitter,
    score: score.score,
    quality: qualityToEnum(qualityLabel(score.score)),
    connection_type: connection,
    area_label: `${area.area}, ${area.city}`,
    latitude: area.lat,
    longitude: area.lng,
    status: "completed",
    source: "demo",
    created_date: daysAgo(day, hour),
    latency_samples: 9,
  };
}

export const DEMO_REPORTS = Array.from({ length: 58 }, (_, i) => buildReport(i));

export const DEMO_TESTS = Array.from({ length: 44 }, (_, i) => buildTest(i)).sort(
  (a, b) => new Date(b.created_date) - new Date(a.created_date),
);

export const DEMO_AREAS = AREAS.map((a) => ({
  area: a.area,
  city: a.city,
  latitude: a.lat,
  longitude: a.lng,
  bias: a.bias,
}));