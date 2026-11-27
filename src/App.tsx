import { useEffect, useState } from 'react';
import { ClipboardList, HelpCircle, Mic, Shield } from 'lucide-react';
import { AppView, Language } from './types';
import { TRANSLATIONS } from './lib/i18n';
import { fetchPublicMapsApiKey } from './lib/api';
import { stopSpeaking } from './lib/speech';
import { useRealtimeComplaints } from './lib/useRealtimeComplaints';
import { JalSunoLogo } from './components/JalSunoLogo';
import { VoiceReportView } from './components/VoiceReportView';
import { MyComplaintsView } from './components/MyComplaintsView';
import { HelpView } from './components/HelpView';
import { AuthorityDashboard } from './components/AuthorityDashboard';

const LANG_STORAGE_KEY = 'jalsuno_language_v1';

function loadInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'kn') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [language, setLanguage] = useState<Language>(loadInitialLanguage);
  const [prefillComplaintId, setPrefillComplaintId] = useState<string | undefined>(undefined);
  const [mapsApiKey, setMapsApiKey] = useState<string>('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const { complaints, connected, refreshComplaints, upsertLocal, removeLocal } =
    useRealtimeComplaints();

  const t = TRANSLATIONS[language];

  useEffect(() => {
    void fetchPublicMapsApiKey().then((key) => {
      if (key) setMapsApiKey(key);
    });

    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  const handleLanguageChange = (nextLang: Language) => {
    setLanguage(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  };

  const navigateTo = (nextView: AppView, complaintId?: string) => {
    stopSpeaking();
    setPrefillComplaintId(complaintId);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Demo Key Quota Banner (Case A — persists at root level if triggered) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-lg"
          >
            <JalSunoLogo className="w-8 h-8 shrink-0" />
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              JalSuno
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-semibold"
          >
            {(
              [
                { id: 'home', label: t.nav.report },
                { id: 'complaints', label: t.nav.myComplaints },
                { id: 'help', label: t.nav.help },
                { id: 'authority', label: t.nav.authority },
              ] as const
            ).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-blue-700 border-blue-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigateTo(view === 'home' ? 'complaints' : 'home')}
              className="min-h-[40px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {view === 'home' ? t.nav.myComplaints : t.nav.report}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 pb-20 md:pb-12">
        {view === 'home' && (
          <VoiceReportView
            language={language}
            mapsApiKey={mapsApiKey}
            allComplaints={complaints}
            onLanguageChange={handleLanguageChange}
            onComplaintCreated={upsertLocal}
            onComplaintDeleted={removeLocal}
            onNavigateMyComplaints={(id) => navigateTo('complaints', id)}
            onNavigateHelp={() => navigateTo('help')}
          />
        )}

        {view === 'complaints' && (
          <MyComplaintsView
            language={language}
            mapsApiKey={mapsApiKey}
            allComplaints={complaints}
            initialComplaintId={prefillComplaintId}
            onRefreshComplaints={refreshComplaints}
            onComplaintDeleted={removeLocal}
          />
        )}

        {view === 'help' && (
          <HelpView language={language} onStartReporting={() => navigateTo('home')} />
        )}

        {view === 'authority' && (
          <AuthorityDashboard
            complaints={complaints}
            mapsApiKey={mapsApiKey}
            realtimeConnected={connected}
            onComplaintsUpdated={refreshComplaints}
            onComplaintDeleted={removeLocal}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-5 flex items-center justify-between text-xs text-slate-500">
          <span>JalSuno · Voice-First Public Water Grievance Platform</span>
          <span>English · हिन्दी · ಕನ್ನಡ</span>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-4 h-16">
          {(
            [
              { id: 'home', label: t.nav.report, Icon: Mic },
              { id: 'complaints', label: t.nav.myComplaints, Icon: ClipboardList },
              { id: 'help', label: t.nav.help, Icon: HelpCircle },
              { id: 'authority', label: t.nav.authority, Icon: Shield },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                  active ? 'text-blue-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
