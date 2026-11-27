import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  HelpCircle,
  Keyboard,
  LocateFixed,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ChatTurn,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  ComplaintCategory,
  ComplaintDraft,
  ComplaintRecord,
  ComplaintStatus,
  Language,
} from '../types';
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
  converseWithAi,
  createComplaint,
  deleteComplaint,
  hydrateComplaintMapPins,
  reverseGeocodeLocation,
} from '../lib/api';
import { ComplaintsMap, PickedMapLocation } from './ComplaintsMap';
import { NearbyWaterOfficesCard } from './NearbyWaterOfficesCard';

interface VoiceReportViewProps {
  language: Language;
  mapsApiKey: string;
  allComplaints: ComplaintRecord[];
  onLanguageChange: (lang: Language) => void;
  onComplaintCreated: (complaint: ComplaintRecord) => void;
  onComplaintDeleted: (id: string) => void;
  onNavigateMyComplaints: (prefillId?: string) => void;
  onNavigateHelp: () => void;
}

const EMPTY_DRAFT: ComplaintDraft = {
  category: '',
  location: '',
  duration: '',
  description: '',
  rawTranscript: '',
};

const LANGUAGES: Language[] = ['en', 'hi', 'kn'];

const FAST_CONFIRM_PATTERN =
  /^(yes|yeah|yep|ok|okay|sure|confirm|register|submit|haan|han|ha|ji|theek hai|हाँ|हां|जी|ठीक है|दर्ज करें|howdu|haudu|sari|ಹೌದು|ಸರಿ|ದಾಖಲಿಸಿ|yes please|yes register|yes register it|yes register this complaint)$/i;

const FAST_CANCEL_PATTERN =
  /^(no|nope|cancel|stop|nahi|na|नहीं|रद्द|illa|beda|ಇಲ್ಲ|ಬೇಡ)$/i;

