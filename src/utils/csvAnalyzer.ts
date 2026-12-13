import Papa from 'papaparse';
import {
  AnalysisResult,
  CandidateRecord,
  DivisionSummary,
  ExamLevel,
  ExportFilters,
  GenderCount,
  GenderRate,
  SchoolWiseRow,
  SubjectStats,
} from '../types';

const METADATA_HEADER_PATTERNS = [
  /^school\s*name$/i,
  /^school\s*code$/i,
  /^center\s*code$/i,
  /^centre\s*code$/i,
  /^code$/i,
  /^exam\s*num/i,
  /^exam\s*no/i,
  /^candidate\s*no/i,
  /^candidate\s*id/i,
  /^id$/i,
  /^sn$/i,
  /^s\/n$/i,
  /^name$/i,
  /^student\s*name$/i,
  /^candidate\s*name$/i,
  /^full\s*name$/i,
  /^sex$/i,
  /^gender$/i,
  /^\/?t1\s*s/i,
  /^\/?t2\s*sco/i,
  /^re$/i,
  /^total$/i,
  /^grand\s*total$/i,
  /^best\s*4$/i,
  /^division$/i,
  /^div$/i,
  /^grade$/i,
  /^remark/i,
  /^status$/i,
];

function isMetadataCol(header: string): boolean {
  const clean = header.trim();
  if (!clean) return true;
  return METADATA_HEADER_PATTERNS.some((re) => re.test(clean));
}

function normalizeSex(raw: string): 'F' | 'M' | 'Unknown' {
  const val = raw.trim().toUpperCase();
  if (val === 'F' || val === 'FEMALE' || val === 'GIRL' || val === 'FEMALES') return 'F';
  if (val === 'M' || val === 'MALE' || val === 'BOY' || val === 'MALES') return 'M';
  return 'Unknown';
}

function parseNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str) return null;
  const num = Number(str.replace(/,/g, ''));
  return Number.isFinite(num) ? num : null;
}

function isExplicitAbsent(val: unknown): boolean {
  const str = String(val ?? '').trim();
  return /^(abs|ab|absent)$/i.test(str);
}

function normalizeDivision(raw: string): CandidateRecord['division'] | null {
  const v = raw.trim().toUpperCase();
  if (v === '1' || v === 'ONE' || v === 'DIV 1' || v === 'DIVISION 1') return 'ONE';
  if (v === '2' || v === 'TWO' || v === 'DIV 2' || v === 'DIVISION 2') return 'TWO';
  if (v === '3' || v === 'THREE' || v === 'DIV 3' || v === 'DIVISION 3') return 'THREE';
  if (v === '4' || v === 'FOUR' || v === 'DIV 4' || v === 'DIVISION 4') return 'FOUR';
  if (v === 'FAIL' || v === '9' || v === 'NINE' || v === 'U' || v === 'UNGRADED') return 'FAIL';
  return null;
}

export function classifyG7BestFour(bestFour: number): CandidateRecord['division'] {
  if (bestFour >= 460) return 'ONE';
  if (bestFour >= 422) return 'TWO';
  if (bestFour >= 398) return 'THREE';
  if (bestFour >= 200) return 'FOUR';
  return 'FAIL';
}

export function classifyPercentScore(meanPct: number): CandidateRecord['division'] {
  if (meanPct >= 75) return 'ONE';
  if (meanPct >= 60) return 'TWO';
  if (meanPct >= 50) return 'THREE';
  if (meanPct >= 40) return 'FOUR';
  return 'FAIL';
}

function countBySex<T extends { sex: 'F' | 'M' | 'Unknown' }>(items: T[]): GenderCount {
  let m = 0;
  let f = 0;
  for (const item of items) {
    if (item.sex === 'M') m++;
    else if (item.sex === 'F') f++;
  }
  return { m, f, t: items.length };
}

function calcRate(num: GenderCount, den: GenderCount): GenderRate {
  const p = (n: number, d: number) => (d > 0 ? Number(((n / d) * 100).toFixed(1)) : 0);
  return {
    m: p(num.m, den.m),
    f: p(num.f, den.f),
    t: p(num.t, den.t),
  };
}

