import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { CATEGORIES } from '../constants.js';

/** Popup content is built with textContent, so listing text is never read as HTML. */
function popup(items, onSelect, close) {
  const el = (tag, text, className) => Object.assign(document.createElement(tag), { textContent: text, className });
  const first = items[0];
  const box = el('div', '', 'space-y-2');
  box.append(el('strong', `${first.providerName} · ${first.distanceKm ?? '?'} km`));
  if (first.location.approximate) box.append(el('div', 'Approximate location. Exact address after you order.', 'text-xs text-stone-500'));
  for (const l of items) {
    const row = el('div', '', 'flex items-center justify-between gap-3');
    const price = l.mode === 'DONATE' ? 'Free' : `₹${l.price}`;
    const button = el('button', l.mode === 'DONATE' ? 'Claim' : 'Buy', 'btn-primary');
    button.onclick = () => { close(); onSelect(l); };
    row.append(el('span', `${l.title} (${CATEGORIES[l.category].label}) · ${price} · ${l.quantityAvailable} ${l.unit}`), button);
    box.append(row);
  }
  return box;
}

export default function MapView({ listings, user, onSelect }) {
  const node = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const fitted = useRef('');

  useEffect(() => {
    map.current = L.map(node.current).setView([user.lat ?? 12.9716, user.lng ?? 77.5946], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    fitted.current = ''; // a new map needs fitting again
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    // Keep an open popup from closing on the 15-second refresh.
    if (layer.current.getLayers().some((m) => m.isPopupOpen?.())) return;
    layer.current.clearLayers();
    const spots = new Map();
    for (const l of listings) {
      if (!l.location) continue;
      if (!spots.has(l.providerId)) spots.set(l.providerId, []);
      spots.get(l.providerId).push(l);
    }
    const points = [];
    if (user.lat !== null) {
      points.push([user.lat, user.lng]);
      L.circleMarker(points[0], { radius: 8, color: '#1d4ed8', fillOpacity: 0.9 }).bindTooltip('You').addTo(layer.current);
    }
    for (const items of spots.values()) {
      const { lat, lng } = items[0].location;
      points.push([lat, lng]);
      L.circleMarker([lat, lng], { radius: 11, color: '#047857', fillOpacity: 0.8 })
        .bindTooltip(`${items[0].providerName} (${items.length})`)
        .bindPopup(popup(items, onSelect, () => map.current.closePopup()), { minWidth: 260, maxHeight: 240 })
        .addTo(layer.current);
    }
    // Re-centre only when the set of pins changes, not on every refresh.
    const key = JSON.stringify(points);
    if (points.length && key !== fitted.current) {
      map.current.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
      fitted.current = key;
    }
  }, [listings, user, onSelect]);

  // `isolate` keeps Leaflet's z-indexes below the checkout dialog and header.
  return <div ref={node} className="isolate h-[28rem] w-full rounded-2xl border border-stone-200" />;
}
