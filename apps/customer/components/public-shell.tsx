import Link from "next/link";
import { ArrowUpRight, Menu } from "lucide-react";
import { DocsSearch } from "./docs-search";
import { Button } from "./ui/button";

const links = [["Product", "/#product"], ["Services", "/#services"], ["About Ravfia", "/#about"], ["How it works", "/#how-it-works"]] as const;

export function Brand() {
  return <Link href="/" className="brand" aria-label="Ravfia home"><span className="brand-mark" aria-hidden="true"><i/><i/><i/></span>Ravfia<span className="brand-dot">.</span></Link>;
}

export function PublicHeader() {
  return <header className="public-header"><div className="frame header-inner">
    <Brand />
    <nav className="public-nav" aria-label="Main navigation">{links.map(([label, href]) => <Link key={label} href={href}>{label}</Link>)}</nav>
    <div className="header-tools"><DocsSearch /><Button size="sm" asChild className="header-demo"><Link href="/sign-in">Open demo <ArrowUpRight size={14}/></Link></Button>
    <details className="mobile-menu"><summary aria-label="Open main navigation"><Menu size={21}/></summary><nav aria-label="Mobile navigation">{links.map(([label, href]) => <Link key={label} href={href}>{label}</Link>)}<Link href="/docs">Guides</Link><Link href="/sign-in">Open demo</Link></nav></details></div>
  </div></header>;
}

export function PublicFooter() {
  return <footer className="public-footer"><div className="frame footer-inner"><Brand/><p>Ravfia business payments · Local review</p><nav aria-label="Footer"><Link href="/docs">Guides</Link><Link href="/docs/availability">Availability and terms</Link></nav></div></footer>;
}
