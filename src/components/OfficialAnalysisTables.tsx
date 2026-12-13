import React from 'react';
import {
  ExamLevel,
  GenderCount,
  GenderRate,
  ResultSubmission,
  SchoolWiseRow,
  SubjectStats,
} from '../types';

function sumCounts(a: GenderCount, b: GenderCount): GenderCount {
  return { m: a.m + b.m, f: a.f + b.f, t: a.t + b.t };
}

function emptyCount(): GenderCount {
  return { m: 0, f: 0, t: 0 };
}

function calcPass1to3(
  div1: GenderCount,
  div2: GenderCount,
  div3: GenderCount,
  sat: GenderCount
): GenderRate {
  const pct = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(1)) : 0);
  return {
    m: pct(div1.m + div2.m + div3.m, sat.m),
    f: pct(div1.f + div2.f + div3.f, sat.f),
    t: pct(div1.t + div2.t + div3.t, sat.t),
  };
}

interface ParsedSummaryDivision {
  division: 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FAIL';
  females: number;
  males: number;
  total: number;
}

interface ParsedSummaryJson {
  entered?: GenderCount;
  sat?: GenderCount;
  absent?: GenderCount;
  subjectStats?: SubjectStats[];
  divisions?: ParsedSummaryDivision[];
}

export function buildSchoolWiseRowsFromSubmissions(
  submissions: ResultSubmission[]
): SchoolWiseRow[] {
  const map = new Map<
    string,
    {
      schoolCode: string;
      schoolName: string;
      district: string;
      province: string;
      entered: GenderCount;
      sat: GenderCount;
      absent: GenderCount;
      div1: GenderCount;
      div2: GenderCount;
      div3: GenderCount;
      div4: GenderCount;
      fail: GenderCount;
      weightedPass: number;
      weightedQuality: number;
      weightedMean: number;
      weightDen: number;
    }
  >();

  for (const s of submissions) {
    const key = `${s.schoolCenterCode}::${s.schoolName}`;
    let parsed: ParsedSummaryJson = s.summary || {};
    if (!s.summary && s.summaryJson) {
      try {
        parsed = JSON.parse(s.summaryJson) as ParsedSummaryJson;
      } catch {
        parsed = {};
      }
    }

    const rowEntered: GenderCount = parsed.entered || {
      m: s.maleCount,
      f: s.femaleCount,
      t: s.totalCandidates,
    };
    const rowAbsent: GenderCount = parsed.absent || emptyCount();
    const rowSat: GenderCount = parsed.sat || {
      m: Math.max(0, rowEntered.m - rowAbsent.m),
      f: Math.max(0, rowEntered.f - rowAbsent.f),
      t: Math.max(0, rowEntered.t - rowAbsent.t),
    };

    const divLookup = (name: ParsedSummaryDivision['division']): GenderCount => {
      const found = parsed.divisions?.find((d) => d.division === name);
      if (!found) return emptyCount();
      return { m: found.males || 0, f: found.females || 0, t: found.total || 0 };
    };

    const existing = map.get(key) || {
      schoolCode: s.schoolCenterCode,
      schoolName: s.schoolName,
      district: s.district,
      province: s.province,
      entered: emptyCount(),
      sat: emptyCount(),
      absent: emptyCount(),
      div1: emptyCount(),
      div2: emptyCount(),
      div3: emptyCount(),
      div4: emptyCount(),
      fail: emptyCount(),
      weightedPass: 0,
      weightedQuality: 0,
      weightedMean: 0,
      weightDen: 0,
    };

    existing.entered = sumCounts(existing.entered, rowEntered);
    existing.sat = sumCounts(existing.sat, rowSat);
    existing.absent = sumCounts(existing.absent, rowAbsent);
    existing.div1 = sumCounts(existing.div1, divLookup('ONE'));
    existing.div2 = sumCounts(existing.div2, divLookup('TWO'));
    existing.div3 = sumCounts(existing.div3, divLookup('THREE'));
    existing.div4 = sumCounts(existing.div4, divLookup('FOUR'));
    existing.fail = sumCounts(existing.fail, divLookup('FAIL'));
    const weight = rowSat.t || s.totalCandidates;
    existing.weightedPass += s.passRate * weight;
    existing.weightedQuality += s.qualityPassRate * weight;
    existing.weightedMean += s.meanScore * weight;
    existing.weightDen += weight;

    map.set(key, existing);
  }

  return Array.from(map.values())
    .map((sc) => ({
      schoolCode: sc.schoolCode,
      schoolName: sc.schoolName,
      district: sc.district,
      province: sc.province,
      entered: sc.entered,
      sat: sc.sat,
      absent: sc.absent,
      div1: sc.div1,
      div2: sc.div2,
      div3: sc.div3,
      div4: sc.div4,
      fail: sc.fail,
      pass1to3: calcPass1to3(sc.div1, sc.div2, sc.div3, sc.sat),
      passRateOverall:
        sc.weightDen > 0 ? Number((sc.weightedPass / sc.weightDen).toFixed(1)) : 0,
      qualityPassRate:
        sc.weightDen > 0 ? Number((sc.weightedQuality / sc.weightDen).toFixed(1)) : 0,
      meanScore:
        sc.weightDen > 0 ? Number((sc.weightedMean / sc.weightDen).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.pass1to3.t - a.pass1to3.t || b.passRateOverall - a.passRateOverall);
}

export function aggregateSubjectStatsFromSubmissions(
  submissions: ResultSubmission[]
): SubjectStats[] {
  const map = new Map<
    string,
    {
      subject: string;
      entered: GenderCount;
      sat: GenderCount;
      absent: GenderCount;
      div1: GenderCount;
      div2: GenderCount;
      div3: GenderCount;
      div4: GenderCount;
      fail: GenderCount;
      weightedPass: number;
      weightedFemalePass: number;
      weightedMalePass: number;
      weightedQuality: number;
      weightedMean: number;
      fDen: number;
      mDen: number;
      tDen: number;
    }
  >();

  for (const sub of submissions) {
    let parsed: ParsedSummaryJson = sub.summary || {};
    if (!sub.summary && sub.summaryJson) {
      try {
        parsed = JSON.parse(sub.summaryJson) as ParsedSummaryJson;
      } catch {
        parsed = {};
      }
    }
    if (!Array.isArray(parsed.subjectStats)) continue;

    for (const st of parsed.subjectStats) {
      const existing = map.get(st.subject) || {
        subject: st.subject,
        entered: emptyCount(),
        sat: emptyCount(),
        absent: emptyCount(),
        div1: emptyCount(),
        div2: emptyCount(),
        div3: emptyCount(),
        div4: emptyCount(),
        fail: emptyCount(),
        weightedPass: 0,
        weightedFemalePass: 0,
        weightedMalePass: 0,
        weightedQuality: 0,
        weightedMean: 0,
        fDen: 0,
        mDen: 0,
        tDen: 0,
      };

      const stSat: GenderCount = st.sat || {
        m: st.maleCount || 0,
        f: st.femaleCount || 0,
        t: st.totalCandidates || 0,
      };
      const stEntered: GenderCount = st.entered || stSat;
      const stAbsent: GenderCount = st.absent || emptyCount();
      const d1 = st.divisions?.div1 || { m: 0, f: 0, t: st.gradeDistribution?.div1 || 0 };
      const d2 = st.divisions?.div2 || { m: 0, f: 0, t: st.gradeDistribution?.div2 || 0 };
      const d3 = st.divisions?.div3 || { m: 0, f: 0, t: st.gradeDistribution?.div3 || 0 };
      const d4 = st.divisions?.div4 || { m: 0, f: 0, t: st.gradeDistribution?.div4 || 0 };
      const df = st.divisions?.fail || { m: 0, f: 0, t: st.gradeDistribution?.fail || 0 };

      existing.entered = sumCounts(existing.entered, stEntered);
      existing.sat = sumCounts(existing.sat, stSat);
      existing.absent = sumCounts(existing.absent, stAbsent);
      existing.div1 = sumCounts(existing.div1, d1);
      existing.div2 = sumCounts(existing.div2, d2);
      existing.div3 = sumCounts(existing.div3, d3);
      existing.div4 = sumCounts(existing.div4, d4);
      existing.fail = sumCounts(existing.fail, df);

      existing.weightedPass += st.overallPassRate * stSat.t;
      existing.weightedFemalePass += st.femalePassRate * stSat.f;
      existing.weightedMalePass += st.malePassRate * stSat.m;
      existing.weightedQuality += st.overallQualityPassRate * stSat.t;
      existing.weightedMean += st.meanScore * stSat.t;
      existing.fDen += stSat.f;
      existing.mDen += stSat.m;
      existing.tDen += stSat.t;

      map.set(st.subject, existing);
    }
  }

  return Array.from(map.values()).map((x) => {
    const pass1to3 = calcPass1to3(x.div1, x.div2, x.div3, x.sat);
    return {
      subject: x.subject,
      totalCandidates: x.sat.t,
      femaleCount: x.sat.f,
      maleCount: x.sat.m,
      entered: x.entered,
      sat: x.sat,
      absent: x.absent,
      femalePassRate: x.fDen > 0 ? Number((x.weightedFemalePass / x.fDen).toFixed(1)) : 0,
      malePassRate: x.mDen > 0 ? Number((x.weightedMalePass / x.mDen).toFixed(1)) : 0,
      overallPassRate: x.tDen > 0 ? Number((x.weightedPass / x.tDen).toFixed(1)) : 0,
      femaleQualityPassRate: 0,
      maleQualityPassRate: 0,
      overallQualityPassRate: x.tDen > 0 ? Number((x.weightedQuality / x.tDen).toFixed(1)) : 0,
      meanScore: x.tDen > 0 ? Number((x.weightedMean / x.tDen).toFixed(1)) : 0,
      femaleMean: 0,
      maleMean: 0,
      gradeDistribution: {
        div1: x.div1.t,
        div2: x.div2.t,
        div3: x.div3.t,
        div4: x.div4.t,
        fail: x.fail.t,
      },
      divisions: {
        div1: x.div1,
        div2: x.div2,
        div3: x.div3,
        div4: x.div4,
        fail: x.fail,
      },
      pass1to3,
    };
  });
}

function GenderCells({
  counts,
  highlightTotal = false,
  isPct = false,
  borderRight = true,
}: {
  counts: { m: number; f: number; t: number };
  highlightTotal?: boolean;
  isPct?: boolean;
  borderRight?: boolean;
}) {
  const fmt = (n: number) => (isPct ? `${n.toFixed(1)}%` : String(n));
  return (
    <>
      <td className="px-1.5 py-2 text-center font-mono text-slate-700 border-l border-slate-200">
        {fmt(counts.m)}
      </td>
      <td className="px-1.5 py-2 text-center font-mono text-slate-700 border-l border-slate-100">
        {fmt(counts.f)}
      </td>
      <td
        className={`px-1.5 py-2 text-center font-mono font-semibold border-l border-slate-100 ${
          highlightTotal ? 'text-[#15803D]' : 'text-slate-900'
        } ${borderRight ? 'border-r border-slate-200' : ''}`}
      >
        {fmt(counts.t)}
      </td>
    </>
  );
}

function MftSubHeaders({ borderRight = true }: { borderRight?: boolean }) {
  return (
    <>
      <th className="px-1.5 py-1.5 text-center font-semibold border-l border-slate-300 bg-slate-100 text-slate-700 min-w-8">
        M
      </th>
      <th className="px-1.5 py-1.5 text-center font-semibold border-l border-slate-200 bg-slate-100 text-slate-700 min-w-8">
        F
      </th>
      <th
        className={`px-1.5 py-1.5 text-center font-bold border-l border-slate-200 bg-slate-200/70 text-slate-900 min-w-9 ${
          borderRight ? 'border-r border-slate-300' : ''
        }`}
      >
        T
      </th>
    </>
  );
}

export function SubjectWiseAnalysisTable({
  subjectStats,
  examLevel,
  year = String(new Date().getFullYear()),
  subtitle,
}: {
  subjectStats: SubjectStats[];
  examLevel: ExamLevel | string;
  year?: string;
  subtitle?: string;
}) {
  const totals = subjectStats.reduce(
    (acc, s) => ({
      entered: sumCounts(acc.entered, s.entered),
      sat: sumCounts(acc.sat, s.sat),
      absent: sumCounts(acc.absent, s.absent),
      div1: sumCounts(acc.div1, s.divisions.div1),
      div2: sumCounts(acc.div2, s.divisions.div2),
      div3: sumCounts(acc.div3, s.divisions.div3),
      div4: sumCounts(acc.div4, s.divisions.div4),
      fail: sumCounts(acc.fail, s.divisions.fail),
    }),
    {
      entered: emptyCount(),
      sat: emptyCount(),
      absent: emptyCount(),
      div1: emptyCount(),
      div2: emptyCount(),
      div3: emptyCount(),
      div4: emptyCount(),
      fail: emptyCount(),
    }
  );

  const totalPass1to3 = calcPass1to3(totals.div1, totals.div2, totals.div3, totals.sat);

  return (
    <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-300 text-center">
        <p className="text-xs font-bold tracking-wide text-slate-900 uppercase">
          Ministry of Education
        </p>
        <p className="text-xs font-bold text-[#143284] uppercase mt-0.5">
          {examLevel}
        </p>
        <p className="text-[11px] font-semibold text-slate-700 uppercase mt-0.5">
          {year} Subject-Wise Results Analysis{subtitle ? ` · ${subtitle}` : ''}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] border-collapse tabular-nums">
          <thead>
            <tr className="bg-[#143284] text-white">
              <th rowSpan={3} className="px-2.5 py-2 text-center font-semibold border-r border-blue-900/40 sticky left-0 bg-[#143284] z-20">
                S/No
              </th>
              <th rowSpan={3} className="px-3 py-2 text-left font-semibold border-r border-blue-900/40 sticky left-10 bg-[#143284] z-20 min-w-36">
                SUBJECT
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40">
                NUMBER ENTERED
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40">
                NUMBER SAT
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40">
                ABSENT
              </th>
              <th colSpan={12} className="px-2 py-1.5 text-center font-bold border-b border-r border-blue-900/40 bg-[#0F4C5C]">
                PERFORMANCE LEVEL DESCRIPTIONS
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40 bg-red-800">
                FAIL
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold bg-[#15803D]">
                PASS % 1-3
              </th>
            </tr>
            <tr className="bg-[#0F4C5C] text-white">
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 1
              </th>
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 2
              </th>
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 3
              </th>
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 4
              </th>
            </tr>
            <tr>
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders borderRight={false} />
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {subjectStats.map((s, idx) => (
              <tr key={s.subject} className="hover:bg-slate-50 transition-colors">
                <td className="px-2.5 py-2 text-center font-mono text-slate-500 border-r border-slate-200 sticky left-0 bg-white z-10">
                  {idx + 1}
                </td>
                <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 sticky left-10 bg-white z-10 whitespace-nowrap">
                  {s.subject}
                </td>
                <GenderCells counts={s.entered} />
                <GenderCells counts={s.sat} />
                <GenderCells counts={s.absent} />
                <GenderCells counts={s.divisions.div1} />
                <GenderCells counts={s.divisions.div2} />
                <GenderCells counts={s.divisions.div3} />
                <GenderCells counts={s.divisions.div4} />
                <GenderCells counts={s.divisions.fail} />
                <GenderCells counts={s.pass1to3} highlightTotal isPct borderRight={false} />
              </tr>
            ))}
          </tbody>

          {subjectStats.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td className="px-2.5 py-2.5 text-center border-r border-slate-200 sticky left-0 bg-slate-100 z-10" />
                <td className="px-3 py-2.5 text-left uppercase border-r border-slate-200 sticky left-10 bg-slate-100 z-10">
                  OVERALL / TOTAL
                </td>
                <GenderCells counts={totals.entered} />
                <GenderCells counts={totals.sat} />
                <GenderCells counts={totals.absent} />
                <GenderCells counts={totals.div1} />
                <GenderCells counts={totals.div2} />
                <GenderCells counts={totals.div3} />
                <GenderCells counts={totals.div4} />
                <GenderCells counts={totals.fail} />
                <GenderCells counts={totalPass1to3} highlightTotal isPct borderRight={false} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

export function SchoolWiseAnalysisTable({
  rows,
  examLevel,
  year = String(new Date().getFullYear()),
  subtitle,
}: {
  rows: SchoolWiseRow[];
  examLevel: ExamLevel | string;
  year?: string;
  subtitle?: string;
}) {
  const totals = rows.reduce(
    (acc, r) => ({
      entered: sumCounts(acc.entered, r.entered),
      sat: sumCounts(acc.sat, r.sat),
      absent: sumCounts(acc.absent, r.absent),
      div1: sumCounts(acc.div1, r.div1),
      div2: sumCounts(acc.div2, r.div2),
      div3: sumCounts(acc.div3, r.div3),
      div4: sumCounts(acc.div4, r.div4),
      fail: sumCounts(acc.fail, r.fail),
    }),
    {
      entered: emptyCount(),
      sat: emptyCount(),
      absent: emptyCount(),
      div1: emptyCount(),
      div2: emptyCount(),
      div3: emptyCount(),
      div4: emptyCount(),
      fail: emptyCount(),
    }
  );

  const totalPass1to3 = calcPass1to3(totals.div1, totals.div2, totals.div3, totals.sat);

  return (
    <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-300 text-center">
        <p className="text-xs font-bold tracking-wide text-slate-900 uppercase">
          Ministry of Education
        </p>
        <p className="text-xs font-bold text-[#143284] uppercase mt-0.5">
          {examLevel}
        </p>
        <p className="text-[11px] font-semibold text-slate-700 uppercase mt-0.5">
          {year} School-Wise Results Analysis{subtitle ? ` · ${subtitle}` : ''}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] border-collapse tabular-nums">
          <thead>
            <tr className="bg-[#143284] text-white">
              <th rowSpan={3} className="px-2.5 py-2 text-center font-semibold border-r border-blue-900/40 sticky left-0 bg-[#143284] z-20">
                S/N
              </th>
              <th rowSpan={3} className="px-3 py-2 text-left font-semibold border-r border-blue-900/40 sticky left-10 bg-[#143284] z-20 min-w-44">
                SCHOOL
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40">
                NUMBER ENTERED
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40">
                NUMBER SAT
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40">
                ABSENT
              </th>
              <th colSpan={12} className="px-2 py-1.5 text-center font-bold border-b border-r border-blue-900/40 bg-[#0F4C5C]">
                PERFORMANCE LEVEL DESCRIPTIONS
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold border-r border-blue-900/40 bg-red-800">
                FAIL
              </th>
              <th colSpan={3} rowSpan={2} className="px-2 py-2 text-center font-semibold bg-[#15803D]">
                PASS % 1-3
              </th>
            </tr>
            <tr className="bg-[#0F4C5C] text-white">
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 1
              </th>
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 2
              </th>
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 3
              </th>
              <th colSpan={3} className="px-2 py-1.5 text-center font-semibold border-r border-teal-900/40">
                DIV 4
              </th>
            </tr>
            <tr>
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders />
              <MftSubHeaders borderRight={false} />
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {rows.map((r, idx) => (
              <tr key={`${r.schoolCode}-${r.schoolName}-${idx}`} className="hover:bg-slate-50 transition-colors">
                <td className="px-2.5 py-2 text-center font-mono text-slate-500 border-r border-slate-200 sticky left-0 bg-white z-10">
                  {idx + 1}
                </td>
                <td className="px-3 py-2 font-semibold text-slate-900 border-r border-slate-200 sticky left-10 bg-white z-10 whitespace-nowrap">
                  <span>{r.schoolName}</span>
                  {r.schoolCode && (
                    <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-500">
                      ({r.schoolCode})
                    </span>
                  )}
                </td>
                <GenderCells counts={r.entered} />
                <GenderCells counts={r.sat} />
                <GenderCells counts={r.absent} />
                <GenderCells counts={r.div1} />
                <GenderCells counts={r.div2} />
                <GenderCells counts={r.div3} />
                <GenderCells counts={r.div4} />
                <GenderCells counts={r.fail} />
                <GenderCells counts={r.pass1to3} highlightTotal isPct borderRight={false} />
              </tr>
            ))}
          </tbody>

          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td className="px-2.5 py-2.5 text-center border-r border-slate-200 sticky left-0 bg-slate-100 z-10" />
                <td className="px-3 py-2.5 text-left uppercase border-r border-slate-200 sticky left-10 bg-slate-100 z-10">
                  TOTAL
                </td>
                <GenderCells counts={totals.entered} />
                <GenderCells counts={totals.sat} />
                <GenderCells counts={totals.absent} />
                <GenderCells counts={totals.div1} />
                <GenderCells counts={totals.div2} />
                <GenderCells counts={totals.div3} />
                <GenderCells counts={totals.div4} />
                <GenderCells counts={totals.fail} />
                <GenderCells counts={totalPass1to3} highlightTotal isPct borderRight={false} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
