import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  GraduationCap,
  Building2,
  Landmark,
  ShieldCheck,
  AlertCircle,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { PROVINCE_NAMES, ZAMBIA_PROVINCES } from '../data/zambiaGeo';
import { authApi, type AuthSessionState } from '../services/api';
import { OfficialInvite, UserProfile, UserRole } from '../types';

interface PortalGateProps {
  portalRole: UserRole;
  currentUser: UserProfile | null;
  pendingGoogleEmail: string | null;
  pendingInvite: OfficialInvite | null;
  onAuthenticated: (user: UserProfile) => void;
  onSessionState: (state: AuthSessionState) => void;
  onSwitchUserSession: () => Promise<void>;
}

const PORTAL_META: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    accentBg: string;
    buttonBg: string;
  }
> = {
  teacher: {
    title: 'Guidance Teacher Portal',
    subtitle: 'Upload school CSVs, generate charts, and submit marks.',
    accentBg: 'bg-emerald-700',
    buttonBg: 'bg-[#15803D] hover:bg-[#166534]',
  },
  debs: {
    title: 'DEBS Portal',
    subtitle: 'District summaries, school rankings, and comparison charts.',
    accentBg: 'bg-[#16388A]',
    buttonBg: 'bg-[#16388A] hover:bg-[#0F2766]',
  },
  peo: {
    title: 'PEO Portal',
    subtitle: 'Provincial summaries and district comparison ranks.',
    accentBg: 'bg-[#143284]',
    buttonBg: 'bg-[#143284] hover:bg-[#0F2766]',
  },
  admin: {
    title: 'System Admin Portal',
    subtitle: 'Manage officials, national results, and branding.',
    accentBg: 'bg-slate-900',
    buttonBg: 'bg-slate-900 hover:bg-slate-800',
  },
};

