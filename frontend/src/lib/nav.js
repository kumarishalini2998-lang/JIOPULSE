import {
  LayoutDashboard,
  Gauge,
  Brain,
  Map,
  BarChart3,
  MessagesSquare,
  History,
  Headset,
  FileText,
  Settings,
  ShieldCheck,
} from "lucide-react";

export const NAV_ITEMS = [
  { label: "Overview", to: "/overview", icon: LayoutDashboard },
  { label: "Speed Test", to: "/speed-test", icon: Gauge },
  { label: "AI Diagnosis", to: "/diagnosis", icon: Brain },
  { label: "Network Map", to: "/map", icon: Map },
  { label: "Analytics", to: "/analytics", icon: BarChart3 },
  { label: "Community Reports", to: "/community", icon: MessagesSquare },
  { label: "Experience History", to: "/history", icon: History },
  { label: "JioCare Assistant", to: "/jiocare", icon: Headset },
  { label: "Reports", to: "/reports", icon: FileText },
  { label: "Settings", to: "/settings", icon: Settings },
  { label: "Admin View", to: "/admin", icon: ShieldCheck, adminOnly: true },
];

export const MOBILE_ITEMS = [
  { label: "Overview", to: "/overview", icon: LayoutDashboard },
  { label: "Test", to: "/speed-test", icon: Gauge },
  { label: "Diagnosis", to: "/diagnosis", icon: Brain },
  { label: "Map", to: "/map", icon: Map },
  { label: "History", to: "/history", icon: History },
];

export const PAGE_TITLES = {
  "/overview": { title: "Overview", crumb: "Command centre" },
  "/speed-test": { title: "Speed Test", crumb: "Measure" },
  "/diagnosis": { title: "AI Diagnosis", crumb: "Understand" },
  "/map": { title: "Network Map", crumb: "Compare" },
  "/analytics": { title: "Analytics", crumb: "Compare" },
  "/community": { title: "Community Reports", crumb: "Community" },
  "/history": { title: "Experience History", crumb: "Track" },
  "/jiocare": { title: "JioCare Assistant", crumb: "Resolve" },
  "/reports": { title: "Reports", crumb: "Resolve" },
  "/settings": { title: "Settings", crumb: "Account" },
  "/admin": { title: "Network Intelligence", crumb: "Admin" },
};