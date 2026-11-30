import Link from "next/link";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CheckoutButton } from "@/components/checkout-button";

export default function PricingPage() { return <div className="site-page"><SiteHeader/><main className="simple-page site-container"><div className="eyebrow">ONE PLAN. ONE PAYMENT.</div><h1>Everything you need.<br/><em>For good.</em></h1><p className="simple-lead">Lifetime access to your private transcription workspace for a single $49 USD payment.</p><div className="pricing-detail"><div><span className="price-tag">LIFETIME ACCESS</span><div className="price"><span>$</span>49 <small>one time</small></div><p>Includes local transcription, saved transcripts, editing, combining audio, and TXT/SRT/VTT exports.</p><CheckoutButton/><p className="fine-print">Secure checkout by Stripe. By purchasing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p></div><ul><li><Check/> No monthly subscription</li><li><Check/> Audio processed in your browser</li><li><Check/> Saved text in your account</li><li><Check/> Access on future visits</li></ul></div></main><SiteFooter/></div>; }
