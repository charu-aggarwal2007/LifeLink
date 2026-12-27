import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  Phone,
  Building2,
  User,
  Clock,
  SlidersHorizontal,
  MessageSquare,
  Eye,
  Plus,
} from 'lucide-react';
import { Card, Button, Badge, BloodGroupPill, Select, Modal, EmptyState, Skeleton } from '../components/ui/Primitives.jsx';
import { BLOOD_GROUPS, CITIES } from '../lib/constants.js';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/utils.js';
import { ContactModal } from '../components/shared/ContactModal.jsx';

export function FindBloodPage({ user, initialBloodGroup = 'ALL', globalQuery = '', onOpenWizard }) {
  const [bloodGroup, setBloodGroup] = useState(initialBloodGroup || 'ALL');
  const [city, setCity] = useState('ALL');
  const [hospitalId, setHospitalId] = useState('ALL');
  const [source, setSource] = useState('all'); // all | banks | donors
  const [query, setQuery] = useState(globalQuery || '');
  const [hospitals, setHospitals] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contactTarget, setContactTarget] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);

  useEffect(() => {
    api.get('/hospitals').then((d) => setHospitals(d.hospitals || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialBloodGroup) setBloodGroup(initialBloodGroup);
  }, [initialBloodGroup]);

  useEffect(() => {
    if (globalQuery) setQuery(globalQuery);
  }, [globalQuery]);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/find-blood', {
        blood_group: bloodGroup,
        city,
        hospital_id: hospitalId,
        source,
        q: query.trim() || undefined,
      });
      setResults(data.results || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [bloodGroup, city, hospitalId, source, query]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const verifiedBanksCount = results.filter((r) => r.source_type === 'blood_bank').length;
  const donorsCount = results.filter((r) => r.source_type === 'donor').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Find Blood</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Search verified blood bank inventory separately from individual donor listings.
          </p>
        </div>
        <Button icon={Plus} onClick={onOpenWizard}>
          Emergency Blood Request
        </Button>
      </div>

      {/* Visual Blood Group Selection Cards */}
      <Card className="p-5 space-y-5">
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Select Blood Group
            </span>
            {bloodGroup !== 'ALL' && (
              <button onClick={() => setBloodGroup('ALL')} className="text-xs font-semibold text-crimson-600 hover:underline">
                Reset filter
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {['ALL', ...BLOOD_GROUPS].map((bg) => {
              const active = bloodGroup === bg;
              return (
                <button
                  key={bg}
                  onClick={() => setBloodGroup(bg)}
                  className={`h-11 rounded-xl font-bold text-sm border transition-all ${
                    active
                      ? 'bg-crimson-600 text-white border-crimson-600 shadow-sm'
                      : 'bg-surface text-ink border-surface-border hover:border-crimson-300 hover:bg-crimson-50/50'
                  }`}
                >
                  {bg === 'ALL' ? 'All' : bg}
                </button>
              );
            })}
          </div>
        </div>

        {/* Location, Hospital & Source Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-surface-border">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search hospital, area, or donor name..."
              className="w-full h-10 pl-10 pr-3.5 rounded-xl border border-surface-border bg-white text-sm focus:outline-none focus:border-crimson-600 focus:shadow-focus"
            />
          </div>
          <div className="md:col-span-2">
            <Select value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="ALL">All Cities</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select value={hospitalId} onChange={(e) => setHospitalId(e.target.value)}>
              <option value="ALL">All Hospitals / Banks</option>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-2">
            <Select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="all">All Sources</option>
              <option value="banks">Verified Blood Banks</option>
              <option value="donors">Individual Donors</option>
            </Select>
          </div>
          <div className="md:col-span-1">
            <Button onClick={runSearch} className="w-full">Go</Button>
          </div>
        </div>
      </Card>

      {/* Summary & Source Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-ink-secondary">
          Showing <strong className="text-ink">{results.length}</strong> matches ({verifiedBanksCount} verified blood bank listings, {donorsCount} individual donors)
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-sage-700 font-semibold">
            <ShieldCheck className="w-4 h-4" /> Verified Inventory / Donor
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
            <ShieldAlert className="w-4 h-4" /> Unverified Donor Listing
          </span>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-52" />)}
        </div>
      ) : results.length === 0 ? (
        <Card>
          <EmptyState
            icon={Search}
            title="No matching blood units or donors found"
            description="Try expanding your city filter, choosing All Sources, or submit an emergency request so matching donors can respond."
            action={<Button onClick={onOpenWizard} icon={Plus}>Submit Blood Request</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {results.map((item) => {
            const isBank = item.source_type === 'blood_bank';
            return (
              <Card key={item.id} hover className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <BloodGroupPill group={item.blood_group} size="md" active={isBank} />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle flex items-center gap-1">
                          {isBank ? <Building2 className="w-3 h-3" /> : <User className="w-3 h-3" />}
                          {isBank ? 'Blood Bank Inventory' : 'Individual Donor'}
                        </div>
                        <h3 className="text-[15px] font-bold text-ink leading-snug mt-0.5 line-clamp-2">
                          {item.name}
                        </h3>
                      </div>
                    </div>
                  </div>

                  {/* Verification & Availability Badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.verified ? (
                      <Badge className="bg-sage-50 text-sage-700 border-sage-100 text-[11px]">
                        <ShieldCheck className="w-3 h-3" />
                        {isBank ? 'Verified Bank' : 'Verified Donor'}
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[11px]">
                        <ShieldAlert className="w-3 h-3" />
                        Unverified Listing
                      </Badge>
                    )}

                    {isBank ? (
                      <Badge
                        className={
                          item.availability === 'low_stock'
                            ? 'bg-crimson-50 text-crimson-700 border-crimson-200 text-[11px]'
                            : 'bg-blue-50 text-blue-700 border-blue-200 text-[11px]'
                        }
                      >
                        {item.units_available} units {item.availability === 'low_stock' ? '(Low)' : 'in stock'}
                      </Badge>
                    ) : (
                      <Badge
                        className={
                          item.availability === 'available'
                            ? 'bg-sage-50 text-sage-700 border-sage-100 text-[11px]'
                            : 'bg-slate-100 text-slate-600 border-slate-200 text-[11px]'
                        }
                      >
                        {item.availability === 'available' ? 'Available Now' : 'Currently Unavailable'}
                      </Badge>
                    )}
                  </div>

                  {/* Meta Details */}
                  <div className="space-y-1.5 text-xs text-ink-secondary pt-1">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
                      <span className="truncate">{item.city} • {item.location}</span>
                    </div>
                    <div className="flex items-center justify-between text-ink-muted">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-ink-subtle" />
                        {isBank ? item.hours || 'Open 24/7' : `${item.total_donations || 0} donation(s)`}
                      </span>
                      {item.distance_km != null && (
                        <span className="font-semibold text-ink-secondary">{item.distance_km} km away</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-surface-border">
                  <Button size="sm" variant="secondary" icon={Eye} onClick={() => setDetailTarget(item)}>
                    View Details
                  </Button>
                  <Button size="sm" icon={MessageSquare} onClick={() => setContactTarget(item)}>
                    Contact
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Details Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailTarget?.name}
        subtitle={detailTarget?.subtitle}
        size="md"
      >
        {detailTarget && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 bg-surface rounded-2xl p-4 border border-surface-border">
              <BloodGroupPill group={detailTarget.blood_group} size="lg" active={detailTarget.source_type === 'blood_bank'} />
              <div className="space-y-1">
                <div className="text-sm font-bold text-ink">
                  {detailTarget.source_type === 'blood_bank'
                    ? `${detailTarget.units_available} active units available`
                    : detailTarget.availability === 'available'
                      ? 'Donor available for immediate request'
                      : 'Donor currently unavailable'}
                </div>
                <div className="text-xs text-ink-muted flex items-center gap-1.5">
                  {detailTarget.verified ? (
                    <span className="text-sage-700 font-semibold flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Verified Listing</span>
                  ) : (
                    <span className="text-amber-700 font-semibold flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> Unverified Donor — Confirm identity & lab screening</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs font-semibold text-ink-muted">City</div>
                <div className="font-semibold text-ink mt-0.5">{detailTarget.city}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-ink-muted">Distance</div>
                <div className="font-semibold text-ink mt-0.5">{detailTarget.distance_km ?? '—'} km</div>
              </div>
              <div className="col-span-2">
                <div className="text-xs font-semibold text-ink-muted">Location / Address</div>
                <div className="font-medium text-ink mt-0.5">{detailTarget.location}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-ink-muted">Phone</div>
                <div className="font-semibold text-ink mt-0.5 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-ink-subtle" /> {detailTarget.phone}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-ink-muted">
                  {detailTarget.source_type === 'blood_bank' ? 'Nearest Expiry' : 'Last Donated'}
                </div>
                <div className="font-semibold text-ink mt-0.5">
                  {formatDate(detailTarget.source_type === 'blood_bank' ? detailTarget.nearest_expiry : detailTarget.last_donation_date)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-border">
              <Button variant="secondary" onClick={() => setDetailTarget(null)}>Close</Button>
              <Button
                icon={MessageSquare}
                onClick={() => {
                  const t = detailTarget;
                  setDetailTarget(null);
                  setContactTarget(t);
                }}
              >
                Contact Now
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Contact Modal */}
      <ContactModal
        open={Boolean(contactTarget)}
        onClose={() => setContactTarget(null)}
        target={contactTarget}
        user={user}
      />
    </div>
  );
}
