"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AudioLines, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";

export function Header() {
  const [dark, setDark] = useState(true);
  const isCombinePage = usePathname() === "/combine";

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("voicescript-theme");
    const useDark = savedTheme ? savedTheme === "dark" : true;
    document.documentElement.classList.toggle("dark", useDark);
    window.requestAnimationFrame(() => setDark(useDark));
  }, []);

  function toggleTheme() {
    const nextDark = !dark;
    document.documentElement.classList.toggle("dark", nextDark);
    window.localStorage.setItem("voicescript-theme", nextDark ? "dark" : "light");
    setDark(nextDark);
  }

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
          <span className="hidden items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs sm:flex">
            <span className="size-1.5 rounded-full bg-[var(--accent)]" />
            English · Local processing
          </span>
          <Button
            aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
            className="size-9"
            onClick={toggleTheme}
            size="icon"
            variant="ghost"
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </Button>
        </div>
      </div>
    </header>
  );
}
