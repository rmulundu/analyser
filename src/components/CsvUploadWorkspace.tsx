import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  UploadCloud,
  FileSpreadsheet,
  Search,
  Send,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Award,
  SlidersHorizontal,
  Download,
  CheckSquare,
} from 'lucide-react';
import {
  AnalysisResult,
  BrandingConfig,
  ExamLevel,
  ExportFilters,
  UserProfile,
} from '../types';
import { applyAnalysisFilters, parseAndAnalyzeCsv } from '../utils/csvAnalyzer';
import {
  CSV_TEMPLATE_GUIDES,
  G7_CERTIFICATION_GUIDE,
  PROVINCE_NAMES,
  SAMPLE_G12_CSV,
  SAMPLE_G7_CSV,
  ZAMBIA_PROVINCES,
  buildG12TemplateCsv,
  buildG7TemplateCsv,
} from '../data/zambiaGeo';
import { triggerBlobDownload } from '../utils/exportReports';
import { ExportBrandingPanel } from './ExportBrandingPanel';
import { SchoolWiseAnalysisTable, SubjectWiseAnalysisTable } from './OfficialAnalysisTables';
import { submissionsApi } from '../services/api';

interface CsvUploadWorkspaceProps {
  user: UserProfile | null;
  analysis: AnalysisResult | null;
  rawCsvText: string;
  branding: BrandingConfig;
  onChangeBranding: (b: BrandingConfig) => void;
  onAnalysisLoaded: (analysis: AnalysisResult, rawCsv: string) => void;
  onClearAnalysis: () => void;
  onOpenAuth: (tab?: 'login' | 'register-teacher' | 'admin-setup', role?: UserProfile['role']) => void;
  onRequestDriveConnect: () => void;
  onSubmissionSuccess: () => void;
}