function sumCounts(a: GenderCount, b: GenderCount, c?: GenderCount): GenderCount {
  return {
    m: a.m + b.m + (c?.m || 0),
    f: a.f + b.f + (c?.f || 0),
    t: a.t + b.t + (c?.t || 0),
  };
}

export function parseAndAnalyzeCsv(
  csvText: string,
  options: {
    fileName?: string;
    examLevel?: ExamLevel;
    schoolName?: string;
    schoolCenterCode?: string;
  } = {}
): AnalysisResult {
  const parsed = Papa.parse<string[]>(csvText.trim(), {
    skipEmptyLines: true,
  });

  const rows = parsed.data;
  if (!rows || rows.length < 2) {
    throw new Error('The CSV file must contain a header row and at least one candidate row.');
  }

  let extractedSchoolName = options.schoolName || '';
  let headerRowIdx = 0;

  for (let i = 0; i < Math.min(5, rows.length - 1); i++) {
    const row = rows[i].map((c) => (c || '').trim());
    const nonEmpty = row.filter(Boolean);
    if (
      i === 0 &&
      row[0] &&
      /school\s*name/i.test(row[0]) &&
      nonEmpty.length <= 3
    ) {
      if (row[1] && !extractedSchoolName) {
        extractedSchoolName = row[1];
      }
      continue;
    }
    const hasNameOrExam = row.some((c) => /^(name|student\s*name|candidate\s*name|exam\s*num|exam\s*no|code)$/i.test(c));
    if (hasNameOrExam || nonEmpty.length >= 4) {
      headerRowIdx = i;
      break;
    }
  }

  const rawHeaders = rows[headerRowIdx].map((h, idx) => (h || `Column_${idx + 1}`).trim());
  const dataRows = rows.slice(headerRowIdx + 1).filter((r) => r.some((cell) => (cell || '').trim() !== ''));

  if (dataRows.length === 0) {
    throw new Error('No candidate data rows were found below the CSV header.');
  }

  const findCol = (patterns: RegExp[]) =>
    rawHeaders.findIndex((h) => patterns.some((re) => re.test(h)));

  const colCode = findCol([/^code$/i, /^school\s*code$/i, /^center\s*code$/i, /^centre\s*code$/i]);
  const colExamNum = findCol([/^exam\s*num/i, /^exam\s*no/i, /^candidate\s*no/i, /^id$/i]);
  const colName = findCol([/^name$/i, /^student\s*name$/i, /^candidate\s*name$/i, /^full\s*name$/i]);
  const colSex = findCol([/^sex$/i, /^gender$/i]);
  const colT1 = findCol([/^\/?t1\s*s/i, /^best\s*4$/i]);
  const colT2 = findCol([/^\/?t2\s*sco/i, /^cats$/i]);
  const colTotal = findCol([/^re$/i, /^grand\s*total$/i, /^total$/i]);
  const colDivision = findCol([/^division$/i, /^div$/i]);

  const subjectCols: { index: number; name: string }[] = [];
  rawHeaders.forEach((header, idx) => {
    if (
      [colCode, colExamNum, colName, colSex, colT1, colT2, colTotal, colDivision].includes(idx) ||
      isMetadataCol(header)
    ) {
      return;
    }
    let numericCount = 0;
    for (let r = 0; r < Math.min(20, dataRows.length); r++) {
      if (parseNumber(dataRows[r][idx]) !== null) numericCount++;
    }
    if (numericCount > 0) {
      subjectCols.push({ index: idx, name: header });
    }
  });

  if (subjectCols.length === 0) {
    throw new Error('No numeric subject mark columns were detected in this CSV.');
  }

  let maxMarkObserved = 0;
  for (const r of dataRows.slice(0, 50)) {
    for (const sc of subjectCols) {
      const n = parseNumber(r[sc.index]);
      if (n !== null && n > maxMarkObserved) maxMarkObserved = n;
    }
  }

  const hasG7Columns =
    subjectCols.some((s) => /^(engl|ss|maths|is|zl|sp1|sp2)$/i.test(s.name)) ||
    maxMarkObserved > 100;

  const detectedFormat: AnalysisResult['detectedFormat'] =
    options.examLevel === 'Grade 7 Primary Leaving Examination'
      ? 'ecz-g7'
      : options.examLevel === 'Grade 12 Certificate'
        ? maxMarkObserved <= 9 && maxMarkObserved >= 1
          ? 'ecz-g9-12'
          : 'generic-marks'
        : hasG7Columns
          ? 'ecz-g7'
          : maxMarkObserved <= 9 && maxMarkObserved >= 1
            ? 'ecz-g9-12'
            : 'generic-marks';

  const examLevel: ExamLevel =
    options.examLevel ||
    (detectedFormat === 'ecz-g7'
      ? 'Grade 7 Primary Leaving Examination'
      : 'Grade 12 Certificate');

  const isG7Scale = detectedFormat === 'ecz-g7';
  const isGrade1To9Scale = detectedFormat === 'ecz-g9-12';

  const candidates: CandidateRecord[] = dataRows.map((row, rowIdx) => {
    const subjects: Record<string, number> = {};
    const subjectValues: number[] = [];
    const explicitAbsentSubjects: string[] = [];

    for (const sc of subjectCols) {
      const rawCell = row[sc.index];
      const val = parseNumber(rawCell);
      if (val !== null) {
        subjects[sc.name] = val;
        subjectValues.push(val);
      } else if (isExplicitAbsent(rawCell)) {
        explicitAbsentSubjects.push(sc.name);
      }
    }

    const schoolCode = colCode >= 0 ? (row[colCode] || '').trim() : options.schoolCenterCode || '';
    const examNumber = colExamNum >= 0 ? (row[colExamNum] || '').trim() : `CAND-${rowIdx + 1}`;
    const name = colName >= 0 ? (row[colName] || '').trim() : `Candidate ${rowIdx + 1}`;
    const sex = colSex >= 0 ? normalizeSex(row[colSex] || '') : 'Unknown';

    const divisionCellRaw = colDivision >= 0 ? (row[colDivision] || '') : '';
    const isAbsentCandidate =
      subjectValues.length === 0 || isExplicitAbsent(divisionCellRaw);

    let catsTotal = colT2 >= 0 ? parseNumber(row[colT2]) ?? 0 : 0;
    if (!catsTotal && (subjects['SP1'] !== undefined || subjects['SP2'] !== undefined)) {
      catsTotal = (subjects['SP1'] || 0) + (subjects['SP2'] || 0);
    }

    let bestFourTotal = colT1 >= 0 ? parseNumber(row[colT1]) ?? 0 : 0;
    if (!bestFourTotal) {
      const sortedDesc = [...subjectValues].sort((a, b) => b - a);
      const top4 = sortedDesc.slice(0, Math.min(4, sortedDesc.length));
      bestFourTotal = top4.reduce((acc, v) => acc + v, 0);
    }

    let grandTotal = colTotal >= 0 ? parseNumber(row[colTotal]) ?? 0 : 0;
    if (!grandTotal) {
      grandTotal = subjectValues.reduce((acc, v) => acc + v, 0);
    }

    const meanScore =
      subjectValues.length > 0
        ? Number((subjectValues.reduce((a, b) => a + b, 0) / subjectValues.length).toFixed(2))
        : 0;

    let division: CandidateRecord['division'] | null =
      colDivision >= 0 ? normalizeDivision(divisionCellRaw) : null;

    if (!division) {
      if (isAbsentCandidate) {
        division = 'FAIL';
      } else if (isG7Scale) {
        const scaledBest4 = subjectValues.length >= 4 ? bestFourTotal : meanScore * 4;
        division = classifyG7BestFour(scaledBest4);
      } else if (isGrade1To9Scale) {
        if (meanScore <= 2.5) division = 'ONE';
        else if (meanScore <= 4.5) division = 'TWO';
        else if (meanScore <= 6.5) division = 'THREE';
        else if (meanScore <= 8.2) division = 'FOUR';
        else division = 'FAIL';
      } else {
        division = classifyPercentScore(meanScore);
      }
    }

    const passed = !isAbsentCandidate && division !== 'FAIL';
    const qualityPass = !isAbsentCandidate && (division === 'ONE' || division === 'TWO');

    return {
      id: `${examNumber || 'row'}-${rowIdx}`,
      schoolCode,
      examNumber,
      name,
      sex,
      subjects,
      explicitAbsentSubjects,
      absent: isAbsentCandidate,
      bestFourTotal: Number(bestFourTotal.toFixed(1)),
      catsTotal: Number(catsTotal.toFixed(1)),
      grandTotal: Number(grandTotal.toFixed(1)),
      meanScore,
      division,
      passed,
      qualityPass,
    };
  });

  const resolvedSchoolCode =
    options.schoolCenterCode ||
    candidates.find((c) => c.schoolCode)?.schoolCode ||
    'CENTER-001';

  const resolvedSchoolName =
    extractedSchoolName ||
    options.schoolName ||
    `Center ${resolvedSchoolCode}`;

  return computeSummaryFromCandidates({
    fileName: options.fileName || 'uploaded_results.csv',
    detectedFormat,
    examLevel,
    schoolName: resolvedSchoolName,
    schoolCenterCode: resolvedSchoolCode,
    subjectNames: subjectCols.map((s) => s.name),
    candidates,
  });
}

