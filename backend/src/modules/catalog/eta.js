const rad = (d) => (d * Math.PI) / 180;

export function distanceKm(a, b) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Road distance is taken as 1.3x straight line, at 20 km/h
export const etaMinutes = (prepMin, from, to) =>
  Math.round(prepMin + ((distanceKm(from, to) * 1.3) / 20) * 60);

export function isOpenNow({ isOpen, openHours }, now = new Date()) {
  if (!isOpen) return false;
  const ist = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
  const [start, end] = openHours.split('-').map((t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  });
  return start < end ? ist >= start && ist < end : ist >= start || ist < end;
}