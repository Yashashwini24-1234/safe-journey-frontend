export function recommendRoute(routes) {
  routes.sort((a, b) =>
    b.safetyScore - a.safetyScore || a.duration - b.duration
  );

  const best = routes[0];

  return `Recommended Route: ${best.label}
Reason: Highest safety score (${best.safetyScore}) and shortest time (${best.duration} min).`;
}