export function PortalGate({
  portalRole,
  currentUser,
  pendingGoogleEmail,
  pendingInvite,
  onAuthenticated,
  onSessionState,
  onSwitchUserSession,
}: PortalGateProps) {
  const meta = PORTAL_META[portalRole];
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [schoolName, setSchoolName] = useState('');
  const [schoolCenterCode, setSchoolCenterCode] = useState('');
  const [tProvince, setTProvince] = useState('Luapula');
  const [tDistrict, setTDistrict] = useState('Mansa');
  const [tUsername, setTUsername] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tFullName, setTFullName] = useState('');

  const [actUsername, setActUsername] = useState(pendingInvite?.username || '');
  const [actFullName, setActFullName] = useState(pendingInvite?.fullName || '');
  const [actPhone, setActPhone] = useState('');

  useEffect(() => {
    setError('');
  }, [portalRole]);

  useEffect(() => {
    if (pendingInvite) {
      setActUsername(pendingInvite.username || '');
      setActFullName(pendingInvite.fullName || '');
    }
  }, [pendingInvite]);

  const Icon =
    portalRole === 'teacher'
      ? GraduationCap
      : portalRole === 'debs'
        ? Building2
        : portalRole === 'peo'
          ? Landmark
          : ShieldCheck;

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const state = await authApi.signInWithGoogle(portalRole);
      onSessionState(state);
      if (state.profile) {
        onAuthenticated(state.profile);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleTeacherRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const profile = await authApi.registerTeacherProfile({
        schoolName,
        schoolCenterCode,
        province: tProvince,
        district: tDistrict,
        username: tUsername,
        phoneNumber: tPhone,
        fullName: tFullName || tUsername,
      });
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'School registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleActivateOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingInvite) return;
    setError('');
    setLoading(true);
    try {
      const profile = await authApi.activateOfficialProfile({
        invite: pendingInvite,
        username: actUsername,
        fullName: actFullName,
        phoneNumber: actPhone,
      });
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account activation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs"
    >
      <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-start gap-3.5">
        <div className={`p-2.5 rounded-xl text-white shrink-0 ${meta.accentBg}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-display font-bold text-slate-900">{meta.title}</h1>
          <p className="text-xs text-slate-600 mt-0.5">{meta.subtitle}</p>
        </div>
      </div>

      <div className="p-6 space-y-4">
        {currentUser && currentUser.role !== portalRole && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              Signed in as <strong>{currentUser.username}</strong> ({currentUser.role.toUpperCase()}).
            </span>
            <button
              type="button"
              onClick={onSwitchUserSession}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-800 hover:bg-amber-900 text-white font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out &amp; Switch</span>
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {!pendingGoogleEmail && (!currentUser || currentUser.role !== portalRole) && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              {portalRole === 'teacher'
                ? 'Sign in with your Google account to access or register your school.'
                : portalRole === 'admin'
                  ? 'Sign in with the authorized System Administrator Google account.'
                  : `Sign in with the Google account authorized by System Admin for your ${portalRole.toUpperCase()} office.`}
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className={`w-full py-2.5 px-4 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer ${meta.buttonBg}`}
            >
              {loading ? 'Connecting...' : 'Continue with Google'}
            </button>
          </div>
        )}

        {pendingGoogleEmail && !currentUser && portalRole === 'teacher' && (
          <form onSubmit={handleTeacherRegister} className="space-y-3.5">
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span>Google connected ({pendingGoogleEmail}). Complete school setup:</span>
              <button
                type="button"
                onClick={onSwitchUserSession}
                className="text-emerald-800 font-semibold hover:underline shrink-0 cursor-pointer"
              >
                Switch
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">School Name</label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. Mansa Central Primary"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">School Center Code</label>
                <input
                  type="text"
                  required
                  value={schoolCenterCode}
                  onChange={(e) => setSchoolCenterCode(e.target.value)}
                  placeholder="e.g. 20411"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Province</label>
                <select
                  value={tProvince}
                  onChange={(e) => {
                    const p = e.target.value;
                    setTProvince(p);
                    setTDistrict(ZAMBIA_PROVINCES[p]?.[0] || '');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {PROVINCE_NAMES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
                <select
                  required
                  value={tDistrict}
                  onChange={(e) => setTDistrict(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {(ZAMBIA_PROVINCES[tProvince] || []).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={tUsername}
                  onChange={(e) => setTUsername(e.target.value)}
                  placeholder="e.g. mansa_guidance"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={tPhone}
                  onChange={(e) => setTPhone(e.target.value)}
                  placeholder="e.g. 0977000000"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={tFullName}
                onChange={(e) => setTFullName(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Saving School Profile...' : 'Complete Teacher Registration'}
            </button>
          </form>
        )}

        {pendingGoogleEmail && !currentUser && (portalRole === 'debs' || portalRole === 'peo') && (
          pendingInvite && pendingInvite.role === portalRole ? (
            <form onSubmit={handleActivateOfficial} className="space-y-3.5">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <div>
                  <p className="font-semibold">
                    {pendingInvite.role.toUpperCase()} Authorization Found
                  </p>
                  <p className="mt-0.5">
                    {pendingInvite.role === 'debs'
                      ? `${pendingInvite.district} District, ${pendingInvite.province} Province`
                      : `${pendingInvite.province} Province`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={actUsername}
                    onChange={(e) => setActUsername(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={actFullName}
                    onChange={(e) => setActFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={actPhone}
                  onChange={(e) => setActPhone(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#16388A] hover:bg-[#0F2766] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Activating...' : `Activate ${portalRole.toUpperCase()} Account`}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                No pending {portalRole.toUpperCase()} authorization was found for{' '}
                <strong>{pendingGoogleEmail}</strong>. Ask your System Administrator to pre-authorize this email first.
              </div>
              <button
                type="button"
                onClick={onSwitchUserSession}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Sign Out &amp; Use Another Google Account
              </button>
            </div>
          )
        )}

        {pendingGoogleEmail && !currentUser && portalRole === 'admin' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              The signed-in Google account ({pendingGoogleEmail}) is not authorized for System Admin access.
            </div>
            <button
              type="button"
              onClick={onSwitchUserSession}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Sign Out &amp; Switch Account
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
