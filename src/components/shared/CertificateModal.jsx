import React from 'react';
import { Printer, Award, ShieldCheck } from 'lucide-react';
import { Modal, Button } from '../ui/Primitives.jsx';
import { Logo } from '../ui/Logo.jsx';
import { formatDate } from '../../lib/utils.js';

export function CertificateModal({ open, onClose, donation }) {
  if (!donation) return null;

  return (
    <Modal open={open} onClose={onClose} title="Donation Certificate" subtitle={`Verified Record • ${donation.certificate_code}`} size="lg">
      <div
        id="printable-certificate"
        className="relative bg-white border-2 border-crimson-200 rounded-2xl p-8 sm:p-10 overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-2 bg-crimson-600" />
        <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-crimson-50/80 pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-crimson-50/70 pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-6">
          <Logo size="md" showTagline />
          <div className="flex items-center gap-2 text-xs font-semibold text-sage-700 bg-sage-50 border border-sage-100 px-3 py-1.5 rounded-full w-fit">
            <ShieldCheck className="w-4 h-4" />
            Verified Digital Certificate
          </div>
        </div>

        <div className="relative text-center py-9 space-y-4">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-crimson-100 text-crimson-600 mx-auto">
            <Award className="w-7 h-7" />
          </div>
          <div className="text-xs font-bold tracking-[0.2em] uppercase text-crimson-700">
            Certificate of Appreciation
          </div>
          <p className="text-sm text-ink-secondary">This honors and recognizes</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
            {donation.donor_name || 'Valued Blood Donor'}
          </h2>
          <p className="text-sm text-ink-secondary max-w-lg mx-auto leading-relaxed">
            For the generous, life-saving voluntary donation of{' '}
            <span className="font-bold text-ink">
              {donation.units} unit ({donation.blood_group})
            </span>{' '}
            of blood at{' '}
            <span className="font-bold text-ink">{donation.hospital_name}</span>.
            A single donation can help save up to three lives.
          </p>
        </div>

        <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-b border-surface-border py-5 text-center">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Date</div>
            <div className="text-sm font-bold text-ink mt-1">{formatDate(donation.donation_date)}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Blood Group</div>
            <div className="text-sm font-extrabold text-crimson-600 mt-1">{donation.blood_group}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Certificate ID</div>
            <div className="text-xs font-bold text-ink mt-1.5 font-mono">{donation.certificate_code}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Reference</div>
            <div className="text-sm font-bold text-ink mt-1">{donation.recipient_ref || 'Hospital Reserve'}</div>
          </div>
        </div>

        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-6 text-xs text-ink-muted">
          <div>
            <div className="font-semibold text-ink">Dr. Sunita Kulkarni</div>
            <div>Chief Medical Director, LifeLink Network</div>
          </div>
          <div className="sm:text-right">
            <div className="font-semibold text-ink">{donation.hospital_name}</div>
            <div>Authorized Collection Partner</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 mt-5">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button icon={Printer} onClick={() => window.print()}>
          Print / Save PDF
        </Button>
      </div>
    </Modal>
  );
}
