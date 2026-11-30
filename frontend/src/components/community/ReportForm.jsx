import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { communityAPI } from "@/api/restClient";
import { ISSUE_CATEGORIES, SEVERITIES } from "@/lib/constants";
import { DEMO_AREAS } from "@/lib/demoData";
import { usePrefs } from "@/lib/prefs";

const inputCls =
  "h-9 w-full rounded-lg border border-border/70 bg-secondary/40 px-2.5 text-[12px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none";
const labelCls = "mono-label mb-1 block";

function ReportFields({ form, setForm, errors, coords, setCoords, locationEnabled, onLocate }) {
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const pickArea = (value) => {
    set({ area_label: value });
    const match = DEMO_AREAS.find((a) => `${a.area}, ${a.city}`.toLowerCase() === value.trim().toLowerCase());
    ++onLocate.current;
    setCoords(match ? { latitude: match.latitude, longitude: match.longitude } : null);
  };

  const locate = () => {
    const requestId = ++onLocate.current;
    if (!locationEnabled) {
      toast.error("Enable coarse location in Settings first");
      return;
    }
    if (!navigator.geolocation) {
      toast.error("Location is not available in this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (requestId !== onLocate.current) return;
        setCoords({
          latitude: Math.round(pos.coords.latitude * 10) / 10,
          longitude: Math.round(pos.coords.longitude * 10) / 10,
        });
        toast.success("Coarse location attached (rounded to ~11 km locally; the service stores ~1 km precision)");
      },
      () => { if (requestId === onLocate.current) toast.error("Location permission denied — pick an area instead"); },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="rf-category">Issue category *</label>
          <select
            id="rf-category"
            value={form.issue_category}
            onChange={(e) => set({ issue_category: e.target.value })}
            className={inputCls}
          >
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="rf-severity">Severity *</label>
          <select id="rf-severity" value={form.severity} onChange={(e) => set({ severity: e.target.value })} className={inputCls}>
            {SEVERITIES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelCls} htmlFor="rf-area">Area *</label>
        <div className="flex gap-1.5">
          <input
            id="rf-area"
            list="jp-area-options"
            value={form.area_label}
            onChange={(e) => pickArea(e.target.value)}
            placeholder="Area, city — e.g. Powai, Mumbai"
            className={inputCls}
            maxLength={80}
          />
          <datalist id="jp-area-options">
            {DEMO_AREAS.map((a) => (
              <option key={`${a.area}-${a.city}`} value={`${a.area}, ${a.city}`} />
            ))}
          </datalist>
          <Button
            type="button"
            onClick={locate}
            variant="outline"
            className="h-9 shrink-0 gap-1 border-border/80 bg-white/[0.02] px-2.5 text-[11.5px] font-semibold hover:bg-white/5"
          >
            <MapPin className="h-3.5 w-3.5" />
            Locate
          </Button>
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground">
          {coords
            ? `Coarse coordinates attached (${coords.latitude}, ${coords.longitude})`
            : "Select a suggested area, or enable coarse location in Settings and tap Locate. Exact addresses are never stored."}
        </p>
        {errors.area_label && <p className="mt-1 text-[10.5px] text-critical">{errors.area_label}</p>}
      </div>

      <div>
        <label className={labelCls} htmlFor="rf-desc">Description (optional)</label>
        <textarea
          id="rf-desc"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          rows={3}
          maxLength={500}
          placeholder="What did you notice? Times, devices, what you were doing…"
          className="w-full rounded-lg border border-border/70 bg-secondary/40 px-2.5 py-2 text-[12px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/50 focus:outline-none"
        />
      </div>

      <p className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2 text-[10px] leading-relaxed text-muted-foreground">
        Reports are linked to your account for moderation, but public responses do not include your name or email. Coarse
        coordinates and your description become public after approval; do not include personal information in the description.
        The service currently saves only location, category, severity and description.
      </p>
    </div>
  );
}

export default function ReportForm({ open, onOpenChange, onCreated }) {
  const isMobile = useIsMobile();
  const { prefs } = usePrefs();
  const [busy, setBusy] = useState(false);
  const locationRequest = useRef(0);

  const [errors, setErrors] = useState({});
  const [coords, setCoords] = useState(null);
  const [form, setForm] = useState({
    issue_category: "slow_internet",
    severity: "moderate",
    area_label: "",
    description: "",
  });

  useEffect(() => {
    if (!open) {
      locationRequest.current += 1;
      setCoords(null);
      setErrors({});
    }
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (coords && (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude))) nextErrors.area_label = "Location is invalid; select an area again.";
    if (!coords) nextErrors.area_label = "Select a suggested area or attach coarse location; an arbitrary area cannot be mapped.";
    if (coords && !form.area_label.trim()) nextErrors.area_label = "Enter an area label before submitting.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setBusy(true);
    try {
      // Map frontend category/severity to backend-compatible values
      const backendIssueType = form.issue_category;
      const backendSeverity = form.severity === "moderate" ? "medium" : form.severity;
      await communityAPI.create({
        latitude: coords.latitude,
        longitude: coords.longitude,
        issue_type: backendIssueType,
        severity: backendSeverity,
        description: form.description.trim() || null,
      });
      toast.success("Report submitted for moderation; it will appear after approval");
      setForm((f) => ({ ...f, description: "", area_label: "" }));
      ++locationRequest.current;
      setCoords(null);
      onCreated?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.message || "The report could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const body = (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 pb-2 sm:px-5">
        <ReportFields form={form} setForm={setForm} errors={errors} coords={coords} setCoords={setCoords} locationEnabled={prefs.locationEnabled} onLocate={locationRequest} />
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-border/60 px-4 py-3 sm:px-5">
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="h-9 px-3 text-[12px] font-semibold">
          Cancel
        </Button>
        <Button type="submit" disabled={busy} className="h-9 gap-1.5 bg-[hsl(215_100%_46%)] px-3.5 text-[12px] font-semibold hover:bg-[hsl(215_100%_42%)]">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {busy ? "Submitting" : "Submit report"}
        </Button>
      </div>
    </form>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="flex max-h-[92vh] flex-col border-border/70 bg-card">
          <DrawerHeader className="border-b border-border/60 px-4 py-3 text-left">
            <DrawerTitle className="font-display text-[15px] font-bold text-foreground">Report a network issue</DrawerTitle>
            <DrawerDescription className="text-[11.5px] text-muted-foreground">
              Approved reports show coarse location and your description publicly; omit personal details.
            </DrawerDescription>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 border-border/70 bg-card p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border/60 px-5 py-3.5 text-left">
          <DialogTitle className="font-display text-[15px] font-bold text-foreground">Report a network issue</DialogTitle>
          <DialogDescription className="text-[11.5px] text-muted-foreground">
            Approved reports show coarse location and your description publicly; omit personal details.
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}