import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LogOut,
  Menu,
  X,
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Building2,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import {
  AnalysisResult,
  BrandingConfig,
  ExamLevel,
  OfficialInvite,
  ResultSubmission,
  UserProfile,
} from './types';
import { authApi, brandingApi, submissionsApi, type AuthSessionState } from './services/api';
import { parseAndAnalyzeCsv } from './utils/csvAnalyzer';
import { EdulincoreLogo, RoleAvatar } from './components/EdulincoreEmblem';
import { LandingPage } from './components/LandingPage';
import { CsvUploadWorkspace } from './components/CsvUploadWorkspace';
import { HierarchyDashboard } from './components/HierarchyDashboard';
import { AdminControllerPanel } from './components/AdminControllerPanel';
import { GoogleDrivePanel } from './components/GoogleDrivePanel';
import { AuthModal } from './components/AuthModal';
import { PortalGate } from './components/PortalGate';

type ActiveView =
  | 'home'
  | 'teacher-portal'
  | 'debs-portal'
  | 'peo-portal'
  | 'admin-portal';

type PortalTab = 'dashboard' | 'analyser' | 'drive' | 'admin-users';

const DEFAULT_BRANDING: BrandingConfig = {
  organizationName: 'Edulincore Result Analyser',
  subHeader: 'Ministry of Education · Academic Performance Analytics',
  primaryColor: '#143284',
  accentColor: '#15803D',
  footerText: 'Generated via Edulincore Result Analyser (analyser.edulincore.site)',
  logoDataUrl: '',
};

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [portalTab, setPortalTab] = useState<PortalTab>('analyser');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pendingGoogleEmail, setPendingGoogleEmail] = useState<string | null>(null);
  const [pendingInvite, setPendingInvite] = useState<OfficialInvite | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [submissions, setSubmissions] = useState<ResultSubmission[]>([]);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [rawCsvText, setRawCsvText] = useState('');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalRole, setAuthModalRole] = useState<UserProfile['role']>('teacher');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadSubmissions = useCallback(async (activeUser?: UserProfile | null) => {
    const target = activeUser === undefined ? user : activeUser;
    if (!target) {
      setSubmissions([]);
      return;
    }
    try {
      const res = await submissionsApi.list(target);
      setSubmissions(res.submissions);
    } catch {
      setSubmissions([]);
    }
  }, [user]);

  const routeToRolePortal = useCallback((role: UserProfile['role']) => {
    if (role === 'admin') {
      setActiveView('admin-portal');
      setPortalTab('admin-users');
    } else if (role === 'peo') {
      setActiveView('peo-portal');
      setPortalTab('dashboard');
    } else if (role === 'debs') {
      setActiveView('debs-portal');
      setPortalTab('dashboard');
    } else {
      setActiveView('teacher-portal');
      setPortalTab('analyser');
    }
  }, []);

  const applySessionState = useCallback(
    async (state: AuthSessionState) => {
      setPendingGoogleEmail(state.firebaseUser?.email || null);
      setPendingInvite(state.pendingInvite);
      setUser(state.profile);
      if (state.profile) {
        await loadSubmissions(state.profile);
        routeToRolePortal(state.profile.role);
      } else {
        setSubmissions([]);
      }
      setAuthReady(true);
    },
    [loadSubmissions, routeToRolePortal]
  );

  useEffect(() => {
    brandingApi
      .get()
      .then(setBranding)
      .catch(() => setBranding(DEFAULT_BRANDING));

    const unsubscribe = authApi.subscribe(
      (state) => {
        void applySessionState(state);
      },
      () => {
        setAuthReady(true);
      }
    );
    return unsubscribe;
  }, [applySessionState]);

  const handleAuthenticated = async (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setPendingInvite(null);
    await loadSubmissions(loggedInUser);
    routeToRolePortal(loggedInUser.role);
  };

  const handleLogout = async () => {
    await authApi.logout();
    setUser(null);
    setPendingGoogleEmail(null);
    setPendingInvite(null);
    setSubmissions([]);
    setAnalysis(null);
    setRawCsvText('');
    setActiveView('home');
  };

  const handleSwitchLogout = async () => {
    await authApi.logout();
    setUser(null);
    setPendingGoogleEmail(null);
    setPendingInvite(null);
    setSubmissions([]);
    setAnalysis(null);
    setRawCsvText('');
  };

  const openAuth = (
    _tab: 'login' | 'register-teacher' | 'admin-setup' = 'login',
    role: UserProfile['role'] = 'teacher'
  ) => {
    setAuthModalRole(role);
    setAuthModalOpen(true);
  };

  const handleSelectNavView = (view: ActiveView) => {
    setActiveView(view);
    if (view === 'teacher-portal') setPortalTab('analyser');
    if (view === 'debs-portal' || view === 'peo-portal') setPortalTab('dashboard');
    if (view === 'admin-portal') setPortalTab('admin-users');
  };

  const scrollToSection = (sectionId: string) => {
    setActiveView('home');
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleLoadSubmissionCsv = (
    csvText: string,
    fileName: string,
    examLevel?: ExamLevel
  ) => {
    try {
      const parsed = parseAndAnalyzeCsv(csvText, { fileName, examLevel });
      setAnalysis(parsed);
      setRawCsvText(csvText);
      setPortalTab('analyser');
    } catch {
      return;
    }
  };

  const portalNavItems: { id: ActiveView; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'teacher-portal', label: 'Guidance Portal' },
    { id: 'debs-portal', label: 'DEBS Portal' },
    { id: 'peo-portal', label: 'PEO Portal' },
    { id: 'admin-portal', label: 'Admin Portal' },
  ];

  const landingNavItems: { sectionId: string; label: string }[] = [
    { sectionId: 'home', label: 'Home' },
    { sectionId: 'features', label: 'Features' },
    { sectionId: 'about', label: 'About' },
    { sectionId: 'contact', label: 'Contact' },
  ];

  const renderCsvWorkspace = () => (
    <CsvUploadWorkspace
      user={user}
      analysis={analysis}
      rawCsvText={rawCsvText}
      branding={branding}
      onChangeBranding={setBranding}
      onAnalysisLoaded={(next, raw) => {
        setAnalysis(next);
        setRawCsvText(raw);
      }}
      onClearAnalysis={() => {
        setAnalysis(null);
        setRawCsvText('');
      }}
      onOpenAuth={openAuth}
      onRequestDriveConnect={() => setPortalTab('drive')}
      onSubmissionSuccess={loadSubmissions}
    />
  );

  const renderGoogleDrive = () => (
    <GoogleDrivePanel
      analysis={analysis}
      rawCsvText={rawCsvText}
      onRestoreCsvToAnalyser={(csv, name) => {
        try {
          const parsed = parseAndAnalyzeCsv(csv, { fileName: name });
          setAnalysis(parsed);
          setRawCsvText(csv);
          setPortalTab('analyser');
        } catch {
          return;
        }
      }}
    />
  );

  const showingLandingHeader = activeView === 'home' && !user;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleSelectNavView('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <EdulincoreLogo size={34} customLogoUrl={branding.logoDataUrl} />
            <span className="text-base sm:text-lg font-display font-bold tracking-tight text-[#143284] whitespace-nowrap shrink-0">
              Edulincore
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
            {showingLandingHeader
              ? landingNavItems.map((item) => (
                  <button
                    key={item.sectionId}
                    type="button"
                    onClick={() => scrollToSection(item.sectionId)}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                      item.sectionId === 'home'
                        ? 'text-[#143284] border-[#143284] font-semibold'
                        : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))
              : portalNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNavView(item.id)}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                      activeView === item.id
                        ? 'text-[#143284] border-[#143284] font-semibold'
                        : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {authReady && user ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => routeToRolePortal(user.role)}
                  className="hidden sm:flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                  title={`${user.role.toUpperCase()} Portal`}
                >
                  <RoleAvatar name={user.fullName} role={user.role} size={30} />
                  <span className="text-xs font-semibold text-slate-800 max-w-28 truncate">
                    {user.username}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('login', 'teacher')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#16388A] hover:bg-[#0F2766] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Portal Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1">
            {showingLandingHeader
              ? landingNavItems.map((item) => (
                  <button
                    key={item.sectionId}
                    type="button"
                    onClick={() => {
                      scrollToSection(item.sectionId);
                      setMobileMenuOpen(false);
                    }}
                    className="text-left px-3 py-2 text-sm font-medium rounded-lg text-slate-700 hover:bg-slate-50"
                  >
                    {item.label}
                  </button>
                ))
              : portalNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleSelectNavView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`text-left px-3 py-2 text-sm font-medium rounded-lg ${
                      activeView === item.id
                        ? 'bg-[#F0F6FF] text-[#143284] font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        <AnimatePresence mode="wait">
          {activeView === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {user && (
                <div className="mb-6 p-4 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm text-slate-700">
                    Signed in as <strong>{user.fullName}</strong> ({user.role.toUpperCase()}).
                  </p>
                  <button
                    type="button"
                    onClick={() => routeToRolePortal(user.role)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#16388A] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Open My Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <LandingPage
                adminClaimed={true}
                customLogoUrl={branding.logoDataUrl}
                onOpenSignIn={(role) => openAuth('login', role || 'teacher')}
                onOpenTeacherRegister={() => openAuth('register-teacher', 'teacher')}
                onSelectPortal={(portal) => handleSelectNavView(portal)}
              />
            </motion.div>
          )}

          {activeView === 'teacher-portal' && (
            <motion.div
              key="teacher-portal"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {user?.role !== 'teacher' ? (
                <div className="space-y-4">
                  <div className="max-w-xl mx-auto">
                    <button
                      type="button"
                      onClick={() => handleSelectNavView('home')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Home</span>
                    </button>
                  </div>
                  <PortalGate
                    key="gate-teacher"
                    portalRole="teacher"
                    currentUser={user}
                    pendingGoogleEmail={pendingGoogleEmail}
                    pendingInvite={pendingInvite}
                    onAuthenticated={handleAuthenticated}
                    onSessionState={(st) => { void applySessionState(st); }}
                    onSwitchUserSession={handleSwitchLogout}
                  />
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-emerald-700 text-white shrink-0">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">
                          Guidance Teacher Portal · Center {user.schoolCenterCode} · {user.district}, {user.province}
                        </p>
                        <h1 className="text-xl font-display font-bold text-slate-900 mt-0.5">
                          {user.schoolName}
                        </h1>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPortalTab('analyser')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'analyser'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Upload &amp; Submit CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('dashboard')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'dashboard'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        School Performance ({submissions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('drive')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'drive'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Google Drive
                      </button>
                    </div>
                  </div>

                  {portalTab === 'analyser' && renderCsvWorkspace()}
                  {portalTab === 'dashboard' && (
                    <HierarchyDashboard
                      user={user}
                      submissions={submissions}
                      branding={branding}
                      onRefresh={loadSubmissions}
                      onOpenAuth={openAuth}
                      onLoadSubmissionCsv={handleLoadSubmissionCsv}
                    />
                  )}
                  {portalTab === 'drive' && renderGoogleDrive()}
                </>
              )}
            </motion.div>
          )}

          {activeView === 'debs-portal' && (
            <motion.div
              key="debs-portal"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {user?.role !== 'debs' ? (
                <div className="space-y-4">
                  <div className="max-w-xl mx-auto">
                    <button
                      type="button"
                      onClick={() => handleSelectNavView('home')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Home</span>
                    </button>
                  </div>
                  <PortalGate
                    key="gate-debs"
                    portalRole="debs"
                    currentUser={user}
                    pendingGoogleEmail={pendingGoogleEmail}
                    pendingInvite={pendingInvite}
                    onAuthenticated={handleAuthenticated}
                    onSessionState={(st) => { void applySessionState(st); }}
                    onSwitchUserSession={handleSwitchLogout}
                  />
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-[#16388A] text-white shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">
                          DEBS · {user.province} Province
                        </p>
                        <h1 className="text-xl font-display font-bold text-slate-900 mt-0.5">
                          {user.district} District Portal
                        </h1>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPortalTab('dashboard')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'dashboard'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        District Summary &amp; School Ranks
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('analyser')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'analyser'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Submission Charts
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('drive')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'drive'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Google Drive
                      </button>
                    </div>
                  </div>

                  {portalTab === 'dashboard' && (
                    <HierarchyDashboard
                      user={user}
                      submissions={submissions}
                      branding={branding}
                      onRefresh={loadSubmissions}
                      onOpenAuth={openAuth}
                      onLoadSubmissionCsv={handleLoadSubmissionCsv}
                    />
                  )}
                  {portalTab === 'analyser' && renderCsvWorkspace()}
                  {portalTab === 'drive' && renderGoogleDrive()}
                </>
              )}
            </motion.div>
          )}

          {activeView === 'peo-portal' && (
            <motion.div
              key="peo-portal"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {user?.role !== 'peo' ? (
                <div className="space-y-4">
                  <div className="max-w-xl mx-auto">
                    <button
                      type="button"
                      onClick={() => handleSelectNavView('home')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Home</span>
                    </button>
                  </div>
                  <PortalGate
                    key="gate-peo"
                    portalRole="peo"
                    currentUser={user}
                    pendingGoogleEmail={pendingGoogleEmail}
                    pendingInvite={pendingInvite}
                    onAuthenticated={handleAuthenticated}
                    onSessionState={(st) => { void applySessionState(st); }}
                    onSwitchUserSession={handleSwitchLogout}
                  />
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-[#143284] text-white shrink-0">
                        <Landmark className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">
                          Provincial Education Office (PEO)
                        </p>
                        <h1 className="text-xl font-display font-bold text-slate-900 mt-0.5">
                          {user.province} Provincial Portal
                        </h1>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPortalTab('dashboard')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'dashboard'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Provincial Summary &amp; District Ranks
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('analyser')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'analyser'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Submission Charts
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('drive')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'drive'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Google Drive
                      </button>
                    </div>
                  </div>

                  {portalTab === 'dashboard' && (
                    <HierarchyDashboard
                      user={user}
                      submissions={submissions}
                      branding={branding}
                      onRefresh={loadSubmissions}
                      onOpenAuth={openAuth}
                      onLoadSubmissionCsv={handleLoadSubmissionCsv}
                    />
                  )}
                  {portalTab === 'analyser' && renderCsvWorkspace()}
                  {portalTab === 'drive' && renderGoogleDrive()}
                </>
              )}
            </motion.div>
          )}

          {activeView === 'admin-portal' && (
            <motion.div
              key="admin-portal"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {user?.role !== 'admin' ? (
                <div className="space-y-4">
                  <div className="max-w-xl mx-auto">
                    <button
                      type="button"
                      onClick={() => handleSelectNavView('home')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Home</span>
                    </button>
                  </div>
                  <PortalGate
                    key="gate-admin"
                    portalRole="admin"
                    currentUser={user}
                    pendingGoogleEmail={pendingGoogleEmail}
                    pendingInvite={pendingInvite}
                    onAuthenticated={handleAuthenticated}
                    onSessionState={(st) => { void applySessionState(st); }}
                    onSwitchUserSession={handleSwitchLogout}
                  />
                </div>
              ) : (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-slate-900 text-white shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">
                          Signed in as {user.username}
                        </p>
                        <h1 className="text-xl font-display font-bold text-slate-900 mt-0.5">
                          System Admin Controller Portal
                        </h1>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPortalTab('admin-users')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'admin-users'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Register PEO &amp; DEBS
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('dashboard')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'dashboard'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        National Overview
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('analyser')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'analyser'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        CSV Analyser
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortalTab('drive')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          portalTab === 'drive'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Google Drive
                      </button>
                    </div>
                  </div>

                  {portalTab === 'admin-users' && (
                    <AdminControllerPanel
                      currentUser={user}
                      branding={branding}
                      onUpdateBranding={setBranding}
                    />
                  )}
                  {portalTab === 'dashboard' && (
                    <HierarchyDashboard
                      user={user}
                      submissions={submissions}
                      branding={branding}
                      onRefresh={loadSubmissions}
                      onOpenAuth={openAuth}
                      onLoadSubmissionCsv={handleLoadSubmissionCsv}
                    />
                  )}
                  {portalTab === 'analyser' && renderCsvWorkspace()}
                  {portalTab === 'drive' && renderGoogleDrive()}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Edulincore Result Analyser · analyser.edulincore.site</span>
          <span>EduLinCore Technologies · support@edulincore.com</span>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        initialRole={authModalRole}
        pendingGoogleEmail={pendingGoogleEmail}
        pendingInvite={pendingInvite}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        onSessionState={(st) => { void applySessionState(st); }}
        onSwitchUserSession={handleSwitchLogout}
      />
    </div>
  );
}
