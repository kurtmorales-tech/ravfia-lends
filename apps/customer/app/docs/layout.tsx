import { PublicFooter, PublicHeader } from "@/components/public-shell";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <><PublicHeader/>{children}<PublicFooter/></>;
}
