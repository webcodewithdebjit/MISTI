import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { ReportReason, ReportTargetType } from '../types/misti';

interface ReportModalProps {
  isOpen: boolean;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  onClose: () => void;
  onSubmit: (reason: ReportReason, explanation: string) => Promise<void>;
}

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam or misleading promotion' },
  { value: 'harassment', label: 'Harassment or targeted abuse' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'fake_account', label: 'Fake or automated account' },
  { value: 'bullying', label: 'Bullying or intimidation' },
  { value: 'harmful_content', label: 'Harmful or unsafe content' },
  { value: 'privacy_violation', label: 'Privacy violation' },
  { value: 'other', label: 'Other policy concern' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  targetType,
  targetLabel,
  onClose,
  onSubmit,
}) => {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [explanation, setExplanation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleResetAndClose = () => {
    setSubmitted(false);
    setExplanation('');
    setError('');
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleResetAndClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(reason, explanation);
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Report ${targetType}`}
      onClick={handleResetAndClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-6 shadow-xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#6E3449] dark:text-[#D48DA3]" />
            <h3 className="font-display text-xl font-semibold">Report {targetType}</h3>
          </div>
          <button
            type="button"
            aria-label="Close report dialog"
            onClick={handleResetAndClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3E4E8] dark:hover:bg-[#35232C] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#6E3449] dark:text-[#D48DA3] mx-auto" />
            <h4 className="font-semibold text-base">Report received</h4>
            <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9] leading-relaxed">
              Status: <span className="font-medium text-[#292326] dark:text-[#F7F1F3]">Pending moderation review</span>. Your identity as the reporter remains strictly confidential.
            </p>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-2 px-5 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            <p className="text-xs text-[#8A7D82] dark:text-[#B2A3A9]">
              Reporting <span className="font-medium text-[#292326] dark:text-[#F7F1F3]">{targetLabel}</span>. Reports are confidential and reviewed by our safety team.
            </p>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="report-reason" className="block text-xs font-medium mb-1.5">Reason</label>
              <select
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as ReportReason)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm"
              >
                {REASONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-details" className="block text-xs font-medium mb-1.5">
                Additional context (optional)
              </label>
              <textarea
                id="report-details"
                rows={3}
                maxLength={1000}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Share helpful details for the moderation review..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] text-sm resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[#8A7D82] hover:bg-[#FAF7F3] dark:hover:bg-[#171215]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5b2a3c] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
