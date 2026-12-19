import React, { useState, useEffect, useCallback } from 'react';
import { Trash2, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Complaint, SavedRecord } from '../types';
import { deleteMyRecord, fetchMyComplaints, fetchMyRecords } from '../services/recordsService';

interface Props {
  onUseTextInFir?: (text: string) => void;
}

export const MyRecords: React.FC<Props> = ({ onUseTextInFir }) => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [records, setRecords] = useState<SavedRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [c, r] = await Promise.all([fetchMyComplaints(), fetchMyRecords()]);
      setComplaints(c);
      setRecords(r);
    } catch {
      toast.error('Could not load saved history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleDeleteRecord = async (id: string) => {
    try {
      await deleteMyRecord(id);
      setRecords((prev) => prev.filter((item) => item.id !== id));
      toast.success('Record removed.');
    } catch {
      toast.error('Could not delete record.');
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center text-slate-500 gap-2 text-sm">
        <Loader2 className="animate-spin text-teal-700" size={18} />
        <span>Loading your saved records...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
          My Complaints & Saved Sessions
        </h3>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
        >
          <RefreshCw size={13} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Submitted Complaints */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Submitted complaints ({complaints.length})
        </h4>
        {complaints.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            You have not submitted any complaints yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {complaints.map((c) => (
              <div key={c.id} className="p-4 sm:p-5 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {c.status}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                  {c.id && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>ID: {c.id.slice(0, 8).toUpperCase()}</span>
                    </>
                  )}
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {c.incidentType} — {c.location || 'Unspecified location'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {c.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Voice / Translation / Transcription Records */}
      <section className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Saved voice, translations & transcripts ({records.length})
        </h4>
        {records.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            No saved audio sessions yet. Save any session from Voice & Live Studio to revisit it here.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {records.map((r) => (
              <div key={r.id} className="p-4 sm:p-5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="capitalize font-medium text-slate-700 dark:text-slate-200">
                        {r.kind}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{new Date(r.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {r.title}
                    </p>
                  </div>

                  {r.id && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteRecord(r.id!)}
                      aria-label="Delete saved record"
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap line-clamp-4">
                  {r.sourceText}
                </p>
                {r.outputText && (
                  <p className="text-xs text-teal-800 dark:text-teal-300 whitespace-pre-wrap line-clamp-4">
                    {r.outputText}
                  </p>
                )}

                {onUseTextInFir && (
                  <button
                    type="button"
                    onClick={() => onUseTextInFir(r.outputText || r.sourceText)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline pt-1"
                  >
                    <span>Copy to FIR draft</span>
                    <ArrowRight size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