export function CsvUploadWorkspace({
  user,
  analysis,
  rawCsvText,
  branding,
  onChangeBranding,
  onAnalysisLoaded,
  onClearAnalysis,
  onOpenAuth,
  onRequestDriveConnect,
  onSubmissionSuccess,
}: CsvUploadWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [parseError, setParseError] = useState('');
  const [showEczGuide, setShowEczGuide] = useState(false);
  const [showExportPanel, setShowExportPanel] = useState(false);

  const [examLevel, setExamLevel] = useState<ExamLevel>('Grade 7 Primary Leaving Examination');
  const [academicYear, setAcademicYear] = useState('2026');
  const [term, setTerm] = useState('Final Examination');
  const [overrideProvince, setOverrideProvince] = useState(user?.province || 'Luapula');
  const [overrideDistrict, setOverrideDistrict] = useState(user?.district || 'Mansa');
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState('');
  const [submitErr, setSubmitErr] = useState('');
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [showTemplatePreview, setShowTemplatePreview] = useState(false);

  const [filters, setFilters] = useState<ExportFilters>({
    sex: 'ALL',
    division: 'ALL',
    subject: 'ALL',
    search: '',
    includeCandidateTable: true,
    includeCharts: true,
    includeGuidanceNotes: true,
  });

  const filteredAnalysis = useMemo(() => {
    if (!analysis) return null;
    return applyAnalysisFilters(analysis, filters);
  }, [analysis, filters]);

  useEffect(() => {
    if (analysis?.examLevel) {
      setExamLevel(analysis.examLevel);
    }
  }, [analysis?.examLevel]);

  useEffect(() => {
    if (user?.province) setOverrideProvince(user.province);
    if (user?.district) setOverrideDistrict(user.district);
  }, [user?.province, user?.district]);

  const computeValidationWarnings = (result: AnalysisResult): string[] => {
    const warnings: string[] = [];
    const unknownSexCount = result.candidates.filter((c) => c.sex === 'Unknown').length;
    if (unknownSexCount > 0) {
      warnings.push(
        `${unknownSexCount} candidate row(s) are missing a valid Sex value (use F or M). Gender comparison charts will skip those rows.`
      );
    }
    const placeholderRows = result.candidates.filter((c) =>
      /replace with learner name/i.test(c.name)
    ).length;
    if (placeholderRows > 0) {
      warnings.push(
        `${placeholderRows} sample placeholder row(s) ("REPLACE WITH LEARNER NAME") are still in your file. Remove them and re-upload your corrected CSV.`
      );
    }
    if (result.detectedFormat === 'ecz-g7') {
      let overMax = 0;
      for (const c of result.candidates) {
        for (const val of Object.values(c.subjects)) {
          if (val > 150 || val < 0) overMax++;
        }
      }
      if (overMax > 0) {
        warnings.push(
          `Found ${overMax} Grade 7 subject mark(s) outside the 0–150 range. Please double-check your corrected CSV.`
        );
      }
    }
    const missingNames = result.candidates.filter((c) => /^Candidate \d+$/i.test(c.name)).length;
    if (missingNames > 0) {
      warnings.push(
        `${missingNames} row(s) did not have a recognized Name column entry.`
      );
    }
    return warnings;
  };

  const handleDownloadTemplate = (targetLevel: ExamLevel) => {
    const teacherSchoolName = user?.role === 'teacher' ? user.schoolName : undefined;
    const teacherCenterCode = user?.role === 'teacher' ? user.schoolCenterCode : undefined;
    if (targetLevel === 'Grade 7 Primary Leaving Examination') {
      const csv = buildG7TemplateCsv(
        teacherSchoolName || 'YOUR SCHOOL NAME',
        teacherCenterCode || '20411'
      );
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      triggerBlobDownload(
        blob,
        `Edulincore_Grade7_Template_${(teacherCenterCode || 'CENTER').replace(/[^a-zA-Z0-9_-]/g, '')}.csv`
      );
    } else {
      const csv = buildG12TemplateCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      triggerBlobDownload(blob, 'Edulincore_Grade12_Certificate_Template.csv');
    }
  };

  const processCsvText = (text: string, fileName: string, levelOverride?: ExamLevel) => {
    setParseError('');
    setSubmitMsg('');
    setSubmitErr('');
    setValidationWarnings([]);
    const chosenLevel = levelOverride || examLevel;
    try {
      const result = parseAndAnalyzeCsv(text, {
        fileName,
        examLevel: chosenLevel,
        schoolName: user?.role === 'teacher' ? user.schoolName || undefined : undefined,
        schoolCenterCode: user?.role === 'teacher' ? user.schoolCenterCode || undefined : undefined,
      });
      setExamLevel(result.examLevel);
      setFilters({
        sex: 'ALL',
        division: 'ALL',
        subject: 'ALL',
        search: '',
        includeCandidateTable: true,
        includeCharts: true,
        includeGuidanceNotes: true,
      });
      setValidationWarnings(computeValidationWarnings(result));
      onAnalysisLoaded(result, text);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && !file.type.includes('csv')) {
      setParseError('Please upload a valid .csv spreadsheet file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processCsvText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleSubmitMarks = async () => {
    if (!user) {
      onOpenAuth('register-teacher');
      return;
    }
    if (!analysis) return;
    if (user.role !== 'teacher' && user.role !== 'admin') {
      setSubmitErr('Only Guidance & Counselling Teachers or System Admin can submit school marks.');
      return;
    }

    setSubmitting(true);
    setSubmitErr('');
    setSubmitMsg('');
    try {
      const province = user.role === 'teacher' ? user.province : overrideProvince;
      const district = user.role === 'teacher' ? user.district : overrideDistrict;
      await submissionsApi.create(user, {
        schoolName: user.role === 'teacher' ? user.schoolName : analysis.schoolName,
        schoolCenterCode: user.role === 'teacher' ? user.schoolCenterCode : analysis.schoolCenterCode,
        province,
        district,
        examLevel,
        academicYear,
        term,
        fileName: analysis.fileName,
        totalCandidates: analysis.totalCandidates,
        femaleCount: analysis.femaleCount,
        maleCount: analysis.maleCount,
        passRate: analysis.passRate,
        qualityPassRate: analysis.qualityPassRate,
        meanScore: analysis.meanScore,
        summary: {
          entered: analysis.entered,
          sat: analysis.sat,
          absent: analysis.absent,
          pass1to3: analysis.pass1to3,
          subjectStats: analysis.subjectStats,
          divisions: analysis.divisions,
          atRiskCount: analysis.atRiskCandidates.length,
          rawCsvPreview:
            rawCsvText.length > 140000
              ? rawCsvText.slice(0, Math.max(0, rawCsvText.lastIndexOf('\n', 140000)) || 140000)
              : rawCsvText,
        },
      });
      setSubmitMsg(`Marks submitted to ${district} DEBS & ${province} PEO.`);
      onSubmissionSuccess();
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Failed to submit marks.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!analysis || !filteredAnalysis) {
    const activeGuide = CSV_TEMPLATE_GUIDES[examLevel];

    return (
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
                School Results CSV Upload
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Download the template, enter learner marks, and upload your saved .csv file.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
              {(
                [
                  'Grade 7 Primary Leaving Examination',
                  'Grade 12 Certificate',
                ] as ExamLevel[]
              ).map((levelOpt) => (
                <button
                  key={levelOpt}
                  type="button"
                  onClick={() => setExamLevel(levelOpt)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    examLevel === levelOpt
                      ? 'bg-white text-[#143284] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {levelOpt === 'Grade 7 Primary Leaving Examination'
                    ? 'Grade 7 Primary'
                    : 'Grade 12 Certificate'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F0F6FF] border border-[#BFDBFE] flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#143284]">1. Download Template</p>
                <p className="text-xs text-slate-700 mt-1">
                  <strong>{examLevel}</strong>
                  {user?.role === 'teacher' && user?.schoolCenterCode ? ` (${user.schoolCenterCode})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadTemplate(examLevel)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#16388A] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV Template</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">2. Fill Marks</p>
                <p className="text-xs text-slate-600 mt-1">
                  Fill marks in Excel or Sheets and save as <strong>.csv</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatePreview((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-[#16388A]" />
                <span>{showTemplatePreview ? 'Hide Format Guide' : 'Show Format Guide'}</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-900">3. Upload Saved .csv</p>
                <p className="text-xs text-emerald-800 mt-1">
                  Analyze results and submit marks to DEBS &amp; PEO.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Select Corrected CSV</span>
              </button>
            </div>
          </div>

          {showTemplatePreview && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-display font-bold text-slate-900">{activeGuide.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{activeGuide.scoreRule}</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#143284] text-white">
                    <tr>
                      {activeGuide.headers.map((h) => (
                        <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="tabular-nums bg-white">
                    <tr className="border-b border-slate-100">
                      {activeGuide.sampleRow.map((val, idx) => (
                        <td key={`${activeGuide.headers[idx]}-${idx}`} className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                          {val}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <ul className="px-4 py-3 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600 list-disc list-inside">
                {activeGuide.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`bg-white border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center transition-colors ${
            dragActive ? 'border-[#16388A] bg-[#F0F6FF]' : 'border-slate-300'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#F0F6FF] text-[#143284] flex items-center justify-center mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>

          <h3 className="text-lg sm:text-xl font-display font-bold text-slate-900">
            Drop {examLevel} CSV here
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Comma-delimited .csv file matching the template
          </p>

          {parseError && (
            <div className="mt-4 max-w-md mx-auto p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#16388A] hover:bg-[#0F2766] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Select Corrected CSV File</span>
            </button>

            <button
              type="button"
              onClick={() =>
                processCsvText(
                  SAMPLE_G7_CSV,
                  'Grade7_Primary_Leaving_Sample_20411.csv',
                  'Grade 7 Primary Leaving Examination'
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <span>Preview Sample Grade 7</span>
            </button>

            <button
              type="button"
              onClick={() =>
                processCsvText(
                  SAMPLE_G12_CSV,
                  'Grade12_Certificate_Sample.csv',
                  'Grade 12 Certificate'
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <span>Preview Sample Grade 12</span>
            </button>
          </div>

          <div className="mt-5 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => setShowEczGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[#143284] font-medium hover:underline cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showEczGuide ? 'Hide ECZ Division Grading Guide' : 'View ECZ Grade 7 Division Rules'}</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onRequestDriveConnect}
              className="inline-flex items-center gap-1.5 text-slate-700 font-medium hover:text-[#143284] hover:underline cursor-pointer"
            >
              <span>Google Drive Storage & Backups</span>
            </button>
            {user && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Signed in as <strong className="text-slate-700">{user.fullName}</strong> ({user.role.toUpperCase()})
                </span>
              </>
            )}
          </div>
        </motion.div>

        {showEczGuide && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-slate-200 rounded-xl p-6"
          >
            <h2 className="text-base font-display font-bold text-slate-900">
              {G7_CERTIFICATION_GUIDE.title}
            </h2>
            <p className="text-xs text-slate-600 mt-1">{G7_CERTIFICATION_GUIDE.note}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Single Subject Mark Ranges</h3>
                <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-[#0F4C5C] text-white">
                    <tr>
                      <th className="text-left px-3 py-2">Division</th>
                      <th className="text-right px-3 py-2">Score Range</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {G7_CERTIFICATION_GUIDE.singleSubjectRanges.map((r) => (
                      <tr key={r.division}>
                        <td className="px-3 py-2 font-medium text-slate-800">{r.division}</td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700">{r.range}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">Best 4 Subjects Certificate Classification</h3>
                <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-[#15803D] text-white">
                    <tr>
                      <th className="text-left px-3 py-2">Division</th>
                      <th className="text-right px-3 py-2">Best 4 Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {G7_CERTIFICATION_GUIDE.bestFourRanges.map((r) => (
                      <tr key={r.division}>
                        <td className="px-3 py-2 font-medium text-slate-800">{r.division}</td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700">{r.range}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  const genderChartData = filteredAnalysis.subjectStats.map((s) => ({
    subject: s.subject,
    Girls: s.femalePassRate,
    Boys: s.malePassRate,
    Overall: s.overallPassRate,
  }));

  const divisionChartData = filteredAnalysis.divisions.map((d) => ({
    division: d.division,
    Females: d.females,
    Males: d.males,
    Total: d.total,
  }));

  const divisionColors: Record<string, string> = {
    ONE: '#15803D',
    TWO: '#0F4C5C',
    THREE: '#0284C7',
    FOUR: '#D97706',
    FAIL: '#DC2626',
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{analysis.fileName}</span>
            <span aria-hidden="true">·</span>
            <span>Center {analysis.schoolCenterCode}</span>
            <span aria-hidden="true">·</span>
            <span>{analysis.examLevel}</span>
          </div>
          <h1 className="text-xl font-display font-bold text-slate-900 mt-1">
            {analysis.schoolName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Upload New CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              showExportPanel
                ? 'bg-slate-900 text-white'
                : 'bg-[#0F4C5C] hover:bg-[#0B3844] text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{showExportPanel ? 'Hide Branding & Export' : 'Brand & Export PDF / CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilters({
                sex: 'ALL',
                division: 'ALL',
                subject: 'ALL',
                search: '',
                includeCandidateTable: true,
                includeCharts: true,
                includeGuidanceNotes: true,
              });
              setValidationWarnings([]);
              onClearAnalysis();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {validationWarnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>CSV Check ({validationWarnings.length})</span>
            </div>
            <button
              type="button"
              onClick={() => handleDownloadTemplate(examLevel)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#16388A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Template</span>
            </button>
          </div>
          <ul className="text-xs text-amber-800 space-y-1 list-disc list-inside">
            {validationWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {showExportPanel && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
          <ExportBrandingPanel
            analysis={filteredAnalysis}
            branding={branding}
            filters={filters}
            onChangeBranding={onChangeBranding}
            onChangeFilters={setFilters}
            onRequestDriveConnect={onRequestDriveConnect}
            contextMeta={{
              province: user?.province,
              district: user?.district,
              hierarchyTitle: analysis.schoolName,
            }}
          />
        </motion.div>
      )}

      {(!user || user.role === 'teacher' || user.role === 'admin') && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-display font-bold text-slate-900">
                Submit Marks to DEBS &amp; PEO
              </h2>
              <p className="text-xs text-slate-600">
                {user
                  ? `${user.fullName} (${user.role.toUpperCase()}) · ${user.district || overrideDistrict}, ${user.province || overrideProvince}`
                  : 'Sign in as a Guidance Teacher to submit marks.'}
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Exam Level</label>
                <select
                  value={examLevel}
                  onChange={(e) => setExamLevel(e.target.value as ExamLevel)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Grade 7 Primary Leaving Examination">
                    Grade 7 Primary Leaving Examination
                  </option>
                  <option value="Grade 12 Certificate">Grade 12 Certificate</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Term / Sitting</label>
                <select
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Final Examination">Final Examination</option>
                  <option value="Mock Examination">Mock Examination</option>
                  <option value="Term 1">Term 1</option>
                  <option value="Term 2">Term 2</option>
                  <option value="Term 3">Term 3</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-20 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>

              {user?.role === 'admin' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Province</label>
                    <select
                      value={overrideProvince}
                      onChange={(e) => {
                        const p = e.target.value;
                        setOverrideProvince(p);
                        setOverrideDistrict(ZAMBIA_PROVINCES[p]?.[0] || '');
                      }}
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      {PROVINCE_NAMES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">District</label>
                    <select
                      value={overrideDistrict}
                      onChange={(e) => setOverrideDistrict(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      {(ZAMBIA_PROVINCES[overrideProvince] || []).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitMarks}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting...' : user ? 'Submit Marks' : 'Sign In to Submit'}</span>
              </button>
            </div>
          </div>

          {submitMsg && (
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitMsg}</span>
            </div>
          )}
          {submitErr && (
            <div className="mt-3 flex items-center gap-2 text-xs text-red-700 font-medium">
              <AlertTriangle className="w-4 h-4" />
              <span>{submitErr}</span>
            </div>
          )}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'F', 'M'] as const).map((sexOpt) => (
              <button
                key={sexOpt}
                type="button"
                onClick={() => setFilters({ ...filters, sex: sexOpt })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filters.sex === sexOpt
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sexOpt === 'ALL' ? 'All Genders' : sexOpt === 'F' ? 'Girls (F)' : 'Boys (M)'}
              </button>
            ))}
          </div>

          <select
            value={filters.division}
            onChange={(e) => setFilters({ ...filters, division: e.target.value as ExportFilters['division'] })}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Divisions</option>
            <option value="ONE">Division 1</option>
            <option value="TWO">Division 2</option>
            <option value="THREE">Division 3</option>
            <option value="FOUR">Division 4</option>
            <option value="FAIL">Fail / Unclassified</option>
          </select>

          <select
            value={filters.subject}
            onChange={(e) => setFilters({ ...filters, subject: e.target.value })}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All Subjects ({analysis.subjectNames.length})</option>
            {analysis.subjectNames.map((sub) => (
              <option key={sub} value={sub}>{sub}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Search candidate or exam no..."
            className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Entered / Sat / Absent</p>
          <p className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
            {filteredAnalysis.entered.t} <span className="text-sm font-normal text-slate-500">/ {filteredAnalysis.sat.t} Sat</span>
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {filteredAnalysis.femaleCount} Girls · {filteredAnalysis.maleCount} Boys · {filteredAnalysis.absent.t} Absent
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pass % (Div 1–3)</p>
          <p className="text-2xl font-display font-bold text-[#15803D] tabular-nums mt-1">
            {filteredAnalysis.pass1to3.t.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Males {filteredAnalysis.pass1to3.m.toFixed(1)}% · Females {filteredAnalysis.pass1to3.f.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Overall Pass (Div 1–4)</p>
          <p className="text-2xl font-display font-bold text-[#0F4C5C] tabular-nums mt-1">
            {filteredAnalysis.passRate.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Quality Pass (Div 1–2): {filteredAnalysis.qualityPassRate.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Mean Subject Score</p>
          <p className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
            {filteredAnalysis.meanScore.toFixed(1)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Highest Total: {filteredAnalysis.highestScore}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-display font-bold text-slate-900">
              Subject Pass Rate by Gender (%)
            </h3>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={genderChartData} margin={{ top: 10, right: 12, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="subject"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={50}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Girls" fill="#0F4C5C" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Boys" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-display font-bold text-slate-900">
              Division Distribution
            </h3>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={divisionChartData} margin={{ top: 10, right: 12, left: -12, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="division" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Total" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {divisionChartData.map((entry) => (
                    <Cell key={entry.division} fill={divisionColors[entry.division] || '#0F4C5C'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <SubjectWiseAnalysisTable
        subjectStats={filteredAnalysis.subjectStats}
        examLevel={filteredAnalysis.examLevel}
        year={academicYear}
        subtitle={filteredAnalysis.schoolName}
      />

      <SchoolWiseAnalysisTable
        rows={filteredAnalysis.schoolBreakdown}
        examLevel={filteredAnalysis.examLevel}
        year={academicYear}
        subtitle={user?.role === 'teacher' ? user.district : undefined}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <Award className="w-4 h-4 text-[#15803D]" />
            <h3 className="text-sm font-display font-bold text-slate-900">Top Ranked Candidates</h3>
          </div>
          <div className="divide-y divide-slate-200 text-xs">
            {filteredAnalysis.topPerformers.slice(0, 6).map((c, idx) => (
              <div key={c.id} className="px-5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">
                    <span className="font-mono text-slate-400 mr-2">#{idx + 1}</span>
                    {c.name}
                  </p>
                  <p className="text-slate-500 font-mono">
                    {c.examNumber} · {c.sex}
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <p className="font-mono font-bold text-slate-900">{c.grandTotal}</p>
                  <p className="text-emerald-700 font-medium">Div {c.division}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-display font-bold text-slate-900">
              Guidance & Counselling Follow-Up (Div 4 / Fail)
            </h3>
          </div>
          {filteredAnalysis.atRiskCandidates.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">
              No candidates currently fall into Division 4 or Fail under the active filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 text-xs">
              {filteredAnalysis.atRiskCandidates.slice(0, 6).map((c) => (
                <div key={c.id} className="px-5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{c.name}</p>
                    <p className="text-slate-500 font-mono">
                      {c.examNumber} · {c.sex}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-mono font-bold text-slate-900">{c.grandTotal}</p>
                    <p className={c.division === 'FAIL' ? 'text-red-600 font-semibold' : 'text-amber-700 font-medium'}>
                      {c.division === 'FAIL' ? 'FAIL' : `Div ${c.division}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-slate-900">
            Candidate Marks Ledger ({filteredAnalysis.candidates.length} showing)
          </h3>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 sticky top-0">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Exam No.</th>
                <th className="px-4 py-2.5 font-semibold">Candidate Name</th>
                <th className="px-3 py-2.5 font-semibold">Sex</th>
                {filteredAnalysis.subjectNames.slice(0, 8).map((sub) => (
                  <th key={sub} className="px-3 py-2.5 text-right font-semibold">{sub}</th>
                ))}
                <th className="px-3 py-2.5 text-right font-semibold">Best 4</th>
                <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                <th className="px-4 py-2.5 text-right font-semibold">Division</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 tabular-nums">
              {filteredAnalysis.candidates.slice(0, 150).map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono text-slate-600">{c.examNumber}</td>
                  <td className="px-4 py-2 font-medium text-slate-900 whitespace-nowrap">{c.name}</td>
                  <td className="px-3 py-2 text-slate-700">{c.sex}</td>
                  {filteredAnalysis.subjectNames.slice(0, 8).map((sub) => (
                    <td key={sub} className="px-3 py-2 text-right font-mono text-slate-700">
                      {c.subjects[sub] ?? '-'}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right font-mono font-medium text-slate-800">{c.bestFourTotal}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">{c.grandTotal}</td>
                  <td
                    className={`px-4 py-2 text-right font-mono font-semibold ${
                      c.division === 'ONE'
                        ? 'text-emerald-700'
                        : c.division === 'FAIL'
                          ? 'text-red-600'
                          : 'text-slate-800'
                    }`}
                  >
                    {c.division}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
