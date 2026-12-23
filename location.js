export const defaultRegion = "osaka";

export function nearestPrefecture({ latitude, longitude }, coordinates) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const target = radians(latitude);
  let nearest = null;
  let best = Infinity;
  for (const point of coordinates) {
    const pointLatitude = radians(point.latitude);
    const latitudeDelta = pointLatitude - target;
    const longitudeDelta = radians(point.longitude - longitude);
    const distance = Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(target) * Math.cos(pointLatitude) * Math.sin(longitudeDelta / 2) ** 2;
    if (distance < best) {
      nearest = point.id;
      best = distance;
    }
  }
  const kilometers = 12742 * Math.asin(Math.sqrt(Math.min(best, 1)));
  return kilometers < 200 ? nearest : null;
}
