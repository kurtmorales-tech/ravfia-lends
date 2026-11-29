import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Building2, CircleCheck, CreditCard, ReceiptText, WalletCards } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { Button } from "@/components/ui/button";

const tutorials = [
  { icon: ReceiptText, title: "Create a checkout request", text: "Use a sample order to see how a payment request is recorded.", path: "/docs/checkout" },
  { icon: WalletCards, title: "Try adding funds", text: "Make a test top-up and see what a pending request looks like.", path: "/docs/funding" },
  { icon: Building2, title: "Understand your workspace", text: "See how different businesses and roles get their own view.", path: "/docs/start" },
];

export default function Landing() {
  return <><PublicHeader/><main id="main">
    <section className="hero" aria-labelledby="hero-title"><div className="frame hero-inner">
      <div className="hero-copy">
        <h1 id="hero-title">Money tools for <em>the work you do.</em></h1>
        <p>Ravfia is building a payments workspace for small businesses. See how you can prepare a checkout request, track a top-up, and find your payment methods in one place.</p>
        <div className="hero-actions"><Button asChild><Link href="/sign-in">Try the demo <ArrowUpRight size={19}/></Link></Button><Button variant="outline" asChild><Link href="/docs">Read the guides <ArrowRight size={17}/></Link></Button></div>
        <p className="hero-footnote"><span className="dot"/> Demo uses fictional businesses and payments.</p>
      </div>
      <div className="hero-art" aria-label="Illustration of Fieldwork Studio with sample payment activity">
        <span className="hero-orbit orbit-one"/><span className="hero-orbit orbit-two"/><span className="hero-orbit orbit-three"/>
        <div className="hero-surface">
          <div className="mock-top"><span><span className="mock-mark"/> Fieldwork Studio</span><small>Demo workspace</small></div>
          <div className="mock-balance"><span>Sample balance</span><strong>$2,486<span>.00</span></strong><CreditCard size={30} strokeWidth={1.1}/></div>
          <div className="mock-activity"><span className="mock-icon"><ReceiptText size={17}/></span><div><strong>Studio equipment</strong><small>Checkout request</small></div><span className="status completed"><CircleCheck size={13}/> Completed</span></div>
          <div className="mock-activity"><span className="mock-icon"><ArrowDown size={17}/></span><div><strong>Account top-up</strong><small>Add funds request</small></div><span className="status pending">Pending</span></div>
        </div>
      </div>
    </div></section>

    <section id="product" className="frame content-section"><div className="section-heading"><div><p className="eyebrow">Product</p><h2>See what happens to a request.</h2></div><p>Start with a fictional business and try a few everyday tasks. Each guide takes you through one part of the workspace.</p></div>
      <div className="tutorial-grid">{tutorials.map(({ icon: Icon, title, text, path }) => <Link key={path} href={path} className="tutorial-card"><span className="tutorial-icon"><Icon size={24} strokeWidth={1.65}/></span><h3>{title}</h3><p>{text}</p><span className="tutorial-link">Open tutorial <ArrowUpRight size={17}/></span></Link>)}</div>
    </section>

    <section id="services" className="section-band"><div className="frame content-section two-column"><div><p className="eyebrow">Services</p><h2>Know what’s available today.</h2><p className="muted">The demo lets you explore checkout, add funds, and activity. Saved cards and linked banks use sample details.</p><Link className="text-link" href="/docs/availability">Check availability, terms and fees <ArrowUpRight size={17}/></Link></div>
      <dl className="service-list"><div><dt>Checkout and top-up requests</dt><dd>Available in the demo</dd></div><div><dt>Saved cards and linked banks</dt><dd>Sample view</dd></div><div><dt>Live payments and bank linking</dt><dd>Unavailable</dd></div></dl></div></section>

    <section id="about" className="frame content-section two-column"><div><p className="eyebrow">About Ravfia</p><h2>For small teams doing real work.</h2></div><p className="large-copy">Ravfia is building tools for business owners who need a clearer view of payments. That could mean checking whether an equipment order went through or seeing where a top-up stands before placing the next order.</p></section>

    <section id="how-it-works" className="section-band"><div className="frame content-section"><div className="section-heading"><div><p className="eyebrow">How it works</p><h2>Try it in three steps.</h2></div><Button asChild><Link href="/sign-in">Open a demo workspace <ArrowUpRight size={17}/></Link></Button></div><ol className="how-grid"><li><strong>Choose a business</strong><p>Open a demo workspace with sample details.</p></li><li><strong>Make a request</strong><p>Enter a description and amount for a test order or top-up.</p></li><li><strong>Check Activity</strong><p>See the amount and status. New demo requests stay pending.</p></li></ol><p className="muted">Before agreeing to a live service, check its written terms and the itemized fees shown for that service. <Link className="text-link" href="/docs/availability#terms">Where to look <ArrowUpRight size={15}/></Link></p></div></section>
  </main><PublicFooter/></>;
}
