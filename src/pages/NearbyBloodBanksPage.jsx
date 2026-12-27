import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import { MapPin, Phone, Clock, ShieldCheck, ExternalLink, MessageSquare } from 'lucide-react';
import { Card, Button, Badge, Select } from '../components/ui/Primitives.jsx';
import { BLOOD_GROUPS, CITIES } from '../lib/constants.js';
import { api } from '../lib/api.js';
import { ContactModal } from '../components/shared/ContactModal.jsx';

export function NearbyBloodBanksPage({ user }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  const [hospitals, setHospitals] = useState([]);
  const [city, setCity] = useState('ALL');
  const [bloodGroup, setBloodGroup] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [contactTarget, setContactTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/hospitals', { city, blood_group: bloodGroup });
      setHospitals(data.hospitals || []);
      if (data.hospitals?.length > 0) {
        setSelected((prev) =>
          prev && data.hospitals.some((h) => h.id === prev.id) ? prev : data.hospitals[0]
        );
      } else {
        setSelected(null);
      }
    } catch {
      setHospitals([]);
    }
  }, [city, bloodGroup]);

  useEffect(() => {
    load();
  }, [load]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers whenever filtered hospitals or selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (hospitals.length === 0) return;

    const bounds = [];
    hospitals.forEach((h) => {
      const isSelected = selected?.id === h.id;
      const icon = L.divIcon({
        className: 'custom-bc-marker',
        html: `<div class="bc-marker-pin ${isSelected ? 'selected' : ''}"><div class="bc-marker-pin-inner"></div></div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -34],
      });

      const marker = L.marker([h.lat, h.lng], { icon })
        .addTo(map)
        .bindPopup(
          `<div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:190px">
            <div style="font-weight:700;font-size:13px;color:#202124">${h.name}</div>
            <div style="font-size:11px;color:#525866;margin-top:2px">${h.city} • ${h.total_units} active units</div>
            <div style="font-size:11px;color:#1F7A52;font-weight:600;margin-top:4px">${h.hours}</div>
          </div>`
        );

      marker.on('click', () => setSelected(h));
      markersRef.current.push(marker);
      bounds.push([h.lat, h.lng]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 13, { animate: true });
    } else if (city !== 'ALL' && bounds.length > 1) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 13 });
    } else if (!selected) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 });
    }
  }, [hospitals, selected, city]);

  function focusHospital(h) {
    setSelected(h);
    if (mapRef.current) {
      mapRef.current.setView([h.lat, h.lng], 13, { animate: true });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Nearby Blood Banks</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Interactive OpenStreetMap directory of verified partner blood centres & live stock counts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={city} onChange={(e) => setCity(e.target.value)} className="w-36 h-9 text-xs">
            <option value="ALL">All Cities</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="w-36 h-9 text-xs">
            <option value="ALL">Any Blood Group</option>
            {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Side List */}
        <div className="lg:col-span-5 space-y-3 max-h-[600px] overflow-y-auto pr-1">
          {hospitals.map((h) => {
            const active = selected?.id === h.id;
            return (
              <div
                key={h.id}
                onClick={() => focusHospital(h)}
                className={`cursor-pointer bg-white rounded-2xl border p-4 transition-all ${
                  active
                    ? 'border-crimson-600 shadow-card-hover ring-2 ring-crimson-600/10'
                    : 'border-surface-border shadow-card hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-ink">{h.name}</h3>
                      {h.verified && <ShieldCheck className="w-4 h-4 text-sage-600 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-ink-muted mt-0.5">{h.type} • {h.city}</div>
                  </div>
                  <Badge className="bg-crimson-50 text-crimson-700 border-crimson-100 text-[11px] shrink-0">
                    {h.total_units} units
                  </Badge>
                </div>

                <div className="text-xs text-ink-secondary mt-2.5 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-ink-subtle shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{h.address}</span>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {Object.entries(h.stock || {}).map(([bg, qty]) => (
                    <span
                      key={bg}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                        bg === bloodGroup
                          ? 'bg-crimson-600 text-white border-crimson-600'
                          : 'bg-surface text-ink-secondary border-surface-border'
                      }`}
                    >
                      {bg}: {qty}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-surface-border text-[11px] text-ink-muted">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {h.hours}</span>
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {h.phone}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Map + Selected Action Bar */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <Card className="overflow-hidden p-0">
            <div ref={mapContainerRef} className="w-full h-[460px] lg:h-[490px]" />
          </Card>

          {selected && (
            <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-crimson-600">Selected Blood Bank</div>
                <div className="text-base font-bold text-ink mt-0.5">{selected.name}</div>
                <div className="text-xs text-ink-muted mt-0.5">{selected.address}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`https://www.openstreetmap.org/directions?to=${selected.lat}%2C${selected.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-surface-border bg-white hover:bg-surface-muted text-[13px] font-semibold text-ink inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Directions
                </a>
                <Button
                  size="sm"
                  icon={MessageSquare}
                  onClick={() =>
                    setContactTarget({
                      source_type: 'blood_bank',
                      target_id: selected.id,
                      name: selected.name,
                      phone: selected.phone,
                      email: selected.email,
                      city: selected.city,
                      location: selected.address,
                      verified: selected.verified,
                    })
                  }
                >
                  Contact Bank
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>

      <ContactModal
        open={Boolean(contactTarget)}
        onClose={() => setContactTarget(null)}
        target={contactTarget}
        user={user}
      />
    </div>
  );
}
