import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import { io } from 'socket.io-client';
import 'mapbox-gl/dist/mapbox-gl.css';
import { api, getCompositeScore } from '../utils/api';
import { TIME_SLOTS, getTimeSlotFromDate } from '../utils/poeHelpers';

const DEFAULT_CITY = 'Bengaluru';
const DEFAULT_CENTER = [77.5946, 12.9716];
const MAPBOX_STYLE_URL = 'mapbox://styles/mapbox/light-v11';
const SOCKET_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

const styles = {
  page: {
    display: 'grid',
    gap: '1rem',
    maxWidth: '1180px',
    margin: '0 auto',
    padding: '1.25rem'
  },
  hero: {
    display: 'grid',
    gap: '0.75rem',
    padding: '1.5rem',
    borderRadius: '1.25rem',
    border: '1px solid #D7E3F4',
    background: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)'
  },
  title: {
    margin: 0,
    fontSize: 'clamp(1.75rem, 4vw, 2.75rem)',
    color: '#0F172A'
  },
  subtitle: {
    margin: 0,
    maxWidth: '70ch',
    color: '#334155',
    lineHeight: 1.6
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem'
  },
  controlButton: {
    padding: '0.65rem 0.9rem',
    borderRadius: '999px',
    border: '1px solid #CBD5E1',
    background: '#FFFFFF',
    color: '#334155',
    fontWeight: 700,
    cursor: 'pointer'
  },
  controlButtonActive: {
    background: '#DBEAFE',
    borderColor: '#93C5FD',
    color: '#0F172A'
  },
  state: {
    padding: '1rem',
    borderRadius: '0.875rem',
    border: '1px solid #CBD5E1',
    background: '#F8FAFC',
    color: '#334155'
  },
  shell: {
    display: 'grid',
    gap: '1rem',
    gridTemplateColumns: 'minmax(0, 1.35fr) minmax(320px, 0.95fr)',
    alignItems: 'start'
  },
  mapPanel: {
    display: 'grid',
    gap: '0.75rem'
  },
  mapShell: {
    position: 'relative',
    minHeight: '540px',
    borderRadius: '1.25rem',
    border: '1px solid #D7E3F4',
    overflow: 'hidden',
    background: 'linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 100%)'
  },
  mapMount: {
    position: 'absolute',
    inset: 0
  },
  mapOverlay: {
    position: 'absolute',
    top: '1rem',
    left: '1rem',
    zIndex: 2,
    display: 'grid',
    gap: '0.35rem',
    padding: '0.9rem 1rem',
    borderRadius: '0.95rem',
    background: 'rgba(255, 255, 255, 0.9)',
    border: '1px solid #DBEAFE',
    maxWidth: '28rem',
    backdropFilter: 'blur(8px)'
  },
  mapOverlayTitle: {
    margin: 0,
    fontSize: '1rem',
    fontWeight: 800,
    color: '#0F172A'
  },
  mapOverlayText: {
    margin: 0,
    color: '#475569',
    lineHeight: 1.5
  },
  markerList: {
    display: 'grid',
    gap: '0.75rem'
  },
  markerListHeader: {
    display: 'grid',
    gap: '0.25rem'
  },
  markerListTitle: {
    margin: 0,
    fontSize: '1.1rem',
    fontWeight: 800,
    color: '#0F172A'
  },
  markerListText: {
    margin: 0,
    color: '#475569',
    lineHeight: 1.55
  },
  markerButton: {
    width: '100%',
    display: 'grid',
    gap: '0.45rem',
    padding: '0.9rem',
    borderRadius: '0.95rem',
    border: '1px solid #E2E8F0',
    background: '#FFFFFF',
    color: '#0F172A',
    cursor: 'pointer',
    textAlign: 'left'
  },
  markerButtonSelected: {
    borderColor: '#93C5FD',
    background: '#EFF6FF'
  },
  markerTitleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '0.75rem',
    alignItems: 'baseline'
  },
  markerTitle: {
    margin: 0,
    fontSize: '1rem',
    fontWeight: 800
  },
  markerMeta: {
    margin: 0,
    color: '#475569',
    fontSize: '0.92rem'
  },
  markerPills: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.45rem'
  },
  markerPill: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.3rem 0.55rem',
    borderRadius: '999px',
    background: '#EFF6FF',
    color: '#1D4ED8',
    fontSize: '0.78rem',
    fontWeight: 800
  },
  neutralPill: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.3rem 0.55rem',
    borderRadius: '999px',
    background: '#F1F5F9',
    color: '#334155',
    fontSize: '0.78rem',
    fontWeight: 800
  },
  detailsPanel: {
    display: 'grid',
    gap: '0.9rem',
    padding: '1rem',
    borderRadius: '1rem',
    border: '1px solid #E2E8F0',
    background: '#FFFFFF'
  },
  detailsHeader: {
    display: 'grid',
    gap: '0.25rem'
  },
  detailsTitle: {
    margin: 0,
    fontSize: '1.15rem',
    color: '#0F172A'
  },
  detailsMeta: {
    margin: 0,
    color: '#475569',
    lineHeight: 1.55
  },
  badgeRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem'
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.35rem 0.65rem',
    borderRadius: '999px',
    background: '#EFF6FF',
    color: '#1D4ED8',
    fontSize: '0.8rem',
    fontWeight: 800
  },
  neutralBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.35rem 0.65rem',
    borderRadius: '999px',
    background: '#F1F5F9',
    color: '#334155',
    fontSize: '0.8rem',
    fontWeight: 800
  },
  detailsGroup: {
    display: 'grid',
    gap: '0.35rem',
    padding: '0.85rem',
    borderRadius: '0.85rem',
    background: '#F8FAFC',
    border: '1px solid #E2E8F0'
  },
  detailsLabel: {
    margin: 0,
    fontSize: '0.78rem',
    fontWeight: 800,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  detailsValue: {
    margin: '0.15rem 0 0',
    fontSize: '1.8rem',
    fontWeight: 800,
    color: '#0F172A'
  },
  detailsNote: {
    margin: 0,
    color: '#475569',
    lineHeight: 1.55
  },
  scoreSplit: {
    display: 'grid',
    gap: '0.5rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))'
  },
  splitCard: {
    padding: '0.875rem',
    borderRadius: '0.75rem',
    background: '#FFFFFF',
    border: '1px solid #E2E8F0'
  },
  splitLabel: {
    margin: 0,
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#64748B'
  },
  splitValue: {
    margin: '0.35rem 0 0',
    color: '#0F172A',
    fontWeight: 600
  },
  detailsActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem'
  },
  linkButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.65rem 0.9rem',
    borderRadius: '0.75rem',
    border: '1px solid #93C5FD',
    background: '#DBEAFE',
    color: '#0F172A',
    textDecoration: 'none',
    fontWeight: 700
  },
  footer: {
    margin: 0,
    color: '#64748B',
    fontSize: '0.9rem'
  }
};

