import type { Metadata } from "next";
import { Crumbs } from "@/components/hub";
import { SiteFooter, SiteNav, Styles } from "@/components/chrome";
import { INSTAGRAM_URL, OG_BASE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Advertise and sponsor",
  description: "Reach London's Turkish community: feature your event, add a reader offer, or ask for a free community pick for a charity or volunteer event. Every sponsored listing is clearly labelled.",
  alternates: { canonical: "/advertise" },
  openGraph: { ...OG_BASE, url: "/advertise", title: "Advertise and sponsor: Turkish Events UK" },
};

export default function AdvertisePage() {
  return (
    <>
      <Styles />
      <a className="skip" href="#content">Skip to content</a>
      <SiteNav active={null} />
      <header className="masthead masthead-slim hub-head">
        <div className="lattice" aria-hidden="true" />
        <div className="wrap masthead-inner">
          <Crumbs items={[{ name: "Events", path: "/" }, { name: "Advertise", path: "/advertise" }]} />
          <h1>Advertise and sponsor</h1>
          <p className="lede">Put your event in front of the people who check Turkish Events UK to decide where to go this week. Every sponsored listing is clearly labelled, and the listings themselves can&apos;t be bought.</p>
        </div>
      </header>
      <main className="wrap prose" id="content" tabIndex={-1}>
        <h2 className="prose-title">What you can book</h2>

        <h3><span className="sp-tag">★ Sponsored</span> Featured event</h3>
        <p>Your event moves to the top of its own day, with a gold frame and a <strong>Sponsored</strong> label, on the home page, the Turkish home page and the matching type, date and area pages. It only moves up on its own date and never pushes other days down. We show at most one featured event per day.</p>

        <h3>Reader offer</h3>
        <p>Add a discount or perk for our readers, such as 15% off early-bird tickets, with a code they can copy from the listing and the event page. Readers get a real reason to book, and you can count exactly how many tickets the code sold.</p>

        <h3><span className="sp-tag cp">♥ Community pick</span> Free for charities and volunteer groups</h3>
        <p>Each week we give up to two free highlights to charity events, school and mosque or cemevi fundraisers, kermes and volunteer-run community events. They get the same place at the top of their day, with a different label so no one mistakes them for adverts.</p>

        <h3>&quot;Don&apos;t miss&quot; card</h3>
        <p>One of the four picture cards at the top of the home page, for events with a strong poster: arena concerts, festivals, touring shows. It always sits first and carries the Sponsored label; the other three stay our own picks.</p>

        <h3>Richer event page</h3>
        <p>Add what the automatic listing can&apos;t: a video, the running order, questions and answers, more pictures, age limit and access details. The page shows &quot;Updated by the organiser&quot;, and paid pages also say they were prepared with you. The date, place and ticket link still come from your own listing.</p>

        <h3>Eat before the event</h3>
        <p>For Turkish restaurants: your restaurant appears above the usual &quot;restaurants nearby&quot; list on every event within a 1.5 km walk, with an offer for people going to the event, and on your own page.</p>

        <h3>Gold pin on the maps</h3>
        <p>A larger gold pin on the events map, the home page map and the restaurants map, with a short description, an offer and directions. For markets, bakeries and other Turkish businesses as well as restaurants. At most two gold pins per part of London.</p>

        <h2 className="prose-title">The rules</h2>
        <ul>
          <li><strong>Always labelled.</strong> Sponsored listings carry a visible label, as UK advertising rules (the ASA&apos;s CAP Code) require.</li>
          <li><strong>The listings aren&apos;t for sale.</strong> Sponsorship only moves an event that is already listed. We don&apos;t add events that aren&apos;t Turkish-related or aren&apos;t in London, whatever the offer.</li>
          <li><strong>Limited space.</strong> One highlighted event per day, two community picks at a time, one sponsored &quot;Don&apos;t miss&quot; card, two gold pins per part of London.</li>
          <li><strong>Honest links.</strong> Links to sponsored ticket pages are marked <code>rel=&quot;sponsored&quot;</code>, as Google asks.</li>
          <li><strong>No personal data.</strong> We count views and clicks with cookie-free analytics and share only totals: how often the listing was seen, opened, and how often readers clicked through to tickets, played the video, asked for directions or copied the code. Videos only load from YouTube or Vimeo when a reader presses play.</li>
        </ul>

        <h2 className="prose-title">Get in touch</h2>
        <p>Send us a message on Instagram at <a href={INSTAGRAM_URL} target="_blank" rel="noopener">@turkish.events.uk</a> with your event link and the dates you&apos;d like, or use the feedback button at the bottom of any page. Türkçe yazabilirsiniz.</p>
      </main>
      <SiteFooter active={null}>
        Listings are gathered automatically from public event pages and refreshed every morning. Sponsored listings are labelled and come from the same sources as every other event.
      </SiteFooter>
    </>
  );
}
