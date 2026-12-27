import React, { useState, useEffect } from 'react';
import { Send, Phone, Mail, ShieldCheck } from 'lucide-react';
import { Modal, Button, Input, Textarea, BloodGroupPill, Badge } from '../ui/Primitives.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../ui/Toast.jsx';

export function ContactModal({ open, onClose, target, user }) {
  const toast = useToast();
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && target) {
      setSenderName(user?.name || '');
      setSenderContact(user?.phone || user?.email || '');
      setSubject(`Urgent inquiry for ${target.blood_group || 'blood'} units`);
      setBody('');
    }
  }, [open, target, user]);

  if (!target) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!body.trim() || !senderName.trim() || !senderContact.trim()) {
      toast.error('Missing fields', 'Please fill your name, contact info, and message.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/messages', {
        target_type: target.source_type === 'blood_bank' ? 'hospital' : 'donor',
        target_id: target.target_id,
        target_name: target.name,
        sender_name: senderName,
        sender_contact: senderContact,
        subject,
        body,
      });
      toast.success('Message delivered', `Your inquiry was sent to ${target.name}.`);
      onClose();
    } catch (err) {
      toast.error('Failed to send', err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Contact ${target.name}`}
      subtitle={
        target.source_type === 'blood_bank'
          ? 'Direct message to verified blood bank desk'
          : 'In-app message sent securely with notification'
      }
      size="md"
    >
      <div className="bg-surface rounded-xl p-3.5 border border-surface-border flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          {target.blood_group && <BloodGroupPill group={target.blood_group} size="sm" />}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-bold text-ink truncate">{target.name}</span>
              {target.verified && (
                <Badge className="bg-sage-50 text-sage-700 border-sage-100 px-1.5 py-0 text-[11px]">
                  <ShieldCheck className="w-3 h-3" /> Verified
                </Badge>
              )}
            </div>
            <div className="text-xs text-ink-muted truncate mt-0.5">{target.location || target.city}</div>
          </div>
        </div>
        <div className="text-right shrink-0 space-y-0.5 text-xs text-ink-secondary">
          {target.phone && (
            <div className="flex items-center justify-end gap-1">
              <Phone className="w-3 h-3 text-ink-subtle" /> {target.phone}
            </div>
          )}
          {target.email && (
            <div className="flex items-center justify-end gap-1">
              <Mail className="w-3 h-3 text-ink-subtle" /> {target.email}
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Your Name"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Full name"
            required
          />
          <Input
            label="Phone or Email"
            value={senderContact}
            onChange={(e) => setSenderContact(e.target.value)}
            placeholder="+91 98xxx xxxxx"
            required
          />
        </div>
        <Input
          label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Brief subject"
        />
        <Textarea
          label="Message"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Share patient hospital, units needed, and preferred time..."
          required
        />
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" icon={Send} loading={loading}>
            Send Message
          </Button>
        </div>
      </form>
    </Modal>
  );
}