function formatScore(score) {
  const numeric = Number(score);
  return Number.isFinite(numeric) ? numeric.toFixed(1) : 'Unavailable';
}

function formatLocationType(type) {
  if (!type) return 'Other';
  return type
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function getLocationCoordinates(location) {
  const coords = location?.location?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) {
    return null;
  }

  const [lng, lat] = coords.map(Number);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return null;
  }

  return { lng, lat };
}

function getScoreLabelForDataSource(dataSource) {
  if (dataSource === 'blended') {
    return 'Composite Score';
  }

  if (dataSource === 'community_only') {
    return 'Community STI';
  }

  return 'Infrastructure Readiness';
}

function getScoreValue(entry) {
  if (entry.dataSource === 'blended') {
    return entry.compositeScore;
  }

  if (entry.dataSource === 'community_only') {
    return entry.sti;
  }

  return entry.szcScore;
}

function getConfidenceLabel(entry) {
  if (entry.dataSource === 'blended') {
    return 'Blended Data';
  }

  if (entry.dataSource === 'community_only') {
    return 'Community Data';
  }

  if (entry.dataSource === 'szci_only') {
    return 'Infrastructure Data';
  }

  return 'No Data Yet';
}

function getConfidenceMessage(entry) {
  if (entry.dataSource === 'blended') {
    return entry.message || 'Community Data and Infrastructure Data are blended for this location.';
  }

  if (entry.dataSource === 'community_only') {
    return entry.message || 'Community Data is available for this location.';
  }

  if (entry.dataSource === 'szci_only') {
    return entry.message || 'Infrastructure Data is available for this location.';
  }

  return entry.message || 'No data yet for this location.';
}

