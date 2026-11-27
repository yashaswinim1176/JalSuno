import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Search,
  Trash2,
  Users,
  Volume2,
  Wrench,
} from 'lucide-react';
import { ComplaintRecord, ComplaintStatus, Language } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import {
  createRecognitionSession,
  extractComplaintIdFromText,
  isSpeechRecognitionSupported,
  mapSpeechError,
  speakText,
  SpeechRecognitionInstance,
  stopSpeaking,
} from '../lib/speech';
import {
  deleteComplaint,
  fetchComplaintById,
  getDeleteTokenForComplaint,
  getSavedMyComplaintIds,
} from '../lib/api';
import { getSimilarReportCountForComplaint } from '../lib/communityClusters';
import { ComplaintsMap } from './ComplaintsMap';
import { NearbyWaterOfficesCard } from './NearbyWaterOfficesCard';

interface MyComplaintsViewProps {
  language: Language;
  mapsApiKey: string;
  allComplaints: ComplaintRecord[];
  initialComplaintId?: string;
  onRefreshComplaints: () => Promise<void>;
  onComplaintDeleted: (id: string) => void;
}

const STATUS_STEPS: ComplaintStatus[] = ['Submitted', 'In Progress', 'Resolved'];

function statusStepIndex(status: ComplaintStatus): number {
  return STATUS_STEPS.indexOf(status);
}

