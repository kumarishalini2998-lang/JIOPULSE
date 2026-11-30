import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, Loader2, LogOut, Moon, Palette, ShieldCheck, Sun, UserRound } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/kit/PageHeader";
import Panel from "@/components/kit/Panel";
import SegmentedControl from "@/components/kit/SegmentedControl";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/AuthContext";
import { usePrefs } from "@/lib/prefs";
import { networkTestsAPI, accountAPI, supportAPI, authAPI } from "@/api/restClient";

export const Route = createFileRoute("/_authed/settings")({
  head: () => ({ meta: [{ title: "Settings — JIOPULSE" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, refresh, logout } = useAuth();
  const { prefs, update } = usePrefs();
  const [name, setName] = useState(user?.full_name || "");
  const [savingName, setSavingName] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [retention, setRetention] = useState(null);
  const [privacyError, setPrivacyError] = useState(false);
  const [savingRetention, setSavingRetention] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    let active = true;
    accountAPI.privacy().then((result) => {
      if (active) { setRetention(result.data_retention_days); setPrivacyError(false); }
    }).catch(() => { if (active) setPrivacyError(true); });
    return () => { active = false; };
  }, [user?.id]);

  const changeRetention = async (days) => {
    setSavingRetention(true);
    try {
      const saved = await accountAPI.updatePreferences({ data_retention_days: Number(days) });
      setRetention(saved.data_retention_days);
      toast.success("Retention preference saved");
    } catch { toast.error("Could not save retention preference"); }
    finally { setSavingRetention(false); }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    try {
      await authAPI.changePassword(currentPassword, newPassword);
      toast.success("Password changed. Sign in again on all devices.");
      await logout();
    } catch (error) {
      toast.error(error.message || "Could not change password");
    } finally { setSavingPassword(false); }
  };

  const revokeSessions = async () => {
    if (!window.confirm("Sign out every device, including this one?")) return;
    setRevoking(true);
    try {
      await authAPI.revokeSessions();
      await logout();
    } catch (error) {
      toast.error(error.message || "Could not revoke sessions");
      setRevoking(false);
    }
  };

  const deleteAccount = async () => {
    if (deleteConfirmation !== "DELETE" || !window.confirm("Permanently delete your account and contributed data? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await accountAPI.deleteAccount();
      localStorage.removeItem(`jiopulse_cases_${user.id}`);
      await logout();
    } catch { toast.error("Could not delete your account"); setDeleting(false); }
  };

  useEffect(() => {
    setName(user?.full_name || "");
  }, [user?.id, user?.full_name]);

  const saveName = async () => {
    setSavingName(true);
    try {
      await accountAPI.updateProfile(name.trim());
      await refresh();
      toast.success("Profile updated");
    } catch {
      toast.error("Could not update your profile");
    } finally {
      setSavingName(false);
    }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const [tests, cases] = await Promise.all([
        networkTestsAPI.list(500),
        supportAPI.listComplaints(100),
      ]);
      let browserCaseNotes = [];
      try {
        const saved = user?.id && localStorage.getItem(`jiopulse_cases_${user.id}`);
        const parsed = saved ? JSON.parse(saved) : [];
        if (Array.isArray(parsed)) browserCaseNotes = parsed;
      } catch { /* browser notes may be missing or malformed */ }
      const payload = {
        exported_at: new Date().toISOString(),
        app: "JIOPULSE",
        note: "Partial export only: up to 500 recent measurements, up to 100 backend complaints, and local browser reference notes. Community reports and older records are not included.",
        network_tests: tests.filter((t) => t.source !== "demo"),
        community_reports: [],
        support_cases: cases,
        browser_case_notes: browserCaseNotes,
        preferences: prefs,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jiopulse-data-${Date.now()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Your data was exported");
    } catch {
      toast.error("Export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Account" title="Settings" subtitle="Your profile, appearance, privacy and data." />

      <div className="grid gap-2.5 xl:grid-cols-2">
        <Panel title="Profile" subtitle="Shown in the app only" icon={UserRound}>
          <div className="space-y-2.5">
            <div>
              <label className="mono-label mb-1 block" htmlFor="s-name">
                Display name
              </label>
              <input
                id="s-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="Your name"
                className="h-9 w-full rounded-lg border border-border/70 bg-secondary/40 px-2.5 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <p className="mono-label mb-1">Email</p>
              <p className="rounded-lg border border-border/50 bg-secondary/25 px-2.5 py-2 text-[12px] text-muted-foreground">
                {user?.email || "—"}
              </p>
            </div>
            <Button onClick={saveName} disabled={savingName || !name.trim() || name.trim() === user?.full_name} size="sm" className="h-9 gap-1.5 bg-primary px-3 text-[12px] font-semibold hover:bg-primary/90">
              {savingName && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save profile
            </Button>
          </div>
        </Panel>

        <Panel title="Appearance" subtitle="Applies to this device" icon={Palette}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12.5px] font-medium text-foreground">Theme</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">The command centre is designed dark; light is available for daylight use.</p>
            </div>
            <SegmentedControl
              options={[
                { value: "dark", label: "Dark" },
                { value: "light", label: "Light" },
              ]}
              value={prefs.theme}
              onChange={(v) => update({ theme: v })}
            />
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
            {prefs.theme === "dark" ? <Moon className="h-3.5 w-3.5 text-accent" /> : <Sun className="h-3.5 w-3.5 text-warning" />}
            {prefs.theme === "dark" ? "Midnight command centre palette" : "Light palette"}
          </div>
        </Panel>

        <Panel title="Data & demo mode" subtitle="Keep simulated records separate from yours" icon={Download}>
          <label className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-[12.5px] font-medium text-foreground">Include simulated demo records</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                Adds clearly labelled demo measurements and reports to charts, the map and analytics so the product can be
                demonstrated before enough real data exists.
              </span>
            </span>
            <Switch checked={prefs.includeDemo} onCheckedChange={(v) => update({ includeDemo: v })} />
          </label>
          <div className="mt-3 border-t border-border/50 pt-3">
            <Button onClick={exportData} disabled={exporting} size="sm" variant="outline" className="h-9 gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold hover:bg-white/5">
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Export recent data (JSON)
            </Button>
            <p className="mt-1.5 text-[10px] text-muted-foreground">Includes saved measurements and tracked references. Community submissions cannot yet be exported by owner.</p>
          </div>
        </Panel>

        <Panel title="Privacy & location" subtitle="You stay in control of location" icon={ShieldCheck}>
          <label className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-[12.5px] font-medium text-foreground">Allow coarse location</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                When enabled, tapping Locate attaches locally rounded coordinates (~11 km). The service rounds submitted reports to ~1 km. Nothing is captured in the
                background.
              </span>
            </span>
            <Switch checked={prefs.locationEnabled} onCheckedChange={(v) => update({ locationEnabled: v })} />
          </label>
          <ul className="mt-3 space-y-1.5 border-t border-border/50 pt-3 text-[11px] leading-relaxed text-muted-foreground">
            <li>· No exact address is ever stored with a measurement or report.</li>
            <li>· Community reports contain no speed measurements; map clusters require at least 3 reports.</li>
            <li>· Reports are stored without your name or email.</li>
          </ul>
        </Panel>

        <Panel title="Measurement retention" subtitle="Saved to your account; enforced by a scheduled server sweep" icon={ShieldCheck}>
          <label htmlFor="retention-days" className="mono-label mb-1 block">Keep measurements for</label>
          <select id="retention-days" className="h-9 rounded-lg border border-border bg-secondary px-2 text-sm"
            value={retention ?? ""} disabled={savingRetention || retention === null}
            onChange={(e) => changeRetention(e.target.value)}>
            {retention === null && <option value="">Loading…</option>}
            {[30, 60, 90, 180, 365].map((days) => <option key={days} value={days}>{days} days</option>)}
          </select>
          {privacyError && <p role="alert" className="mt-2 text-xs text-critical">Retention setting unavailable. Reload to retry.</p>}
          <p className="mt-2 text-[11px] text-muted-foreground">Linked diagnoses and saved report snapshots are removed with expired measurements. Deletion requires an externally scheduled sweep; it is not immediate. Community submissions and other records follow separate policies.</p>
        </Panel>

        <Panel title="Delete account" subtitle="Permanent action" icon={ShieldCheck}>
          <p className="text-xs text-muted-foreground">Removes your account and contributed data from the live database. Exports and backups cannot be recalled.</p>
          <label htmlFor="delete-confirmation" className="mono-label mt-3 mb-1 block">Type DELETE to confirm</label>
          <input id="delete-confirmation" value={deleteConfirmation} onChange={(e) => setDeleteConfirmation(e.target.value)}
            autoComplete="off" className="h-9 rounded-lg border border-border bg-secondary px-2 text-sm" />
          <Button className="mt-2" variant="destructive" disabled={deleting || deleteConfirmation !== "DELETE"} onClick={deleteAccount}>
            {deleting ? "Deleting…" : "Delete my account"}
          </Button>
        </Panel>

        <Panel title="Notification preferences (inactive)" subtitle="No delivery service is configured" icon={ShieldCheck}>
          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-medium text-foreground">Community issue alerts</span>
              <Switch checked={prefs.notifyIssues} onCheckedChange={(v) => update({ notifyIssues: v })} />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-medium text-foreground">Weekly performance summary</span>
              <Switch checked={prefs.notifyWeekly} onCheckedChange={(v) => update({ notifyWeekly: v })} />
            </label>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
            These preferences are saved on this device only; JIOPULSE does not send alerts or summaries.
          </p>
        </Panel>

        <Panel title="Account security" subtitle="Managed by the JIOPULSE backend" icon={ShieldCheck}>
          <div className="space-y-2">
            <Button size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold opacity-60" disabled>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Two-factor authentication (unavailable)</span>
            </Button>
            <form onSubmit={changePassword} className="space-y-2">
              <label htmlFor="current-password" className="mono-label block">Current password</label>
              <input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-secondary px-2 text-sm" />
              <label htmlFor="new-password" className="mono-label block">New password</label>
              <input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-secondary px-2 text-sm" />
              <Button type="submit" disabled={savingPassword || newPassword.length < 8} size="sm" variant="outline" className="w-full">{savingPassword ? "Changing…" : "Change password and sign out all devices"}</Button>
            </form>
            <Button onClick={revokeSessions} disabled={revoking} size="sm" variant="outline" className="h-9 w-full">{revoking ? "Revoking…" : "Sign out all devices"}</Button>
            <Button asChild size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 border-border/80 bg-white/[0.02] px-3 text-[12px] font-semibold hover:bg-white/5">
              <Link to="/forgot-password">Forgot password? Request a reset link</Link>
            </Button>
            <Button onClick={logout} size="sm" variant="outline" className="h-9 w-full justify-start gap-1.5 border-critical/30 bg-critical/[0.06] px-3 text-[12px] font-semibold text-critical hover:bg-critical/10">
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
            Changing your password or revoking sessions invalidates existing sign-ins server-side. Email reset requires a configured SMTP provider; two-factor authentication is not available.
          </p>
        </Panel>
      </div>
    </div>
  );
}