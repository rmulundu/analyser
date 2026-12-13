import React, { useEffect, useState } from 'react';
import { UserPlus, Shield, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { PROVINCE_NAMES, ZAMBIA_PROVINCES } from '../data/zambiaGeo';
import { adminApi, brandingApi } from '../services/api';
import { BrandingConfig, OfficialInvite, UserProfile } from '../types';

interface AdminControllerPanelProps {
  currentUser: UserProfile;
  branding: BrandingConfig;
  onUpdateBranding: (b: BrandingConfig) => void;
}

export function AdminControllerPanel({
  currentUser,
  branding,
  onUpdateBranding,
}: AdminControllerPanelProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<OfficialInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [role, setRole] = useState<'peo' | 'debs'>('debs');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [province, setProvince] = useState('Luapula');
  const [district, setDistrict] = useState('Mansa');
  const [submitting, setSubmitting] = useState(false);

  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [deleteInviteId, setDeleteInviteId] = useState<string | null>(null);

  const loadDirectory = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listDirectory();
      setUsers(res.users);
      setInvites(res.invites);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleCreateOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminApi.createOfficialInvite({
        role,
        username,
        fullName: fullName || username,
        email,
        province,
        district: role === 'peo' ? '' : district,
      });
      setFullName('');
      setEmail('');
      setUsername('');
      flashNotice(`Pre-authorized ${role.toUpperCase()} official (${email}) successfully.`);
      loadDirectory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to pre-authorize official.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (u: UserProfile) => {
    const nextStatus = u.status === 'active' ? 'disabled' : 'active';
    try {
      await adminApi.updateUser(u.id, { status: nextStatus });
      flashNotice(`Updated ${u.username} status to ${nextStatus}.`);
      loadDirectory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await adminApi.deleteUser(id);
      setDeleteUserId(null);
      flashNotice('Account removed.');
      loadDirectory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove account.');
    }
  };

  const handleDeleteInvite = async (id: string) => {
    try {
      await adminApi.deleteInvite(id);
      setDeleteInviteId(null);
      flashNotice('Authorization removed.');
      loadDirectory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove authorization.');
    }
  };

  const handleSaveDefaultBranding = async () => {
    try {
      const saved = await brandingApi.update(branding);
      onUpdateBranding(saved);
      flashNotice('Default Edulincore branding saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-slate-900 text-white shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">System Controller · Signed in as {currentUser.username}</p>
            <h1 className="text-xl font-display font-bold text-slate-900">
              System Admin Control Center
            </h1>
          </div>
        </div>
        {notice && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-4 h-4 text-[#0F4C5C]" />
          <h2 className="text-base font-display font-bold text-slate-900">
            Pre-Authorize PEO &amp; DEBS Officials
          </h2>
        </div>

        <form onSubmit={handleCreateOfficial} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Official Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'peo' | 'debs')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="debs">DEBS (District Education Office)</option>
                <option value="peo">PEO (Provincial Education Office)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Chanda Mwansa"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Default Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. debs_mansa"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Official Google Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="official@gmail.com"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Province</label>
              <select
                value={province}
                onChange={(e) => {
                  const p = e.target.value;
                  setProvince(p);
                  setDistrict(ZAMBIA_PROVINCES[p]?.[0] || '');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {PROVINCE_NAMES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            {role !== 'peo' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {(ZAMBIA_PROVINCES[province] || []).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 bg-[#0F4C5C] hover:bg-[#0B3844] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Authorizing...' : `Authorize ${role.toUpperCase()} Official`}
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-display font-bold text-slate-900">
            Default Organization Branding
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Save {branding.organizationName} as default.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveDefaultBranding}
          className="px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          Save Default Branding
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-display font-bold text-slate-900">
            Official Pre-Authorizations ({invites.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading authorizations...</div>
        ) : invites.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No official pre-authorizations created yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">Official</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 font-semibold">Jurisdiction</th>
                  <th className="px-3 py-3 font-semibold">Email</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invites.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{inv.fullName}</p>
                      <p className="text-slate-500 font-mono">@{inv.username}</p>
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-[#0F4C5C] uppercase">
                      {inv.role}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {inv.role === 'debs' ? `${inv.district}, ${inv.province}` : `${inv.province} Province`}
                    </td>
                    <td className="px-3 py-3 text-slate-600 font-mono">{inv.email}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`font-medium ${
                          inv.status === 'claimed'
                            ? 'text-emerald-700'
                            : inv.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-red-600'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {deleteInviteId === inv.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteInvite(inv.id)}
                          className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded-md cursor-pointer"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteInviteId(inv.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                          title="Delete Authorization"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-slate-900">
            Active User Accounts ({users.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading user directory...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 font-semibold">Jurisdiction / School</th>
                  <th className="px-3 py-3 font-semibold">Contact</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.fullName}</p>
                      <p className="text-slate-500 font-mono">@{u.username}</p>
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-[#0F4C5C] uppercase">
                      {u.role}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {u.role === 'teacher'
                        ? `${u.schoolName} (${u.schoolCenterCode}) · ${u.district}, ${u.province}`
                        : u.role === 'debs'
                          ? `${u.district}, ${u.province}`
                          : u.role === 'peo'
                            ? `${u.province} Province`
                            : 'System Controller'}
                    </td>
                    <td className="px-3 py-3 text-slate-600 font-mono">
                      {u.role === 'admin' ? 'Protected Admin' : u.phoneNumber || u.email || '-'}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`font-medium ${
                          u.status === 'active'
                            ? 'text-emerald-700'
                            : u.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-red-600'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.id !== currentUser.id && u.role !== 'admin' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md cursor-pointer"
                          >
                            {u.status === 'active' ? 'Disable' : 'Activate'}
                          </button>

                          {deleteUserId === u.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.id)}
                              className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded-md cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteUserId(u.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                              title="Delete Account"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
