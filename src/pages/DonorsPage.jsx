import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  ShieldCheck,
  ShieldAlert,
  MapPin,
  Phone,
  MessageSquare,
  Award,
  Users,
} from 'lucide-react';
import { Card, Button, Badge, BloodGroupPill, Select, EmptyState, Skeleton } from '../components/ui/Primitives.jsx';
import { BLOOD_GROUPS, CITIES } from '../lib/constants.js';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/utils.js';
import { ContactModal } from '../components/shared/ContactModal.jsx';
import { useToast } from '../components/ui/Toast.jsx';

export function DonorsPage({ user }) {
  const toast = useToast();
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [bloodGroup, setBloodGroup] = useState('ALL');
  const [city, setCity] = useState('ALL');
  const [availability, setAvailability] = useState('ALL');
  const [contactTarget, setContactTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/donors', {
        blood_group: bloodGroup,
        city,
        availability,
        q: q.trim() || undefined,
      });
      setDonors(data.donors || []);
    } catch {
      setDonors([]);
    } finally {
      setLoading(false);
    }
  }, [bloodGroup, city, availability, q]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleVerify(donor) {
    try {
      await api.put(`/admin/users/${donor.id}/verify`, { is_verified: !donor.is_verified });
      toast.success(donor.is_verified ? 'Verification removed' : 'Donor verified', donor.name);
      load();
    } catch (err) {
      toast.error('Action failed', err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink tracking-tight">Registered Donors</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Directory of voluntary blood donors showing live availability and verification status.
        </p>
      </div>

      <Card className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search donor name, city, or area..."
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-crimson-600 focus:shadow-focus"
          />
        </div>
        <div className="md:col-span-2">
          <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
            <option value="ALL">All Groups</option>
            {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </Select>
        </div>
        <div className="md:col-span-2">
          <Select value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="ALL">All Cities</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
        <div className="md:col-span-3">
          <Select value={availability} onChange={(e) => setAvailability(e.target.value)}>
            <option value="ALL">Any Availability</option>
            <option value="available">Available Now</option>
            <option value="unavailable">Unavailable</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-44" />)}
        </div>
      ) : donors.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title="No donors found" description="Try clearing your search or selecting another city." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {donors.map((d) => (
            <Card key={d.id} hover className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BloodGroupPill group={d.blood_group || 'O+'} size="md" />
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-ink truncate">{d.name}</div>
                      <div className="text-xs text-ink-muted">{d.age || '—'} yrs • {d.total_donations || 0} donation(s)</div>
                    </div>
                  </div>
                  <Badge
                    className={
                      d.availability === 'available'
                        ? 'bg-sage-50 text-sage-700 border-sage-100 text-[10.5px]'
                        : 'bg-slate-100 text-slate-600 border-slate-200 text-[10.5px]'
                    }
                  >
                    {d.availability === 'available' ? 'Available' : 'Unavailable'}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {d.is_verified ? (
                    <Badge className="bg-sage-50 text-sage-700 border-sage-100 text-[11px]">
                      <ShieldCheck className="w-3 h-3" /> Verified Donor
                    </Badge>
                  ) : (
                    <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[11px]">
                      <ShieldAlert className="w-3 h-3" /> Pending Verification
                    </Badge>
                  )}
                </div>

                <div className="space-y-1 text-xs text-ink-secondary">
                  <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-ink-subtle" /> {d.city} • {d.location}</div>
                  <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-ink-subtle" /> {d.phone}</div>
                  <div className="flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-ink-subtle" /> Last donated: {formatDate(d.last_donation_date)}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-surface-border">
                <Button
                  size="sm"
                  className="flex-1"
                  variant="secondary"
                  icon={MessageSquare}
                  onClick={() =>
                    setContactTarget({
                      source_type: 'donor',
                      target_id: d.id,
                      name: d.name,
                      blood_group: d.blood_group,
                      phone: d.phone,
                      email: d.email,
                      city: d.city,
                      location: d.location,
                      verified: d.is_verified,
                    })
                  }
                >
                  Message
                </Button>
                {user?.role === 'admin' && (
                  <Button
                    size="sm"
                    variant={d.is_verified ? 'ghost' : 'success'}
                    onClick={() => toggleVerify(d)}
                  >
                    {d.is_verified ? 'Revoke' : 'Verify'}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ContactModal
        open={Boolean(contactTarget)}
        onClose={() => setContactTarget(null)}
        target={contactTarget}
        user={user}
      />
    </div>
  );
}
