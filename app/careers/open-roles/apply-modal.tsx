'use client';

import { useState, useRef, useEffect, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, Upload, User, UserRound, Mail, Phone, MapPin, Briefcase, IndianRupee, Megaphone, FileText, Link2, Calendar, Type, Hash, AlignLeft } from 'lucide-react';
import { jobIconFor } from '@/lib/job-icons';
import { BUILTIN_API_KEYS, DEFAULT_FORM_CONFIG, fieldMaxLength, validateField, type FormConfig, type FormField } from '@/lib/application-form';
import { extractCvDetails } from '@/lib/cv-autofill';

// Job applications are saved in HandyHyr only. /api/applications passes the form and the CV file on to it.
const MAX_CV_BYTES = 10 * 1024 * 1024;

// The form layout comes from the admin. Fetched once per page load and shared,
// so starting the fetch early (see prefetchApplicationForm) avoids any wait.
let cachedConfig: FormConfig | null = null;
let inflight: Promise<FormConfig> | null = null;

export function prefetchApplicationForm(): Promise<FormConfig> {
  if (cachedConfig) return Promise.resolve(cachedConfig);
  inflight ??= fetch('/api/application-form')
    .then(async r => {
      const data = r.ok ? await r.json() : null;
      if (!data?.config?.fields) throw new Error('bad config');
      cachedConfig = data.config as FormConfig;
      return cachedConfig;
    })
    .catch(() => DEFAULT_FORM_CONFIG)
    .finally(() => { inflight = null; });
  return inflight;
}