function getMarkerColor(entry) {
  if (entry.dataSource === 'szci_only') {
    return '#94A3B8';
  }

  const category = entry.category || entry.composite?.category || null;
  if (category === 'moderate') {
    return '#D97706';
  }

  if (category && category !== 'unrated') {
    return '#16A34A';
  }

  return '#2563EB';
}

function createMarkerElement(entry, isSelected) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', `${entry.location.name}, ${entry.scoreLabel} ${formatScore(entry.scoreValue)} out of 10`);
  button.style.display = 'grid';
  button.style.placeItems = 'center';
  button.style.gap = '0.25rem';
  button.style.border = 'none';
  button.style.background = 'transparent';
  button.style.cursor = 'pointer';
  button.style.padding = '0';

  const dot = document.createElement('span');
  dot.style.width = '18px';
  dot.style.height = '18px';
  dot.style.borderRadius = '999px';
  dot.style.border = '2px solid #FFFFFF';
  dot.style.background = getMarkerColor(entry);
  dot.style.boxShadow = isSelected ? '0 0 0 6px rgba(37, 99, 235, 0.18)' : '0 0 0 3px rgba(59, 130, 246, 0.12)';
  button.appendChild(dot);

  const label = document.createElement('span');
  label.textContent = entry.location.name;
  label.style.maxWidth = '10rem';
  label.style.padding = '0.25rem 0.5rem';
  label.style.borderRadius = '999px';
  label.style.background = 'rgba(255, 255, 255, 0.95)';
  label.style.border = '1px solid rgba(148, 163, 184, 0.45)';
  label.style.fontSize = '0.75rem';
  label.style.fontWeight = '700';
  label.style.color = '#0F172A';
  label.style.whiteSpace = 'nowrap';
  label.style.overflow = 'hidden';
  label.style.textOverflow = 'ellipsis';
  button.appendChild(label);

  return button;
}

