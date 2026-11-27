import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { Language, MapsGroundingResult } from '../types';
import { TRANSLATIONS } from '../lib/i18n';
import { fetchNearbyWaterOffices } from '../lib/api';

interface NearbyWaterOfficesCardProps {
  location: string;
  language: Language;
  lat?: number;
  lng?: number;
}

export function NearbyWaterOfficesCard({
  location,
  language,
  lat,
  lng,
}: NearbyWaterOfficesCardProps) {
  const t = TRANSLATIONS[language];
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MapsGroundingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNearbyWaterOffices({ location, language, lat, lng });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.networkError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-4 border-t border-slate-100 space-y-3">
      {!result && (
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl border border-violet-200 bg-violet-50/70 hover:bg-violet-100/80 text-blue-900 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <MapPin className="w-4 h-4 text-violet-700 shrink-0" />
          <span>{loading ? t.home.loadingNearbyOffices : t.home.findNearbyWaterOffice}</span>
        </button>
      )}

      {error && <p className="text-xs font-medium text-red-700">{error}</p>}

      {result && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">{t.home.nearbyOfficesTitle}</h3>
            <span className="text-xs text-slate-500">Google Maps</span>
          </div>

          {result.summary && (
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {result.summary}
            </p>
          )}

          {result.places.length > 0 && (
            <ul className="divide-y divide-slate-200/80 border-t border-slate-200 pt-2">
              {result.places.map((place, index) => (
                <li key={`${place.uri}-${index}`} className="py-2.5 first:pt-1 last:pb-0">
                  <a
                    href={place.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                  >
                    <span>{place.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  {place.snippets.length > 0 && (
                    <p className="mt-1 text-xs text-slate-600">{place.snippets[0]}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
