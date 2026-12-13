import React, { useState } from 'react';
import {
  Search, Plus, ClipboardList, Building2, Film, Heart, Sparkles,
  ChevronDown, ChevronRight,
} from 'lucide-react';
import type { Profile } from '../types/database';
import type { AppTab } from './Navbar';
import { AdBanner } from './AdBanner';

/**
 * HomeHub — the redesigned Home / landing screen.
 *
 * Shows TWO main clickable sections (Search Property / Post Property). Every
 * individual feature icon that used to float on the main screen now lives
 * inside one of these sections as a clean expandable menu.
 *
 * "My Requirement" is intentionally NOT part of the upper sections — it is a
 * small standalone entry that opens its own page only when tapped.
 *
 * All options reuse existing tabs/routes — nothing here is a new feature.
 */
interface HomeHubProps {
  currentUser: Profile | null;
  onNavigate: (tab: AppTab) => void;
  /** Opens the existing Create-Property flow (auth-gated by the caller). */
  onPostProperty: () => void;
  /** Opens the existing Create-Reel flow (auth-gated by the caller). */
  onUploadReel: () => void;
  onOpenAuth: () => void;
}

interface HubOption {
  key: string;
  label: string;
  desc: string;
  icon: React.ReactNode;
  onClick: () => void;
}

interface Accent {
  chipBg: string;
  chipText: string;
}

const ACCENTS: Record<'purple' | 'yellow' | 'indigo', Accent> = {
  purple: { chipBg: 'bg-purple-100', chipText: 'text-purple-600' },
  yellow: { chipBg: 'bg-amber-100', chipText: 'text-amber-600' },
  indigo: { chipBg: 'bg-indigo-100', chipText: 'text-indigo-600' },
};