function createPopupContent(entry) {
  const root = document.createElement('div');
  root.style.display = 'grid';
  root.style.gap = '0.5rem';
  root.style.minWidth = '230px';
  root.style.maxWidth = '280px';
  root.style.fontFamily = 'system-ui, sans-serif';

  const title = document.createElement('h3');
  title.textContent = entry.location.name;
  title.style.margin = '0';
  title.style.fontSize = '1rem';
  title.style.fontWeight = '800';
  title.style.color = '#0F172A';
  root.appendChild(title);

  const meta = document.createElement('p');
  meta.textContent = [entry.location.area, entry.location.city].filter(Boolean).join(' | ') || DEFAULT_CITY;
  meta.style.margin = '0';
  meta.style.color = '#475569';
  meta.style.fontSize = '0.92rem';
  root.appendChild(meta);

  const count = document.createElement('p');
  count.textContent = Number.isFinite(Number(entry.communityCount))
    ? `${entry.communityCount} community ${Number(entry.communityCount) === 1 ? 'rating' : 'ratings'}`
    : 'Community count unavailable';
  count.style.margin = '0';
  count.style.fontWeight = '600';
  count.style.color = '#334155';
  root.appendChild(count);

  const rows = document.createElement('div');
  rows.style.display = 'grid';
  rows.style.gap = '0.35rem';

  const addRow = (label, value) => {
    if (value === null || value === undefined || value === '') {
      return;
    }

    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.gap = '0.75rem';
    row.style.fontSize = '0.9rem';

    const key = document.createElement('span');
    key.textContent = label;
    key.style.color = '#64748B';
    key.style.fontWeight = '700';

    const val = document.createElement('span');
    val.textContent = value;
    val.style.color = '#0F172A';
    val.style.fontWeight = '700';

    row.appendChild(key);
    row.appendChild(val);
    rows.appendChild(row);
  };

  if (entry.dataSource !== 'szci_only' && Number.isFinite(Number(entry.sti))) {
    addRow('Community STI', `${formatScore(entry.sti)} / 10`);
  }

  if (entry.dataSource === 'blended' && Number.isFinite(Number(entry.compositeScore))) {
    addRow('Composite Score', `${formatScore(entry.compositeScore)} / 10`);
  }

  if (Number.isFinite(Number(entry.szcScore))) {
    addRow('Infrastructure Readiness', `${formatScore(entry.szcScore)} / 10`);
  }

  root.appendChild(rows);

  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.flexWrap = 'wrap';
  actions.style.gap = '0.5rem';

  const view = document.createElement('a');
  view.href = `/location/${entry.location._id}`;
  view.textContent = 'View Location';
  view.style.display = 'inline-flex';
  view.style.alignItems = 'center';
  view.style.justifyContent = 'center';
  view.style.padding = '0.55rem 0.75rem';
  view.style.borderRadius = '0.65rem';
  view.style.border = '1px solid #93C5FD';
  view.style.background = '#DBEAFE';
  view.style.color = '#0F172A';
  view.style.textDecoration = 'none';
  view.style.fontWeight = '700';

  const contribute = document.createElement('a');
  contribute.href = `/contribute?locationId=${entry.location._id}`;
  contribute.textContent = 'Contribute';
  contribute.style.display = 'inline-flex';
  contribute.style.alignItems = 'center';
  contribute.style.justifyContent = 'center';
  contribute.style.padding = '0.55rem 0.75rem';
  contribute.style.borderRadius = '0.65rem';
  contribute.style.border = '1px solid #CBD5E1';
  contribute.style.background = '#FFFFFF';
  contribute.style.color = '#0F172A';
  contribute.style.textDecoration = 'none';
  contribute.style.fontWeight = '700';

  actions.appendChild(view);
  actions.appendChild(contribute);
  root.appendChild(actions);

  return root;
}

function buildMarkerModels(locations, timeSlot) {
  return locations.map(location => {
    const slotComposite = location.composite?.timeSlots?.find(slot => slot.slot === timeSlot) || null;
    const dataSource = slotComposite?.dataSource || location.dataSource || 'none';
    const entry = {
      ...location,
      ...slotComposite,
      dataSource,
      communityCount: slotComposite?.communityCount ?? location.ratingCount ?? 0
    };

    return {
      id: location._id,
      location,
      entry,
      coordinates: getLocationCoordinates(location),
      scoreLabel: getScoreLabelForDataSource(dataSource),
      scoreValue: getScoreValue(entry),
      confidenceLabel: getConfidenceLabel(entry),
      confidenceMessage: getConfidenceMessage(entry),
      subtitle:
        dataSource === 'szci_only'
          ? 'Infrastructure Readiness only'
          : dataSource === 'blended'
            ? `${entry.communityCount} community ratings blended with Infrastructure Data`
            : `${entry.communityCount} community ratings`
    };
  });
}

function buildBounds(markerModels) {
  const coords = markerModels.map(model => model.coordinates).filter(Boolean);
  if (!coords.length) {
    return null;
  }

  const lngs = coords.map(coord => coord.lng);
  const lats = coords.map(coord => coord.lat);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const lngPadding = Math.max(0.01, (maxLng - minLng) * 0.12);
  const latPadding = Math.max(0.01, (maxLat - minLat) * 0.12);

  return {
    minLng: minLng - lngPadding,
    maxLng: maxLng + lngPadding,
    minLat: minLat - latPadding,
    maxLat: maxLat + latPadding
  };
}

