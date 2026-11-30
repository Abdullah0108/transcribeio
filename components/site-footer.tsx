import Link from "next/link";

export function SiteFooter() {
  return <footer className="site-footer"><div className="site-container footer-inner"><Link className="site-brand" href="/">Transcribeio<span className="brand-dot">.</span></Link><p>Clear words. Yours to keep.</p><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/pricing">Pricing</Link></div></div></footer>;
}
