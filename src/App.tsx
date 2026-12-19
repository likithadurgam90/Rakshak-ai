import React, { useState, useEffect } from 'react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Language, UserProfile, Complaint } from './types';
import { SOSButton } from './components/SOSButton';
import { ChatAssistant } from './components/ChatAssistant';
import { FloatingAssistant } from './components/FloatingAssistant';
import { ComplaintForm } from './components/ComplaintForm';
import { AdminDashboard } from './components/AdminDashboard';
import { LiveStudio } from './components/LiveStudio';
import { NearbyHelp } from './components/NearbyHelp';
import { MyRecords } from './components/MyRecords';
import { Toaster, toast } from 'sonner';
import {
  Shield,
  LogOut,
  LayoutDashboard,
  FilePlus,
  MessageSquare,
  Loader2,
  Leaf,
  Moon,
  Sun,
  Globe,
  Mic,
  MapPin,
  ArrowRight,
  Radio,
} from 'lucide-react';
import { cn } from './lib/utils';

type WorkspaceTab = 'chat' | 'live' | 'nearby' | 'form' | 'admin';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem('rakshak_lang') || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [customLanguage, setCustomLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem('rakshak_custom_lang') || '';
    } catch {
      return '';
    }
  });
  const [ecoMode, setEcoMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('rakshak_eco_mode');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rakshak_dark_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [formSubTab, setFormSubTab] = useState<'new' | 'history'>('new');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [extractedData, setExtractedData] = useState<Partial<Complaint>>({});

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('rakshak_dark_mode', String(darkMode));
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('eco-reduced-motion', ecoMode);
    try {
      localStorage.setItem('rakshak_eco_mode', String(ecoMode));
    } catch {
      // Ignore storage errors
    }
  }, [ecoMode]);

  const handleLanguageChange = (lang: string, customName?: string) => {
    setLanguage(lang);
    try {
      localStorage.setItem('rakshak_lang', lang);
    } catch {
      // Ignore storage errors
    }
    if (lang === 'custom' && customName) {
      setCustomLanguage(customName);
      try {
        localStorage.setItem('rakshak_custom_lang', customName);
      } catch {
        // Ignore storage errors
      }
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        try {
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            setUser(userDoc.data() as UserProfile);
          } else {
            const newUser: UserProfile = {
              uid: firebaseUser.uid,
              email: (firebaseUser.email || '').slice(0, 254),
              displayName: (firebaseUser.displayName || 'User').slice(0, 160),
              role: 'user',
              createdAt: new Date().toISOString(),
            };
            await setDoc(userRef, newUser);
            setUser(newUser);
          }
        } catch (err) {
          toast.error('Could not load user profile.');
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const login = async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
      console.error(error);
      toast.error('Sign-in failed. Please try again.');
    }
  };

  const logout = () => signOut(auth);

  const handleDataExtracted = (data: Partial<Complaint>) => {
    const validEntries = Object.entries(data).filter(
      ([, v]) => v !== undefined && v !== null && String(v).trim().length > 0
    );
    if (validEntries.length === 0) return;
    setExtractedData((prev) => ({
      ...prev,
      ...Object.fromEntries(validEntries),
    }));
    toast.success('Details added to your FIR draft.');
  };

  const handleSendTextToFir = (text: string) => {
    setExtractedData((prev) => ({
      ...prev,
      description: prev.description ? `${prev.description}\n\n${text}` : text,
    }));
    setFormSubTab('new');
    if (user) {
      setActiveTab('form');
      toast.success('Added text to FIR draft description.');
    } else {
      toast.success('Added to draft. Sign in to submit your FIR.');
    }
  };

  const handleUseLocation = (locationText: string) => {
    setExtractedData((prev) => ({ ...prev, location: locationText }));
    setFormSubTab('new');
    if (user) {
      setActiveTab('form');
      toast.success('Location added to your FIR draft.');
    } else {
      toast.success('Location saved to draft. Sign in to submit.');
    }
  };

  const extractedFields = (
    [
      ['Name', extractedData.name],
      ['Incident Type', extractedData.incidentType],
      ['Location', extractedData.location],
      ['Date & Time', extractedData.dateTime],
      ['Urgency', extractedData.urgency],
      ['Description', extractedData.description],
    ] as Array<[string, string | undefined]>
  ).filter(([, value]) => Boolean(value && value.trim().length > 0));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7] dark:bg-[#0c1210]">
        <Loader2 className="animate-spin text-teal-700 dark:text-teal-400" size={36} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f6f8f7] dark:bg-[#0c1210] text-slate-900 dark:text-slate-100 pb-24 md:pb-12">
        <Toaster position="top-center" richColors />
        <SOSButton />

        <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              Rakshak AI
            </button>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={cn(
                  'whitespace-nowrap shrink-0 py-1 transition-colors',
                  activeTab === 'chat'
                    ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Assistant
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('live')}
                className={cn(
                  'whitespace-nowrap shrink-0 py-1 transition-colors',
                  activeTab === 'live'
                    ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Voice & Live
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('nearby')}
                className={cn(
                  'whitespace-nowrap shrink-0 py-1 transition-colors',
                  activeTab === 'nearby'
                    ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Nearby Help
              </button>
            </nav>
            <button
              type="button"
              onClick={login}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              Sign in
            </button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-10">
          {activeTab === 'live' ? (
            <LiveStudio
              language={language}
              ecoMode={ecoMode}
              isAuthenticated={false}
              onRequireSignIn={login}
              onSendToFir={handleSendTextToFir}
            />
          ) : activeTab === 'nearby' ? (
            <NearbyHelp language={language} onUseLocation={handleUseLocation} />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400 text-sm font-medium">
                  <Shield size={18} />
                  <span>Multilingual Civic Safety Portal</span>
                </div>

                <h1 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  Report incidents in any language, with lower energy use.
                </h1>

                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-md">
                  Chat, hold real-time voice conversations, translate speech live, transcribe audio, and locate nearby police stations using Google Maps data.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={login}
                    className="px-5 py-3 min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
                  >
                    <span>Continue with Google to file</span>
                    <ArrowRight size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDarkMode((v) => !v)}
                    className="px-4 py-3 min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium inline-flex items-center gap-2 hover:border-teal-600 transition-colors whitespace-nowrap"
                  >
                    {darkMode ? <Sun size={16} /> : <Moon size={16} />}
                    <span>{darkMode ? 'Light' : 'OLED Dark'}</span>
                  </button>
                </div>

                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                      <Globe size={14} className="text-teal-700 dark:text-teal-400" />
                      <span>All languages</span>
                    </div>
                    <p>Auto-detect, 50+ presets, live speech translation.</p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                      <Mic size={14} className="text-teal-700 dark:text-teal-400" />
                      <span>Voice & Audio</span>
                    </div>
                    <p>Real-time voice chat plus live & file transcription.</p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                      <MapPin size={14} className="text-emerald-700 dark:text-emerald-400" />
                      <span>Maps & Eco</span>
                    </div>
                    <p>Nearby stations with Google Maps & low-carbon mode.</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col">
                <ChatAssistant
                  language={language}
                  customLanguage={customLanguage}
                  onLanguageChange={handleLanguageChange}
                  ecoMode={ecoMode}
                  onEcoModeChange={setEcoMode}
                  onDataExtracted={handleDataExtracted}
                  extractedFieldCount={extractedFields.length}
                  onOpenForm={login}
                />
              </div>
            </div>
          )}
        </main>

        {/* Mobile bottom nav for signed-out visitors */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 h-16 flex items-center justify-around px-4 z-30">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={cn(
              'flex flex-col items-center gap-1 min-w-[64px] min-h-[44px] justify-center',
              activeTab === 'chat' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            )}
          >
            <MessageSquare size={20} />
            <span className="text-[11px] font-medium">Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={cn(
              'flex flex-col items-center gap-1 min-w-[64px] min-h-[44px] justify-center',
              activeTab === 'live' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            )}
          >
            <Radio size={20} />
            <span className="text-[11px] font-medium">Live</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('nearby')}
            className={cn(
              'flex flex-col items-center gap-1 min-w-[64px] min-h-[44px] justify-center',
              activeTab === 'nearby' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            )}
          >
            <MapPin size={20} />
            <span className="text-[11px] font-medium">Nearby</span>
          </button>
        </nav>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8f7] dark:bg-[#0c1210] text-slate-900 dark:text-slate-100 pb-24 md:pb-12">
      <Toaster position="top-center" richColors />
      <SOSButton />

      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className="font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Rakshak AI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={cn(
                'whitespace-nowrap shrink-0 py-1 transition-colors',
                activeTab === 'chat'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              Assistant
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('live')}
              className={cn(
                'whitespace-nowrap shrink-0 py-1 transition-colors',
                activeTab === 'live'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              Voice & Live
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('nearby')}
              className={cn(
                'whitespace-nowrap shrink-0 py-1 transition-colors',
                activeTab === 'nearby'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              Nearby Help
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className={cn(
                'whitespace-nowrap shrink-0 py-1 transition-colors',
                activeTab === 'form'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              File FIR
            </button>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={cn(
                  'whitespace-nowrap shrink-0 py-1 transition-colors',
                  activeTab === 'admin'
                    ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Admin
              </button>
            )}
          </nav>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-6 space-y-5">
        {/* Workspace Toolbar (Eco Controls below Header) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Signed in as{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {user.displayName}
            </span>
            {extractedFields.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-teal-700 dark:text-teal-400 font-medium tabular-nums">
                  {extractedFields.length} draft field{extractedFields.length === 1 ? '' : 's'} filled
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEcoMode((v) => !v)}
              aria-pressed={ecoMode}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap min-h-[36px]',
                ecoMode
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              )}
            >
              <Leaf size={14} />
              <span>Eco mode: {ecoMode ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to OLED dark mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-600 transition-colors whitespace-nowrap min-h-[36px]"
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
              <span>{darkMode ? 'Light' : 'OLED Dark'}</span>
            </button>
          </div>
        </div>

        {activeTab === 'chat' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <ChatAssistant
                language={language}
                customLanguage={customLanguage}
                onLanguageChange={handleLanguageChange}
                ecoMode={ecoMode}
                onEcoModeChange={setEcoMode}
                onDataExtracted={handleDataExtracted}
                extractedFieldCount={extractedFields.length}
                onOpenForm={() => {
                  setFormSubTab('new');
                  setActiveTab('form');
                }}
              />
            </div>

            <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Live FIR Draft
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Speak or type in any language. Facts are extracted once per message to save energy and auto-fill your form.
                </p>
              </div>

              {extractedFields.length > 0 ? (
                <dl className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
                  {extractedFields.map(([label, val]) => (
                    <div key={label}>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 line-clamp-3">
                        {val}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="py-6 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  No details captured yet. Share what happened, where, and when in the assistant chat to populate this summary automatically.
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setFormSubTab('new');
                  setActiveTab('form');
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Open FIR Form</span>
                <ArrowRight size={16} />
              </button>
            </aside>
          </div>
        )}

        {activeTab === 'live' && (
          <LiveStudio
            language={language}
            ecoMode={ecoMode}
            isAuthenticated={true}
            onRequireSignIn={login}
            onSendToFir={handleSendTextToFir}
          />
        )}

        {activeTab === 'nearby' && (
          <NearbyHelp language={language} onUseLocation={handleUseLocation} />
        )}

        {activeTab === 'form' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 w-fit">
              <button
                type="button"
                onClick={() => setFormSubTab('new')}
                className={cn(
                  'px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap',
                  formSubTab === 'new'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                New Complaint
              </button>
              <button
                type="button"
                onClick={() => setFormSubTab('history')}
                className={cn(
                  'px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap',
                  formSubTab === 'history'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                My History
              </button>
            </div>

            {formSubTab === 'new' ? (
              <ComplaintForm
                initialData={extractedData}
                language={language}
                onComplete={() => {
                  setExtractedData({});
                  setFormSubTab('history');
                }}
              />
            ) : (
              <MyRecords onUseTextInFir={handleSendTextToFir} />
            )}
          </div>
        )}

        {activeTab === 'admin' && user.role === 'admin' && <AdminDashboard />}
      </main>

      {/* Always-accessible floating AI Assistant on non-chat tabs */}
      {activeTab !== 'chat' && (
        <FloatingAssistant
          isOpen={drawerOpen}
          onToggle={setDrawerOpen}
          language={language}
          customLanguage={customLanguage}
          onLanguageChange={handleLanguageChange}
          ecoMode={ecoMode}
          onEcoModeChange={setEcoMode}
          onDataExtracted={handleDataExtracted}
          extractedFieldCount={extractedFields.length}
          onOpenForm={() => {
            setFormSubTab('new');
            setActiveTab('form');
          }}
        />
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 h-16 flex items-center justify-around px-2 z-30">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={cn(
            'flex flex-col items-center gap-1 min-w-[56px] min-h-[44px] justify-center',
            activeTab === 'chat'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <MessageSquare size={19} />
          <span className="text-[10px] font-medium">Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('live')}
          className={cn(
            'flex flex-col items-center gap-1 min-w-[56px] min-h-[44px] justify-center',
            activeTab === 'live'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <Radio size={19} />
          <span className="text-[10px] font-medium">Live</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('nearby')}
          className={cn(
            'flex flex-col items-center gap-1 min-w-[56px] min-h-[44px] justify-center',
            activeTab === 'nearby'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <MapPin size={19} />
          <span className="text-[10px] font-medium">Nearby</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('form')}
          className={cn(
            'flex flex-col items-center gap-1 min-w-[56px] min-h-[44px] justify-center',
            activeTab === 'form'
              ? 'text-teal-700 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <FilePlus size={19} />
          <span className="text-[10px] font-medium">FIR</span>
        </button>
        {user.role === 'admin' && (
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={cn(
              'flex flex-col items-center gap-1 min-w-[56px] min-h-[44px] justify-center',
              activeTab === 'admin'
                ? 'text-teal-700 dark:text-teal-400'
                : 'text-slate-500 dark:text-slate-400'
            )}
          >
            <LayoutDashboard size={19} />
            <span className="text-[10px] font-medium">Admin</span>
          </button>
        )}
      </nav>
    </div>
  );
}
