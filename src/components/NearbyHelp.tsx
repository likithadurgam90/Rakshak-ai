import React, { useState } from 'react';
import { MapPin, LocateFixed, Search, ExternalLink, Loader2, Copy } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import { Language, MapsGroundingResponse } from '../types';

interface Props {
  language: Language;
  onUseLocation?: (locationText: string) => void;
}

const QUICK_QUERIES = [
  { label: 'Police stations', query: 'Nearest police stations and reporting desks' },
  { label: 'Hospitals', query: 'Nearest 24-hour emergency hospitals' },
  { label: 'Cybercrime cells', query: 'Nearest cybercrime police station or help desk' },
  { label: 'Legal aid', query: 'Free legal aid centers and women safety helplines nearby' },
];

export const NearbyHelp: React.FC<Props> = ({ language, onUseLocation }) => {
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<MapsGroundingResponse | null>(null);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        toast.success('GPS location ready for nearby search.');
      },
      () => {
        setLocating(false);
        toast.error('Could not access GPS location. You can include a city or area in your search.');
      }
    );
  };

  const runSearch = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setErrorMsg('');
    setQuery(trimmed);

    try {
      const res = await fetch('/api/maps/nearby', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          latitude: coords?.lat,
          longitude: coords?.lng,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not fetch nearby places.');
      }
      setResult(data as MapsGroundingResponse);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch nearby Google Maps data.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Nearby Help & Stations
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Find real-time police stations, hospitals, and support centers powered by Google Maps data.
          </p>
        </div>

        <button
          type="button"
          onClick={detectLocation}
          disabled={locating}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 inline-flex items-center gap-1.5 self-start whitespace-nowrap disabled:opacity-50"
        >
          <LocateFixed size={15} className="text-teal-700 dark:text-teal-400" />
          <span>
            {locating
              ? 'Detecting GPS...'
              : coords
              ? `GPS ready (${coords.lat.toFixed(2)}, ${coords.lng.toFixed(2)})`
              : 'Use my GPS'}
          </span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              dir="auto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Police stations in Banjara Hills, Hyderabad"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="submit"
            disabled={!query.trim() || loading}
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
            <span>Search</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {QUICK_QUERIES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => void runSearch(item.query)}
              disabled={loading}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-600 dark:hover:border-teal-500 transition-colors min-h-[38px]"
            >
              {item.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-5">
            {result.answer && (
              <div className="prose-compact text-slate-800 dark:text-slate-100">
                <ReactMarkdown>{result.answer}</ReactMarkdown>
              </div>
            )}

            {result.places.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Google Maps links
                </h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {result.places.map((place) => (
                    <div
                      key={place.url}
                      className="p-4 bg-[#f6f8f7] dark:bg-[#0c1210] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <a
                          href={place.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1.5"
                        >
                          <span>{place.name || 'Open in Google Maps'}</span>
                          <ExternalLink size={13} className="shrink-0" />
                        </a>
                        {place.reviewSnippets?.map((snippet, idx) => (
                          <p
                            key={idx}
                            className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed"
                          >
                            {snippet}
                          </p>
                        ))}
                      </div>

                      {onUseLocation && place.name && (
                        <button
                          type="button"
                          onClick={() => onUseLocation(place.name!)}
                          className="self-start sm:self-center px-3 py-1.5 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Copy size={13} />
                          <span>Use in FIR</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-400 dark:text-slate-500">
              {result.usedCoordinates
                ? 'Results grounded with your current GPS coordinates via Google Maps.'
                : 'Tip: Enable GPS or include your city name in the query for more accurate local results.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
