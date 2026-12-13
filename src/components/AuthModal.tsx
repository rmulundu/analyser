import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PROVINCE_NAMES, ZAMBIA_PROVINCES } from '../data/zambiaGeo';
import { authApi, type AuthSessionState } from '../services/api';
import { OfficialInvite, UserProfile, UserRole } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialRole?: UserRole;
  pendingGoogleEmail: string | null;
  pendingInvite: OfficialInvite | null;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
  onSessionState: (state: AuthSessionState) => void;
  onSwitchUserSession: () => Promise<void>;
}

export function AuthModal({
  isOpen,
  initialRole = 'teacher',
  pendingGoogleEmail,
  pendingInvite,
  onClose,
  onAuthenticated,
  onSessionState,
  onSwitchUserSession,
}: AuthModalProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [schoolName, setSchoolName] = useState('');
  const [schoolCenterCode, setSchoolCenterCode] = useState('');
  const [tProvince, setTProvince] = useState('Luapula');
  const [tDistrict, setTDistrict] = useState('Mansa');
  const [tUsername, setTUsername] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tFullName, setTFullName] = useState('');

  const [actUsername, setActUsername] = useState('');
  const [actFullName, setActFullName] = useState('');
  const [actPhone, setActPhone] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRole(initialRole);
      setError('');
    }
  }, [isOpen, initialRole]);

  useEffect(() => {
    if (pendingInvite) {
      setActUsername(pendingInvite.username || '');
      setActFullName(pendingInvite.fullName || '');
    }
  }, [pendingInvite]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const state = await authApi.signInWithGoogle(role);
      onSessionState(state);
      if (state.profile) {
        onAuthenticated(state.profile);
        onClose();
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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden my-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-lg font-display font-bold text-slate-900">
            Edulincore Portal Access
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="modal-role-select" className="block text-xs font-medium text-slate-700 mb-1.5">
              Portal Role
            </label>
            <select
              id="modal-role-select"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as UserRole);
                setError('');
              }}
              className="w-full px-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              <option value="teacher">Guidance Teacher</option>
              <option value="debs">DEBS (District Education Office)</option>
              <option value="peo">PEO (Provincial Education Office)</option>
              <option value="admin">System Admin</option>
            </select>
          </div>

          {!pendingGoogleEmail ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                {role === 'teacher'
                  ? 'Sign in with Google to open or register your school Guidance portal.'
                  : role === 'admin'
                    ? 'Sign in with the authorized System Administrator Google account.'
                    : `Sign in with your System Admin-authorized ${role.toUpperCase()} Google email.`}
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 bg-[#16388A] hover:bg-[#0F2766] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Connecting...' : 'Continue with Google'}
              </button>
            </div>
          ) : role === 'teacher' ? (
            <form onSubmit={handleTeacherRegister} className="space-y-3.5">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
                <span>Google connected ({pendingGoogleEmail}). Complete school setup:</span>
                <button
                  type="button"
                  onClick={onSwitchUserSession}
                  className="font-semibold underline shrink-0 cursor-pointer"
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
                {loading ? 'Creating Account...' : 'Complete Teacher Registration'}
              </button>
            </form>
          ) : (role === 'debs' || role === 'peo') && pendingInvite && pendingInvite.role === role ? (
            <form onSubmit={handleActivateOfficial} className="space-y-3.5">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <span>
                  {pendingInvite.role.toUpperCase()} invitation verified for{' '}
                  {pendingInvite.role === 'debs'
                    ? `${pendingInvite.district}, ${pendingInvite.province}`
                    : `${pendingInvite.province} Province`}.
                </span>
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
                {loading ? 'Activating...' : `Activate ${role.toUpperCase()} Account`}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                No {role.toUpperCase()} authorization found for <strong>{pendingGoogleEmail}</strong>.
              </div>
              <button
                type="button"
                onClick={onSwitchUserSession}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Sign Out &amp; Switch Account
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
