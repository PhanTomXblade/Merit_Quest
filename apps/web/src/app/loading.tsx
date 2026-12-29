import { Loader2 } from "lucide-react";

export default function RootLoading() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
    </div>
  );
}
