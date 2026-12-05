/**
 * Convenience presets for the position form: the same 15 cities the backend uses
 * to place a parcel's first position at confirmation
 * (order-service/service/CityCoordinates.java). Users can still type any city
 * and coordinates by hand; nothing here is sent unless they pick it.
 */
export const CITY_PRESETS = [
  { name: 'Tunis', lat: 36.8065, lng: 10.1815 },
  { name: 'Sousse', lat: 35.8256, lng: 10.6084 },
  { name: 'Sfax', lat: 34.7406, lng: 10.7603 },
  { name: 'Monastir', lat: 35.7643, lng: 10.8113 },
  { name: 'Nabeul', lat: 36.4513, lng: 10.7357 },
  { name: 'Bizerte', lat: 37.2744, lng: 9.8739 },
  { name: 'Marseille', lat: 43.2965, lng: 5.3698 },
  { name: 'Paris', lat: 48.8566, lng: 2.3522 },
  { name: 'Lyon', lat: 45.764, lng: 4.8357 },
  { name: 'Toulouse', lat: 43.6047, lng: 1.4442 },
  { name: 'Nice', lat: 43.7102, lng: 7.262 },
  { name: 'Berlin', lat: 52.52, lng: 13.405 },
  { name: 'Madrid', lat: 40.4168, lng: -3.7038 },
  { name: 'Amsterdam', lat: 52.3676, lng: 4.9041 },
  { name: 'London', lat: 51.5072, lng: -0.1276 },
];

const normalise = (s) =>
  (s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase();

export const findCityPreset = (name) => CITY_PRESETS.find((c) => normalise(c.name) === normalise(name));

/** True when the backend would place this city at (0, 0) because it is not in its table. */
export const isKnownCity = (name) => Boolean(findCityPreset(name));
