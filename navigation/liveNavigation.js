import { checkUnsafeAhead } from "../safety/unsafeAlert.js";

export function startNavigation(map) {
  const userMarker = L.marker([0, 0]).addTo(map);

  navigator.geolocation.watchPosition(pos => {
    const { latitude, longitude } = pos.coords;
    userMarker.setLatLng([latitude, longitude]);
    checkUnsafeAhead(latitude, longitude);
  });
}
