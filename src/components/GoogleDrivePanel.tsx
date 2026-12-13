import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  CloudUpload,
  RefreshCw,
  Trash2,
  FolderOpen,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  LogOut,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  connectGoogleDrive,
  deleteDriveFile,
  disconnectGoogleDrive,
  downloadDriveFileText,
  getDriveAccessToken,
  initDriveAuth,
  listDriveFiles,
  uploadFileToDrive,
} from '../services/googleDrive';
import { AnalysisResult, DriveFileItem } from '../types';

interface GoogleDrivePanelProps {
  analysis: AnalysisResult | null;
  rawCsvText: string;
  onRestoreCsvToAnalyser: (csvText: string, fileName: string) => void;
}

export function GoogleDrivePanel({
  analysis,
  rawCsvText,
  onRestoreCsvToAnalyser,
}: GoogleDrivePanelProps) {
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(getDriveAccessToken());
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyMsg, setBusyMsg] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DriveFileItem | null>(null);

  const loadFiles = async (token: string) => {
    setLoading(true);
    setError('');
    try {
      const items = await listDriveFiles(token);
      setFiles(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Google Drive files.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const existingToken = getDriveAccessToken();
    let skipInitialAuthLoad = Boolean(existingToken);
    if (existingToken) {
      setAccessToken(existingToken);
      loadFiles(existingToken);
    }
    const unsub = initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setAccessToken(token);
        if (skipInitialAuthLoad && token === existingToken) {
          skipInitialAuthLoad = false;
          return;
        }
        skipInitialAuthLoad = false;
        loadFiles(token);
      },
      () => {
        skipInitialAuthLoad = false;
        setDriveUser(null);
        setAccessToken(null);
        setFiles([]);
      }
    );
    return unsub;
  }, []);

  const handleGoogleSignIn = async () => {
    setError('');
    setBusyMsg('Connecting Google Drive...');
    try {
      const { user, accessToken: token } = await connectGoogleDrive();
      setDriveUser(user);
      setAccessToken(token);
      await loadFiles(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleBackupCurrentAnalysis = async () => {
    if (!accessToken || !analysis) return;
    setBusyMsg('Backing up CSV & Analysis Snapshot to Google Drive...');
    setError('');
    try {
      const safeSchool = analysis.schoolName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 28) || 'School';
      const stamp = new Date().toISOString().slice(0, 10);
      if (rawCsvText) {
        await uploadFileToDrive(
          accessToken,
          `${safeSchool}_${stamp}.csv`,
          rawCsvText,
          'text/csv'
        );
      }
      await uploadFileToDrive(
        accessToken,
        `${safeSchool}_Analysis_${stamp}.json`,
        JSON.stringify(analysis, null, 2),
        'application/json'
      );
      setNotice('Backed up CSV and JSON analysis snapshot to "Edulincore Result Analyser" folder.');
      setTimeout(() => setNotice(''), 4500);
      await loadFiles(accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleOpenCsvFromDrive = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setBusyMsg(`Downloading ${file.name}...`);
    setError('');
    try {
      const text = await downloadDriveFileText(accessToken, file.id);
      if (file.name.toLowerCase().endsWith('.csv')) {
        onRestoreCsvToAnalyser(text, file.name);
      } else {
        setError('Only .csv files can be loaded directly into the Result Analyser.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open file.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!accessToken || !deleteTarget) return;
    setBusyMsg(`Deleting ${deleteTarget.name} from Google Drive...`);
    setError('');
    try {
      await deleteDriveFile(accessToken, deleteTarget.id);
      setDeleteTarget(null);
      setNotice('File removed from Google Drive.');
      setTimeout(() => setNotice(''), 3500);
      await loadFiles(accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyMsg('');
    }
  };

  if (!accessToken) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#0F4C5C]/10 text-[#0F4C5C] flex items-center justify-center mb-4">
          <HardDrive className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-bold text-slate-900">
          Google Drive Backups
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Connect Google Drive to back up and restore CSVs and PDF reports.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={Boolean(busyMsg)}
            onClick={handleGoogleSignIn}
            className="inline-flex items-center gap-3 px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg shadow-xs text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{busyMsg || 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Connected to Google Drive{driveUser?.email ? ` · ${driveUser.email}` : ''}
          </p>
          <h1 className="text-xl font-display font-bold text-slate-900 mt-0.5">
            Edulincore Result Analyser Folder
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!analysis || Boolean(busyMsg)}
            onClick={handleBackupCurrentAnalysis}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>Back Up Current Analysis</span>
          </button>
          <button
            type="button"
            onClick={() => loadFiles(accessToken)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setError('');
              setNotice('');
              await disconnectGoogleDrive();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Disconnect Drive</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {busyMsg && <p className="text-xs text-slate-600">{busyMsg}</p>}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-slate-900">
            Stored Files & Backups ({files.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading Google Drive folder...</div>
        ) : files.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Your Drive folder is empty</p>
            <p className="text-xs text-slate-500 mt-1">
              Back up an analysis or export a PDF/CSV to Drive.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {files.map((f) => (
              <div
                key={f.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{f.name}</p>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    {f.modifiedTime ? new Date(f.modifiedTime).toLocaleString() : 'Recent'}
                    {f.size ? ` · ${(Number(f.size) / 1024).toFixed(1)} KB` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {f.name.toLowerCase().endsWith('.csv') && (
                    <button
                      type="button"
                      onClick={() => handleOpenCsvFromDrive(f)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F4C5C] hover:bg-[#0B3844] text-white rounded-lg transition-colors whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Open in Analyser</span>
                    </button>
                  )}
                  {f.webViewLink && (
                    <a
                      href={f.webViewLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(f)}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                    aria-label={`Delete ${f.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-display font-bold text-slate-900">
                  Delete File?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Delete <strong>{deleteTarget.name}</strong> from Google Drive?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
