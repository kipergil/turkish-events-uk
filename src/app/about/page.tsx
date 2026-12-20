import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";
import { notFound } from "next/navigation";
import { BackIcon, MapIcon, SiteFooter, SiteNav, Styles } from "@/components/chrome";
import { getPage } from "@/lib/data";

export const revalidate = 900; // seconds

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("about");
  return {
    title: page?.title ?? "About",
    description: page?.description ?? undefined,
    alternates: { canonical: "/about" },
    openGraph: { ...OG_BASE, url: "/about", title: `${page?.title ?? "About"}: Turkish Events UK`, description: page?.description ?? undefined },
  };
}

function PageLinks({ label }: { label: string }) {
  return (
    <nav className="page-links" aria-label={label}>
      <a className="page-btn primary" href="/" aria-label="Back to the events">
        <BackIcon /><span className="mid">Back to the events</span><span className="tiny" aria-hidden="true">All events</span>
      </a>
      <a className="page-btn" href="/explore" aria-label="See on Map">
        <MapIcon /><span className="long">See on Map</span><span className="short" aria-hidden="true">Map</span>
      </a>
    </nav>
  );
}

export default async function AboutPage() {
  // The page text is edited in Directus (teu_pages, slug "about"); only trusted editors can change it.
  const page = await getPage("about");
  if (!page) notFound();
  return (
    <>
      <Styles />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active="about" />
      <header className="masthead">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <h1><a className="home-link" href="/">Turkish Events UK</a></h1>
          <p className="lede">The daily feed of Turkish events across the UK, currently covering London: concerts, club nights, talks, workshops, film, theatre, sport, festivals, exhibitions and community gatherings, refreshed every morning.</p>
        </div>
      </header>
      <main className="wrap prose" id="content" tabIndex={-1}>
        <PageLinks label="Page links" />
        <div dangerouslySetInnerHTML={{ __html: page.body }} />
        <PageLinks label="More from this site" />
      </main>
      <SiteFooter active="about">
        Listings are gathered automatically from public event pages and refreshed every morning. Always check the organiser&apos;s page before you go or buy tickets.
      </SiteFooter>
    </>
  );
}
