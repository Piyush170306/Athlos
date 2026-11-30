import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, ArrowLeft } from 'lucide-react';
import { getActiveSeason } from '@/lib/db/public';
import { db } from '@/lib/db';
import RulebookViewer from '@/components/RulebookViewer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function SportRulesDetailPage({ params }: { params: { slug: string } }) {
  await db.syncFromRemote();
  const activeSeason = getActiveSeason();
  const sport = db.query('sports', (s) => s.slug === params.slug && s.seasonId === activeSeason.id)[0];

  if (!sport) {
    notFound();
  }

  const categories = db.query('categories', (c) => c.sportId === sport.id && c.seasonId === activeSeason.id);
  const batches = db.query('batches', (b) => b.seasonId === activeSeason.id);
  const isAthletics = sport.slug === 'athletics';
  const athleticsMatches = isAthletics
    ? db.query('matches', (m) => m.sportId === sport.id && m.seasonId === activeSeason.id)
    : [];

  const officialAthleticsEvents = [
    { eventName: '100M Boys', category: 'Boys', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '100M Girls', category: 'Girls', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '200M Boys', category: 'Boys', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '200M Girls', category: 'Girls', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '400M Boys', category: 'Boys', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '400M Girls', category: 'Girls', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '800M Boys', category: 'Boys', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '1500M Boys', category: 'Boys', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '4*100M Boys', category: 'Boys', dateStr: '2026-12-23', timeSlot: 'Evening' },
    { eventName: '4*100M Girls', category: 'Girls', dateStr: '2026-12-23', timeSlot: 'Evening' },
  ];

  const hasRulebook = Boolean(sport.rulebookUrl && sport.rulebookPublished);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Back button */}
      <Link
        href="/sports"
        className="inline-flex items-center space-x-1.5 text-xs font-spartan font-bold uppercase tracking-wider text-slate-400 hover:text-[#79C9F2] transition"
      >
        <ArrowLeft className="w-4 h-4 text-[#79C9F2]" />
        <span>Back to All Rules</span>
      </Link>

      {/* Header */}
      <div className="rounded-3xl p-6 sm:p-8 border border-[#1D5E91]/40 bg-gradient-to-b from-[#0B1727] to-[#050B16] shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-[0.25em] text-[#79C9F2] mb-1">
              <BookOpen className="w-4 h-4 text-[#79C9F2]" />
              <span>Official Tournament Rulebook</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-spartan font-black uppercase text-white tracking-wider">
              {sport.name}
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed font-manrope">
              {sport.description || `Official tournament guidelines, scoring regulations, and category formats for ${sport.name} in War of Batches 2026–27.`}
            </p>
          </div>

          <div className="px-5 py-3 rounded-2xl bg-black/60 border border-[#0B1727] text-center sm:text-right">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              Result Format
            </span>
            <span className="text-base font-spartan font-black text-[#79C9F2] tracking-wider">
              {sport.scoreFormatType}
            </span>
          </div>
        </div>

        {/* Categories Bar */}
        {categories.length > 0 && (
          <div className="mt-6 pt-6 border-t border-[#0B1727]">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 block mb-2">
              Sanctioned Categories
            </span>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <span
                  key={cat.id}
                  className="px-3 py-1 rounded-lg text-xs font-mono font-bold uppercase bg-[#03060B] text-[#F2F7FC] border border-[#0B1727]"
                >
                  {cat.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Athletics Events Table (Live from Google Spreadsheet Rows 77–86) */}
      {isAthletics && (
        <div className="rounded-3xl p-6 sm:p-8 border border-[#1D5E91]/40 bg-gradient-to-b from-[#0B1727] to-[#050B16] shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#0B1727] pb-4">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.25em] text-[#79C9F2] block mb-1">
                Official Google Spreadsheet Live Schedule
              </span>
              <h2 className="text-xl sm:text-2xl font-spartan font-black uppercase text-white tracking-wider">
                Athletics Track & Field Sanctioned Events (10 Disciplines)
              </h2>
            </div>
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-800/60 text-xs font-mono font-bold text-amber-300">
              Scoring: 1st Place = 1.0 Pt • 2nd Place = 0.5 Pt
            </div>
          </div>

          {/* Scoring Notice */}
          <div className="p-4 rounded-xl bg-black/40 border border-surfaceBorder text-xs text-slate-300 space-y-1">
            <strong className="text-white block font-spartan uppercase tracking-wider text-[11px]">
              Multi-Batch Simultaneous Competition Format:
            </strong>
            <p className="font-manrope leading-relaxed text-slate-400">
              In all 10 Athletics events, IPM06, IPM07, and IPM08 compete simultaneously. The winner receives 1.0 point, the runner-up receives 0.5 points, and third place receives 0 points towards the official Championship Points Table.
            </p>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-2xl border border-surfaceBorder bg-black/30">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-surfaceBorder bg-black/60 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Event Discipline</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date & Session</th>
                  <th className="py-3 px-4">Contenders</th>
                  <th className="py-3 px-4 text-center">Scoring Format</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surfaceBorder/60 font-manrope">
                {officialAthleticsEvents.map((evt, idx) => {
                  const match = athleticsMatches.find(
                    (m) =>
                      m.structuredResult?.eventName === evt.eventName ||
                      m.rawScore === evt.eventName
                  );
                  const isCompleted = match?.status === 'COMPLETED';

                  return (
                    <tr key={evt.eventName} className="hover:bg-surfaceLight/30 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 px-4 font-spartan font-black text-white text-sm tracking-wide">
                        {evt.eventName}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            evt.category === 'Girls'
                              ? 'bg-pink-950/60 text-pink-300 border border-pink-800/60'
                              : 'bg-blue-950/60 text-blue-300 border border-blue-800/60'
                          }`}
                        >
                          {evt.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-300">
                        23 Dec 2026 • Evening
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-300 text-[11px]">
                        IPM06 vs IPM07 vs IPM08
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono text-[11px] text-slate-400">
                        1.0 Pt / 0.5 Pt
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                            isCompleted
                              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                              : 'bg-blue-950/60 text-blue-300 border-blue-800'
                          }`}
                        >
                          {isCompleted ? 'Completed' : 'Upcoming'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Official Rulebook Section */}
      <RulebookViewer
        sportName={sport.name}
        sportSlug={sport.slug}
        rulebookUrl={sport.rulebookUrl}
        rulebookOriginalName={sport.rulebookOriginalName}
        rulebookUploadedAt={sport.rulebookUploadedAt}
        rulebookSize={sport.rulebookSize}
        rulebookBoysUrl={sport.rulebookBoysUrl}
        rulebookBoysOriginalName={sport.rulebookBoysOriginalName}
        rulebookBoysUploadedAt={sport.rulebookBoysUploadedAt}
        rulebookBoysSize={sport.rulebookBoysSize}
        rulebookGirlsUrl={sport.rulebookGirlsUrl}
        rulebookGirlsOriginalName={sport.rulebookGirlsOriginalName}
        rulebookGirlsUploadedAt={sport.rulebookGirlsUploadedAt}
        rulebookGirlsSize={sport.rulebookGirlsSize}
        rulebookPublished={sport.rulebookPublished}
      />

      {/* Link to Fixtures */}
      <div className="pt-2 flex justify-between items-center text-xs text-slate-400">
        <span>To view live match schedules and scorecards:</span>
        <Link
          href={`/matches?sport=${sport.slug}`}
          className="text-[#E6CA83] hover:text-white font-spartan font-bold uppercase tracking-wider transition"
        >
          View Tournament Fixtures →
        </Link>
      </div>
    </div>
  );
}
