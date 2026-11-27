import { Volume2 } from 'lucide-react';
import { Language } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { speakText } from '../lib/speech';

interface HelpViewProps {
  language: Language;
  onStartReporting: () => void;
}

export function HelpView({ language, onStartReporting }: HelpViewProps) {
  const t = TRANSLATIONS[language];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t.help.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">{t.help.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onStartReporting}
          className="min-h-[48px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.nav.report}
        </button>
      </div>

      {/* 3 Simple Voice Steps */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {t.help.steps.map((step) => (
          <article
            key={step.number}
            className="bg-white border border-slate-200 rounded-3xl p-6 flex flex-col justify-between gap-5"
          >
            <div>
              <p className="text-sm font-mono-tabular font-semibold text-violet-700">
                {step.number}.
              </p>
              <h2 className="mt-2 text-lg font-bold text-slate-900 leading-snug">{step.title}</h2>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{step.body}</p>
            </div>

            {step.example && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-sm text-slate-800 italic">“{step.example}”</p>
                <button
                  type="button"
                  onClick={() => speakText(step.example!, language)}
                  className="min-h-[44px] w-full px-4 rounded-xl bg-violet-50 hover:bg-violet-100 text-blue-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-blue-700" />
                  <span>{t.help.listenExample}</span>
                </button>
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Troubleshooting Tips */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900">{t.help.troubleshootTitle}</h2>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
          {t.help.tips.map((tip) => (
            <div key={tip.title} className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">{tip.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{tip.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
