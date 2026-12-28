import { getRestaurants, todayLondon } from "@/lib/data";
import { regionOf } from "@/lib/hubs";
import { getPins } from "@/lib/sponsors";

export const revalidate = 900; // seconds

/** Format 6: sponsored map pins, read by /js/pins.js on the maps. */
export async function GET() {
  const pins = await getPins(todayLondon(), await getRestaurants(), regionOf);
  return Response.json({ pins }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
