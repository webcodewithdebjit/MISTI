import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Copyright, FileText, Scale } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'copyright';

export const MISTI_COPYRIGHT_TEXT = '© 2026 MISTI. All rights reserved.';
export const LEGAL_EFFECTIVE_DATE = 'December 17, 2026';

interface LegalPoliciesModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalPoliciesContent: React.FC<{
  activeTab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
}> = ({ activeTab, onChangeTab }) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#FAF7F3] dark:bg-[#171215] border border-[#EDE5E5] dark:border-[#362B30]">
        <button
          type="button"
          onClick={() => onChangeTab('privacy')}
          className={`flex-1 min-w-[120px] px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            activeTab === 'privacy'
              ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm'
              : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          Privacy Policy
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('terms')}
          className={`flex-1 min-w-[120px] px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            activeTab === 'terms'
              ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm'
              : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          Terms & Safety
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('copyright')}
          className={`flex-1 min-w-[120px] px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            activeTab === 'copyright'
              ? 'bg-white dark:bg-[#211A1E] text-[#6E3449] dark:text-[#D48DA3] shadow-sm'
              : 'text-[#8A7D82] hover:text-[#292326] dark:hover:text-[#F7F1F3]'
          }`}
        >
          <Copyright className="w-3.5 h-3.5 shrink-0" />
          Copyright & IP
        </button>
      </div>

      {activeTab === 'privacy' && (
        <article className="space-y-4 text-xs leading-relaxed text-[#292326] dark:text-[#F7F1F3]">
          <div className="p-3.5 rounded-xl bg-[#F3E4E8]/60 dark:bg-[#35232C] border border-[#EDE5E5] dark:border-[#362B30] flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#6E3449] dark:text-[#D48DA3]">MISTI Privacy Policy</span>
            <span className="text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">Effective {LEGAL_EFFECTIVE_DATE}</span>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">1. Information We Collect</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              We practice strict data minimization and collect only what is necessary to operate your MISTI account safely:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[#8A7D82] dark:text-[#B2A3A9]">
              <li>
                <strong className="text-[#292326] dark:text-[#F7F1F3]">Account & Eligibility Data:</strong> Full name, unique username, email address, securely hashed credentials managed by Firebase Authentication (never stored as plaintext), and your date of birth for age-eligibility verification.
              </li>
              <li>
                <strong className="text-[#292326] dark:text-[#F7F1F3]">Profile & Content You Share:</strong> Optional bio, avatar, cover image, city-level location, website link, interests, hobbies, posts, stories, highlights, comments, likes, bookmarks, and direct messages.
              </li>
              <li>
                <strong className="text-[#292326] dark:text-[#F7F1F3]">Safety & Preference Records:</strong> Active device session labels, privacy rules, notification settings, search history (only when signed in), block lists, safety reports, and moderation appeals.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">2. How We Use & Protect Your Data</h3>
            <ul className="list-disc pl-5 space-y-1 text-[#8A7D82] dark:text-[#B2A3A9]">
              <li>
                <strong className="text-[#292326] dark:text-[#F7F1F3]">Private PII Isolation:</strong> Sensitive registration records (email address, locked date of birth, age tier, and terms consent timestamp) are stored in private owner-only subcollections isolated from public profile lookups.
              </li>
              <li>
                <strong className="text-[#292326] dark:text-[#F7F1F3]">Chronological, Ad-Free Experience:</strong> MISTI does not sell your personal information, build third-party ad profiles, or share private messages with advertisers.
              </li>
              <li>
                <strong className="text-[#292326] dark:text-[#F7F1F3]">Granular Audience Controls:</strong> You control private account mode, follower approval, who can message or tag you, read receipts, online status visibility, and whether your profile appears in Explore discovery.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">3. Age Safety & Under-18 Protections</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              You must be at least 13 years old to create an account. Date of birth is validated server-side and locked after registration to prevent bypass. Users aged 13–17 automatically have sensitive or adult-marked media restricted and cannot opt into unrestricted sensitive feeds.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">4. Storage, Infrastructure & Retention</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              MISTI uses Google Firebase Authentication, Cloud Firestore, and Firebase Storage with role-based security rules and HTTPS transport encryption. Stories automatically expire from active feeds after 24 hours unless explicitly pinned as a Highlight by their creator.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">5. Your Privacy Rights & Controls</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              At any time inside Privacy Center & Settings, you can review and update visibility permissions, clear saved search history, revoke active browser sessions, unblock accounts, delete individual posts/stories, or permanently delete your account and private personal data. For privacy inquiries, contact{' '}
              <span className="font-medium text-[#6E3449] dark:text-[#D48DA3]">debjitdaskgp680@gmail.com</span>.
            </p>
          </section>
        </article>
      )}

      {activeTab === 'terms' && (
        <article className="space-y-4 text-xs leading-relaxed text-[#292326] dark:text-[#F7F1F3]">
          <div className="p-3.5 rounded-xl bg-[#F3E4E8]/60 dark:bg-[#35232C] border border-[#EDE5E5] dark:border-[#362B30] flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#6E3449] dark:text-[#D48DA3]">Community Terms & Safety Policy</span>
            <span className="text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">Effective {LEGAL_EFFECTIVE_DATE}</span>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">1. Eligibility & Account Integrity</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              By registering for MISTI, you confirm that you meet the minimum age requirement (13+), provided truthful registration details, and will verify your email address before publishing content or sending direct messages.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">2. Acceptable Community Conduct</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              Harassment, bullying, impersonation, automated spam, non-consensual sharing of private personal information, illegal content, or bypassing blocks and moderation suspensions are strictly prohibited.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-[#6E3449] dark:text-[#D48DA3]" />
              3. Moderation, Enforcement & Transparent Appeals
            </h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              Community reports are reviewed by authorized MISTI moderators. Enforcement actions (warnings, content removal, or account suspension) are logged with a stated reason, and affected members may submit a formal appeal directly inside Privacy Center & Settings.
            </p>
          </section>
        </article>
      )}

      {activeTab === 'copyright' && (
        <article className="space-y-4 text-xs leading-relaxed text-[#292326] dark:text-[#F7F1F3]">
          <div className="p-3.5 rounded-xl bg-[#F3E4E8]/60 dark:bg-[#35232C] border border-[#EDE5E5] dark:border-[#362B30] flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#6E3449] dark:text-[#D48DA3]">{MISTI_COPYRIGHT_TEXT}</span>
            <span className="text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">Intellectual Property Policy</span>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">1. Platform Copyright & Trademarks</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              {MISTI_COPYRIGHT_TEXT} The MISTI name, tagline (&ldquo;Connect. Share. Discover.&rdquo;), editorial design system, brand marks, interface layouts, and underlying software architecture are owned by MISTI and protected by copyright, trademark, and applicable intellectual property laws. Unauthorized reproduction, scraping, or redistribution of platform assets or source code is prohibited.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">2. Creator Ownership & Content License</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              You retain full copyright and ownership over every original photo, video, story, highlight, and written caption you create and publish on MISTI. To operate the service, you grant MISTI a limited, worldwide, non-exclusive, royalty-free license strictly to host, store, resize, and display your content in accordance with your chosen audience and privacy settings. This license ends when you delete the content or close your account.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">3. Respecting Third-Party Rights & DMCA Notices</h3>
            <p className="text-[#8A7D82] dark:text-[#B2A3A9]">
              Only upload or share content you created or are legally authorized to distribute. If you believe content on MISTI infringes your copyright, use the in-app Report tool or email{' '}
              <span className="font-medium text-[#6E3449] dark:text-[#D48DA3]">debjitdaskgp680@gmail.com</span>{' '}
              with identification of the copyrighted work, the specific post or profile URL, your contact information, and a good-faith statement of unauthorized use.
            </p>
          </section>
        </article>
      )}
    </div>
  );
};

export const LegalPoliciesModal: React.FC<LegalPoliciesModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MISTI Privacy Policy, Terms & Copyright"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDE5E5] dark:border-[#362B30]">
          <div>
            <h2 className="font-display text-xl font-semibold">Privacy Policy & Legal Notices</h2>
            <p className="text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">
              MISTI · Connect. Share. Discover.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close legal policy modal"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-[#F3E4E8] dark:hover:bg-[#35232C] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <LegalPoliciesContent activeTab={activeTab} onChangeTab={setActiveTab} />
        </div>

        <div className="px-5 py-3.5 border-t border-[#EDE5E5] dark:border-[#362B30] bg-[#FAF7F3] dark:bg-[#171215] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8A7D82] dark:text-[#B2A3A9]">
          <span>{MISTI_COPYRIGHT_TEXT}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#6E3449] text-white text-xs font-medium hover:bg-[#5c2a3c] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
