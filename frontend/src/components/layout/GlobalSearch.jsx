import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { NAV_ITEMS } from "@/lib/nav";
import { useAuth } from "@/lib/AuthContext";

export default function GlobalSearch({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange]);

  const go = (to) => {
    onOpenChange(false);
    navigate({ to });
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search pages, tools and reports…" />
      <CommandList>
        <CommandEmpty>No matching destination.</CommandEmpty>
        <CommandGroup heading="Navigate">
          {NAV_ITEMS.filter((item) => item.to !== "/admin" || user?.role === "admin").map((item) => (
            <CommandItem key={item.to} value={`${item.label} ${item.to}`} onSelect={() => go(item.to)}>
              <item.icon className="mr-2 h-4 w-4 text-muted-foreground" />
              {item.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Quick actions">
          <CommandItem value="run network test measure" onSelect={() => go("/speed-test")}>
            Run a network test
          </CommandItem>
          <CommandItem value="open community reports (submit from that page)" onSelect={() => go("/community")}>
            Submit a community report
          </CommandItem>
          <CommandItem value="generate pdf diagnostic report" onSelect={() => go("/reports")}>
            Generate a diagnostic report
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}