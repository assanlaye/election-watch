export function AdminPageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}
