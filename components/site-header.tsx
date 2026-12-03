import Link from "next/link";
import { AudioLines, ArrowUpRight } from "lucide-react";

export function SiteHeader() {
  return <header className="site-header"><div className="site-container site-nav">
    <Link className="site-brand" href="/"><span className="brand-icon"><AudioLines size={22}/></span><span>Transcribeio<span className="brand-dot">.</span></span></Link>
    <nav aria-label="Main navigation"><Link href="/#how-it-works">How it works</Link></nav>
    <Link className="site-button site-button-dark nav-cta" href="/studio">Start transcribing <ArrowUpRight size={16}/></Link>
  </div></header>;
}
