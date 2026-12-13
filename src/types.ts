export type UserRole = 'admin' | 'peo' | 'debs' | 'teacher';

export type ExamLevel = 'Grade 7 Primary Leaving Examination' | 'Grade 12 Certificate';

export interface GenderCount {
  m: number;
  f: number;
  t: number;
}

export interface GenderRate {
  m: number;
  f: number;
  t: number;
}

export interface UserProfile {
  id: string;
  role: UserRole;
  username: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  province: string;
  district: string;
  schoolName: string;
  schoolCenterCode: string;
  status: 'active' | 'pending' | 'disabled';
  inviteId?: string;
  createdAt: string;
}

export interface OfficialInvite {
  id: string;
  role: 'peo' | 'debs';
  username: string;
  fullName: string;
  email: string;
  province: string;
  district: string;
  status: 'pending' | 'claimed' | 'disabled';
  claimedByUid: string;
  createdAt: string;
}

export interface CandidateRecord {
  id: string;
  schoolCode: string;
  examNumber: string;
  name: string;
  sex: 'F' | 'M' | 'Unknown';
  subjects: Record<string, number>;
  explicitAbsentSubjects?: string[];
  absent: boolean;
  bestFourTotal: number;
  catsTotal: number;
  grandTotal: number;
  meanScore: number;
  division: 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FAIL';
  passed: boolean;
  qualityPass: boolean;
}

export interface SubjectStats {
  subject: string;
  totalCandidates: number;
  femaleCount: number;
  maleCount: number;
  entered: GenderCount;
  sat: GenderCount;
  absent: GenderCount;
  femalePassRate: number;
  malePassRate: number;
  overallPassRate: number;
  femaleQualityPassRate: number;
  maleQualityPassRate: number;
  overallQualityPassRate: number;
  meanScore: number;
  femaleMean: number;
  maleMean: number;
  gradeDistribution: {
    div1: number;
    div2: number;
    div3: number;
    div4: number;
    fail: number;
  };
  divisions: {
    div1: GenderCount;
    div2: GenderCount;
    div3: GenderCount;
    div4: GenderCount;
    fail: GenderCount;
  };
  pass1to3: GenderRate;
}

export interface DivisionSummary {
  division: 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FAIL';
  label: string;
  females: number;
  males: number;
  total: number;
  percentage: number;
}

export interface SchoolWiseRow {
  schoolCode: string;
  schoolName: string;
  district?: string;
  province?: string;
  entered: GenderCount;
  sat: GenderCount;
  absent: GenderCount;
  div1: GenderCount;
  div2: GenderCount;
  div3: GenderCount;
  div4: GenderCount;
  fail: GenderCount;
  pass1to3: GenderRate;
  passRateOverall: number;
  qualityPassRate: number;
  meanScore: number;
}

export interface AnalysisResult {
  fileName: string;
  detectedFormat: 'ecz-g7' | 'ecz-g9-12' | 'generic-marks';
  examLevel: ExamLevel;
  schoolName: string;
  schoolCenterCode: string;
  totalCandidates: number;
  femaleCount: number;
  maleCount: number;
  entered: GenderCount;
  sat: GenderCount;
  absent: GenderCount;
  passCount: number;
  passRate: number;
  femalePassRate: number;
  malePassRate: number;
  qualityPassCount: number;
  qualityPassRate: number;
  pass1to3: GenderRate;
  meanScore: number;
  highestScore: number;
  lowestScore: number;
  subjectNames: string[];
  subjectStats: SubjectStats[];
  divisions: DivisionSummary[];
  schoolBreakdown: SchoolWiseRow[];
  candidates: CandidateRecord[];
  topPerformers: CandidateRecord[];
  atRiskCandidates: CandidateRecord[];
}

export interface SubmissionSummary {
  entered: GenderCount;
  sat: GenderCount;
  absent: GenderCount;
  pass1to3: GenderRate;
  subjectStats: SubjectStats[];
  divisions: DivisionSummary[];
  atRiskCount: number;
  rawCsvPreview?: string;
}

export interface ResultSubmission {
  id: string;
  submittedByUserId: string;
  submittedByUsername: string;
  schoolName: string;
  schoolCenterCode: string;
  province: string;
  district: string;
  examLevel: ExamLevel;
  academicYear: string;
  term: string;
  fileName: string;
  totalCandidates: number;
  femaleCount: number;
  maleCount: number;
  passRate: number;
  qualityPassRate: number;
  meanScore: number;
  summary: SubmissionSummary;
  summaryJson?: string;
  createdAt: string;
}

export interface BrandingConfig {
  organizationName: string;
  subHeader: string;
  primaryColor: string;
  accentColor: string;
  footerText: string;
  logoDataUrl: string;
}

export interface ExportFilters {
  sex: 'ALL' | 'F' | 'M';
  division: 'ALL' | 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FAIL';
  subject: string;
  search: string;
  includeCandidateTable: boolean;
  includeCharts: boolean;
  includeGuidanceNotes: boolean;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}
