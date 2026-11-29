import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return <><PublicHeader/><main id="main" className="frame error-page"><h1>Page unavailable.</h1><p>Check the address or open a workspace you can access.</p><Button asChild><Link href="/workspace">Go to your workspace</Link></Button></main><PublicFooter/></>;
}
