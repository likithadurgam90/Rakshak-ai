import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { Complaint } from '../types';
import { Search, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

const STATUS_TABS = ['All', 'Pending', 'In Progress', 'Closed'] as const;

export const AdminDashboard: React.FC = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>('All');

  useEffect(() => {
    const q = query(collection(db, 'complaints'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Complaint));
        setComplaints(data);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'complaints');
      }
    );
    return () => unsubscribe();
  }, []);

  const updateStatus = async (id: string, status: Complaint['status']) => {
    try {
      await updateDoc(doc(db, 'complaints', id), { status });
      toast.success(`Updated status to ${status}`);
    } catch (error) {
      toast.error('Failed to update status.');
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${id}`);
    }
  };

  const filtered = complaints.filter((c) => {
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    const q = filter.trim().toLowerCase();
    const matchesText =
      !q ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.incidentType || '').toLowerCase().includes(q) ||
      (c.location || '').toLowerCase().includes(q);
    return matchesStatus && matchesText;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Admin Dashboard
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {filtered.length} of {complaints.length} complaints shown
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Search name, category, location..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="pl-9 pr-3 min-h-[40px] w-full sm:w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0',
                  statusFilter === tab
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {filtered.map((c) => (
          <article key={c.id} className="p-5 sm:p-6 flex flex-col md:flex-row gap-5">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span
                  className={cn(
                    'font-semibold',
                    c.status === 'Pending'
                      ? 'text-amber-700 dark:text-amber-400'
                      : c.status === 'In Progress'
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  )}
                >
                  {c.status}
                </span>
                <span aria-hidden="true">·</span>
                <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                {c.urgency && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        c.urgency === 'Critical'
                          ? 'text-red-700 dark:text-red-400 font-semibold'
                          : ''
                      }
                    >
                      Urgency: {c.urgency}
                    </span>
                  </>
                )}
                {c.originalLanguage && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Lang: {c.originalLanguage}</span>
                  </>
                )}
              </div>

              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                {c.incidentType} — {c.name}
              </h3>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {c.location || 'Location unspecified'}
                {c.dateTime ? ` · ${c.dateTime}` : ''}
              </p>

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                {c.description}
              </p>
            </div>

            <div className="flex flex-row md:flex-col gap-2 shrink-0 justify-start md:justify-center">
              <button
                type="button"
                onClick={() => updateStatus(c.id!, 'In Progress')}
                className="flex-1 md:flex-none min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-teal-600 dark:hover:border-teal-500 text-xs font-medium transition-colors whitespace-nowrap"
              >
                In Progress
              </button>
              <button
                type="button"
                onClick={() => updateStatus(c.id!, 'Closed')}
                className="flex-1 md:flex-none min-h-[40px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                Close Case
              </button>
            </div>
          </article>
        ))}

        {filtered.length === 0 && (
          <div className="text-center py-16 px-4">
            <AlertCircle className="mx-auto text-slate-300 dark:text-slate-600 mb-3" size={36} />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No complaints found matching your filters.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
