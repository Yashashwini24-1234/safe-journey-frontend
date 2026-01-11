import { landmarks } from "./landmarks.js";

export async function checkUnsafeAhead(lat, lng) {
  const query = `
    [out:json];
    (
      way(around:300, ${lat}, ${lng})["highway"];
      way(around:300, ${lat}, ${lng})["landuse"="industrial"];
      way(around:300, ${lat}, ${lng})["landuse"="forest"];
    );
    out tags;
  `;

  const url =
    "https://overpass-api.de/api/interpreter?data=" +
    encodeURIComponent(query);

  const res = await fetch(url);
  const data = await res.json();

  data.elements.forEach(e => {
    if (
      e.tags?.highway === "trunk" ||
      e.tags?.highway === "primary" ||
      e.tags?.lit === "no"
    ) {
      alert("⚠️ Unsafe road ahead. Low visibility / high-speed traffic.");

      if (window.addDangerMarker) {
        window.addDangerMarker(lat, lng, "High risk road conditions");
      }
    }
  });

  if (!data.elements.length) {
    alert("⚠️ Isolated area ahead. Few people or services nearby.");

    if (window.addDangerMarker) {
      window.addDangerMarker(lat, lng, "Isolated area – low human activity");
    }
  }
}
// ================================
// ROUTE-BOUND DANGER DETECTION
// (ONLY FOR REQUESTED ROUTES)
// ================================
export async function checkRouteForDanger(routeCoords, routeId) {
  for (let i = 0; i < routeCoords.length; i += 20) {
    const [lng, lat] = routeCoords[i];

    const query = `
      [out:json];
      (
        way(around:200, ${lat}, ${lng})["highway"];
        way(around:200, ${lat}, ${lng})["landuse"="industrial"];
        way(around:200, ${lat}, ${lng})["landuse"="forest"];
      );
      out tags;
    `;

    const url =
      "https://overpass-api.de/api/interpreter?data=" +
      encodeURIComponent(query);

    const res = await fetch(url);
    const data = await res.json();

    const isDanger = data.elements.some(e =>
      e.tags?.highway === "trunk" ||
      e.tags?.highway === "primary" ||
      e.tags?.lit === "no"
    );

    if (isDanger) {
      window.routeDangerCount[routeId]++;

      if (window.addDangerMarker) {
        window.addDangerMarker(lat, lng, "Accident-prone segment");
      }
    }
  }
}



