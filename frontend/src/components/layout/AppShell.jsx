import { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { PrefsProvider } from "@/lib/prefs";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import MobileTabBar from "@/components/layout/MobileTabBar";

export default function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  return (
    <PrefsProvider>
      <div className="min-h-screen lg:flex">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar mobileNav={mobileNav} setMobileNav={setMobileNav} />
          <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 pb-24 pt-4 sm:px-6 lg:pb-10 lg:pt-6">
            <Outlet />
          </main>
          <MobileTabBar />
        </div>
      </div>
    </PrefsProvider>
  );
}