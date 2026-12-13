import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  HardDrive,
  ShieldCheck,
  Mail,
  MapPin,
  GraduationCap,
} from 'lucide-react';
import { EdulincoreLogo } from './EdulincoreEmblem';
import { UserRole } from '../types';

interface LandingPageProps {
  adminClaimed: boolean;
  customLogoUrl?: string;
  onOpenSignIn: (role?: UserRole) => void;
  onOpenTeacherRegister: () => void;
  onSelectPortal: (portal: 'teacher-portal' | 'debs-portal' | 'peo-portal' | 'admin-portal') => void;
}

export function LandingPage({
  adminClaimed,
  customLogoUrl,
  onOpenSignIn,
  onOpenTeacherRegister,
  onSelectPortal,
}: LandingPageProps) {
  return (
    <div className="space-y-16 pb-10">
      <section id="home" className="pt-10 sm:pt-14 pb-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-4xl mx-auto flex flex-col items-center"
        >
          <div className="mb-5 drop-shadow-sm">
            <EdulincoreLogo size={68} customLogoUrl={customLogoUrl} />
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold tracking-tight text-[#143284] text-balance">
            EduLinCore Technologies
          </h1>

          <p className="mt-2.5 text-sm sm:text-base font-semibold tracking-wider text-[#1D4ED8] uppercase">
            Innovating Your Digital Future
          </p>

          <h2 className="mt-6 text-2xl sm:text-3xl font-display font-bold text-slate-900 text-balance">
            Edulincore Result Analyser
          </h2>

          <p className="mt-3 text-base text-slate-600 max-w-xl mx-auto">
            Grade 7 &amp; Grade 12 examination analytics, charts, and branded PDF reports.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenSignIn('teacher')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#16388A] hover:bg-[#0F2766] rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{adminClaimed ? 'Sign In' : 'Initialize System Admin'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenTeacherRegister}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>Register as Guidance Teacher</span>
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectPortal('teacher-portal')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Guidance Teacher Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectPortal('debs-portal')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>DEBS Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectPortal('peo-portal')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>PEO Office Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectPortal('admin-portal')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>System Admin</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </section>

      <section id="features" className="scroll-mt-24 space-y-6">
        <h2 className="text-2xl font-display font-bold text-slate-900">
          Platform Capabilities
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F0F6FF] text-[#143284] flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                CSV Templates &amp; Validation
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Download Grade 7 or Grade 12 templates, fill marks, and validate before upload.
              </p>
            </div>
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Visual Charts &amp; Divisions
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Gender pass-rate charts, division counts, and learner rankings.
              </p>
            </div>
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F0F6FF] text-[#0E5DB8] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Role-Based Portals
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Dedicated access for Guidance Teachers, DEBS, PEO, and System Admin.
              </p>
            </div>
          </div>

          <div className="md:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Branded Exports &amp; Google Drive
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Export filtered PDF or CSV reports and back up directly to Google Drive.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 bg-white border border-slate-200 rounded-2xl p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-display font-bold text-slate-900">
              Portal Roles
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              School submissions flow directly to District (DEBS) and Provincial (PEO) offices.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onOpenTeacherRegister}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Register as Guidance Teacher
              </button>
              <button
                type="button"
                onClick={() => onOpenSignIn('debs')}
                className="px-4 py-2 text-xs font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-lg transition-colors whitespace-nowrap"
              >
                Official Portal Sign In
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-slate-200">
            {[
              {
                role: 'Guidance Teacher',
                desc: 'Upload CSV marks, inspect school charts, submit results, and export reports.',
              },
              {
                role: 'District Education Office (DEBS)',
                desc: 'District summaries, school rankings, and comparison charts.',
              },
              {
                role: 'Provincial Education Office (PEO)',
                desc: 'Provincial summaries and district comparison rankings.',
              },
              {
                role: 'System Admin',
                desc: 'Provision DEBS & PEO accounts, manage users, and configure branding.',
              },
            ].map((item) => (
              <div key={item.role} className="py-3 first:pt-0 last:pb-0">
                <h3 className="text-sm font-display font-bold text-slate-900">{item.role}</h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="scroll-mt-24 bg-[#143284] text-white rounded-2xl p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-bold">
            Support &amp; Provisioning
          </h2>
          <p className="text-sm text-blue-100 mt-1">
            Grade 7 &amp; Grade 12 Academic Analytics Platform
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-5 text-xs sm:text-sm text-blue-100">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-cyan-300" />
              <span>support@edulincore.com</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-cyan-300" />
              <span>Mansa, Luapula Province, Zambia</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenSignIn('teacher')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white text-[#143284] hover:bg-blue-50 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Portal Login</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}