export function computeSummaryFromCandidates(input: {
  fileName: string;
  detectedFormat: AnalysisResult['detectedFormat'];
  examLevel: ExamLevel;
  schoolName: string;
  schoolCenterCode: string;
  subjectNames: string[];
  candidates: CandidateRecord[];
}): AnalysisResult {
  const { candidates, subjectNames, detectedFormat } = input;
  const totalCandidates = candidates.length;
  const females = candidates.filter((c) => c.sex === 'F');
  const males = candidates.filter((c) => c.sex === 'M');

  const satCandidates = candidates.filter((c) => !c.absent);
  const absentCandidates = candidates.filter((c) => c.absent);
  const satFemales = satCandidates.filter((c) => c.sex === 'F');
  const satMales = satCandidates.filter((c) => c.sex === 'M');

  const entered = countBySex(candidates);
  const sat = countBySex(satCandidates);
  const absent = countBySex(absentCandidates);

  const passCount = satCandidates.filter((c) => c.passed).length;
  const qualityPassCount = satCandidates.filter((c) => c.qualityPass).length;
  const femalePassCount = satFemales.filter((c) => c.passed).length;
  const malePassCount = satMales.filter((c) => c.passed).length;

  const pct = (num: number, den: number) => (den > 0 ? Number(((num / den) * 100).toFixed(2)) : 0);

  const scoresForRanking = satCandidates.map((c) => c.grandTotal);
  const highestScore = scoresForRanking.length ? Math.max(...scoresForRanking) : 0;
  const lowestScore = scoresForRanking.length ? Math.min(...scoresForRanking) : 0;
  const meanScore =
    satCandidates.length > 0
      ? Number((satCandidates.reduce((sum, c) => sum + c.meanScore, 0) / satCandidates.length).toFixed(2))
      : 0;

  const isSubjectPassed = (val: number) => {
    if (detectedFormat === 'ecz-g7') return val >= 50;
    if (detectedFormat === 'ecz-g9-12') return val <= 8;
    return val >= 40;
  };

  const isSubjectQualityPass = (val: number) => {
    if (detectedFormat === 'ecz-g7') return val >= 105;
    if (detectedFormat === 'ecz-g9-12') return val <= 6;
    return val >= 60;
  };

  const classifySubjectGrade = (val: number): 'div1' | 'div2' | 'div3' | 'div4' | 'fail' => {
    if (detectedFormat === 'ecz-g7') {
      if (val >= 115) return 'div1';
      if (val >= 105) return 'div2';
      if (val >= 99) return 'div3';
      if (val >= 50) return 'div4';
      return 'fail';
    }
    if (detectedFormat === 'ecz-g9-12') {
      if (val <= 2) return 'div1';
      if (val <= 4) return 'div2';
      if (val <= 6) return 'div3';
      if (val <= 8) return 'div4';
      return 'fail';
    }
    if (val >= 75) return 'div1';
    if (val >= 60) return 'div2';
    if (val >= 50) return 'div3';
    if (val >= 40) return 'div4';
    return 'fail';
  };

  const subjectStats: SubjectStats[] = subjectNames.map((subject) => {
    const satEntries = satCandidates
      .filter((c) => typeof c.subjects[subject] === 'number')
      .map((c) => ({ sex: c.sex, score: c.subjects[subject] }));

    const satCount = countBySex(satEntries);

    const absentRows = candidates.filter((c) => {
      if (typeof c.subjects[subject] === 'number' && !c.absent) return false;
      if (detectedFormat === 'ecz-g7') return true;
      return c.absent || Boolean(c.explicitAbsentSubjects?.includes(subject));
    });
    const subjectAbsentCount = countBySex(absentRows);
    const subjectEnteredCount = sumCounts(satCount, subjectAbsentCount);

    const fEntries = satEntries.filter((e) => e.sex === 'F');
    const mEntries = satEntries.filter((e) => e.sex === 'M');

    const emptyBand = (): GenderCount => ({ m: 0, f: 0, t: 0 });
    const divisions = {
      div1: emptyBand(),
      div2: emptyBand(),
      div3: emptyBand(),
      div4: emptyBand(),
      fail: emptyBand(),
    };

    for (const e of satEntries) {
      const band = classifySubjectGrade(e.score);
      divisions[band].t++;
      if (e.sex === 'M') divisions[band].m++;
      else if (e.sex === 'F') divisions[band].f++;
    }

    const pass1to3Counts = sumCounts(divisions.div1, divisions.div2, divisions.div3);
    const pass1to3 = calcRate(pass1to3Counts, satCount);

    const avg = (arr: typeof satEntries) =>
      arr.length > 0 ? Number((arr.reduce((s, e) => s + e.score, 0) / arr.length).toFixed(2)) : 0;

    return {
      subject,
      totalCandidates: satEntries.length,
      femaleCount: fEntries.length,
      maleCount: mEntries.length,
      entered: subjectEnteredCount,
      sat: satCount,
      absent: subjectAbsentCount,
      femalePassRate: pct(fEntries.filter((e) => isSubjectPassed(e.score)).length, fEntries.length),
      malePassRate: pct(mEntries.filter((e) => isSubjectPassed(e.score)).length, mEntries.length),
      overallPassRate: pct(satEntries.filter((e) => isSubjectPassed(e.score)).length, satEntries.length),
      femaleQualityPassRate: pct(fEntries.filter((e) => isSubjectQualityPass(e.score)).length, fEntries.length),
      maleQualityPassRate: pct(mEntries.filter((e) => isSubjectQualityPass(e.score)).length, mEntries.length),
      overallQualityPassRate: pct(satEntries.filter((e) => isSubjectQualityPass(e.score)).length, satEntries.length),
      meanScore: avg(satEntries),
      femaleMean: avg(fEntries),
      maleMean: avg(mEntries),
      gradeDistribution: {
        div1: divisions.div1.t,
        div2: divisions.div2.t,
        div3: divisions.div3.t,
        div4: divisions.div4.t,
        fail: divisions.fail.t,
      },
      divisions,
      pass1to3,
    };
  });

  const divisionDefs: { division: DivisionSummary['division']; label: string }[] = [
    { division: 'ONE', label: 'Division 1 (Distinction)' },
    { division: 'TWO', label: 'Division 2 (Merit)' },
    { division: 'THREE', label: 'Division 3 (Credit)' },
    { division: 'FOUR', label: 'Division 4 (Pass)' },
    { division: 'FAIL', label: 'Fail / Unclassified' },
  ];

  const divisions: DivisionSummary[] = divisionDefs.map((d) => {
    const matching = satCandidates.filter((c) => c.division === d.division);
    return {
      division: d.division,
      label: d.label,
      females: matching.filter((c) => c.sex === 'F').length,
      males: matching.filter((c) => c.sex === 'M').length,
      total: matching.length,
      percentage: pct(matching.length, satCandidates.length),
    };
  });

  const div1Total = countBySex(satCandidates.filter((c) => c.division === 'ONE'));
  const div2Total = countBySex(satCandidates.filter((c) => c.division === 'TWO'));
  const div3Total = countBySex(satCandidates.filter((c) => c.division === 'THREE'));
  const pass1to3 = calcRate(sumCounts(div1Total, div2Total, div3Total), sat);

  const schoolMap = new Map<string, CandidateRecord[]>();
  for (const c of candidates) {
    const code = c.schoolCode || input.schoolCenterCode || 'CENTER';
    const list = schoolMap.get(code) || [];
    list.push(c);
    schoolMap.set(code, list);
  }

  const singleSchool = schoolMap.size <= 1;
  const schoolBreakdown: SchoolWiseRow[] = Array.from(schoolMap.entries()).map(([code, list]) => {
    const sEntered = countBySex(list);
    const sSatList = list.filter((c) => !c.absent);
    const sAbsentList = list.filter((c) => c.absent);
    const sSat = countBySex(sSatList);
    const sAbsent = countBySex(sAbsentList);
    const sDiv1 = countBySex(sSatList.filter((c) => c.division === 'ONE'));
    const sDiv2 = countBySex(sSatList.filter((c) => c.division === 'TWO'));
    const sDiv3 = countBySex(sSatList.filter((c) => c.division === 'THREE'));
    const sDiv4 = countBySex(sSatList.filter((c) => c.division === 'FOUR'));
    const sFail = countBySex(sSatList.filter((c) => c.division === 'FAIL'));
    const sPass1to3 = calcRate(sumCounts(sDiv1, sDiv2, sDiv3), sSat);
    const sPassCount = sSatList.filter((c) => c.passed).length;
    const sQualityCount = sSatList.filter((c) => c.qualityPass).length;
    const sMean =
      sSatList.length > 0
        ? Number((sSatList.reduce((sum, c) => sum + c.meanScore, 0) / sSatList.length).toFixed(2))
        : 0;
    const sName =
      singleSchool || code === input.schoolCenterCode
        ? input.schoolName
        : `Center ${code}`;

    return {
      schoolCode: code,
      schoolName: sName,
      entered: sEntered,
      sat: sSat,
      absent: sAbsent,
      div1: sDiv1,
      div2: sDiv2,
      div3: sDiv3,
      div4: sDiv4,
      fail: sFail,
      pass1to3: sPass1to3,
      passRateOverall: pct(sPassCount, sSatList.length),
      qualityPassRate: pct(sQualityCount, sSatList.length),
      meanScore: sMean,
    };
  });

  const sortedByScore = [...satCandidates].sort((a, b) =>
    detectedFormat === 'ecz-g9-12' ? a.meanScore - b.meanScore : b.grandTotal - a.grandTotal
  );

  const topPerformers = sortedByScore.slice(0, 10);
  const atRiskCandidates = [...sortedByScore]
    .reverse()
    .filter((c) => c.division === 'FAIL' || c.division === 'FOUR')
    .slice(0, 10);

  return {
    fileName: input.fileName,
    detectedFormat,
    examLevel: input.examLevel,
    schoolName: input.schoolName,
    schoolCenterCode: input.schoolCenterCode,
    totalCandidates,
    femaleCount: females.length,
    maleCount: males.length,
    entered,
    sat,
    absent,
    passCount,
    passRate: pct(passCount, satCandidates.length),
    femalePassRate: pct(femalePassCount, satFemales.length),
    malePassRate: pct(malePassCount, satMales.length),
    qualityPassCount,
    qualityPassRate: pct(qualityPassCount, satCandidates.length),
    pass1to3,
    meanScore,
    highestScore,
    lowestScore,
    subjectNames,
    subjectStats,
    divisions,
    schoolBreakdown,
    candidates,
    topPerformers,
    atRiskCandidates,
  };
}

export function applyAnalysisFilters(analysis: AnalysisResult, filters: ExportFilters): AnalysisResult {
  const query = filters.search.trim().toLowerCase();
  const filteredCandidates = analysis.candidates.filter((c) => {
    if (filters.sex !== 'ALL' && c.sex !== filters.sex) return false;
    if (filters.division !== 'ALL' && c.division !== filters.division) return false;
    if (query) {
      const hay = `${c.name} ${c.examNumber} ${c.schoolCode}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const activeSubjects =
    filters.subject && filters.subject !== 'ALL'
      ? analysis.subjectNames.filter((s) => s === filters.subject)
      : analysis.subjectNames;

  return computeSummaryFromCandidates({
    fileName: analysis.fileName,
    detectedFormat: analysis.detectedFormat,
    examLevel: analysis.examLevel,
    schoolName: analysis.schoolName,
    schoolCenterCode: analysis.schoolCenterCode,
    subjectNames: activeSubjects,
    candidates: filteredCandidates,
  });
}