type IconType = ComponentType<{ size?: number | string; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
const BUILTIN_ICONS: Record<string, IconType> = {
  firstName: User, lastName: User, email: Mail, phone: Phone, location: MapPin, gender: UserRound,
  experience: Briefcase, currentSalary: IndianRupee, expectedSalary: IndianRupee, hearAbout: Megaphone,
};
const TYPE_ICONS: Record<string, IconType> = {
  text: Type, email: Mail, tel: Phone, number: Hash, url: Link2, date: Calendar, select: AlignLeft, textarea: AlignLeft,
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function ApplyModal({ jobTitle, onClose }: { jobTitle: string; onClose: () => void }) {
  const [config, setConfig] = useState<FormConfig | null>(cachedConfig);
  const [values, setValues] = useState<Record<string, string>>({});
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle'|'submitting'|'done'|'error'>('idle');
  const [serverMsg, setServerMsg] = useState('');
  // Keyed by DOM id (e.g. am-lastName, am-dob-day) so every field can show its own error.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dobParts, setDobParts] = useState({ y: '', m: '', d: '' });
  // Filling the form from the CV: 'reading' while the PDF is being read, 'done' once something was filled, 'none' when nothing could be read.
  const [autofill, setAutofill] = useState<{ state: 'idle' | 'reading' | 'done' | 'none'; labels: string[] }>({ state: 'idle', labels: [] });
  const autofillRun = useRef(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const focused = useRef(false);

  useEffect(() => {
    let live = true;
    if (!config) prefetchApplicationForm().then(c => { if (live) setConfig(c); });
    return () => { live = false; };
  }, [config]);

  useEffect(() => {
    if (!config || focused.current) return;
    focused.current = true;
    overlayRef.current?.querySelector<HTMLElement>('.am-form input:not([type=file]), .am-form select, .am-form textarea')?.focus({ preventScroll: true });
  }, [config]);

  useEffect(() => {
    const scrollY = window.scrollY;
    // Pin the overlay exactly below the sticky navbar (measured live, not guessed)
    const updateTop = () => {
      const nav = document.querySelector('.hn-shell');
      const h = nav ? Math.ceil(nav.getBoundingClientRect().height) : 89;
      overlayRef.current?.style.setProperty('--am-top', `${h}px`);
    };
    updateTop();
    const nav = document.querySelector('.hn-shell');
    const ro = nav ? new ResizeObserver(updateTop) : null;
    if (nav && ro) ro.observe(nav);
    // Freeze the background at current scroll position
    document.body.style.overflow = 'hidden';
    // Remove will-change:transform from page wrapper so position:fixed uses the viewport
    const main = document.querySelector<HTMLElement>('main.hp-wrap');
    const prevWillChange = main?.style.willChange ?? '';
    const prevTransform = main?.style.transform ?? '';
    if (main) { main.style.willChange = 'auto'; main.style.transform = 'none'; }
    return () => {
      ro?.disconnect();
      document.body.style.overflow = '';
      if (main) { main.style.willChange = prevWillChange; main.style.transform = prevTransform; }
      window.scrollTo(0, scrollY);
    };
  }, []);

  const visible = (config?.fields ?? []).filter(field => field.visible);
  const sections = (config?.sections ?? [])
    .map(section => ({ ...section, fields: visible.filter(field => field.section === section.id) }))
    .filter(section => section.fields.length > 0);
  // The latest form state, for the CV reader below (it finishes after the render that started it).
  const latest = useRef({ values, visible, dobParts });
  latest.current = { values, visible, dobParts };
  const requiredFields = visible.filter(field => field.required);
  const isFilled = (field: FormField) => field.type === 'file' ? Boolean(cvFile) : (values[field.id] ?? '').trim() !== '';
  const filled = requiredFields.filter(isFilled).length;

  const val = (id: string) => values[id] ?? '';
  const clearError = (...ids: string[]) => setFieldErrors(errors => {
    const next = { ...errors };
    for (const id of ids) delete next[id];
    return next;
  });
  const setVal = (id: string, value: string) => {
    clearError(`am-${id}`, 'am-dob-day');
    setServerMsg('');
    if (status === 'error') setStatus('idle');
    setValues(v => ({ ...v, [id]: value }));
  };

  const updateDob = (id: string, next: { y: string; m: string; d: string }) => {
    const daysInMonth = next.y && next.m ? new Date(Number(next.y), Number(next.m), 0).getDate() : 31;
    const parts = { ...next, d: next.d && Number(next.d) > daysInMonth ? '' : next.d };
    setDobParts(parts);
    setVal(id, parts.y && parts.m && parts.d ? `${parts.y}-${parts.m}-${parts.d}` : '');
  };

  // Once a PDF CV is chosen, read it in the browser and fill the empty fields we can recognise.
  // Anything the applicant has already typed is left alone, and every filled value can still be edited.
  const autofillFromCv = async (file: File) => {
    const run = ++autofillRun.current;
    if (!/\.pdf$/i.test(file.name)) { setAutofill({ state: 'idle', labels: [] }); return; }
    setAutofill({ state: 'reading', labels: [] });
    const details = await extractCvDetails(file);
    if (run !== autofillRun.current) return; // a newer file was chosen meanwhile
    if (!details) { setAutofill({ state: 'none', labels: [] }); return; }
    const { values: current, visible: fields, dobParts: dob } = latest.current;
    const patch: Record<string, string> = {};
    const labels: string[] = [];
    const put = (id: string, value?: string) => {
      const field = fields.find(item => item.id === id);
      if (!value || !field || (current[id] ?? '').trim() !== '') return;
      patch[id] = value.slice(0, fieldMaxLength(field));
      labels.push(field.label);
    };
    put('firstName', details.firstName);
    put('lastName', details.lastName);
    put('email', details.email);
    put('phone', details.phone);
    put('location', details.location);
    if (details.dob && !dob.y && !dob.m && !dob.d) {
      const before = labels.length;
      put('dob', `${details.dob.y}-${details.dob.m}-${details.dob.d}`);
      if (labels.length > before) setDobParts(details.dob);
    }
    if (labels.length === 0) { setAutofill({ state: 'none', labels: [] }); return; }
    setValues(v => {
      const next = { ...v };
      for (const [id, value] of Object.entries(patch)) if ((next[id] ?? '').trim() === '') next[id] = value;
      return next;
    });
    clearError(...Object.keys(patch).map(id => (id === 'dob' ? 'am-dob-day' : `am-${id}`)));
    setAutofill({ state: 'done', labels });
  };

  const thisYear = new Date().getFullYear();
  const birthYears = Array.from({ length: 63 }, (_, i) => String(thisYear - 18 - i));
  const dayCount = dobParts.y && dobParts.m ? new Date(Number(dobParts.y), Number(dobParts.m), 0).getDate() : 31;
  const RoleIcon = jobIconFor(null, jobTitle);

  // Every problem with the form, in the order fields appear on screen.
  const collectProblems = (): { field: string; message: string }[] => {
    const problems: { field: string; message: string }[] = [];
    for (const section of sections) {
      for (const field of section.fields) {
        const id = field.type === 'dob' ? 'am-dob-day' : `am-${field.id}`;
        if (field.type === 'file') {
          if (!cvFile) { if (field.required) problems.push({ field: id, message: 'Please attach your CV (PDF, DOC or DOCX).' }); continue; }
          const ext = cvFile.name.split('.').pop()?.toLowerCase() ?? '';
          if (!['pdf', 'doc', 'docx'].includes(ext)) { problems.push({ field: id, message: 'CV must be a PDF, DOC or DOCX file.' }); continue; }
          if (cvFile.size > MAX_CV_BYTES) { problems.push({ field: id, message: 'Your CV must be 10 MB or smaller.' }); continue; }
          continue;
        }
        const message = validateField(field, val(field.id));
        if (message) problems.push({ field: id, message });
      }
    }
    return problems;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerMsg('');
    const problems = collectProblems();
    if (problems.length) {
      setFieldErrors(Object.fromEntries(problems.map(problem => [problem.field, problem.message])));
      setServerMsg(problems[0].message);
      setStatus('error');
      document.getElementById(problems[0].field)?.focus();
      return;
    }
    // collectProblems covers this; kept as a type guard for the upload below.
    if (!cvFile) return;
    setStatus('submitting');
    // Fields the admin hid are sent empty.
    const fd = new FormData();
    fd.append('type', jobTitle);
    for (const [id, apiKey] of Object.entries(BUILTIN_API_KEYS)) fd.append(apiKey, visible.some(item => item.id === id) ? val(id).trim() : '');
    const extra = visible
      .filter(field => !field.builtin)
      .map(field => ({ label: field.label, value: val(field.id).trim() }))
      .filter(item => item.value !== '');
    fd.append('extra', JSON.stringify(extra));
    fd.append('attachment', cvFile, cvFile.name);
    try {
      const res = await fetch('/api/applications', { method: 'POST', body: fd });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setServerMsg(data.duplicate ? `You have already applied for ${jobTitle}. We have your earlier application.` : '');
        setStatus('done');
      } else {
        setServerMsg(typeof data?.error === 'string' && data.error ? data.error : 'Something went wrong. Please try again.');
        setStatus('error');
      }
    } catch {
      setServerMsg('Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  const invalid = (id: string) => (fieldErrors[id] ? true : undefined);
  const star = (field: FormField) => field.required ? <> <span className="am-star" aria-hidden="true">*</span></> : null;

  const renderField = (field: FormField) => {
    const id = `am-${field.id}`;
    const Icon = BUILTIN_ICONS[field.id] ?? TYPE_ICONS[field.type];
    const common = { id, 'aria-invalid': invalid(id), required: field.required, placeholder: field.placeholder || undefined, maxLength: fieldMaxLength(field) };
    let control: React.ReactNode;

    switch (field.type) {
      case 'dob':
        control = (
          <div className="am-dob" role="group" aria-label={field.label}>
            <select id="am-dob-day" aria-label="Day" aria-invalid={invalid('am-dob-day')} autoComplete="bday-day" value={dobParts.d} onChange={e => updateDob(field.id, { ...dobParts, d: e.target.value })}>
              <option value="">Day</option>
              {Array.from({ length: dayCount }, (_, i) => String(i + 1).padStart(2, '0')).map(day => <option key={day} value={day}>{Number(day)}</option>)}
            </select>
            <select id="am-dob-month" aria-label="Month" aria-invalid={invalid('am-dob-day')} autoComplete="bday-month" value={dobParts.m} onChange={e => updateDob(field.id, { ...dobParts, m: e.target.value })}>
              <option value="">Month</option>
              {MONTHS.map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>)}
            </select>
            <select id="am-dob-year" aria-label="Year" aria-invalid={invalid('am-dob-day')} autoComplete="bday-year" value={dobParts.y} onChange={e => updateDob(field.id, { ...dobParts, y: e.target.value })}>
              <option value="">Year</option>
              {birthYears.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
        );
        break;
      case 'file':
        control = (
          <>
            <label className="am-file-label" htmlFor={id} data-filled={cvFile ? 'true' : 'false'}>
              {cvFile ? <FileText size={18}/> : <Upload size={18}/>}
              <span className="am-file-text">
                <strong>{cvFile ? cvFile.name : 'Choose your CV'}</strong>
                <small>{cvFile ? 'Click to choose a different file' : (field.placeholder || 'PDF, DOC or DOCX')}</small>
              </span>
              <input id={id} required type="file" accept=".pdf,.doc,.docx" onChange={e => {
                const file = e.target.files?.[0] ?? null;
                setCvFile(file); clearError('am-cv'); setServerMsg(''); if (status === 'error') setStatus('idle');
                if (file) void autofillFromCv(file); else { autofillRun.current++; setAutofill({ state: 'idle', labels: [] }); }
              }}/>
            </label>
            <small className="am-help am-autofill" role="status" aria-live="polite" data-state={autofill.state}>
              {autofill.state === 'reading' && 'Reading your CV to fill in the form…'}
              {autofill.state === 'done' && `We filled in ${autofill.labels.length > 1 ? `${autofill.labels.slice(0, -1).join(', ')} and ${autofill.labels[autofill.labels.length - 1]}` : autofill.labels[0]} from your CV. Please check ${autofill.labels.length > 1 ? 'them' : 'it'} before you send.`}
              {autofill.state === 'none' && 'We could not read details from this CV, so please fill in the form yourself.'}
            </small>
          </>
        );
        break;
      case 'select':
        control = (
          <div className="am-control">{Icon && <Icon size={16} className="am-icon" aria-hidden="true"/>}
            <select id={id} aria-invalid={invalid(id)} required={field.required} value={val(field.id)} onChange={e => setVal(field.id, e.target.value)}>
              <option value="">{field.placeholder || 'Choose one'}</option>
              {field.options.map(option => <option key={option}>{option}</option>)}
            </select>
          </div>
        );
        break;
      case 'textarea':
        control = <textarea {...common} rows={4} value={val(field.id)} onChange={e => setVal(field.id, e.target.value)}/>;
        break;
      case 'checkbox':
        control = (
          <label className="am-check" htmlFor={id}>
            <input id={id} type="checkbox" aria-invalid={invalid(id)} checked={val(field.id) === 'yes'} onChange={e => setVal(field.id, e.target.checked ? 'yes' : '')}/>
            <span>{field.placeholder || field.label}</span>
          </label>
        );
        break;
      default: {
        const numeric = field.type === 'number';
        control = (
          <div className="am-control">{Icon && <Icon size={16} className="am-icon" aria-hidden="true"/>}
            <input {...common} type={field.type === 'date' ? 'date' : field.type} inputMode={numeric ? 'numeric' : undefined} min={numeric ? '0' : undefined}
              autoComplete={({ firstName: 'given-name', lastName: 'family-name', email: 'email', phone: 'tel', location: 'address-level2' } as Record<string, string>)[field.id]}
              value={val(field.id)} onChange={e => setVal(field.id, e.target.value)}/>
          </div>
        );
      }
    }

    return (
      <div className={`am-field${field.wide ? ' am-wide' : ''}`} key={field.id}>
        <label htmlFor={field.type === 'dob' ? 'am-dob-day' : id}>{field.label}{star(field)}</label>
        {control}
        {(fieldErrors[field.type === 'dob' ? 'am-dob-day' : id]) && (
          <small className="am-help am-field-error" role="alert">{fieldErrors[field.type === 'dob' ? 'am-dob-day' : id]}</small>
        )}
        {field.help && <small className="am-help">{field.help}</small>}
      </div>
    );
  };

  return createPortal(
    <div className="am-overlay" ref={overlayRef} onClick={e => e.target === overlayRef.current && onClose()} role="dialog" aria-modal="true" aria-labelledby="am-title">
      <div className="am-card">
        <div className="am-header">
          {RoleIcon && <span className="am-role-icon" aria-hidden="true"><RoleIcon size={22}/></span>}
          <div className="am-header-text">
            <p className="am-overline">Applying for</p>
            <h2 id="am-title">{jobTitle}</h2>
          </div>
          <button className="am-close" onClick={onClose} aria-label="Close"><X size={18}/></button>
          <div className="am-progress" role="progressbar" aria-label="Form progress" aria-valuemin={0} aria-valuemax={requiredFields.length} aria-valuenow={filled}>
            <span style={{ width: `${requiredFields.length ? (filled / requiredFields.length) * 100 : 0}%` }}/>
          </div>
        </div>

        {status === 'done' ? (
          <div className="am-done">
            <span className="am-done-icon"><Check size={28}/></span>
            <h3>Thanks{val('firstName').trim() ? `, ${val('firstName').trim()}` : ''}. We’ve got it.</h3>
            <p>{serverMsg || <>Your application for <strong>{jobTitle}</strong> is with the team. We’ll get back to you once we’ve had a look.</>}</p>
            <button className="am-submit" onClick={onClose}>Back to roles</button>
          </div>
        ) : !config ? (
          <div className="am-form"><div className="am-body"><p className="am-loading" aria-busy="true">Getting the form ready…</p></div></div>
        ) : (
          <form className="am-form" onSubmit={handleSubmit} noValidate>
            <div className="am-body">
              {sections.map(section => (
                <section className="am-section" key={section.id} aria-labelledby={`am-sec-${section.id}`}>
                  <h3 id={`am-sec-${section.id}`} className="am-section-title">{section.title}</h3>
                  <div className="am-grid">{section.fields.map(renderField)}</div>
                </section>
              ))}
            </div>

            <div className="am-footer">
              {status === 'error'
                ? <p className="am-error" role="alert">{
                    Object.keys(fieldErrors).length > 1
                      ? 'Please fix the highlighted fields.'
                      : (serverMsg || 'Something went wrong. Please try again.')
                  }</p>
                : <p className="am-note">{requiredFields.length > 0 ? <><span className="am-star" aria-hidden="true">*</span> Required &middot; {filled} of {requiredFields.length} done</> : 'Everything here is optional'}</p>}
              <button type="submit" className="am-submit" disabled={status === 'submitting'}>
                {status === 'submitting' ? 'Sending…' : 'Send application'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
