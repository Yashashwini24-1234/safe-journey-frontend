import { landmarks } from "./landmarks.js";

export function calculateSafetyScore(route) {
  let score = 100;

  landmarks.forEach(l => {
    route.geometry.coordinates.forEach(([lng, lat]) => {
      const d = Math.hypot(lat - l.lat, lng - l.lng);
      if (d < 0.002) {
        if (l.type === "danger") score -= 25;
        if (l.type === "medium") score -= 10;
        if (l.type === "safe") score += 5;
      }
    });
  });

  const hour = new Date().getHours();

// Night-time risk applies everywhere
if (hour >= 20 || hour <= 5) {
  score -= 15;
}
  return Math.max(0, Math.min(100, score));
}
