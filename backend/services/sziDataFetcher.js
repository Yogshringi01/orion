// SOURCE:
// PRD FR-SZCI-01, FR-SZCI-03
// TRD 3.1
// Algorithms section 9
// Implementation Plan Phase 5

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const GOOGLE_PLACES_URL = 'https://maps.googleapis.com/maps/api/place/nearbysearch/json';
const SZCI_DATA_SOURCE = process.env.SZCI_DATA_SOURCE || 'overpass';
const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY || '';
const REQUEST_TIMEOUT_MS = 10000;

function emptyResult() {
  return {
    policeStations: { count: 0, nearestMeters: null },
    hospitals: { count: 0, nearestMeters: null },
    transport: { count: 0, nearestMeters: null },
    pharmacies: { count: 0, nearestMeters: null },
    stores: { count: 0, nearestMeters: null }
  };
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const radiusMeters = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return radiusMeters * c;
}

function computeNearestDistance(nodes, lat, lng) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return null;
  }

  return Math.round(
    nodes.reduce((nearest, node) => {
      if (!Number.isFinite(node.lat) || !Number.isFinite(node.lon)) {
        return nearest;
      }
      return Math.min(nearest, haversineMeters(lat, lng, node.lat, node.lon));
    }, Infinity)
  );
}

function summarizeNodes(nodes, lat, lng) {
  return {
    count: nodes.length,
    nearestMeters: computeNearestDistance(nodes, lat, lng)
  };
}

function buildOverpassQuery(lat, lng) {
  return `
    [out:json][timeout:10];
    (
      node["amenity"="police"](around:1000,${lat},${lng});
      node["amenity"~"hospital|clinic"](around:2000,${lat},${lng});
      node["public_transport"~"station|stop"](around:500,${lat},${lng});
      node["amenity"="pharmacy"](around:1000,${lat},${lng});
      node["shop"]["opening_hours"~"24/7"](around:500,${lat},${lng});
    );
    out body;
  `;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOverpassOnce(lat, lng) {
  const response = await fetchWithTimeout(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ data: buildOverpassQuery(lat, lng) })
  });

  if (!response.ok) {
    throw new Error(`Overpass request failed with status ${response.status}`);
  }

  return response.json();
}

function parseOverpassElements(elements, lat, lng) {
  const groups = {
    policeStations: [],
    hospitals: [],
    transport: [],
    pharmacies: [],
    stores: []
  };

  for (const element of elements || []) {
    const tags = element.tags || {};

    if (tags.amenity === 'police') groups.policeStations.push(element);
    if (tags.amenity === 'hospital' || tags.amenity === 'clinic') groups.hospitals.push(element);
    if (tags.public_transport === 'station' || tags.public_transport === 'stop') {
      groups.transport.push(element);
    }
    if (tags.amenity === 'pharmacy') groups.pharmacies.push(element);
    if (tags.shop && /24\/7/i.test(tags.opening_hours || '')) groups.stores.push(element);
  }

  return {
    policeStations: summarizeNodes(groups.policeStations, lat, lng),
    hospitals: summarizeNodes(groups.hospitals, lat, lng),
    transport: summarizeNodes(groups.transport, lat, lng),
    pharmacies: summarizeNodes(groups.pharmacies, lat, lng),
    stores: summarizeNodes(groups.stores, lat, lng)
  };
}

async function fetchOSMData(lat, lng) {
  try {
    const data = await fetchOverpassOnce(lat, lng);
    return parseOverpassElements(data.elements, lat, lng);
  } catch (error) {
    const data = await fetchOverpassOnce(lat, lng);
    return parseOverpassElements(data.elements, lat, lng);
  }
}

async function fetchGooglePlacesGroup(lat, lng, params) {
  const url = new URL(GOOGLE_PLACES_URL);
  url.searchParams.set('location', `${lat},${lng}`);
  url.searchParams.set('radius', String(params.radius));
  url.searchParams.set('key', GOOGLE_PLACES_API_KEY);
  if (params.type) url.searchParams.set('type', params.type);
  if (params.keyword) url.searchParams.set('keyword', params.keyword);

  const response = await fetchWithTimeout(url.toString());
  if (!response.ok) {
    throw new Error(`Google Places request failed with status ${response.status}`);
  }

  const data = await response.json();
  const nodes = (data.results || []).map(result => ({
    lat: result.geometry && result.geometry.location && result.geometry.location.lat,
    lon: result.geometry && result.geometry.location && result.geometry.location.lng
  }));

  return summarizeNodes(nodes, lat, lng);
}

async function fetchGooglePlacesData(lat, lng) {
  if (!GOOGLE_PLACES_API_KEY) {
    console.warn('Google Places SZCI source selected without GOOGLE_PLACES_API_KEY');
    return emptyResult();
  }

  return {
    policeStations: await fetchGooglePlacesGroup(lat, lng, { type: 'police', radius: 1000 }),
    hospitals: await fetchGooglePlacesGroup(lat, lng, { type: 'hospital', radius: 2000 }),
    transport: await fetchGooglePlacesGroup(lat, lng, {
      type: 'transit_station',
      radius: 500
    }),
    pharmacies: await fetchGooglePlacesGroup(lat, lng, { type: 'pharmacy', radius: 1000 }),
    stores: await fetchGooglePlacesGroup(lat, lng, {
      keyword: '24 hours store',
      radius: 500
    })
  };
}

async function fetchSZCIData(lat, lng) {
  if (SZCI_DATA_SOURCE === 'google') {
    return fetchGooglePlacesData(lat, lng);
  }
  return fetchOSMData(lat, lng);
}

module.exports = {
  computeNearestDistance,
  emptyResult,
  fetchGooglePlacesData,
  fetchOSMData,
  fetchSZCIData,
  haversineMeters
};