export function VoiceReportView({
  language,
  mapsApiKey,
  allComplaints,
  onLanguageChange,
  onComplaintCreated,
  onComplaintDeleted,
  onNavigateMyComplaints,
  onNavigateHelp,
}: VoiceReportViewProps) {
  const t = TRANSLATIONS[language];
  const speechSupported = isSpeechRecognitionSupported();

  const [voiceState, setVoiceState] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>(
    'idle',
  );
  const [muted, setMuted] = useState(false);
  const [showManualInput, setShowManualInput] = useState(!speechSupported);
  const [recognizedText, setRecognizedText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState<ComplaintDraft>(EMPTY_DRAFT);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [editingDraft, setEditingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [detectedLocationNote, setDetectedLocationNote] = useState<string | null>(null);
  const [pickedMapLocation, setPickedMapLocation] = useState<PickedMapLocation | null>(null);
  const [mapStatusFilter, setMapStatusFilter] = useState<ComplaintStatus | 'ALL'>('ALL');
  const [selectedMapComplaintId, setSelectedMapComplaintId] = useState<string | null>(null);

  const [registeredComplaint, setRegisteredComplaint] = useState<ComplaintRecord | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletedBanner, setDeletedBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const hasGreetedRef = useRef(false);
  const hydratedPinsRef = useRef(false);
  const finalTranscriptRef = useRef('');
  const turnsEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    turnsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns]);

  // Keep registered complaint synced with real-time updates (e.g. background geocoding or status updates)
  useEffect(() => {
    if (!registeredComplaint) return;
    const liveMatch = allComplaints.find((c) => c.id === registeredComplaint.id);
    if (liveMatch) {
      setRegisteredComplaint(liveMatch);
    }
  }, [allComplaints, registeredComplaint?.id]);

  // Hydrate any un-geocoded complaints once so the real-time map displays live pins
  useEffect(() => {
    if (!mapsApiKey || hydratedPinsRef.current) return;
    const needsGeo = allComplaints.some(
      (c) => typeof c.lat !== 'number' || typeof c.lng !== 'number',
    );
    if (needsGeo) {
      hydratedPinsRef.current = true;
      void hydrateComplaintMapPins();
    }
  }, [mapsApiKey, allComplaints]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const filteredMapComplaints = useMemo(() => {
    if (mapStatusFilter === 'ALL') return allComplaints;
    return allComplaints.filter((c) => c.status === mapStatusFilter);
  }, [allComplaints, mapStatusFilter]);

  const appendTurn = (role: 'app' | 'user', text: string): ChatTurn => {
    const turn: ChatTurn = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setTurns((prev) => [...prev, turn]);
    return turn;
  };

  const speakResponse = (text: string, onDone?: () => void) => {
    if (muted) {
      setVoiceState('idle');
      onDone?.();
      return;
    }
    speakText(text, language, {
      muted,
      onStart: () => setVoiceState('speaking'),
      onEnd: () => {
        setVoiceState('idle');
        onDone?.();
      },
    });
  };

  // --- Quick-Tap Web Speech API ---
  const startStandardListening = () => {
    setErrorMsg(null);
    setDeletedBanner(null);
    stopSpeaking();

    if (!speechSupported) {
      setShowManualInput(true);
      setErrorMsg(t.errors.unsupportedBrowser);
      return;
    }

    const session = createRecognitionSession(language);
    if (!session) {
      setShowManualInput(true);
      setErrorMsg(t.errors.unsupportedBrowser);
      return;
    }

    finalTranscriptRef.current = '';
    setInterimText('');
    recognitionRef.current = session;

    session.onstart = () => {
      setVoiceState('listening');
    };

    session.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) {
          finalChunk += text + ' ';
        } else {
          interim += text;
        }
      }
      if (finalChunk.trim()) {
        finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalChunk}`.trim();
        setRecognizedText(finalTranscriptRef.current);
      }
      setInterimText(interim.trim());
    };

    session.onerror = (event) => {
      setVoiceState('idle');
      setInterimText('');
      const friendly = mapSpeechError(event.error, language);
      setErrorMsg(friendly);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setShowManualInput(true);
      }
    };

    session.onend = () => {
      recognitionRef.current = null;
      setInterimText('');
      const captured = finalTranscriptRef.current.trim();
      if (captured) {
        void processUserMessage(captured);
      } else {
        setVoiceState('idle');
      }
    };

    try {
      session.start();
    } catch {
      setVoiceState('idle');
      setErrorMsg(t.errors.micDenied);
      setShowManualInput(true);
    }
  };

  const handleMicPress = () => {
    if (voiceState === 'listening') {
      recognitionRef.current?.stop();
      return;
    }
    if (voiceState === 'speaking') {
      stopSpeaking();
      startStandardListening();
      return;
    }
    if (voiceState === 'thinking' || submitting) {
      return;
    }

    if (registeredComplaint) {
      resetConversation();
    }

    // Start listening immediately for fast, confident registration
    if (!hasGreetedRef.current && turns.length === 0) {
      hasGreetedRef.current = true;
      appendTurn('app', t.home.welcomeSpeech);
    }
    startStandardListening();
  };

  const confirmAndRegister = async (overrideDraft?: ComplaintDraft) => {
    const active = overrideDraft || draft;
    if (!active.category || !active.location.trim()) {
      setErrorMsg(t.errors.incompleteComplaint);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setDeletedBanner(null);
    try {
      const created = await createComplaint({
        category: active.category,
        location: active.location.trim(),
        duration: active.duration.trim() || 'Not specified',
        description:
          active.description.trim() ||
          `${active.category} reported at ${active.location.trim()}`,
        rawTranscript: active.rawTranscript.trim() || active.description.trim(),
        language,
        lat: active.lat,
        lng: active.lng,
      });

      setRegisteredComplaint(created);
      setSelectedMapComplaintId(created.id);
      setAwaitingConfirmation(false);
      setEditingDraft(false);
      setConfirmingDelete(false);
      onComplaintCreated(created);

      const spoken = t.successSpeech(created.id);
      appendTurn('app', spoken);
      speakResponse(spoken);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errors.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRegistered = async () => {
    if (!registeredComplaint) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const deletedId = registeredComplaint.id;
      await deleteComplaint(deletedId);
      onComplaintDeleted(deletedId);
      setRegisteredComplaint(null);
      setConfirmingDelete(false);
      setDraft(EMPTY_DRAFT);
      setAwaitingConfirmation(false);
      const msg = t.home.deletedSuccess(deletedId);
      setDeletedBanner(msg);
      appendTurn('app', msg);
      speakResponse(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.errors.networkError);
    } finally {
      setDeleting(false);
    }
  };

  const applyResolvedCoordinates = async (lat: number, lng: number) => {
    setLocatingGps(true);
    setErrorMsg(null);
    try {
      let resolvedAddress: string | null = null;
      try {
        resolvedAddress = await reverseGeocodeLocation(lat, lng);
      } catch {
        // Gracefully fall back to readable coordinates if reverse geocoding is busy
        resolvedAddress = null;
      }

      const resolvedLocation = resolvedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setPickedMapLocation({ lat, lng, label: resolvedLocation });
      setDetectedLocationNote(resolvedLocation);
      setSelectedMapComplaintId(null);

      setDraft((prev) => {
        const next = { ...prev, location: resolvedLocation, lat, lng };
        if (next.category && next.location.trim()) {
          setAwaitingConfirmation(true);
        }
        return next;
      });
    } finally {
      setLocatingGps(false);
    }
  };

  const handleDetectGpsLocation = () => {
    setErrorMsg(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg(t.errors.gpsDenied);
      return;
    }

    setLocatingGps(true);

    const onSuccess = (pos: GeolocationPosition) => {
      void applyResolvedCoordinates(pos.coords.latitude, pos.coords.longitude);
    };

    const onFinalError = () => {
      setLocatingGps(false);
      setErrorMsg(t.errors.gpsDenied);
    };

    // Use balanced accuracy first so desktop & indoor mobile browsers resolve fast without timing out
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === 1) {
          onFinalError();
          return;
        }
        // Retry once with cached / relaxed settings before showing error
        navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 300000,
        });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleMapPickLocation = (coords: { lat: number; lng: number }) => {
    void applyResolvedCoordinates(coords.lat, coords.lng);
  };

  const processUserMessage = async (inputText: string) => {
    const cleaned = inputText.trim();
    if (!cleaned) return;

    setErrorMsg(null);
    setDeletedBanner(null);
    setRecognizedText(cleaned);
    const updatedTurns: ChatTurn[] = [
      ...turns,
      {
        id: `${Date.now()}-u`,
        role: 'user',
        text: cleaned,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    setTurns(updatedTurns);

    // Instant client-side fast-path for explicit confirmation (<200ms registration)
    if (
      awaitingConfirmation &&
      draft.category &&
      draft.location.trim() &&
      FAST_CONFIRM_PATTERN.test(cleaned)
    ) {
      await confirmAndRegister(draft);
      return;
    }

    if (awaitingConfirmation && FAST_CANCEL_PATTERN.test(cleaned)) {
      setDraft(EMPTY_DRAFT);
      setAwaitingConfirmation(false);
      appendTurn('app', t.cancelledSpeech);
      speakResponse(t.cancelledSpeech);
      return;
    }

    setVoiceState('thinking');

    try {
      const aiRes = await converseWithAi({
        transcript: cleaned,
        language,
        mode: 'register',
        conversationHistory: updatedTurns.map((item) => ({ role: item.role, text: item.text })),
        currentDraft: draft,
      });

      const detectedId = aiRes.extracted.complaintId || extractComplaintIdFromText(cleaned);
      if (aiRes.intent === 'check_status' && detectedId) {
        appendTurn('app', aiRes.reply);
        speakResponse(aiRes.reply);
        onNavigateMyComplaints(detectedId);
        return;
      }

      const mergedDraft: ComplaintDraft = {
        category: aiRes.extracted.category || draft.category,
        location: aiRes.extracted.location || draft.location,
        duration: aiRes.extracted.duration || draft.duration,
        description: aiRes.extracted.description || draft.description,
        rawTranscript: draft.rawTranscript ? `${draft.rawTranscript} | ${cleaned}` : cleaned,
        lat: draft.lat,
        lng: draft.lng,
      };
      setDraft(mergedDraft);

      if (
        aiRes.intent === 'confirm_yes' &&
        awaitingConfirmation &&
        mergedDraft.category &&
        mergedDraft.location.trim()
      ) {
        await confirmAndRegister(mergedDraft);
        return;
      }

      if (aiRes.intent === 'cancel') {
        setDraft(EMPTY_DRAFT);
        setAwaitingConfirmation(false);
        const msg = aiRes.reply || t.cancelledSpeech;
        appendTurn('app', msg);
        speakResponse(msg);
        return;
      }

      const ready = Boolean(
        aiRes.readyForConfirmation && mergedDraft.category && mergedDraft.location.trim(),
      );
      setAwaitingConfirmation(ready);
      appendTurn('app', aiRes.reply);
      speakResponse(aiRes.reply);
    } catch (err) {
      setVoiceState('idle');
      const msg = err instanceof Error ? err.message : t.errors.genericAiError;
      setErrorMsg(msg);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recognizedText.trim() || voiceState === 'thinking' || submitting) return;
    const textToSend = recognizedText.trim();
    setRecognizedText('');
    void processUserMessage(textToSend);
  };

  const resetConversation = () => {
    recognitionRef.current?.abort();
    stopSpeaking();
    hasGreetedRef.current = false;
    setVoiceState('idle');
    setTurns([]);
    setDraft(EMPTY_DRAFT);
    setDetectedLocationNote(null);
    setPickedMapLocation(null);
    setAwaitingConfirmation(false);
    setEditingDraft(false);
    setRegisteredComplaint(null);
    setConfirmingDelete(false);
    setDeletedBanner(null);
    setRecognizedText('');
    setInterimText('');
    setErrorMsg(null);
  };

  const micStatusLabel =
    voiceState === 'listening'
      ? t.home.listening
      : voiceState === 'thinking'
        ? t.home.thinking
        : voiceState === 'speaking'
          ? t.home.speaking
          : t.home.tapToSpeak;

  const micButtonCaption =
    voiceState === 'listening' ? t.home.tapToStop : t.home.tapToSpeak;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
      {/* Language Selector & Quick Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div
          role="group"
          aria-label="Language selection"
          className="inline-flex items-center gap-1.5 p-1 bg-violet-50 border border-violet-200/80 rounded-xl"
        >
          {LANGUAGES.map((langCode) => {
            const active = language === langCode;
            const pack = TRANSLATIONS[langCode];
            return (
              <button
                key={langCode}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onLanguageChange(langCode);
                }}
                className={`min-h-[44px] px-4 sm:px-5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-slate-700 hover:text-blue-800 hover:bg-white/80'
                }`}
              >
                {pack.nativeLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              if (!muted) stopSpeaking();
              setMuted((m) => !m);
            }}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={muted ? t.home.unmuteVoice : t.home.muteVoice}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-700" />}
            <span className="hidden sm:inline">{muted ? t.home.unmuteVoice : t.home.muteVoice}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateMyComplaints()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:text-blue-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 text-blue-700" />
            <span>{t.nav.myComplaints}</span>
          </button>

          <button
            type="button"
            onClick={onNavigateHelp}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-slate-800 hover:border-violet-300 hover:text-violet-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-violet-600" />
            <span>{t.nav.help}</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Citizen Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Dominant Focal Anchor: Giant Voice Stage */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center">
          <h1
            className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight max-w-md"
            style={{ textWrap: 'balance' }}
          >
            {t.home.title}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 max-w-md leading-relaxed">
            {t.home.subtitle}
          </p>

          {/* Central Giant Microphone Trigger */}
          <div className="relative my-9 flex items-center justify-center">
            {voiceState === 'listening' && (
              <>
                <span
                  aria-hidden="true"
                  className="absolute w-36 h-36 rounded-full bg-violet-400/35 animate-mic-ripple pointer-events-none"
                />
                <span
                  aria-hidden="true"
                  className="absolute w-36 h-36 rounded-full bg-blue-500/30 animate-mic-ripple-delayed pointer-events-none"
                />
              </>
            )}

            <button
              type="button"
              onClick={handleMicPress}
              disabled={voiceState === 'thinking' || submitting}
              aria-label={micStatusLabel}
              className={`relative z-10 w-36 h-36 sm:w-40 sm:h-40 rounded-full flex flex-col items-center justify-center gap-1.5 text-white transition-transform duration-150 active:scale-95 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-blue-600 cursor-pointer disabled:opacity-70 ${
                voiceState === 'listening'
                  ? 'bg-violet-600 shadow-xl shadow-violet-600/30 ring-8 ring-violet-100'
                  : voiceState === 'speaking'
                    ? 'bg-blue-600 shadow-xl shadow-blue-600/25 ring-8 ring-blue-100'
                    : 'bg-blue-700 hover:bg-blue-800 shadow-xl shadow-blue-700/25 ring-8 ring-blue-50'
              }`}
            >
              {voiceState === 'listening' ? (
                <MicOff className="w-12 h-12" />
              ) : (
                <Mic className="w-12 h-12" />
              )}
              <span className="text-xs font-semibold tracking-wide px-2">{micButtonCaption}</span>
            </button>
          </div>

          {/* Live Acoustic Status Text */}
          <div
            aria-live="polite"
            className={`text-base font-semibold ${
              voiceState === 'listening'
                ? 'text-violet-700'
                : voiceState === 'thinking'
                  ? 'text-blue-700'
                  : 'text-slate-700'
            }`}
          >
            {micStatusLabel}
          </div>

          {/* One-Tap Consented GPS Location Button */}
          <div className="mt-4 flex flex-col items-center gap-2 w-full">
            <button
              type="button"
              onClick={handleDetectGpsLocation}
              disabled={locatingGps}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-blue-300 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LocateFixed className="w-4 h-4 text-blue-700" />
              <span>{locatingGps ? t.home.detectingLocation : t.home.useGpsLocation}</span>
            </button>

            {detectedLocationNote && (
              <div className="w-full max-w-md flex items-start gap-2 text-left px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
                <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">{t.home.locationDetected}:</strong>{' '}
                  {detectedLocationNote}
                </span>
              </div>
            )}
          </div>

          {/* Live Interim Speech Preview */}
          {interimText && (
            <p className="mt-3 text-sm text-violet-700 bg-violet-50 px-4 py-2.5 rounded-xl max-w-md">
              “{interimText}”
            </p>
          )}

          {/* Deleted Confirmation Banner */}
          {deletedBanner && (
            <div
              role="status"
              className="mt-5 w-full text-left flex items-start gap-3 p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-950 text-sm"
            >
              <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <span>{deletedBanner}</span>
            </div>
          )}

          {/* Error Notice */}
          {errorMsg && (
            <div
              role="alert"
              className="mt-5 w-full text-left flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Recognized Text & Editable Correction / Manual Fallback */}
          <div className="mt-6 w-full text-left pt-6 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="recognized-speech-input"
                className="text-xs font-semibold text-slate-600"
              >
                {t.home.recognizedLabel}
              </label>
              <button
                type="button"
                onClick={() => setShowManualInput((prev) => !prev)}
                className="text-xs font-semibold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1.5 py-1 px-2 rounded-lg hover:bg-blue-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span>{showManualInput ? t.home.useVoice : t.home.typeInstead}</span>
              </button>
            </div>

            {(showManualInput || recognizedText) && (
              <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="recognized-speech-input"
                  type="text"
                  value={recognizedText}
                  onChange={(e) => setRecognizedText(e.target.value)}
                  placeholder={t.home.editPlaceholder}
                  className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 bg-slate-50/70 text-slate-900 text-sm sm:text-base focus:bg-white focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!recognizedText.trim() || voiceState === 'thinking' || submitting}
                  className="min-h-[48px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.home.sendText}</span>
                </button>
              </form>
            )}

            {/* Helpful Tap-to-Try Sample Phrases */}
            {turns.length === 0 && !registeredComplaint && (
              <div className="mt-6">
                <p className="text-xs font-semibold text-slate-500 mb-2.5">
                  {t.home.samplePromptLabel}
                </p>
                <div className="space-y-2">
                  {t.home.samples.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void processUserMessage(sample)}
                      disabled={voiceState === 'thinking'}
                      className="w-full text-left px-4 py-3 rounded-xl bg-violet-50/60 hover:bg-violet-100/70 border border-violet-200/70 text-slate-800 text-sm transition-colors cursor-pointer"
                    >
                      “{sample}”
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Dialogue + Complaint Summary & Confirmation */}
        <section className="lg:col-span-6 space-y-6">
          {/* Success Confirmation Panel with Mistaken-Registration Delete + Maps Grounding */}
          {registeredComplaint && (
            <div className="bg-white border border-blue-200 rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-bold text-slate-900">{t.home.registeredTitle}</h2>
                  <p className="mt-1 text-sm text-slate-600">{t.home.complaintIdLabel}</p>
                  <p className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-blue-700 font-mono-tabular">
                    {registeredComplaint.id}
                  </p>
                  <div className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-700 space-y-1">
                    <p>
                      <span className="font-semibold text-slate-900">{t.home.fields.category}:</span>{' '}
                      {t.categories[registeredComplaint.category]}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-900">{t.home.fields.location}:</span>{' '}
                      {registeredComplaint.location}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-900">{t.home.fields.duration}:</span>{' '}
                      {registeredComplaint.duration}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigateMyComplaints(registeredComplaint.id)}
                      className="min-h-[48px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.home.trackNow}
                    </button>
                    <button
                      type="button"
                      onClick={resetConversation}
                      className="min-h-[48px] px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t.home.startNew}</span>
                    </button>
                  </div>

                  {/* Delete If Registered By Mistake */}
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    {!confirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(true)}
                        className="min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{t.home.deleteMistake}</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200">
                        <span className="text-xs font-semibold text-red-900">
                          {t.home.confirmDeletePrompt}
                        </span>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleDeleteRegistered()}
                          className="min-h-[38px] px-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {t.home.confirmDeleteButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(false)}
                          className="min-h-[38px] px-3.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          {t.home.keepComplaintButton}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {typeof registeredComplaint.lat === 'number' &&
                typeof registeredComplaint.lng === 'number' && (
                  <ComplaintsMap
                    apiKey={mapsApiKey}
                    complaints={[registeredComplaint]}
                    language={language}
                    selectedId={registeredComplaint.id}
                    heightClass="h-[220px]"
                  />
                )}

              <NearbyWaterOfficesCard
                location={registeredComplaint.location}
                language={language}
                lat={registeredComplaint.lat}
                lng={registeredComplaint.lng}
              />
            </div>
          )}

          {/* Extracted Complaint Draft & Explicit Confirmation Box */}
          {!registeredComplaint && (draft.category || draft.location || draft.description) && (
            <div className="bg-white border border-violet-200 rounded-3xl p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">
                  {awaitingConfirmation ? t.home.confirmHeading : t.home.draftTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingDraft((e) => !e)}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t.home.editButton}</span>
                </button>
              </div>

              {editingDraft ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {t.home.fields.category}
                    </label>
                    <select
                      value={draft.category}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          category: e.target.value as ComplaintCategory | '',
                        }))
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="">—</option>
                      {COMPLAINT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {t.categories[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {t.home.fields.location}
                    </label>
                    <input
                      type="text"
                      value={draft.location}
                      onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {t.home.fields.duration}
                    </label>
                    <input
                      type="text"
                      value={draft.duration}
                      onChange={(e) => setDraft((prev) => ({ ...prev, duration: e.target.value }))}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {t.home.fields.details}
                    </label>
                    <textarea
                      rows={2}
                      value={draft.description}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, description: e.target.value }))
                      }
                      className="w-full p-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <dl className="mt-4 divide-y divide-slate-100 text-sm">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500">{t.home.fields.category}</dt>
                    <dd className="font-semibold text-slate-900 text-right">
                      {draft.category ? t.categories[draft.category] : t.home.fields.notProvided}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500">{t.home.fields.location}</dt>
                    <dd className="font-semibold text-slate-900 text-right">
                      {draft.location || t.home.fields.notProvided}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500">{t.home.fields.duration}</dt>
                    <dd className="font-semibold text-slate-900 text-right">
                      {draft.duration || t.home.fields.notProvided}
                    </dd>
                  </div>
                  <div className="py-2.5">
                    <dt className="text-slate-500 mb-1">{t.home.fields.details}</dt>
                    <dd className="text-slate-800 leading-relaxed">
                      {draft.description || t.home.fields.notProvided}
                    </dd>
                  </div>
                </dl>
              )}

              {draft.category && draft.location.trim() && (
                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void confirmAndRegister()}
                    className="flex-1 min-h-[48px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {submitting ? t.home.thinking : t.home.confirmButton}
                  </button>
                  <button
                    type="button"
                    onClick={resetConversation}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.home.cancelButton}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Voice Conversation Transcript */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">{t.home.conversationTitle}</h2>
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={resetConversation}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.home.cancelButton}</span>
                </button>
              )}
            </div>

            {turns.length === 0 ? (
              <p className="py-8 text-sm text-slate-500 leading-relaxed text-center">
                {t.home.emptyConversation}
              </p>
            ) : (
              <div className="mt-4 space-y-3.5 max-h-[360px] overflow-y-auto pr-1">
                {turns.map((turn) => {
                  const isApp = turn.role === 'app';
                  return (
                    <div
                      key={turn.id}
                      className={`flex flex-col ${isApp ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm sm:text-base leading-relaxed ${
                          isApp
                            ? 'bg-violet-50 text-slate-900 border border-violet-200/70'
                            : 'bg-blue-700 text-white'
                        }`}
                      >
                        <p>{turn.text}</p>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 px-1">
                        <span className="font-mono-tabular">{turn.timestamp}</span>
                        {isApp && (
                          <button
                            type="button"
                            onClick={() => speakResponse(turn.text)}
                            className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{t.home.replayAudio}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={turnsEndRef} />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Real-Time Interactive Google Map (Live Synced + Tap-to-Pick Location) */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <MapPin className="w-5 h-5 text-blue-700 shrink-0" />
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {t.home.liveMapTitle}
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">{t.home.liveMapSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMapStatusFilter('ALL')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mapStatusFilter === 'ALL'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.home.allStatusesLabel} ({allComplaints.length})
            </button>
            {COMPLAINT_STATUSES.map((status) => {
              const count = allComplaints.filter((c) => c.status === status).length;
              const active = mapStatusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setMapStatusFilter(status)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.statuses[status].split(' (')[0]} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <ComplaintsMap
          apiKey={mapsApiKey}
          complaints={filteredMapComplaints}
          language={language}
          selectedId={selectedMapComplaintId}
          pickedLocation={pickedMapLocation}
          onSelectComplaint={(id) => setSelectedMapComplaintId(id)}
          onTrackComplaint={(id) => onNavigateMyComplaints(id)}
          onMapPickLocation={handleMapPickLocation}
          heightClass="h-[340px] sm:h-[420px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-700" />
              <span>{t.statuses.Submitted.split(' (')[0]}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
              <span>{t.statuses['In Progress'].split(' (')[0]}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" />
              <span>{t.statuses.Resolved.split(' (')[0]}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-600" />
              <span>{t.home.locationDetected}</span>
            </span>
          </div>
          <span className="text-slate-500">{t.home.tapMapToPickHint}</span>
        </div>
      </section>
    </div>
  );
}