export function MyComplaintsView({
  language,
  mapsApiKey,
  allComplaints,
  initialComplaintId,
  onRefreshComplaints,
  onComplaintDeleted,
}: MyComplaintsViewProps) {
  const t = TRANSLATIONS[language];
  const speechSupported = isSpeechRecognitionSupported();

  const [queryId, setQueryId] = useState(initialComplaintId || '');
  const [heardSpeech, setHeardSpeech] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComplaintRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletedNotice, setDeletedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => getSavedMyComplaintIds());

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Sync displayed result & device list in real time whenever WebSocket updates arrive
  useEffect(() => {
    setSavedIds(getSavedMyComplaintIds());
    if (result) {
      const liveMatch = allComplaints.find((c) => c.id === result.id);
      if (liveMatch) {
        setResult(liveMatch);
      } else {
        setResult(null);
      }
    }
  }, [allComplaints]);

  useEffect(() => {
    if (initialComplaintId) {
      setQueryId(initialComplaintId);
      void lookupComplaint(initialComplaintId, false);
    }
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, [initialComplaintId]);

  const lookupComplaint = async (rawInput: string, speakOut = true) => {
    const extracted = extractComplaintIdFromText(rawInput) || rawInput.trim().toUpperCase();
    if (!extracted) return;

    setQueryId(extracted);
    setLoading(true);
    setErrorMsg(null);
    setDeletedNotice(null);
    setConfirmDeleteId(null);

    try {
      await onRefreshComplaints();
      const found = await fetchComplaintById(extracted);
      if (!found) {
        setResult(null);
        setErrorMsg(t.complaints.notFound);
        if (speakOut) {
          speakText(t.complaints.spokenNotFound(extracted), language);
        }
        return;
      }

      setResult(found);
      if (speakOut) {
        const spoken = t.complaints.spokenStatus(
          found.id,
          t.statuses[found.status],
          found.location,
        );
        speakText(spoken, language);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteComplaint = async (id: string) => {
    setDeletingId(id);
    setErrorMsg(null);
    try {
      await deleteComplaint(id);
      onComplaintDeleted(id);
      setSavedIds(getSavedMyComplaintIds());
      setConfirmDeleteId(null);
      if (result?.id === id) {
        setResult(null);
      }
      const msg = t.complaints.deletedNotice(id);
      setDeletedNotice(msg);
      speakText(msg, language);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errors.networkError);
    } finally {
      setDeletingId(null);
    }
  };

  const startVoiceLookup = () => {
    setErrorMsg(null);
    setDeletedNotice(null);
    stopSpeaking();

    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    if (!speechSupported) {
      setErrorMsg(t.errors.unsupportedBrowser);
      return;
    }

    const session = createRecognitionSession(language);
    if (!session) {
      setErrorMsg(t.errors.unsupportedBrowser);
      return;
    }

    let finalSpoken = '';
    recognitionRef.current = session;

    session.onstart = () => setListening(true);

    session.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0]?.transcript || '';
      }
      finalSpoken = text.trim();
      setHeardSpeech(finalSpoken);
    };

    session.onerror = (event) => {
      setListening(false);
      setErrorMsg(mapSpeechError(event.error, language));
    };

    session.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      if (finalSpoken) {
        const extracted = extractComplaintIdFromText(finalSpoken);
        if (extracted) {
          void lookupComplaint(extracted, true);
        } else {
          setErrorMsg(t.complaints.notFound);
          speakText(t.complaints.spokenNotFound(finalSpoken), language);
        }
      }
    };

    try {
      session.start();
    } catch {
      setListening(false);
      setErrorMsg(t.errors.micDenied);
    }
  };

  const recentDeviceComplaints = savedIds
    .map((id) => allComplaints.find((c) => c.id === id))
    .filter((item): item is ComplaintRecord => Boolean(item));

  const similarCount = result ? getSimilarReportCountForComplaint(result, allComplaints) : 0;
  const canDeleteResult = result ? Boolean(getDeleteTokenForComplaint(result.id)) : false;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          {t.complaints.title}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">{t.complaints.subtitle}</p>
      </div>

      {/* Voice + Text Complaint ID Search Card */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center">
          <button
            type="button"
            onClick={startVoiceLookup}
            className={`min-h-[54px] px-6 rounded-2xl font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              listening
                ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25'
                : 'bg-blue-700 hover:bg-blue-800 text-white shadow-sm'
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>{listening ? t.complaints.voiceListening : t.complaints.voiceCheckLabel}</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupComplaint(queryId, true);
            }}
            className="flex-1 flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value.toUpperCase())}
                placeholder={t.complaints.inputPlaceholder}
                className="w-full min-h-[54px] pl-11 pr-4 rounded-2xl border border-slate-300 bg-slate-50/70 text-slate-900 font-mono-tabular text-base focus:bg-white focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!queryId.trim() || loading}
              className="min-h-[54px] px-6 rounded-2xl border border-blue-200 bg-violet-50 hover:bg-violet-100 text-blue-900 font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {t.complaints.checkButton}
            </button>
          </form>
        </div>

        <p className="mt-3 text-xs text-slate-500">{t.complaints.speakExampleHint}</p>

        {heardSpeech && (
          <p className="mt-3 text-sm text-slate-700">
            <span className="font-semibold text-slate-500">{t.complaints.heardLabel}:</span> “
            {heardSpeech}”
          </p>
        )}

        {deletedNotice && (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-950 text-sm"
          >
            <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <span>{deletedNotice}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Found Complaint Status Details (Live-Synced) */}
      {result && (
        <section className="bg-white border border-blue-200 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono-tabular font-semibold text-blue-700 text-sm">
                  {result.id}
                </span>
                <span aria-hidden="true">·</span>
                <span>{t.categories[result.category]}</span>
                <span aria-hidden="true">·</span>
                <span>{result.duration}</span>
              </div>
              <h2 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
                {result.location}
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-slate-700 leading-relaxed">
                {result.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  speakText(
                    t.complaints.spokenStatus(result.id, t.statuses[result.status], result.location),
                    language,
                  )
                }
                className="min-h-[44px] px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{t.home.replayAudio}</span>
              </button>

              {canDeleteResult && confirmDeleteId !== result.id && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(result.id)}
                  className="min-h-[44px] px-4 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t.complaints.deleteButton}</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline Delete Confirmation */}
          {canDeleteResult && confirmDeleteId === result.id && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-red-50 border border-red-200">
              <span className="text-sm font-semibold text-red-900">
                {t.home.confirmDeletePrompt}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={deletingId === result.id}
                  onClick={() => void handleDeleteComplaint(result.id)}
                  className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {t.complaints.confirmDeleteInline}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[42px] px-4 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  {t.home.keepComplaintButton}
                </button>
              </div>
            </div>
          )}

          {/* 3-Stage Visual Status Timeline */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {STATUS_STEPS.map((step, index) => {
              const currentIdx = statusStepIndex(result.status);
              const reached = index <= currentIdx;
              const isCurrent = index === currentIdx;
              const Icon =
                step === 'Submitted' ? Clock : step === 'In Progress' ? Wrench : CheckCircle2;

              return (
                <div
                  key={step}
                  className={`p-4 rounded-2xl border transition-colors ${
                    isCurrent
                      ? step === 'Resolved'
                        ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                        : step === 'In Progress'
                          ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                          : 'bg-blue-50/80 border-blue-300 text-blue-950'
                      : reached
                        ? 'bg-slate-50 border-slate-200 text-slate-800'
                        : 'bg-white border-slate-100 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-bold">{t.statuses[step]}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Google Map Pin when Coordinates are Resolved */}
          {typeof result.lat === 'number' && typeof result.lng === 'number' && (
            <ComplaintsMap
              apiKey={mapsApiKey}
              complaints={[result]}
              language={language}
              selectedId={result.id}
              heightClass="h-[260px]"
            />
          )}

          {/* Community Cluster Context */}
          {similarCount >= 2 && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-violet-50 border border-violet-200/80 text-violet-950 text-sm">
              <Users className="w-5 h-5 text-violet-700 shrink-0 mt-0.5" />
              <span>{t.complaints.similarCommunityNote(similarCount)}</span>
            </div>
          )}

          {/* Gemini Maps Grounding: Nearby Water Offices */}
          <NearbyWaterOfficesCard
            location={result.location}
            language={language}
            lat={result.lat}
            lng={result.lng}
          />

          {/* Timestamps */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
            <span>
              {t.complaints.filedOn}:{' '}
              <strong className="font-mono-tabular text-slate-700">
                {new Date(result.createdAt).toLocaleString()}
              </strong>
            </span>
            <span>
              {t.complaints.lastUpdated}:{' '}
              <strong className="font-mono-tabular text-slate-700">
                {new Date(result.updatedAt).toLocaleString()}
              </strong>
            </span>
          </div>
        </section>
      )}

      {/* Quick Access: Recent Complaints + Sample Lookup Shortcuts */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900">{t.complaints.recentTitle}</h2>

        {recentDeviceComplaints.length === 0 ? (
          <div className="mt-4">
            <p className="text-sm text-slate-600">{t.complaints.noRecent}</p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {['JS1001', 'JS1004', 'JS1006', 'JS1008'].map((sampleId) => (
                <button
                  key={sampleId}
                  type="button"
                  onClick={() => void lookupComplaint(sampleId, true)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50 hover:bg-blue-50/50 text-sm font-mono-tabular font-semibold text-blue-800 transition-colors cursor-pointer"
                >
                  {sampleId}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {recentDeviceComplaints.map((item) => {
              const hasToken = Boolean(getDeleteTokenForComplaint(item.id));
              return (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => void lookupComplaint(item.id, true)}
                    className="flex-1 text-left hover:text-blue-800 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-blue-700">
                        {item.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[item.category]}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{item.location}</p>
                  </button>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold ${
                        item.status === 'Resolved'
                          ? 'text-emerald-700'
                          : item.status === 'In Progress'
                            ? 'text-amber-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {t.statuses[item.status]}
                    </span>

                    {hasToken &&
                      (confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDeleteComplaint(item.id)}
                            className="min-h-[36px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            {t.home.confirmDeleteButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                          >
                            {t.home.keepComplaintButton}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`${t.complaints.deleteButton} ${item.id}`}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50 text-slate-600 hover:text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.home.confirmDeleteButton.split(' ').pop()}</span>
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
