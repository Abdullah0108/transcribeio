import Link from "next/link";
import { AudioLines } from "lucide-react";
import { usePathname } from "next/navigation";

export function Header() {
  const isCombinePage = usePathname() === "/combine";

  return (
    <header className="border-b border-[var(--border)]">
      <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between px-4 sm:px-6">
        <Link
          aria-label="VoiceScript AI home"
          className="flex items-center gap-3"
          href="/"
        >
          <span className="accent-bg flex size-9 items-center justify-center rounded-xl">
            <AudioLines aria-hidden="true" size={19} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">
            VoiceScript <span className="muted font-normal">AI</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            className="flex h-9 items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-xs font-medium transition-colors hover:bg-white/[0.06]"
            href={isCombinePage ? "/" : "/combine"}
          >
            <AudioLines aria-hidden="true" size={15} />
            <span>{isCombinePage ? "Transcribe audio" : "Combine audio"}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
