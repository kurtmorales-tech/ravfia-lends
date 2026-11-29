import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { demoIsEnabled } from "@/lib/server";

const profiles = [
  { id: "studio", name: "Fieldwork Studio", role: "Owner · can create requests" },
  { id: "supply", name: "Northline Supply", role: "Owner · separate workspace" },
  { id: "harbor", name: "Harbor Workshop", role: "Owner · separate workspace" },
];

export default async function SignIn() {
  const available = await demoIsEnabled();
  return <><PublicHeader/><main id="main" className="frame sign-in"><div>
    <p className="eyebrow">Local demo</p><h1>Open a workspace.</h1>
    <p className="large-copy">Choose a fictional business to try Ravfia with sample data.</p>
    <Link className="text-link" href="/docs/start">Learn how the demo works <ArrowRight size={16}/></Link>
  </div><div className="sign-in-options" aria-label="Demo accounts">
    {available ? profiles.map((profile) => <form key={profile.id} method="post" action="/api/session">
      <input type="hidden" name="identity" value={profile.id}/><Button type="submit" variant="outline"><Building2 size={21}/><span><strong>{profile.name}</strong><small>{profile.role}</small></span><ArrowRight size={18}/></Button>
    </form>) : <p role="status">Demo sign-in is unavailable. You can still read the guides.</p>}
  </div></main><PublicFooter/></>;
}
