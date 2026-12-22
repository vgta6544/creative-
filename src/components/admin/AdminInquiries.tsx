import { useMemo, useState } from 'react';
import { Mail, MessageCircle, Search, Send, Trash2, X } from 'lucide-react';
import { useCmsData } from '../../context/CmsDataContext';
import { deleteInquiry, respondToInquiry, updateInquiry } from '../../lib/cmsService';
import { INQUIRY_STATUSES, InquiryItem, InquiryStatus } from '../../types/cms';

export function AdminInquiries() {
  const { inquiries } = useCmsData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InquiryStatus>('All');
  const [selected, setSelected] = useState<InquiryItem | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<InquiryStatus>('New');
  const [saving, setSaving] = useState(false);

  // Client response composer
  const [replyDraft, setReplyDraft] = useState('');
  const [replyNextStatus, setReplyNextStatus] = useState<InquiryStatus>('In Progress');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyFeedback, setReplyFeedback] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return inquiries.filter((inq) => {
      const matchStatus = statusFilter === 'All' || inq.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        inq.clientName.toLowerCase().includes(q) ||
        inq.clientEmail.toLowerCase().includes(q) ||
        inq.company.toLowerCase().includes(q) ||
        inq.selectedService.toLowerCase().includes(q) ||
        inq.description.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [inquiries, statusFilter, search]);

  const openInspector = (inq: InquiryItem) => {
    setSelected(inq);
    setNotesDraft(inq.adminNotes || '');
    setStatusDraft(inq.status);
    setReplyDraft('');
    setReplyNextStatus(inq.status === 'New' ? 'In Progress' : inq.status);
    setReplyFeedback(null);
  };

  const handleSaveDetails = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateInquiry(selected, {
        status: statusDraft,
        adminNotes: notesDraft,
      });
      setSelected((prev) =>
        prev ? { ...prev, status: statusDraft, adminNotes: notesDraft } : null
      );
    } finally {
      setSaving(false);
    }
  };

  const applyReplyTemplate = (kind: 'scope' | 'quote' | 'followup') => {
    if (!selected) return;
    const name = selected.clientName.split(' ')[0] || 'there';
    const svc = selected.selectedService || 'creative project';
    if (kind === 'scope') {
      setReplyDraft(
        `Hi ${name},\n\nThank you for reaching out regarding ${svc}. I reviewed your brief and would love to discuss your goals and creative direction.\n\nCould you share any reference visuals or target launch dates so I can prepare a tailored roadmap?\n\nBest regards,\nZohair — Kre-Zoher Creative Boost`
      );
    } else if (kind === 'quote') {
      setReplyDraft(
        `Hi ${name},\n\nThanks for your inquiry for ${svc} (${selected.budget || 'custom scope'}). Based on your requirements, I can deliver the full package within 1–2 weeks.\n\nLet me know if you'd like me to send over the milestone schedule to get started.\n\nBest regards,\nZohair — Kre-Zoher Creative Boost`
      );
    } else {
      setReplyDraft(
        `Hi ${name},\n\nJust checking in regarding your ${svc} brief. I'm available whenever you're ready to move forward.\n\nBest regards,\nZohair — Kre-Zoher Creative Boost`
      );
    }
  };

  const launchExternalLink = (href: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendReply = async (channel: 'Email' | 'WhatsApp' | 'Studio Log') => {
    if (!selected || !replyDraft.trim()) return;
    setSendingReply(true);
    setReplyFeedback(null);
    const trimmed = replyDraft.trim();

    try {
      await respondToInquiry(selected, {
        responseText: trimmed,
        nextStatus: replyNextStatus,
        channel,
      });

      const stampedNote = `[${new Date().toLocaleDateString()} · ${channel} Reply] ${trimmed}`;
      const nextNotes = [notesDraft.trim(), stampedNote].filter(Boolean).join('\n\n').slice(0, 3000);
      setNotesDraft(nextNotes);
      setStatusDraft(replyNextStatus);
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              status: replyNextStatus,
              adminNotes: nextNotes,
              lastResponse: trimmed,
              replyCount: (prev.replyCount || 0) + 1,
            }
          : null
      );
      setReplyDraft('');

      if (channel === 'Email') {
        const subject = encodeURIComponent(
          `Re: ${selected.selectedService} Project Inquiry — Zohair (Kre-Zoher)`
        );
        const body = encodeURIComponent(trimmed);
        launchExternalLink(`mailto:${selected.clientEmail}?subject=${subject}&body=${body}`);
        setReplyFeedback('Response saved to Firestore and opened in your email client.');
      } else if (channel === 'WhatsApp') {
        const waText = encodeURIComponent(`Hi ${selected.clientName},\n\n${trimmed}`);
        launchExternalLink(`https://wa.me/?text=${waText}`);
        setReplyFeedback('Response saved to Firestore and opened in WhatsApp.');
      } else {
        setReplyFeedback('Response logged in Firestore and status updated.');
      }
    } catch (err) {
      setReplyFeedback(
        err instanceof Error ? err.message : 'Failed to save inquiry response.'
      );
    } finally {
      setSendingReply(false);
    }
  };

  const statusColorClass = (status: InquiryStatus) => {
    switch (status) {
      case 'New':
        return 'text-[#FF7138]';
      case 'Pending':
        return 'text-amber-700';
      case 'In Progress':
        return 'text-blue-700';
      case 'Completed':
        return 'text-emerald-700';
      case 'Rejected':
        return 'text-red-700';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#FF7138] mb-1">Client Leads & Responses</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Inquiry Management
        </h1>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#181818]/12 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...INQUIRY_STATUSES] as const).map((st) => {
            const count =
              st === 'All'
                ? inquiries.length
                : inquiries.filter((i) => i.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#181818] text-[#F5F0E8]'
                    : 'bg-[#F5F0E8] text-[#181818]/75 hover:text-[#181818]'
                }`}
              >
                {st} <span className="font-mono-tabular opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-[#181818]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, service, brief..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#F5F0E8] border border-[#181818]/15 text-xs focus:outline-none focus:border-[#FF7138]"
          />
        </div>
      </div>

      {/* High-density Table + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`${
            selected ? 'lg:col-span-6' : 'lg:col-span-12'
          } bg-white border border-[#181818]/12 overflow-x-auto`}
        >
          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="font-display text-lg font-bold">No inquiries found</p>
              <p className="text-xs text-[#181818]/60">
                Visitor submissions from the public Contact form appear here automatically.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#181818]/12 text-[11px] font-semibold text-[#181818]/60 bg-[#F5F0E8]/60">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181818]/10 text-xs">
                {filtered.map((inq) => {
                  const isActive = selected?.id === inq.id;
                  return (
                    <tr
                      key={inq.id}
                      onClick={() => openInspector(inq)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#FF7138]/10' : 'hover:bg-[#F5F0E8]/60'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#181818] flex items-center gap-2">
                          <span>{inq.clientName}</span>
                          {(inq.replyCount || 0) > 0 && (
                            <span className="font-mono-tabular text-[10px] font-semibold text-emerald-700">
                              Replied ({inq.replyCount})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#181818]/60">{inq.clientEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{inq.selectedService}</div>
                        {inq.budget && (
                          <div className="text-[11px] font-mono-tabular text-[#181818]/55">
                            {inq.budget}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`font-bold ${statusColorClass(inq.status)}`}>
                          {inq.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#181818]/60 whitespace-nowrap">
                        {inq.createdAt?.toDate
                          ? inq.createdAt.toDate().toLocaleDateString()
                          : 'Today'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Detail & Client Response Inspector */}
        {selected && (
          <div className="lg:col-span-6 bg-white border border-[#181818]/15 p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#181818]/10 pb-4">
              <div>
                <p className="text-xs font-semibold text-[#FF7138]">{selected.selectedService}</p>
                <h2 className="font-display text-xl font-bold">{selected.clientName}</h2>
                {selected.company && (
                  <p className="text-xs text-[#181818]/65">{selected.company}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 border border-[#181818]/15 hover:bg-[#181818] hover:text-[#F5F0E8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#181818]/60">Email</span>
                <a
                  href={`mailto:${selected.clientEmail}`}
                  className="inline-flex items-center gap-1 font-semibold text-[#181818] hover:text-[#FF7138]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {selected.clientEmail}
                </a>
              </div>
              {selected.budget && (
                <div className="flex items-center justify-between">
                  <span className="text-[#181818]/60">Estimated Budget</span>
                  <span className="font-mono-tabular font-semibold">{selected.budget}</span>
                </div>
              )}
              {(selected.replyCount || 0) > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-[#181818]/60">Replies Logged</span>
                  <span className="font-mono-tabular font-semibold text-emerald-700">
                    {selected.replyCount} response{(selected.replyCount || 0) === 1 ? '' : 's'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#181818]/60 mb-1.5">
                Client Message / Brief
              </h3>
              <div className="p-3.5 bg-[#F5F0E8] border border-[#181818]/10 text-xs leading-relaxed whitespace-pre-line">
                {selected.description}
              </div>
            </div>

            {/* Respond to Client Composer */}
            <div className="p-4 bg-[#F5F0E8]/70 border border-[#FF7138]/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#181818] flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5 text-[#FF7138]" />
                  Respond to Client
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyReplyTemplate('scope')}
                    className="px-2 py-1 bg-white border border-[#181818]/15 text-[11px] font-semibold hover:border-[#FF7138] cursor-pointer"
                  >
                    Scope Call
                  </button>
                  <button
                    type="button"
                    onClick={() => applyReplyTemplate('quote')}
                    className="px-2 py-1 bg-white border border-[#181818]/15 text-[11px] font-semibold hover:border-[#FF7138] cursor-pointer"
                  >
                    Quote & ETA
                  </button>
                  <button
                    type="button"
                    onClick={() => applyReplyTemplate('followup')}
                    className="px-2 py-1 bg-white border border-[#181818]/15 text-[11px] font-semibold hover:border-[#FF7138] cursor-pointer"
                  >
                    Follow Up
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                maxLength={2000}
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder={`Write your reply to ${selected.clientName}...`}
                className="w-full px-3 py-2 bg-white border border-[#181818]/20 text-xs focus:outline-none focus:border-[#FF7138]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#181818]/65 font-semibold">Set Status:</span>
                  <select
                    value={replyNextStatus}
                    onChange={(e) => setReplyNextStatus(e.target.value as InquiryStatus)}
                    className="px-2.5 py-1 bg-white border border-[#181818]/20 text-xs font-semibold"
                  >
                    {INQUIRY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sendingReply || !replyDraft.trim()}
                    onClick={() => void handleSendReply('Email')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#181818] text-[#F5F0E8] text-xs font-bold hover:bg-[#FF7138] hover:text-[#181818] transition-colors disabled:opacity-45 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Save & Email
                  </button>
                  <button
                    type="button"
                    disabled={sendingReply || !replyDraft.trim()}
                    onClick={() => void handleSendReply('WhatsApp')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366] text-[#181818] text-xs font-bold hover:brightness-95 transition-all disabled:opacity-45 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Save & WhatsApp
                  </button>
                  <button
                    type="button"
                    disabled={sendingReply || !replyDraft.trim()}
                    onClick={() => void handleSendReply('Studio Log')}
                    className="px-3 py-1.5 border border-[#181818]/25 bg-white text-xs font-semibold hover:border-[#181818] disabled:opacity-45 cursor-pointer"
                  >
                    Log Only
                  </button>
                </div>
              </div>

              {selected.lastResponse && (
                <div className="pt-2 border-t border-[#181818]/10 text-[11px] text-[#181818]/75">
                  <span className="font-bold">Last Sent Response: </span>
                  <span className="italic line-clamp-2">{selected.lastResponse}</span>
                </div>
              )}

              {replyFeedback && (
                <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5">
                  {replyFeedback}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-2 border-t border-[#181818]/10">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Inquiry Status</label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as InquiryStatus)}
                  className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs font-semibold"
                >
                  {INQUIRY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Private Admin Notes & Reply History
                </label>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Internal call summary, quote sent, follow-up dates..."
                  className="w-full px-3 py-2 bg-[#F5F0E8] border border-[#181818]/20 text-xs focus:outline-none focus:border-[#FF7138]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#181818]/10">
              {confirmDeleteId === selected.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteInquiry(selected);
                      setConfirmDeleteId(null);
                      setSelected(null);
                    }}
                    className="px-3 py-1.5 bg-red-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="text-xs text-[#181818]/60 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selected.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Inquiry
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDetails()}
                className="px-5 py-2 bg-[#FF7138] text-[#181818] text-xs font-bold hover:bg-[#ff8554] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Status & Notes'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