function formatMarkerContext(location) {
  return [location?.area, location?.city].filter(Boolean).join(' | ') || DEFAULT_CITY;
}

export default function Map() {
  const [city] = useState(DEFAULT_CITY);
  const [timeSlot, setTimeSlot] = useState(() => getTimeSlotFromDate(new Date()) || 'morning');
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const popupRef = useRef(null);
  const fitBoundsRef = useRef(false);

  const timeSlotLabel = useMemo(
    () => TIME_SLOTS.find(slot => slot === timeSlot) || timeSlot,
    [timeSlot]
  );

  useEffect(() => {
    let active = true;
    const hasMapboxToken = Boolean(import.meta.env.VITE_MAPBOX_ACCESS_TOKEN);

    async function loadLocations() {
      setStatus('loading');
      setError('');

      try {
        const response = await api.get(`/locations/heatmap?slot=${timeSlot}&city=${city}`);
        const items = response?.data || [];
        const compositeResults = await Promise.all(
          items.map(async item => {
            if (item.dataSource === 'szci_only') {
              return { id: item._id, composite: null };
            }

            try {
              const compositeResponse = await getCompositeScore(item._id);
              return { id: item._id, composite: compositeResponse?.data || null };
            } catch {
              return { id: item._id, composite: null };
            }
          })
        );

        if (!active) return;

        const compositeById = new Map(compositeResults.map(entry => [entry.id, entry.composite]));
        const nextLocations = items.map(item => ({
          ...item,
          composite: compositeById.get(item._id)
        }));

        setLocations(nextLocations);
        setSelectedLocationId(nextLocations[0]?._id || '');

        if (!hasMapboxToken) {
          setStatus('error');
          setError('Mapbox access token is required to load the map.');
          return;
        }

        setStatus(items.length ? 'ready' : 'empty');
      } catch (loadError) {
        if (!active) return;
        setError(loadError.message || 'Map data unavailable');
        setStatus('error');
      }
    }

    loadLocations();

    return () => {
      active = false;
    };
  }, [city, timeSlot]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling']
    });

    socket.on('heatmap-update', update => {
      if (!update || update.timeSlot !== timeSlot) {
        return;
      }

      setLocations(current =>
        current.map(location => {
          if (String(location._id) !== String(update.locationId)) {
            return location;
          }

          return {
            ...location,
            sti: update.sti,
            category: update.category,
            ratingCount: update.ratingCount,
            dataSource: update.sti == null ? location.dataSource : 'community_only',
            composite: location.composite
              ? {
                  ...location.composite,
                  timeSlots: (location.composite.timeSlots || []).map(slot =>
                    slot.slot === update.timeSlot
                      ? {
                          ...slot,
                          communitySTI: update.sti,
                          communityCount: update.ratingCount,
                          compositeCategory: update.category,
                          dataSource: 'community_only'
                        }
                      : slot
                  )
                }
              : location.composite
          };
        })
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [timeSlot]);

  const markerModels = useMemo(
    () => buildMarkerModels(locations, timeSlot),
    [locations, timeSlot]
  );

  const selectedMarker =
    markerModels.find(model => model.id === selectedLocationId) || markerModels[0] || null;
  const selectedLocation = selectedMarker?.location || null;
  const selectedCoordinates = selectedMarker?.coordinates || null;
  const selectedEntry = selectedMarker?.entry || null;
  const mapBounds = useMemo(() => buildBounds(markerModels), [markerModels]);

  useEffect(() => {
    fitBoundsRef.current = false;
  }, [markerModels]);

  useEffect(() => {
    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setError('Mapbox access token is required to load the map.');
      return undefined;
    }

    if (!mapContainerRef.current || mapRef.current) {
      return undefined;
    }

    mapboxgl.accessToken = token;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: MAPBOX_STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 12
    });

    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.on('load', () => {
      setMapReady(true);
    });
    map.on('click', () => {
      popupRef.current?.remove();
      popupRef.current = null;
    });

    mapRef.current = map;

    return () => {
      popupRef.current?.remove();
      popupRef.current = null;
      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current) {
      return undefined;
    }

    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    const map = mapRef.current;
    const bounds = new mapboxgl.LngLatBounds();
    let hasCoordinates = false;

    markerModels.forEach(model => {
      if (!model.coordinates) {
        return;
      }

      hasCoordinates = true;
      bounds.extend([model.coordinates.lng, model.coordinates.lat]);

      const isSelected = selectedMarker?.id === model.id;
      const element = createMarkerElement(model, isSelected);
      element.addEventListener('click', event => {
        event.preventDefault();
        setSelectedLocationId(model.id);
      });

      const marker = new mapboxgl.Marker({
        element,
        anchor: 'bottom'
      })
        .setLngLat([model.coordinates.lng, model.coordinates.lat])
        .addTo(map);

      markersRef.current.push(marker);
    });

    if (hasCoordinates && !fitBoundsRef.current) {
      map.fitBounds(bounds, {
        padding: 72,
        duration: 800,
        maxZoom: 14
      });
      fitBoundsRef.current = true;
    } else {
      map.flyTo({
        center: DEFAULT_CENTER,
        zoom: 11,
        essential: true
      });
    }

    return undefined;
  }, [mapReady, markerModels, selectedMarker?.id]);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !selectedMarker || !selectedCoordinates) {
      return undefined;
    }

    const map = mapRef.current;
    map.flyTo({
      center: [selectedCoordinates.lng, selectedCoordinates.lat],
      zoom: Math.max(map.getZoom(), 13),
      essential: true
    });

    popupRef.current?.remove();
    const popup = new mapboxgl.Popup({
      closeButton: true,
      closeOnClick: true,
      offset: 18,
      maxWidth: '320px'
    })
      .setLngLat([selectedCoordinates.lng, selectedCoordinates.lat])
      .setDOMContent(createPopupContent(selectedMarker))
      .addTo(map);

    popupRef.current = popup;

    return () => {
      popupRef.current = null;
      popup.remove();
    };
  }, [mapReady, selectedMarker, selectedCoordinates]);

  return (
    <main style={styles.page}>
      <section style={styles.hero} aria-labelledby="map-title">
        <h1 id="map-title" style={styles.title}>
          Interactive Map
        </h1>
        <p style={styles.subtitle}>
          Explore Community STI, Composite Score, and Infrastructure Readiness in
          Bengaluru. The map uses backend responses only.
        </p>

        <div style={styles.controls} role="tablist" aria-label="Time slot selector">
          {TIME_SLOTS.map(slot => (
            <button
              key={slot}
              type="button"
              role="tab"
              aria-selected={timeSlot === slot}
              onClick={() => setTimeSlot(slot)}
              style={{
                ...styles.controlButton,
                ...(timeSlot === slot ? styles.controlButtonActive : null)
              }}
            >
              {slot}
            </button>
          ))}
        </div>
      </section>

      {status === 'loading' ? <p style={styles.state}>Loading map locations...</p> : null}
      {status === 'error' ? <p style={styles.state}>{error}</p> : null}
      {status === 'empty' ? (
        <p style={styles.state}>No locations are available for this view yet.</p>
      ) : null}

      {status === 'ready' ? (
        <section style={styles.shell} aria-label="Mapbox location browser">
          <div style={styles.mapPanel}>
            <div style={styles.mapShell}>
              <div ref={mapContainerRef} style={styles.mapMount} aria-label="Mapbox map" />
              {!mapReady ? (
                <div style={styles.mapOverlay}>
                  <p style={styles.mapOverlayTitle}>Loading Mapbox map...</p>
                  <p style={styles.mapOverlayText}>
                    The backend markers are ready. The map will initialize once the
                    access token is available.
                  </p>
                </div>
              ) : null}
              <div style={styles.mapOverlay} aria-hidden="true">
                <p style={styles.mapOverlayTitle}>Mapbox integration</p>
                <p style={styles.mapOverlayText}>
                  Markers, fit bounds, and popups are driven by backend values only.
                </p>
              </div>
            </div>
          </div>

          <aside style={styles.detailsPanel} aria-label="Marker details">
            <div style={styles.markerListHeader}>
              <h2 style={styles.markerListTitle}>Prepared markers</h2>
              <p style={styles.markerListText}>
                Select a marker to preview the popup payload used by Mapbox.
              </p>
            </div>

            <div style={styles.markerList}>
              {markerModels.map(model => {
                const isSelected = selectedMarker?.id === model.id;

                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => setSelectedLocationId(model.id)}
                    style={{
                      ...styles.markerButton,
                      ...(isSelected ? styles.markerButtonSelected : null)
                    }}
                    aria-pressed={isSelected}
                  >
                    <div style={styles.markerTitleRow}>
                      <h3 style={styles.markerTitle}>{model.location.name}</h3>
                      <span
                        style={
                          model.entry.dataSource === 'szci_only'
                            ? styles.neutralPill
                            : styles.markerPill
                        }
                      >
                        {model.scoreLabel}
                      </span>
                    </div>

                    <p style={styles.markerMeta}>{model.subtitle}</p>
                    <div style={styles.markerPills}>
                      <span style={styles.neutralPill}>{timeSlotLabel}</span>
                      <span
                        style={
                          model.entry.dataSource === 'szci_only'
                            ? styles.neutralPill
                            : styles.markerPill
                        }
                      >
                        {model.confidenceLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedMarker ? (
              <section style={styles.detailsPanel} aria-label="Popup preview">
                <header style={styles.detailsHeader}>
                  <h2 style={styles.detailsTitle}>{selectedMarker.location.name}</h2>
                  <p style={styles.detailsMeta}>{formatMarkerContext(selectedLocation)}</p>
                  <p style={styles.detailsMeta}>{formatLocationType(selectedLocation?.type)}</p>
                </header>

                <div style={styles.badgeRow}>
                  <span style={styles.badge}>{selectedMarker.scoreLabel}</span>
                  <span style={styles.neutralBadge}>{selectedMarker.confidenceLabel}</span>
                  <span style={styles.neutralBadge}>{timeSlotLabel}</span>
                </div>

                <div style={styles.detailsGroup}>
                  <p style={styles.detailsLabel}>Selected score</p>
                  <p style={styles.detailsValue}>{formatScore(selectedMarker.scoreValue)} / 10</p>
                  <p style={styles.detailsNote}>{selectedMarker.confidenceMessage}</p>
                </div>

                {selectedMarker.entry.dataSource === 'blended' ? (
                  <div style={styles.scoreSplit}>
                    <div style={styles.splitCard}>
                      <p style={styles.splitLabel}>Community</p>
                      <p style={styles.splitValue}>
                        {formatScore(selectedMarker.entry.communitySTI)}
                      </p>
                    </div>
                    <div style={styles.splitCard}>
                      <p style={styles.splitLabel}>Infrastructure</p>
                      <p style={styles.splitValue}>{formatScore(selectedMarker.entry.szcScore)}</p>
                    </div>
                  </div>
                ) : null}

                <div style={styles.detailsGroup}>
                  <p style={styles.detailsLabel}>Popup actions</p>
                  <div style={styles.detailsActions}>
                    <Link to={`/location/${selectedMarker.id}`} style={styles.linkButton}>
                      View Location
                    </Link>
                    <Link
                      to={`/contribute?locationId=${selectedMarker.id}`}
                      style={styles.linkButton}
                    >
                      Contribute
                    </Link>
                  </div>
                </div>

                <p style={styles.footer}>
                  No client-side score calculations are performed here.
                </p>
              </section>
            ) : null}
          </aside>
        </section>
      ) : null}
    </main>
  );
}
