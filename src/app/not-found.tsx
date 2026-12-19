import type { Metadata } from "next";
import { BackIcon, MapIcon, SiteFooter, SiteNav, Styles } from "@/components/chrome";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <>
      <Styles />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active={null} />
      <header className="masthead masthead-slim">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <p className="masthead-title"><a className="home-link" href="/">Turkish Events UK</a></p>
          <p className="lede">The daily feed of Turkish events in London.</p>
        </div>
      </header>
      <main className="wrap prose notfound" id="content">
        <p className="notfound-code" aria-hidden="true">404</p>
        <h1 className="prose-title">We couldn&apos;t find that page</h1>
        <p>The link may be old or mistyped. Every event we have listed keeps its page, so try the list of what&apos;s on now.</p>
        <nav className="page-links" aria-label="Where to go next">
          <a className="page-btn primary" href="/"><BackIcon /><span className="mid">See what&apos;s on</span><span className="tiny" aria-hidden="true">Events</span></a>
          <a className="page-btn" href="/explore"><MapIcon /><span className="long">See on Map</span><span className="short" aria-hidden="true">Map</span></a>
        </nav>
      </main>
      <SiteFooter active={null}>Turkish events and food in London, refreshed every morning.</SiteFooter>
    </>
  );
}
