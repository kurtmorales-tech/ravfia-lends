import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown } from "lucide-react";
import { CodeExample, Walkthrough } from "@/components/docs-interactive";
import { guideGroups, guides } from "@/lib/guides";

export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  if (!guide) notFound();
  const index = guides.indexOf(guide);
  const prev = guides[index - 1], next = guides[index + 1];

  return <main id="main" className="frame docs-grid">
    <aside className="docs-rail"><div className="docs-label"><BookOpen size={18}/> Ravfia guides</div><nav aria-label="Documentation navigation">
      {guideGroups.map((group) => <details key={group} open={guide.group === group || group === "Start here"}><summary>{group}<ChevronDown size={15}/></summary>
        {guides.filter((item) => item.group === group).map((item) => <Link key={item.slug} href={`/docs/${item.slug}`} aria-current={guide.slug === item.slug ? "page" : undefined}>{item.title}</Link>)}
      </details>)}
    </nav></aside>
    <article className="docs-article">
      <p className="eyebrow">{guide.group}</p><h1>{guide.title}</h1><p className="docs-lead">{guide.summary}</p>
      {guide.sections.map((section) => <section key={section.id} id={section.id}><h2>{section.title}</h2><p>{section.text}</p>{section.id === "walkthrough" && <Walkthrough />}</section>)}
      {"code" in guide && <section id="example"><h2>Example request</h2><CodeExample code={guide.code}/></section>}
      {guide.slug === "api" && <p><a className="text-link" href="https://platform.solana.com/docs" rel="noreferrer">Solana Developer Platform documentation <ArrowRight size={15}/></a></p>}
      <nav className="doc-pagination" aria-label="Previous and next guides">{prev && <Link href={`/docs/${prev.slug}`}><ArrowLeft size={16}/> {prev.title}</Link>}{next && <Link href={`/docs/${next.slug}`}>{next.title} <ArrowRight size={16}/></Link>}</nav>
    </article>
    <aside className="docs-toc"><p>On this page</p><nav aria-label="On this page">{guide.sections.map((section) => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}{"code" in guide && <a href="#example">Example request</a>}</nav></aside>
  </main>;
}
