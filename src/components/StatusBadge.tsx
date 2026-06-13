export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    READY: "text-good border-good/30 bg-good/5",
    PROCESSING: "text-cite border-cite/30 bg-cite-soft animate-pulse",
    FAILED: "text-bad border-bad/30 bg-bad/5",
  };
  const labels: Record<string, string> = {
    READY: "ready",
    PROCESSING: "processing",
    FAILED: "failed",
  };
  return (
    <span
      className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${styles[status] ?? ""}`}
    >
      {labels[status] ?? status.toLowerCase()}
    </span>
  );
}
