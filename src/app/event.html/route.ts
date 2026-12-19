import { permanentRedirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getEventById } from "@/lib/data";

/** Old links (event.html?id=eb-123…, e.g. in Instagram captions) move permanently to /events/<slug>. */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  const ev = id ? await getEventById(id) : null;
  permanentRedirect(ev ? `/events/${ev.slug}` : "/");
}
