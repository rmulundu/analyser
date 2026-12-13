import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  BrandingConfig,
  ExamLevel,
  GenderCount,
  GenderRate,
  OfficialInvite,
  ResultSubmission,
  SubmissionSummary,
  UserProfile,
} from '../types';

const AUTHORIZED_ADMIN_EMAIL = 'mulunduminarm@gmail.com';

const DEFAULT_BRANDING: BrandingConfig = {
  organizationName: 'Edulincore Result Analyser',
  subHeader: 'Ministry of Education · Academic Performance Analytics',
  primaryColor: '#143284',
  accentColor: '#15803D',
  footerText: 'Generated via Edulincore Result Analyser (analyser.edulincore.site)',
  logoDataUrl: '',
};

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,48}$/.test(username);
}

function normalizeGenderCount(g: Partial<GenderCount> | undefined): GenderCount {
  return {
    m: Math.max(0, Math.round(Number(g?.m || 0))),
    f: Math.max(0, Math.round(Number(g?.f || 0))),
    t: Math.max(0, Math.round(Number(g?.t || 0))),
  };
}

function normalizeGenderRate(g: Partial<GenderRate> | undefined): GenderRate {
  const clamp = (v: unknown) => {
    const n = Number(v || 0);
    if (!Number.isFinite(n)) return 0;
    return Math.min(100, Math.max(0, Number(n.toFixed(2))));
  };
  return {
    m: clamp(g?.m),
    f: clamp(g?.f),
    t: clamp(g?.t),
  };
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

function docToUserProfile(id: string, data: Record<string, unknown>): UserProfile {
  return {
    id,
    role: (data.role as UserProfile['role']) || 'teacher',
    username: String(data.username || ''),
    fullName: String(data.fullName || ''),
    email: String(data.email || ''),
    phoneNumber: String(data.phoneNumber || ''),
    province: String(data.province || ''),
    district: String(data.district || ''),
    schoolName: String(data.schoolName || ''),
    schoolCenterCode: String(data.schoolCenterCode || ''),
    status: (data.status as UserProfile['status']) || 'active',
    inviteId: typeof data.inviteId === 'string' ? data.inviteId : '',
    createdAt: tsToIso(data.createdAt),
  };
}

function docToOfficialInvite(id: string, data: Record<string, unknown>): OfficialInvite {
  return {
    id,
    role: (data.role as 'peo' | 'debs') || 'debs',
    username: String(data.username || ''),
    fullName: String(data.fullName || ''),
    email: String(data.email || ''),
    province: String(data.province || ''),
    district: String(data.district || ''),
    status: (data.status as OfficialInvite['status']) || 'pending',
    claimedByUid: String(data.claimedByUid || ''),
    createdAt: tsToIso(data.createdAt),
  };
}

export interface AuthSessionState {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  pendingInvite: OfficialInvite | null;
}

async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return docToUserProfile(snap.id, snap.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

async function fetchPendingInviteForEmail(emailLower: string): Promise<OfficialInvite | null> {
  const path = 'officialInvites';
  try {
    const q = query(
      collection(db, path),
      where('email', '==', emailLower),
      limit(10)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const invite = docToOfficialInvite(d.id, d.data());
      if (invite.status === 'pending') {
        return invite;
      }
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function ensureBootstrapAdminProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const emailLower = (fbUser.email || '').trim().toLowerCase();
  const uid = fbUser.uid;
  const adminRef = doc(db, 'admins', uid);
  const userRef = doc(db, 'users', uid);

  try {
    const [adminSnap, userSnap] = await Promise.all([getDoc(adminRef), getDoc(userRef)]);
    if (userSnap.exists()) {
      return docToUserProfile(userSnap.id, userSnap.data());
    }

    const batch = writeBatch(db);
    if (!adminSnap.exists()) {
      batch.set(adminRef, {
        uid,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
    }
    const fullName = cleanStr(fbUser.displayName || 'System Administrator', 100) || 'System Administrator';
    batch.set(userRef, {
      uid,
      role: 'admin',
      username: 'sysadmin',
      fullName,
      email: emailLower,
      phoneNumber: '',
      province: '',
      district: '',
      schoolName: 'Edulincore Central Control',
      schoolCenterCode: 'SYS-001',
      status: 'active',
      inviteId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const created = await getDoc(userRef);
    return docToUserProfile(created.id, created.data() || {});
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

async function resolveSessionForFirebaseUser(fbUser: FirebaseUser): Promise<AuthSessionState> {
  const emailLower = (fbUser.email || '').trim().toLowerCase();
  if (!fbUser.emailVerified || !emailLower) {
    return { firebaseUser: fbUser, profile: null, pendingInvite: null };
  }

  let profile = await fetchUserProfile(fbUser.uid);
  if (!profile && emailLower === AUTHORIZED_ADMIN_EMAIL) {
    profile = await ensureBootstrapAdminProfile(fbUser);
  }
  if (profile) {
    if (profile.status === 'disabled') {
      await signOut(auth);
      throw new Error('This account has been disabled by the System Administrator.');
    }
    return { firebaseUser: fbUser, profile, pendingInvite: null };
  }

  const pendingInvite = await fetchPendingInviteForEmail(emailLower);
  return { firebaseUser: fbUser, profile: null, pendingInvite };
}

export const authApi = {
  subscribe: (onChange: (state: AuthSessionState) => void, onError?: (err: Error) => void) => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        onChange({ firebaseUser: null, profile: null, pendingInvite: null });
        return;
      }
      try {
        const state = await resolveSessionForFirebaseUser(fbUser);
        onChange(state);
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error('Authentication check failed.'));
        onChange({ firebaseUser: null, profile: null, pendingInvite: null });
      }
    });
  },

  signInWithGoogle: async (expectedRole?: UserProfile['role']): Promise<AuthSessionState> => {
    let result;
    try {
      result = await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Google sign-in popup was closed before completing sign-in.');
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Sign-in popup was blocked by your browser. Allow popups for this site and retry.');
      }
      throw err;
    }

    const fbUser = result.user;
    const emailLower = (fbUser.email || '').trim().toLowerCase();
    if (!fbUser.emailVerified || !emailLower) {
      await signOut(auth);
      throw new Error('A verified Google email account is required.');
    }

    if (expectedRole === 'admin' && emailLower !== AUTHORIZED_ADMIN_EMAIL) {
      await signOut(auth);
      throw new Error('System Admin access is restricted to the authorized administrator Google account.');
    }

    const state = await resolveSessionForFirebaseUser(fbUser);
    if (state.profile && expectedRole && state.profile.role !== expectedRole) {
      await signOut(auth);
      throw new Error(
        `This Google account is registered as ${state.profile.role.toUpperCase()}, not ${expectedRole.toUpperCase()}.`
      );
    }
    return state;
  },

  registerTeacherProfile: async (payload: {
    schoolName: string;
    schoolCenterCode: string;
    province: string;
    district: string;
    username: string;
    phoneNumber: string;
    fullName?: string;
  }): Promise<UserProfile> => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || !fbUser.email) {
      throw new Error('Please sign in with Google first.');
    }

    const schoolName = cleanStr(payload.schoolName, 140);
    const schoolCenterCode = cleanStr(payload.schoolCenterCode, 40);
    const province = cleanStr(payload.province, 60);
    const district = cleanStr(payload.district, 60);
    const username = cleanStr(payload.username, 48);
    const phoneNumber = cleanStr(payload.phoneNumber, 32);
    const fullName = cleanStr(payload.fullName || fbUser.displayName || username, 100);
    const emailLower = fbUser.email.trim().toLowerCase().slice(0, 120);

    if (!schoolName || !schoolCenterCode || !province || !district || !username || !phoneNumber) {
      throw new Error('All Guidance Teacher school registration fields are required.');
    }
    if (!isValidUsername(username)) {
      throw new Error('Username must be 3-48 characters (letters, numbers, . _ -).');
    }

    const userRef = doc(db, 'users', fbUser.uid);
    try {
      await setDoc(userRef, {
        uid: fbUser.uid,
        role: 'teacher',
        username,
        fullName,
        email: emailLower,
        phoneNumber,
        province,
        district,
        schoolName,
        schoolCenterCode,
        status: 'active',
        inviteId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const snap = await getDoc(userRef);
      return docToUserProfile(snap.id, snap.data() || {});
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`);
    }
  },

  activateOfficialProfile: async (payload: {
    invite: OfficialInvite;
    username: string;
    fullName?: string;
    phoneNumber?: string;
  }): Promise<UserProfile> => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || !fbUser.email) {
      throw new Error('Please sign in with Google first.');
    }
    const emailLower = fbUser.email.trim().toLowerCase().slice(0, 120);
    if (emailLower !== payload.invite.email.toLowerCase()) {
      throw new Error('Your signed-in Google email does not match the official authorization.');
    }

    const username = cleanStr(payload.username || payload.invite.username, 48);
    if (!isValidUsername(username)) {
      throw new Error('Username must be 3-48 characters (letters, numbers, . _ -).');
    }
    const fullName = cleanStr(payload.fullName || payload.invite.fullName || fbUser.displayName || username, 100);
    const phoneNumber = cleanStr(payload.phoneNumber || '', 32);

    const userRef = doc(db, 'users', fbUser.uid);
    const inviteRef = doc(db, 'officialInvites', payload.invite.id);

    try {
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: fbUser.uid,
        role: payload.invite.role,
        username,
        fullName,
        email: emailLower,
        phoneNumber,
        province: cleanStr(payload.invite.province, 60),
        district: payload.invite.role === 'debs' ? cleanStr(payload.invite.district, 60) : '',
        schoolName: '',
        schoolCenterCode: '',
        status: 'active',
        inviteId: payload.invite.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(inviteRef, {
        status: 'claimed',
        claimedByUid: fbUser.uid,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const snap = await getDoc(userRef);
      return docToUserProfile(snap.id, snap.data() || {});
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
    }
  },

  logout: async () => {
    await signOut(auth);
  },
};

export const adminApi = {
  listDirectory: async (): Promise<{ users: UserProfile[]; invites: OfficialInvite[] }> => {
    try {
      const [usersSnap, invitesSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(200))),
        getDocs(query(collection(db, 'officialInvites'), limit(200))),
      ]);
      const users = usersSnap.docs
        .map((d) => docToUserProfile(d.id, d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const invites = invitesSnap.docs
        .map((d) => docToOfficialInvite(d.id, d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { users, invites };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  },

  createOfficialInvite: async (payload: {
    role: 'peo' | 'debs';
    username: string;
    fullName: string;
    email: string;
    province: string;
    district?: string;
  }): Promise<OfficialInvite> => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('System Admin sign-in required.');

    const username = cleanStr(payload.username, 48);
    const fullName = cleanStr(payload.fullName || username, 100);
    const email = cleanStr(payload.email, 120).toLowerCase();
    const province = cleanStr(payload.province, 60);
    const district = payload.role === 'debs' ? cleanStr(payload.district || '', 60) : '';

    if (!isValidUsername(username)) {
      throw new Error('Username must be 3-48 characters (letters, numbers, . _ -).');
    }
    if (!email || !email.includes('@')) {
      throw new Error('Valid official Google email address is required.');
    }
    if (!province || (payload.role === 'debs' && !district)) {
      throw new Error('Province and District (for DEBS) are required.');
    }

    const id = crypto.randomUUID();
    const ref = doc(db, 'officialInvites', id);
    try {
      await setDoc(ref, {
        role: payload.role,
        username,
        fullName,
        email,
        province,
        district,
        status: 'pending',
        claimedByUid: '',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const snap = await getDoc(ref);
      return docToOfficialInvite(snap.id, snap.data() || {});
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `officialInvites/${id}`);
    }
  },

  updateUser: async (
    id: string,
    payload: {
      status?: 'active' | 'pending' | 'disabled';
      province?: string;
      district?: string;
    }
  ): Promise<void> => {
    const ref = doc(db, 'users', id);
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (payload.status) updates.status = payload.status;
    if (payload.province !== undefined) updates.province = cleanStr(payload.province, 60);
    if (payload.district !== undefined) updates.district = cleanStr(payload.district, 60);

    try {
      await updateDoc(ref, updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${id}`);
    }
  },

  deleteUser: async (id: string): Promise<void> => {
    try {
      await deleteDoc(doc(db, 'users', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${id}`);
    }
  },

  deleteInvite: async (id: string): Promise<void> => {
    try {
      await deleteDoc(doc(db, 'officialInvites', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `officialInvites/${id}`);
    }
  },
};

export const submissionsApi = {
  list: async (user: UserProfile | null): Promise<{ submissions: ResultSubmission[] }> => {
    if (!user) return { submissions: [] };
    const path = 'submissions';
    try {
      let q;
      if (user.role === 'admin') {
        q = query(collection(db, path), limit(250));
      } else if (user.role === 'peo') {
        q = query(collection(db, path), where('province', '==', user.province), limit(250));
      } else if (user.role === 'debs') {
        q = query(
          collection(db, path),
          where('province', '==', user.province),
          where('district', '==', user.district),
          limit(250)
        );
      } else {
        q = query(
          collection(db, path),
          where('submittedByUserId', '==', user.id),
          limit(100)
        );
      }

      const snap = await getDocs(q);
      const submissions = snap.docs
        .map((d) => {
          const r = d.data();
          return {
            id: d.id,
            submittedByUserId: String(r.submittedByUserId || ''),
            submittedByUsername: String(r.submittedByUsername || ''),
            schoolName: String(r.schoolName || ''),
            schoolCenterCode: String(r.schoolCenterCode || ''),
            province: String(r.province || ''),
            district: String(r.district || ''),
            examLevel: (r.examLevel as ExamLevel) || 'Grade 7 Primary Leaving Examination',
            academicYear: String(r.academicYear || ''),
            term: String(r.term || ''),
            fileName: String(r.fileName || ''),
            totalCandidates: Number(r.totalCandidates || 0),
            femaleCount: Number(r.femaleCount || 0),
            maleCount: Number(r.maleCount || 0),
            passRate: Number(r.passRate || 0),
            qualityPassRate: Number(r.qualityPassRate || 0),
            meanScore: Number(r.meanScore || 0),
            summary: (r.summary as SubmissionSummary) || {
              entered: { m: 0, f: 0, t: 0 },
              sat: { m: 0, f: 0, t: 0 },
              absent: { m: 0, f: 0, t: 0 },
              pass1to3: { m: 0, f: 0, t: 0 },
              subjectStats: [],
              divisions: [],
              atRiskCount: 0,
            },
            createdAt: tsToIso(r.createdAt),
          } satisfies ResultSubmission;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return { submissions };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  create: async (
    user: UserProfile,
    payload: {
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
    }
  ): Promise<{ submission: ResultSubmission }> => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Authentication required.');

    const id = crypto.randomUUID();
    const schoolName = cleanStr(payload.schoolName, 140);
    const schoolCenterCode = cleanStr(payload.schoolCenterCode, 40);
    const province = cleanStr(payload.province, 60);
    const district = cleanStr(payload.district, 60);

    if (!schoolName || !schoolCenterCode || !province || !district || payload.totalCandidates <= 0) {
      throw new Error('School name, center code, province, district, and candidate results are required.');
    }

    const cleanSummary: SubmissionSummary = {
      entered: normalizeGenderCount(payload.summary.entered),
      sat: normalizeGenderCount(payload.summary.sat),
      absent: normalizeGenderCount(payload.summary.absent),
      pass1to3: normalizeGenderRate(payload.summary.pass1to3),
      subjectStats: (payload.summary.subjectStats || []).slice(0, 40),
      divisions: (payload.summary.divisions || []).slice(0, 10),
      atRiskCount: Math.max(0, Math.round(Number(payload.summary.atRiskCount || 0))),
      ...(payload.summary.rawCsvPreview
        ? { rawCsvPreview: payload.summary.rawCsvPreview.slice(0, 140000) }
        : {}),
    };

    const docBody = {
      submittedByUserId: uid,
      submittedByUsername: cleanStr(user.username || 'user', 48),
      schoolName,
      schoolCenterCode,
      province,
      district,
      examLevel: cleanStr(payload.examLevel, 60),
      academicYear: cleanStr(payload.academicYear, 16) || '2026',
      term: cleanStr(payload.term, 40) || 'Final Examination',
      fileName: cleanStr(payload.fileName, 160) || 'results.csv',
      totalCandidates: Math.max(1, Math.round(payload.totalCandidates)),
      femaleCount: Math.max(0, Math.round(payload.femaleCount)),
      maleCount: Math.max(0, Math.round(payload.maleCount)),
      passRate: Math.min(100, Math.max(0, Number(payload.passRate.toFixed(2)))),
      qualityPassRate: Math.min(100, Math.max(0, Number(payload.qualityPassRate.toFixed(2)))),
      meanScore: Math.min(10000, Math.max(0, Number(payload.meanScore.toFixed(2)))),
      summary: cleanSummary,
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'submissions', id), docBody);
      return {
        submission: {
          ...docBody,
          id,
          examLevel: payload.examLevel,
          createdAt: new Date().toISOString(),
        },
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `submissions/${id}`);
    }
  },

  remove: async (id: string): Promise<void> => {
    try {
      await deleteDoc(doc(db, 'submissions', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `submissions/${id}`);
    }
  },
};

export const brandingApi = {
  get: async (): Promise<BrandingConfig> => {
    try {
      const snap = await getDoc(doc(db, 'branding', 'default'));
      if (!snap.exists()) return DEFAULT_BRANDING;
      const d = snap.data();
      return {
        organizationName: String(d.organizationName || DEFAULT_BRANDING.organizationName),
        subHeader: String(d.subHeader || DEFAULT_BRANDING.subHeader),
        primaryColor: String(d.primaryColor || DEFAULT_BRANDING.primaryColor),
        accentColor: String(d.accentColor || DEFAULT_BRANDING.accentColor),
        footerText: String(d.footerText || DEFAULT_BRANDING.footerText),
        logoDataUrl: String(d.logoDataUrl || ''),
      };
    } catch {
      return DEFAULT_BRANDING;
    }
  },

  update: async (payload: BrandingConfig): Promise<BrandingConfig> => {
    const clean: BrandingConfig = {
      organizationName: cleanStr(payload.organizationName || DEFAULT_BRANDING.organizationName, 120),
      subHeader: cleanStr(payload.subHeader || '', 180),
      primaryColor: /^#[0-9A-Fa-f]{6}$/.test(payload.primaryColor || '')
        ? payload.primaryColor
        : DEFAULT_BRANDING.primaryColor,
      accentColor: /^#[0-9A-Fa-f]{6}$/.test(payload.accentColor || '')
        ? payload.accentColor
        : DEFAULT_BRANDING.accentColor,
      footerText: cleanStr(payload.footerText || '', 200),
      logoDataUrl:
        typeof payload.logoDataUrl === 'string' &&
        (payload.logoDataUrl === '' || payload.logoDataUrl.startsWith('data:image/'))
          ? payload.logoDataUrl.slice(0, 480000)
          : '',
    };

    try {
      await setDoc(doc(db, 'branding', 'default'), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
      return clean;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'branding/default');
    }
  },
};
