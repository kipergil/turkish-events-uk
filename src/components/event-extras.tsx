import type { EventExtras } from "@/lib/sponsors";

/** Format 4: what the organiser added to their event page. */
export function OrganiserExtras({ x, title }: { x: EventExtras; title: string }) {
  const paras = x.intro ? x.intro.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : [];
  return (
    <section className="extras" aria-labelledby="extrasTitle">
      <h2 id="extrasTitle">From the organiser</h2>
      {paras.map((p, i) => <p key={i}>{p}</p>)}
      {x.video ? (
        // Click to load: no YouTube or Vimeo request (or cookie) until the reader asks for the video.
        <div className="video" data-provider={x.video.provider} data-id={x.video.id}>
          <button type="button" className="video-play" aria-label={`Play the video for ${title}`} data-umami-event="extras-video">
            {x.video.provider === "youtube" ? (
              <img src={`https://i.ytimg.com/vi/${x.video.id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            ) : null}
            <span className="video-icon" aria-hidden="true">▶</span>
            <span className="video-note">Plays from {x.video.provider === "youtube" ? "YouTube" : "Vimeo"}</span>
          </button>
        </div>
      ) : null}
      {x.lineup.length ? (
        <>
          <h3>Programme</h3>
          <ul className="lineup">{x.lineup.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </>
      ) : null}
      {x.gallery.length ? (
        <div className="gallery">
          {x.gallery.map((u) => <img key={u} src={u} alt={`${title}, picture from the organiser`} loading="lazy" decoding="async" referrerPolicy="no-referrer" />)}
        </div>
      ) : null}
      {x.faq.length ? (
        <>
          <h3>Questions</h3>
          <div className="faq">
            {x.faq.map((f, i) => (
              <details key={i}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </>
      ) : null}
      {x.paid ? <p className="extras-note">This page was prepared with the organiser. Event details still come from their own listing. <a href="/advertise">How it works</a></p> : null}
    </section>
  );
}
