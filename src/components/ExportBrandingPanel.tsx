import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, CloudUpload, Image as ImageIcon, Check } from 'lucide-react';
import { AnalysisResult, BrandingConfig, ExportFilters } from '../types';
import {
  buildBrandedPdfBlob,
  buildFilteredCsvBlob,
  triggerBlobDownload,
} from '../utils/exportReports';
import { getDriveAccessToken, uploadFileToDrive } from '../services/googleDrive';
import { EdulincoreLogo } from './EdulincoreEmblem';

interface ExportBrandingPanelProps {
  analysis: AnalysisResult;
  branding: BrandingConfig;
  filters: ExportFilters;
  onChangeBranding: (next: BrandingConfig) => void;
  onChangeFilters: (next: ExportFilters) => void;
  onRequestDriveConnect: () => void;
  contextMeta?: { province?: string; district?: string; hierarchyTitle?: string };
}

export function ExportBrandingPanel({
  analysis,
  branding,
  filters,
  onChangeBranding,
  onChangeFilters,
  onRequestDriveConnect,
  contextMeta,
}: ExportBrandingPanelProps) {
  const [busyMsg, setBusyMsg] = useState('');
  const [toast, setToast] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      notify('Please upload a PNG or JPEG logo image.');
      return;
    }
    if (file.size > 350 * 1024) {
      notify('Logo image must be under 350 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeBranding({ ...branding, logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPdf = () => {
    const { blob, fileName } = buildBrandedPdfBlob(analysis, branding, filters, contextMeta);
    triggerBlobDownload(blob, fileName);
    notify(`Downloaded ${fileName}`);
  };

  const handleDownloadCsv = () => {
    const { blob, fileName } = buildFilteredCsvBlob(analysis, branding, filters);
    triggerBlobDownload(blob, fileName);
    notify(`Downloaded ${fileName}`);
  };

  const handleSaveToDrive = async (type: 'pdf' | 'csv') => {
    const token = getDriveAccessToken();
    if (!token) {
      onRequestDriveConnect();
      return;
    }
    setBusyMsg(type === 'pdf' ? 'Saving PDF to Google Drive...' : 'Saving CSV to Google Drive...');
    try {
      if (type === 'pdf') {
        const { blob, fileName } = buildBrandedPdfBlob(analysis, branding, filters, contextMeta);
        await uploadFileToDrive(token, fileName, blob, 'application/pdf');
        notify(`Saved ${fileName} to Google Drive`);
      } else {
        const { blob, fileName } = buildFilteredCsvBlob(analysis, branding, filters);
        await uploadFileToDrive(token, fileName, blob, 'text/csv');
        notify(`Saved ${fileName} to Google Drive`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Drive upload failed.');
    } finally {
      setBusyMsg('');
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-base font-display font-bold text-slate-900">
            Custom Branding & Report Export Studio
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Customize PDF/CSV branding and filters.
          </p>
        </div>
        {toast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Check className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-4">
            <EdulincoreLogo size={48} customLogoUrl={branding.logoDataUrl} />
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Custom School / Office Crest (Optional)
              </label>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer transition-colors">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Upload Logo</span>
                  <input type="file" accept="image/png,image/jpeg" onChange={handleLogoUpload} className="hidden" />
                </label>
                {branding.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeBranding({ ...branding, logoDataUrl: '' })}
                    className="text-xs text-slate-500 hover:text-red-600"
                  >
                    Reset Default Crest
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Report Title / Organization
              </label>
              <input
                type="text"
                value={branding.organizationName}
                onChange={(e) => onChangeBranding({ ...branding, organizationName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sub-Header / Office Descriptor
              </label>
              <input
                type="text"
                value={branding.subHeader}
                onChange={(e) => onChangeBranding({ ...branding, subHeader: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Primary Color</label>
              <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <input
                  type="color"
                  value={branding.primaryColor}
                  onChange={(e) => onChangeBranding({ ...branding, primaryColor: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-xs font-mono text-slate-700">{branding.primaryColor}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Accent Color</label>
              <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <input
                  type="color"
                  value={branding.accentColor}
                  onChange={(e) => onChangeBranding({ ...branding, accentColor: e.target.value })}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-xs font-mono text-slate-700">{branding.accentColor}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Footer Signature</label>
              <input
                type="text"
                value={branding.footerText}
                onChange={(e) => onChangeBranding({ ...branding, footerText: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">Included Report Sections</p>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.includeCharts}
                onChange={(e) => onChangeFilters({ ...filters, includeCharts: e.target.checked })}
                className="rounded border-slate-300 text-[#0F4C5C] focus:ring-[#0F4C5C]"
              />
              <span>Gender Comparison Bar Chart (Girls vs Boys)</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.includeGuidanceNotes}
                onChange={(e) => onChangeFilters({ ...filters, includeGuidanceNotes: e.target.checked })}
                className="rounded border-slate-300 text-[#0F4C5C] focus:ring-[#0F4C5C]"
              />
              <span>Guidance & Counselling Intervention Summary</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.includeCandidateTable}
                onChange={(e) => onChangeFilters({ ...filters, includeCandidateTable: e.target.checked })}
                className="rounded border-slate-300 text-[#0F4C5C] focus:ring-[#0F4C5C]"
              />
              <span>Filtered Candidate Register ({analysis.candidates.length} learners)</span>
            </label>
          </div>

          <div className="space-y-2 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#0F4C5C] hover:bg-[#0B3844] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(busyMsg)}
                onClick={() => handleSaveToDrive('pdf')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <CloudUpload className="w-3.5 h-3.5 text-[#0F4C5C]" />
                <span>PDF to Drive</span>
              </button>
              <button
                type="button"
                disabled={Boolean(busyMsg)}
                onClick={() => handleSaveToDrive('csv')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>CSV to Drive</span>
              </button>
            </div>
            {busyMsg && <p className="text-xs text-slate-500">{busyMsg}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
