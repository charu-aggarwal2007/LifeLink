import React, { useEffect, useState } from 'react';
import { Award, Calendar, Building2, Download, Heart, ShieldCheck } from 'lucide-react';
import { Card, Button, Badge, BloodGroupPill, EmptyState, Skeleton } from '../components/ui/Primitives.jsx';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/utils.js';
import { CertificateModal } from '../components/shared/CertificateModal.jsx';

export function DonationHistoryPage({ user }) {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCert, setSelectedCert] = useState(null);

  useEffect(() => {
    api
      .get('/donations/history')
      .then((d) => setDonations(d.donations || []))
      .catch(() => setDonations([]))
      .finally(() => setLoading(false));
  }, []);

  const totalUnits = donations.reduce((a, b) => a + Number(b.units || 1), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">Donation History & Certificates</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {user?.role === 'admin'
              ? 'Complete verified donation log across all donors.'
              : 'Track your life-saving contributions and download verifiable digital certificates.'}
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-crimson-50 text-crimson-600 flex items-center justify-center"><Award className="w-5 h-5" /></div>
          <div>
            <div className="text-2xl font-extrabold text-ink tabular-nums">{donations.length}</div>
            <div className="text-xs text-ink-muted font-medium">Completed Donations</div>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-sage-50 text-sage-600 flex items-center justify-center"><Heart className="w-5 h-5" /></div>
          <div>
            <div className="text-2xl font-extrabold text-ink tabular-nums">{totalUnits * 3}</div>
            <div className="text-xs text-ink-muted font-medium">Estimated Lives Supported</div>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
          <div>
            <div className="text-2xl font-extrabold text-ink tabular-nums">{donations.length}</div>
            <div className="text-xs text-ink-muted font-medium">Verified Certificates Ready</div>
          </div>
        </Card>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : donations.length === 0 ? (
        <Card>
          <EmptyState
            icon={Award}
            title="No donation certificates yet"
            description="Once you complete a verified blood donation through LifeLink, your digital certificate will appear here automatically."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {donations.map((d) => (
            <Card key={d.id} hover className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <BloodGroupPill group={d.blood_group} size="md" active />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-bold text-ink">{d.donor_name}</span>
                    <Badge className="bg-sage-50 text-sage-700 border-sage-100 text-[10.5px]">Completed</Badge>
                    <span className="text-[11px] font-mono text-ink-muted">{d.certificate_code}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                    <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5 text-ink-subtle" /> {d.hospital_name}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-ink-subtle" /> {formatDate(d.donation_date)}</span>
                    <span>{d.units} unit(s) • Ref: {d.recipient_ref || 'Reserve'}</span>
                  </div>
                </div>
              </div>
              <Button size="sm" variant="secondary" icon={Download} onClick={() => setSelectedCert(d)}>
                View Certificate
              </Button>
            </Card>
          ))}
        </div>
      )}

      <CertificateModal open={Boolean(selectedCert)} onClose={() => setSelectedCert(null)} donation={selectedCert} />
    </div>
  );
}
