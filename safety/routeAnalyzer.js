import { calculateSafetyScore } from "./safetyScore.js";

export async function fetchRoutes(from, to) {
 const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&alternatives=true`;

  const res = await fetch(url);
  const data = await res.json();

 return data.routes.slice(0, 3).map((r, i) => ({
  id: i, // ✅ REQUIRED
  geometry: r.geometry,
  distance: (r.distance / 1000).toFixed(2),
  duration: Math.round(r.duration / 60),
  label: i === 0 ? "Fastest" : i === 1 ? "Balanced" : "Safest",
  safetyScore: calculateSafetyScore(r)
}));


}
