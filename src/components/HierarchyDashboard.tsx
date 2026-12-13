import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Trash2, FileText, Download, ArrowUpRight, Building2, Landmark, GraduationCap } from 'lucide-react';
import { BrandingConfig, ExamLevel, ResultSubmission, UserProfile } from '../types';
import { submissionsApi } from '../services/api';
import { PROVINCE_NAMES } from '../data/zambiaGeo';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { triggerBlobDownload } from '../utils/exportReports';
import {
  aggregateSubjectStatsFromSubmissions,
  buildSchoolWiseRowsFromSubmissions,
  SchoolWiseAnalysisTable,
  SubjectWiseAnalysisTable,
} from './OfficialAnalysisTables';
import Papa from 'papaparse';

interface HierarchyDashboardProps {
  user: UserProfile | null;
  submissions: ResultSubmission[];
  branding: BrandingConfig;
  onRefresh: () => void;
  onOpenAuth: (tab?: 'login' | 'register-teacher' | 'admin-setup', role?: UserProfile['role']) => void;
  onLoadSubmissionCsv?: (csvText: string, fileName: string, examLevel?: ExamLevel) => void;
}

export function HierarchyDashboard({
  user,
  submissions,
  branding,
  onRefresh,
  onOpenAuth,
  onLoadSubmissionCsv,
}: HierarchyDashboardProps) {
  const [selectedProvince, setSelectedProvince] = useState<string>(user?.province || 'ALL');
  const [selectedDistrict, setSelectedDistrict] = useState<string>(user?.district || 'ALL');
  const [selectedExamLevel, setSelectedExamLevel] = useState<'ALL' | ExamLevel>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const scopedSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (user?.role === 'admin' && selectedProvince !== 'ALL' && s.province !== selectedProvince) {
        return false;
      }
      if (
        (user?.role === 'admin' || user?.role === 'peo') &&
        selectedDistrict !== 'ALL' &&
        s.district !== selectedDistrict
      ) {
        return false;
      }
      if (selectedExamLevel !== 'ALL' && s.examLevel !== selectedExamLevel) {
        return false;
      }
      return true;
    });
  }, [submissions, user, selectedProvince, selectedDistrict, selectedExamLevel]);

  const districtRanks = useMemo(() => {
    const map = new Map<
      string,
      {
        district: string;
        province: string;
        schools: Set<string>;
        candidates: number;
        weightedPass: number;
        weightedQuality: number;
        weightedMean: number;
      }
    >();

    for (const s of scopedSubmissions) {
      const key = `${s.province}::${s.district}`;
      const existing = map.get(key) || {
        district: s.district,
        province: s.province,
        schools: new Set<string>(),
        candidates: 0,
        weightedPass: 0,
        weightedQuality: 0,
        weightedMean: 0,
      };
      existing.schools.add(s.schoolCenterCode || s.schoolName);
      existing.candidates += s.totalCandidates;
      existing.weightedPass += s.passRate * s.totalCandidates;
      existing.weightedQuality += s.qualityPassRate * s.totalCandidates;
      existing.weightedMean += s.meanScore * s.totalCandidates;
      map.set(key, existing);
    }

    return Array.from(map.values())
      .map((d) => ({
        district: d.district,
        province: d.province,
        schoolCount: d.schools.size,
        candidates: d.candidates,
        passRate: d.candidates > 0 ? Number((d.weightedPass / d.candidates).toFixed(2)) : 0,
        qualityPassRate: d.candidates > 0 ? Number((d.weightedQuality / d.candidates).toFixed(2)) : 0,
        meanScore: d.candidates > 0 ? Number((d.weightedMean / d.candidates).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.passRate - a.passRate || b.qualityPassRate - a.qualityPassRate);
  }, [scopedSubmissions]);

  const schoolRanks = useMemo(() => {
    const map = new Map<
      string,
      {
        schoolName: string;
        schoolCenterCode: string;
        district: string;
        province: string;
        submissionsCount: number;
        candidates: number;
        weightedPass: number;
        weightedQuality: number;
        weightedMean: number;
      }
    >();

    for (const s of scopedSubmissions) {
      const key = `${s.schoolCenterCode}::${s.schoolName}`;
      const existing = map.get(key) || {
        schoolName: s.schoolName,
        schoolCenterCode: s.schoolCenterCode,
        district: s.district,
        province: s.province,
        submissionsCount: 0,
        candidates: 0,
        weightedPass: 0,
        weightedQuality: 0,
        weightedMean: 0,
      };
      existing.submissionsCount += 1;
      existing.candidates += s.totalCandidates;
      existing.weightedPass += s.passRate * s.totalCandidates;
      existing.weightedQuality += s.qualityPassRate * s.totalCandidates;
      existing.weightedMean += s.meanScore * s.totalCandidates;
      map.set(key, existing);
    }

    return Array.from(map.values())
      .map((sc) => ({
        ...sc,
        passRate: sc.candidates > 0 ? Number((sc.weightedPass / sc.candidates).toFixed(2)) : 0,
        qualityPassRate: sc.candidates > 0 ? Number((sc.weightedQuality / sc.candidates).toFixed(2)) : 0,
        meanScore: sc.candidates > 0 ? Number((sc.weightedMean / sc.candidates).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.passRate - a.passRate || b.qualityPassRate - a.qualityPassRate);
  }, [scopedSubmissions]);

  const officialSchoolRows = useMemo(
    () => buildSchoolWiseRowsFromSubmissions(scopedSubmissions),
    [scopedSubmissions]
  );

  const officialSubjectRows = useMemo(
    () => aggregateSubjectStatsFromSubmissions(scopedSubmissions),
    [scopedSubmissions]
  );

  const aggregateTotals = useMemo(() => {
    const totalCandidates = scopedSubmissions.reduce((s, r) => s + r.totalCandidates, 0);
    const femaleCount = scopedSubmissions.reduce((s, r) => s + r.femaleCount, 0);
    const maleCount = scopedSubmissions.reduce((s, r) => s + r.maleCount, 0);
    const avgPass =
      totalCandidates > 0
        ? scopedSubmissions.reduce((s, r) => s + r.passRate * r.totalCandidates, 0) / totalCandidates
        : 0;
    const avgQuality =
      totalCandidates > 0
        ? scopedSubmissions.reduce((s, r) => s + r.qualityPassRate * r.totalCandidates, 0) /
          totalCandidates
        : 0;
    return {
      totalCandidates,
      femaleCount,
      maleCount,
      avgPass: Number(avgPass.toFixed(2)),
      avgQuality: Number(avgQuality.toFixed(2)),
      schoolCount: schoolRanks.length,
      districtCount: districtRanks.length,
    };
  }, [scopedSubmissions, schoolRanks, districtRanks]);

  if (!user) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#0F4C5C]/10 text-[#0F4C5C] flex items-center justify-center mb-4">
          <Landmark className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-display font-bold text-slate-900">
          Performance Portal
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Sign in to view rankings and submitted results.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-5 py-2.5 bg-[#0F4C5C] hover:bg-[#0B3844] text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register-teacher')}
            className="px-5 py-2.5 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Register as Guidance Teacher
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('login', 'debs')}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium rounded-lg transition-colors"
          >
            DEBS / PEO Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleExportHierarchyPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(20, 50, 132);
    doc.rect(0, 0, pageW, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(branding.organizationName || 'Edulincore Result Analyser', 12, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const scopeLabel =
      user.role === 'peo'
        ? `Provincial Education Office · ${user.province} Province`
        : user.role === 'debs'
          ? `District Education Office (DEBS) · ${user.district}, ${user.province}`
          : user.role === 'teacher'
            ? `School Performance · ${user.schoolName} (${user.schoolCenterCode})`
            : 'National Administrative Summary';
    doc.text(scopeLabel, 12, 20);

    let nextY = 34;
    if (user.role === 'peo' || user.role === 'admin') {
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('District Comparison Rankings', 12, nextY);
      autoTable(doc, {
        startY: nextY + 3,
        head: [['Rank', 'District', 'Province', 'Schools', 'Candidates', 'Pass Rate %', 'Quality Pass %']],
        body: districtRanks.map((d, i) => [
          `#${i + 1}`,
          d.district,
          d.province,
          String(d.schoolCount),
          String(d.candidates),
          `${d.passRate.toFixed(1)}%`,
          `${d.qualityPassRate.toFixed(1)}%`,
        ]),
        headStyles: { fillColor: [15, 76, 92], fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5 },
        margin: { left: 12, right: 12 },
      });
      nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 65) + 8;
    }

    const detailedHead = [
      'S/N',
      'School',
      'Ent M', 'Ent F', 'Ent T',
      'Sat M', 'Sat F', 'Sat T',
      'Abs M', 'Abs F', 'Abs T',
      'D1 M', 'D1 F', 'D1 T',
      'D2 M', 'D2 F', 'D2 T',
      'D3 M', 'D3 F', 'D3 T',
      'D4 M', 'D4 F', 'D4 T',
      'Fail M', 'Fail F', 'Fail T',
      'P1-3 M%', 'P1-3 F%', 'P1-3 T%',
    ];

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('School-Wise Results Analysis', 12, nextY);
    autoTable(doc, {
      startY: nextY + 3,
      head: [detailedHead],
      body: officialSchoolRows.map((r, i) => [
        String(i + 1),
        r.schoolName.slice(0, 20),
        String(r.entered.m), String(r.entered.f), String(r.entered.t),
        String(r.sat.m), String(r.sat.f), String(r.sat.t),
        String(r.absent.m), String(r.absent.f), String(r.absent.t),
        String(r.div1.m), String(r.div1.f), String(r.div1.t),
        String(r.div2.m), String(r.div2.f), String(r.div2.t),
        String(r.div3.m), String(r.div3.f), String(r.div3.t),
        String(r.div4.m), String(r.div4.f), String(r.div4.t),
        String(r.fail.m), String(r.fail.f), String(r.fail.t),
        `${r.pass1to3.m.toFixed(1)}%`, `${r.pass1to3.f.toFixed(1)}%`, `${r.pass1to3.t.toFixed(1)}%`,
      ]),
      headStyles: { fillColor: [20, 50, 132], fontSize: 5.5, cellPadding: 1 },
      bodyStyles: { fontSize: 5.5, cellPadding: 1 },
      margin: { left: 8, right: 8 },
    });

    if (officialSubjectRows.length > 0) {
      doc.addPage('a4', 'landscape');
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Subject-Wise Results Analysis', 12, 16);
      const subHead = ['S/No', 'Subject', ...detailedHead.slice(2)];
      autoTable(doc, {
        startY: 20,
        head: [subHead],
        body: officialSubjectRows.map((s, i) => [
          String(i + 1),
          s.subject.slice(0, 18),
          String(s.entered.m), String(s.entered.f), String(s.entered.t),
          String(s.sat.m), String(s.sat.f), String(s.sat.t),
          String(s.absent.m), String(s.absent.f), String(s.absent.t),
          String(s.divisions.div1.m), String(s.divisions.div1.f), String(s.divisions.div1.t),
          String(s.divisions.div2.m), String(s.divisions.div2.f), String(s.divisions.div2.t),
          String(s.divisions.div3.m), String(s.divisions.div3.f), String(s.divisions.div3.t),
          String(s.divisions.div4.m), String(s.divisions.div4.f), String(s.divisions.div4.t),
          String(s.divisions.fail.m), String(s.divisions.fail.f), String(s.divisions.fail.t),
          `${s.pass1to3.m.toFixed(1)}%`, `${s.pass1to3.f.toFixed(1)}%`, `${s.pass1to3.t.toFixed(1)}%`,
        ]),
        headStyles: { fillColor: [15, 76, 92], fontSize: 5.5, cellPadding: 1 },
        bodyStyles: { fontSize: 5.5, cellPadding: 1 },
        margin: { left: 8, right: 8 },
      });
    }

    triggerBlobDownload(doc.output('blob'), `Edulincore_${user.role.toUpperCase()}_Detailed_Analysis.pdf`);
  };

  const handleExportRankingsCsv = () => {
    const schoolRows = officialSchoolRows.map((r, i) => ({
      'S/N': i + 1,
      School: r.schoolName,
      CenterCode: r.schoolCode,
      District: r.district || '',
      Province: r.province || '',
      'Entered M': r.entered.m, 'Entered F': r.entered.f, 'Entered T': r.entered.t,
      'Sat M': r.sat.m, 'Sat F': r.sat.f, 'Sat T': r.sat.t,
      'Absent M': r.absent.m, 'Absent F': r.absent.f, 'Absent T': r.absent.t,
      'Div 1 M': r.div1.m, 'Div 1 F': r.div1.f, 'Div 1 T': r.div1.t,
      'Div 2 M': r.div2.m, 'Div 2 F': r.div2.f, 'Div 2 T': r.div2.t,
      'Div 3 M': r.div3.m, 'Div 3 F': r.div3.f, 'Div 3 T': r.div3.t,
      'Div 4 M': r.div4.m, 'Div 4 F': r.div4.f, 'Div 4 T': r.div4.t,
      'Fail M': r.fail.m, 'Fail F': r.fail.f, 'Fail T': r.fail.t,
      'Pass % 1-3 M': r.pass1to3.m, 'Pass % 1-3 F': r.pass1to3.f, 'Pass % 1-3 T': r.pass1to3.t,
    }));
    const blob = new Blob([Papa.unparse(schoolRows as Record<string, unknown>[])], {
      type: 'text/csv;charset=utf-8;',
    });
    triggerBlobDownload(blob, `Edulincore_${user.role.toUpperCase()}_School_Analysis.csv`);
  };

  const handleDeleteSubmission = async (id: string) => {
    setBusyId(id);
    try {
      await submissionsApi.remove(id);
      setConfirmDeleteId(null);
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const districtOptions = Array.from(
    new Set(
      submissions
        .filter((s) => selectedProvince === 'ALL' || s.province === selectedProvince)
        .map((s) => s.district)
    )
  ).sort();

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#0F4C5C]/10 text-[#0F4C5C] shrink-0">
            {user.role === 'peo' ? (
              <Landmark className="w-5 h-5" />
            ) : user.role === 'debs' ? (
              <Building2 className="w-5 h-5" />
            ) : (
              <GraduationCap className="w-5 h-5" />
            )}
          </div>
          <div>
            <p className="text-xs text-slate-500">
              {user.role === 'peo'
                ? `Provincial Education Office · ${user.province} Province`
                : user.role === 'debs'
                  ? `District Education Office (DEBS) · ${user.district}, ${user.province}`
                  : user.role === 'teacher'
                    ? `School Level · ${user.schoolName} (${user.schoolCenterCode})`
                    : 'National System Controller Oversight'}
            </p>
            <h1 className="text-xl font-display font-bold text-slate-900 mt-0.5">
              {user.role === 'peo'
                ? `${user.province} Provincial Performance & District Rankings`
                : user.role === 'debs'
                  ? `${user.district} District Summary & School Rankings`
                  : user.role === 'teacher'
                    ? `${user.schoolName} Submitted Results`
                    : 'National Provincial & District Comparison'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'admin' && (
            <select
              value={selectedProvince}
              onChange={(e) => {
                setSelectedProvince(e.target.value);
                setSelectedDistrict('ALL');
              }}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">All Provinces</option>
              {PROVINCE_NAMES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          )}
          {(user.role === 'admin' || user.role === 'peo') && (
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">All Districts</option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}
          <select
            value={selectedExamLevel}
            onChange={(e) => setSelectedExamLevel(e.target.value as 'ALL' | ExamLevel)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Exam Levels</option>
            <option value="Grade 7 Primary Leaving Examination">Grade 7 Primary</option>
            <option value="Grade 12 Certificate">Grade 12 Certificate</option>
          </select>

          <button
            type="button"
            onClick={handleExportHierarchyPdf}
            disabled={scopedSubmissions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F4C5C] hover:bg-[#0B3844] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export Rankings PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportRankingsCsv}
            disabled={scopedSubmissions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Rankings CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Reporting Schools</p>
          <p className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
            {aggregateTotals.schoolCount}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Across {aggregateTotals.districtCount} district(s)
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Candidates</p>
          <p className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
            {aggregateTotals.totalCandidates}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {aggregateTotals.femaleCount} Girls · {aggregateTotals.maleCount} Boys
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Weighted Pass Rate</p>
          <p className="text-2xl font-display font-bold text-[#15803D] tabular-nums mt-1">
            {aggregateTotals.avgPass.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Combined submissions average</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Quality Pass Rate</p>
          <p className="text-2xl font-display font-bold text-[#0F4C5C] tabular-nums mt-1">
            {aggregateTotals.avgQuality.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Division 1 & 2 achievement</p>
        </div>
      </div>

      {scopedSubmissions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">No mark submissions yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Guidance Teachers can upload and submit a CSV from the Analyser tab.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-display font-bold text-slate-900 mb-4">
              {user.role === 'peo' || user.role === 'admin'
                ? 'District Comparison: Pass Rate vs Quality Pass (%)'
                : 'School Comparison: Pass Rate vs Quality Pass (%)'}
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={
                    user.role === 'peo' || user.role === 'admin'
                      ? districtRanks.map((d) => ({
                          name: d.district,
                          'Pass Rate %': d.passRate,
                          'Quality Pass %': d.qualityPassRate,
                        }))
                      : schoolRanks.map((s) => ({
                          name: s.schoolName.slice(0, 22),
                          'Pass Rate %': s.passRate,
                          'Quality Pass %': s.qualityPassRate,
                        }))
                  }
                  margin={{ top: 10, right: 16, left: -10, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Pass Rate %" fill="#15803D" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Quality Pass %" fill="#0F4C5C" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {(user.role === 'peo' || user.role === 'admin') && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-display font-bold text-slate-900">District Comparison Ranks</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#0F4C5C] text-white">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Rank</th>
                      <th className="px-4 py-3 font-semibold">District</th>
                      <th className="px-4 py-3 font-semibold">Province</th>
                      <th className="px-3 py-3 text-right font-semibold">Schools</th>
                      <th className="px-3 py-3 text-right font-semibold">Candidates</th>
                      <th className="px-3 py-3 text-right font-semibold">Mean Score</th>
                      <th className="px-3 py-3 text-right font-semibold">Quality Pass %</th>
                      <th className="px-4 py-3 text-right font-semibold">Pass Rate %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {districtRanks.map((d, idx) => (
                      <tr key={`${d.province}-${d.district}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-slate-900">#{idx + 1}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{d.district}</td>
                        <td className="px-4 py-2.5 text-slate-600">{d.province}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{d.schoolCount}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{d.candidates}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{d.meanScore.toFixed(1)}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#0F4C5C]">
                          {d.qualityPassRate.toFixed(1)}%
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-[#15803D]">
                          {d.passRate.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <SchoolWiseAnalysisTable
            rows={officialSchoolRows}
            examLevel={scopedSubmissions[0]?.examLevel || 'Grade 7 Primary Leaving Examination'}
            year={scopedSubmissions[0]?.academicYear || String(new Date().getFullYear())}
            subtitle={
              user.role === 'peo'
                ? `${user.province} Province`
                : user.role === 'debs'
                  ? `${user.district} District`
                  : user.role === 'teacher'
                    ? user.schoolName
                    : selectedProvince === 'ALL'
                      ? 'National'
                      : selectedProvince
            }
          />

          {officialSubjectRows.length > 0 && (
            <SubjectWiseAnalysisTable
              subjectStats={officialSubjectRows}
              examLevel={scopedSubmissions[0]?.examLevel || 'Grade 7 Primary Leaving Examination'}
              year={scopedSubmissions[0]?.academicYear || String(new Date().getFullYear())}
              subtitle={
                user.role === 'peo'
                  ? `${user.province} Province`
                  : user.role === 'debs'
                    ? `${user.district} District`
                    : user.role === 'teacher'
                      ? user.schoolName
                      : selectedProvince === 'ALL'
                        ? 'National'
                        : selectedProvince
              }
            />
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-display font-bold text-slate-900">Submitted Mark Batches</h3>
            </div>
            <div className="divide-y divide-slate-200">
              {scopedSubmissions.map((sub) => {
                let rawCsvPreview = sub.summary?.rawCsvPreview || '';
                if (!rawCsvPreview && sub.summaryJson) {
                  try {
                    const parsed = JSON.parse(sub.summaryJson);
                    rawCsvPreview = parsed.rawCsvPreview || '';
                  } catch {
                    rawCsvPreview = '';
                  }
                }
                const canDelete = user.role === 'admin' || sub.submittedByUserId === user.id;

                return (
                  <div
                    key={sub.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {sub.schoolName} ({sub.schoolCenterCode})
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {sub.examLevel} · {sub.term} {sub.academicYear} · {sub.district}, {sub.province} ·{' '}
                        {sub.totalCandidates} candidates · Pass {sub.passRate.toFixed(1)}%
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {rawCsvPreview && onLoadSubmissionCsv && (
                        <button
                          type="button"
                          onClick={() => onLoadSubmissionCsv(rawCsvPreview, sub.fileName, sub.examLevel)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Inspect Charts</span>
                        </button>
                      )}
                      {canDelete && (
                        confirmDeleteId === sub.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === sub.id}
                              onClick={() => handleDeleteSubmission(sub.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sub.id)}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                            aria-label="Delete submission"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
