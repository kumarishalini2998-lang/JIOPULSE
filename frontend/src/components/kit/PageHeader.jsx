export default function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mono-label flex items-center gap-2">
            <span className="h-[3px] w-6 rounded-full bg-gradient-to-r from-accent to-primary shadow-[0_0_10px_rgba(32,212,242,0.85)]" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-gradient mt-1.5 font-display text-[22px] font-extrabold leading-tight tracking-tight sm:text-[26px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}