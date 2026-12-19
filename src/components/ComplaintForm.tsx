import React, { useState, useEffect } from 'react';
import {
  Save,
  FileText,
  CheckCircle,
  MapPin,
  User,
  Tag,
  AlertTriangle,
  LocateFixed,
  Download,
} from 'lucide-react';
import { Complaint, Language } from '../types';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

interface Props {
  initialData: Partial<Complaint>;
  language: Language;
  onComplete: (id: string) => void;
}

export const ComplaintForm: React.FC<Props> = ({ initialData, language, onComplete }) => {
  const [formData, setFormData] = useState<Partial<Complaint>>({
    name: '',
    location: '',
    incidentType: '',
    dateTime: '',
    description: '',
    status: 'Pending',
    ...initialData,
  });

  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      ...Object.fromEntries(
        Object.entries(initialData).filter(([, v]) => v !== undefined && v !== '')
      ),
    }));
  }, [initialData]);

  const missingFields = [
    !formData.name?.trim() && 'Full Name',
    !formData.incidentType?.trim() && 'Incident Type',
    !formData.location?.trim() && 'Location',
    !formData.description?.trim() && 'Description',
  ].filter(Boolean) as string[];

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
        setFormData((prev) => ({
          ...prev,
          location: prev.location?.trim() ? `${prev.location} (${coords})` : coords,
          geo: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        }));
        setLocating(false);
        toast.success('Location detected.');
      },
      () => {
        setLocating(false);
        toast.error('Could not access GPS location. Please type your location manually.');
      }
    );
  };

  const handleDownloadCopy = () => {
    const text = [
      'RAKSHAK AI — DIGITAL FIR DRAFT',
      `Name: ${formData.name || '-'}`,
      `Incident Type: ${formData.incidentType || '-'}`,
      `Location: ${formData.location || '-'}`,
      `Date & Time: ${formData.dateTime || '-'}`,
      `Urgency: ${formData.urgency || 'Not set'}`,
      `Language: ${language}`,
      '',
      'Description:',
      formData.description || '-',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rakshak-fir-draft-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Paperless draft saved.');
  };

  const handleSubmit = async () => {
    if (!auth.currentUser) {
      toast.error('Please sign in to submit your complaint.');
      return;
    }
    if (missingFields.length > 0) {
      toast.error(`Please complete: ${missingFields.join(', ')}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        userId: auth.currentUser.uid,
        name: (formData.name || '').trim().slice(0, 200),
        incidentType: (formData.incidentType || '').trim().slice(0, 100),
        description: (formData.description || '').trim().slice(0, 4000),
        originalLanguage: (language || 'auto').slice(0, 64),
        status: 'Pending',
        createdAt: new Date().toISOString(),
        timestamp: serverTimestamp(),
      };
      if (formData.location?.trim()) {
        payload.location = formData.location.trim().slice(0, 400);
      }
      if (formData.dateTime?.trim()) {
        payload.dateTime = formData.dateTime.trim().slice(0, 120);
      }
      if (formData.sentiment?.trim()) {
        payload.sentiment = formData.sentiment.trim().slice(0, 120);
      }
      if (
        formData.urgency &&
        ['Low', 'Medium', 'High', 'Critical'].includes(formData.urgency)
      ) {
        payload.urgency = formData.urgency;
      }
      if (
        formData.geo &&
        typeof formData.geo.lat === 'number' &&
        typeof formData.geo.lng === 'number'
      ) {
        payload.geo = { lat: formData.geo.lat, lng: formData.geo.lng };
      }

      const docRef = await addDoc(collection(db, 'complaints'), payload);
      toast.success(`Complaint submitted. ID: ${docRef.id.slice(0, 8).toUpperCase()}`);
      onComplete(docRef.id);
    } catch (error) {
      toast.error('Failed to submit complaint. Please try again.');
      handleFirestoreError(error, OperationType.CREATE, 'complaints');
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    { title: 'Personal', icon: <User size={18} /> },
    { title: 'Category', icon: <Tag size={18} /> },
    { title: 'Location', icon: <MapPin size={18} /> },
    { title: 'Details', icon: <FileText size={18} /> },
    { title: 'Preview', icon: <CheckCircle size={18} /> },
  ];

  const inputClass =
    'mt-1.5 block w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600';

  return (
    <div className="bg-white dark:bg-slate-900 p-5 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between gap-2 mb-6 overflow-x-auto pb-2">
        {steps.map((s, i) => {
          const active = step === i + 1;
          const done = step > i + 1;
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(i + 1)}
              className={cn(
                'flex flex-col items-center min-w-[64px] gap-1.5 transition-colors focus-visible:outline-none',
                done
                  ? 'text-teal-700 dark:text-teal-400'
                  : active
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-400 dark:text-slate-500'
              )}
            >
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center border transition-colors',
                  done
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60'
                    : active
                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600'
                    : 'border-slate-200 dark:border-slate-700'
                )}
              >
                {s.icon}
              </div>
              <span className="text-xs font-medium whitespace-nowrap">{s.title}</span>
            </button>
          );
        })}
      </div>

      <div className="min-h-[260px]">
        {step === 1 && (
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Full Name
              </span>
              <input
                type="text"
                dir="auto"
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={inputClass}
                placeholder="Enter your full name"
              />
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Need help filling this out in your language? Open AI Help at the bottom right.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Incident Type
              </span>
              <select
                value={formData.incidentType || ''}
                onChange={(e) => setFormData({ ...formData, incidentType: e.target.value })}
                className={inputClass}
              >
                <option value="">Select Type</option>
                <option value="Theft">Theft</option>
                <option value="Harassment">Harassment</option>
                <option value="Cybercrime">Cybercrime</option>
                <option value="Assault">Assault</option>
                <option value="Missing Person">Missing Person</option>
                <option value="Environmental">Environmental / Illegal Dumping</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Location
                </span>
                <button
                  type="button"
                  onClick={handleUseLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline disabled:opacity-50"
                >
                  <LocateFixed size={13} />
                  {locating ? 'Detecting...' : 'Use GPS location'}
                </button>
              </div>
              <input
                type="text"
                dir="auto"
                value={formData.location || ''}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className={inputClass}
                placeholder="Where did it happen?"
              />
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Date & Time
              </span>
              <input
                type="text"
                dir="auto"
                value={formData.dateTime || ''}
                onChange={(e) => setFormData({ ...formData, dateTime: e.target.value })}
                className={inputClass}
                placeholder="e.g., Yesterday at 5 PM"
              />
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Description
              </span>
              <textarea
                dir="auto"
                value={formData.description || ''}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={6}
                className={inputClass}
                placeholder="Describe what happened in detail..."
              />
            </label>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                Complaint Preview
              </h4>
              <button
                type="button"
                onClick={handleDownloadCopy}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                <Download size={14} />
                Save paperless copy
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Name</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {formData.name || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Incident Type</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {formData.incidentType || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Location</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {formData.location || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Date & Time</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                  {formData.dateTime || 'Not provided'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">Description</p>
                <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 whitespace-pre-wrap">
                  {formData.description || 'Not provided'}
                </p>
              </div>
            </div>

            {missingFields.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>Missing required fields: {missingFields.join(', ')}</span>
              </div>
            )}

            {formData.urgency && (
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                Detected urgency: <strong className="font-semibold">{formData.urgency}</strong>
                {formData.sentiment ? ` · Tone: ${formData.sentiment}` : ''}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 mt-8 pt-4 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1}
          className="px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
        >
          Back
        </button>

        {step < 5 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(5, s + 1))}
            className="px-6 py-2.5 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors"
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || missingFields.length > 0}
            className="px-6 py-2.5 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
          >
            <Save size={17} />
            <span>{isSubmitting ? 'Submitting...' : 'Submit Complaint'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