export const HomeHub: React.FC<HomeHubProps> = ({
  currentUser,
  onNavigate,
  onPostProperty,
  onUploadReel,
  onOpenAuth,
}) => {
  const [openKey, setOpenKey] = useState<string | null>(null);

  const sections: {
    key: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    accent: keyof typeof ACCENTS;
    options: HubOption[];
  }[] = [
    {
      key: 'search',
      title: 'Search Property',
      subtitle: 'Browse, filter & save homes across India',
      icon: <Search className="w-6 h-6" />,
      accent: 'purple',
      options: [
        {
          key: 'browse',
          label: 'Browse & Search Properties',
          desc: 'Apartments, villas & penthouses with smart filters',
          icon: <Building2 className="w-4 h-4 text-purple-600" />,
          // The search bar + filters + listings live on this same Home screen,
          // so jump straight to them instead of switching tabs.
          onClick: () => {
            const el = document.getElementById('property-search-bar');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        },
        {
          key: 'saved',
          label: 'Saved Properties & Reels',
          desc: 'Your bookmarked homes and video tours',
          icon: <Heart className="w-4 h-4 text-rose-500" />,
          onClick: () => onNavigate('saved'),
        },
        {
          key: 'reels',
          label: 'Watch Video Reels',
          desc: 'Immersive vertical property walkthroughs',
          icon: <Film className="w-4 h-4 text-indigo-600" />,
          onClick: () => onNavigate('reels'),
        },
      ],
    },
    {
      key: 'post',
      title: 'Post Property',
      subtitle: 'List a property or upload a video reel',
      icon: <Plus className="w-6 h-6" />,
      accent: 'yellow',
      options: [
        {
          key: 'add',
          label: 'Post a Property',
          desc: 'Add photos, price, location & details',
          icon: <Plus className="w-4 h-4 text-amber-600" />,
          onClick: onPostProperty,
        },
        {
          key: 'reel',
          label: 'Upload a Video Reel',
          desc: 'Showcase a property with a walkthrough video',
          icon: <Film className="w-4 h-4 text-purple-600" />,
          onClick: onUploadReel,
        },
        {
          key: 'listings',
          label: 'My Listings & Dashboard',
          desc: 'Manage properties, leads & published reels',
          icon: <ClipboardList className="w-4 h-4 text-indigo-600" />,
          onClick: () => onNavigate('professional'),
        },
      ],
    },
  ];

  const greeting = currentUser?.full_name ? `Hi ${currentUser.full_name.split(' ')[0]}, ` : '';

  return (
    <div className="w-full">
      {/* Hero */}
      <section className="relative bg-gradient-to-br from-indigo-700 via-indigo-800 to-purple-900 px-4 sm:px-6 lg:px-8 pt-8 pb-8 overflow-hidden">
        {/* Decorative dots / orbs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-8 -right-8 w-48 h-48 rounded-full bg-purple-500/20 blur-2xl" />
          <div className="absolute bottom-0 -left-10 w-40 h-40 rounded-full bg-indigo-400/20 blur-2xl" />
          <div className="absolute top-6 left-[12%] w-2.5 h-2.5 rounded-full bg-amber-400/70" />
          <div className="absolute top-12 left-[32%] w-1.5 h-1.5 rounded-full bg-pink-400/60" />
          <div className="absolute top-4 left-[55%] w-2 h-2 rounded-full bg-emerald-400/70" />
          <div className="absolute top-10 right-[18%] w-3 h-3 rounded-full bg-sky-400/60" />
          <div className="absolute bottom-8 left-[20%] w-2 h-2 rounded-full bg-violet-400/70" />
          <div className="absolute bottom-6 right-[30%] w-1.5 h-1.5 rounded-full bg-teal-300/70" />
        </div>

        <div className="relative max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-[11px] font-bold border border-white/20">
            <Sparkles className="w-3 h-3 text-amber-300" /> India's #1 Real Estate Video Platform
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight mt-3">
            {greeting}Find Your <span className="text-amber-300">Dream Property</span>
          </h1>
          <p className="text-indigo-200 text-xs sm:text-sm mt-1.5 max-w-sm">
            Search or post a property in a few taps — everything is right below.
          </p>
        </div>
      </section>

      {/* Two main sections */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        {sections.map((s) => {
          const a = ACCENTS[s.accent];
          const isOpen = openKey === s.key;
          return (
            <div
              key={s.key}
              className={`bg-white rounded-3xl border shadow-sm overflow-hidden transition-colors ${
                isOpen ? 'border-indigo-300' : 'border-slate-200/80'
              }`}
            >
              {/* Section header (clickable) */}
              <button
                type="button"
                onClick={() => setOpenKey(isOpen ? null : s.key)}
                aria-expanded={isOpen}
                className="w-full flex items-center gap-4 px-4 sm:px-5 py-4 text-left cursor-pointer active:bg-slate-50 transition"
              >
                <div className={`w-12 h-12 rounded-2xl ${a.chipBg} ${a.chipText} flex items-center justify-center shrink-0`}>
                  {s.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-black text-slate-900 text-base leading-tight">{s.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">{s.subtitle}</p>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Options menu */}
              {isOpen && (
                <div className="border-t border-slate-100 divide-y divide-slate-100">
                  {s.options.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      onClick={o.onClick}
                      className="w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                        {o.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-800 leading-tight">{o.label}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{o.desc}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* My Requirement — small standalone entry, opens its own page only when tapped */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-4 sm:px-5 py-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-black text-slate-900 text-sm leading-tight">My Requirement</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Your enquiries, leads &amp; responses</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('chats')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 rounded-2xl text-left transition cursor-pointer"
            >
              <span className="text-xs font-bold text-slate-800">My Enquiries &amp; Messages</span>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('professional')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 rounded-2xl text-left transition cursor-pointer"
            >
              <span className="text-xs font-bold text-slate-800">Leads &amp; Responses</span>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
          </div>
        </div>

        {/* Guest call-to-action */}
        {!currentUser && (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-900">New to IndoProperty?</p>
              <p className="text-xs text-slate-500">Sign in to post properties, upload reels & chat with owners.</p>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="shrink-0 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-black rounded-2xl shadow-md shadow-indigo-200 active:scale-95 transition cursor-pointer"
            >
              Sign In / Sign Up
            </button>
          </div>
        )}

        {/* Ad banner */}
        <div className="pt-1">
          <AdBanner />
        </div>
      </div>
    </div>
  );
};

export default HomeHub;
