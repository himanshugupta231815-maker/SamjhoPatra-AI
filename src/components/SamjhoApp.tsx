import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpenText, CalendarPlus, Check, CheckCircle2, Clock3, FileCheck2, FileImage, FileText, FolderOpen, Globe2, Languages, LoaderCircle, MessageCircle, Search, ShieldAlert, Sparkles, Trash2, UploadCloud, X } from 'lucide-react';
import { WinCard } from './WinCard';
import { AskAIChat } from './AskAIChat';
import { NarrationPlayer } from './NarrationPlayer';
import { api, formatFileSize, type Analysis, type ChatMessage, type Condition, type DocumentRecord, type Fact, type RiskWarning } from '../lib/api';
import { buildDeadlineIcs, downloadDeadlineCalendar } from '../lib/calendar';

type Screen = 'home' | 'library' | 'workspace';
type WorkspaceTab = 'overview' | 'information' | 'conditions' | 'actions' | 'chat';
type LanguageCode = 'en' | 'hi' | 'mr';
const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' }, { code: 'hi', label: 'हिन्दी' }, { code: 'mr', label: 'मराठी' },
];
const FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp';
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ADVICE_DISCLAIMER = 'SamjhoPatra AI provides AI-generated explanations for informational purposes only. It does not provide legal, financial or medical advice. For important decisions, legal disputes, financial commitments, medical instructions or unclear document conditions, verify the information with the issuing authority or consult a qualified professional.';
const CONSENT_POLICY_VERSION = '2026-12-13';

function dateLabel(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)); }

export function SamjhoApp({ reducedMotion }: { reducedMotion: boolean }) {
  const [screen, setScreen] = useState<Screen>('home');
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selected, setSelected] = useState<DocumentRecord | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [error, setError] = useState('');
  const [chatError, setChatError] = useState('');
  const [languageUpdating, setLanguageUpdating] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [upload, setUpload] = useState<{ name: string; percent: number; phase: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [consentPromptOpen, setConsentPromptOpen] = useState(false);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const fileInput = useRef<HTMLInputElement | null>(null);
  const chatEnd = useRef<HTMLDivElement | null>(null);
  const consentRef = useRef<HTMLDivElement | null>(null);

  const refresh = useCallback(async () => {
    try {
      await api.startSession();
      const result = await api.listDocuments();
      setDocuments(result); setConnectionError(''); return result;
    } catch (reason) {
      setConnectionError(reason instanceof Error ? reason.message : 'Could not load documents.'); return null;
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const navigate = (next: Screen) => {
    setScreen(next); setError('');
    if (next === 'library') void refresh();
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  const revealUploadConsent = (message = '') => {
    setError(message);
    setConsentPromptOpen(true);
    window.requestAnimationFrame(() => consentRef.current?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'center' }));
  };

  const requestUpload = () => {
    if (upload) return;
    if (!consentGranted) {
      revealUploadConsent();
      return;
    }
    fileInput.current?.click();
  };

  const openDocument = async (doc: DocumentRecord) => {
    setScreen('workspace'); setSelected(doc); setTab('overview'); setError(''); setChatError('');
    try {
      const [full, history] = await Promise.all([api.getDocument(doc.id), api.getMessages(doc.id)]);
      setSelected(full); setMessages(history);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not open this document.'); }
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  const startUpload = async (file?: File) => {
    if (!file) return;
    if (!consentGranted) { revealUploadConsent('Please review and agree to document processing before uploading.'); return; }
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(extension || '')) { setError('Choose a PDF, JPG, JPEG, PNG, or WEBP file.'); return; }
    if (!file.size) { setError('This file is empty. Choose another file.'); return; }
    if (file.size > MAX_FILE_BYTES) { setError('Files must be 15 MB or smaller.'); return; }
    setError(''); setConsentPromptOpen(false); setUpload({ name: file.name, percent: 0, phase: 'Uploading your document' });
    try {
      const saved = await api.upload(file, consentGranted, (percent) => setUpload({ name: file.name, percent, phase: 'Uploading your document' }));
      setDocuments((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setSelected(saved); setMessages([]); setTab('overview'); setScreen('workspace');
      setUpload({ name: file.name, percent: 100, phase: 'Analyzing the document' });
      const result = await api.analyze(saved.id);
      setSelected(result); setDocuments((current) => current.map((item) => item.id === result.id ? result : item));
      setUpload(null);
      setConsentGranted(false); setConsentPromptOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The document could not be processed.');
      setUpload(null);
      setConsentGranted(false); setConsentPromptOpen(false);
      const current = await refresh();
      const saved = current?.find((item) => item.filename === file.name && item.status !== 'completed');
      if (saved) { setSelected(saved); setScreen('workspace'); }
    }
  };
  const fileChanged = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ''; void startUpload(file); };
  const fileDropped = (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(false); if (!consentGranted) { revealUploadConsent('Please agree to document processing before uploading.'); return; } void startUpload(event.dataTransfer.files[0]); };

  const retryAnalysis = async () => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const consented = selected.consented_at ? selected : await api.recordConsent(selected.id, consentGranted);
      setSelected(consented); setDocuments((items) => items.map((item) => item.id === consented.id ? consented : item));
      const result = await api.analyze(consented.id); setSelected(result); setDocuments((items) => items.map((item) => item.id === result.id ? result : item)); setConsentGranted(false);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Analysis failed.'); const latest = await api.getDocument(selected.id).catch(() => null); if (latest) { setSelected(latest); setDocuments((items) => items.map((item) => item.id === latest.id ? latest : item)); } }
    finally { setBusy(false); }
  };

  const removeDocument = async (doc: DocumentRecord) => {
    if (!window.confirm(`Delete “${doc.filename}” and its analysis, checklist, and chat history?`)) return;
    setBusy(true); setError('');
    try {
      await api.deleteDocument(doc.id); setDocuments((items) => items.filter((item) => item.id !== doc.id));
      if (selected?.id === doc.id) { setSelected(null); setMessages([]); setQuestion(''); if (screen === 'workspace') setScreen('library'); }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Delete failed.'); }
    finally { setBusy(false); }
  };

  const deleteAllDocuments = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.deleteAllDocuments();
      setSelected(null); setMessages([]); setQuestion(''); setSearch(''); setCategory('all'); setScreen('library');
      const refreshed = await refresh();
      setDocuments(refreshed || []);
      setNotice(`${result.deleted_count} document${result.deleted_count === 1 ? '' : 's'} and associated information deleted.`);
      setDeleteAllOpen(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The documents could not all be deleted.'); await refresh(); }
    finally { setBusy(false); }
  };

  const selectLanguage = async (language: LanguageCode) => {
    if (!selected || selected.language === language) return;
    const previous = selected;
    setBusy(true); setLanguageUpdating(true); setError(''); setChatError('');
    setSelected({ ...previous, language });
    setDocuments((items) => items.map((item) => item.id === previous.id ? { ...item, language } : item));
    try {
      const result = await api.setLanguage(previous.id, language);
      setSelected(result);
      setDocuments((items) => items.map((item) => item.id === result.id ? result : item));
    } catch (reason) {
      setSelected(previous);
      setDocuments((items) => items.map((item) => item.id === previous.id ? previous : item));
      setError(reason instanceof Error ? reason.message : 'Language change failed.');
    } finally {
      setLanguageUpdating(false);
      setBusy(false);
    }
  };

  const selectSimpleMode = async (simpleMode: boolean) => {
    if (!selected || selected.simple_mode === simpleMode) return;
    setBusy(true); setError('');
    try { const result = await api.setPreferences(selected.id, simpleMode); setSelected(result); setDocuments((items) => items.map((item) => item.id === result.id ? result : item)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Simple Mode could not be changed.'); }
    finally { setBusy(false); }
  };

  const toggleTask = async (id: string, completed: boolean) => {
    if (!selected) return;
    setSelected((doc) => doc ? { ...doc, checklist: doc.checklist.map((item) => item.id === id ? { ...item, completed } : item) } : doc);
    try {
      const saved = await api.updateChecklist(id, completed);
      setSelected((doc) => doc ? { ...doc, checklist: doc.checklist.map((item) => item.id === id ? saved : item) } : doc);
      setDocuments((items) => items.map((doc) => doc.id === selected.id ? { ...doc, checklist: doc.checklist.map((item) => item.id === id ? saved : item) } : doc));
    } catch (reason) {
      setSelected((doc) => doc ? { ...doc, checklist: doc.checklist.map((item) => item.id === id ? { ...item, completed: !completed } : item) } : doc);
      setError(reason instanceof Error ? reason.message : 'Checklist update failed.');
    }
  };

  const sendQuestion = async (event: FormEvent) => {
    event.preventDefault();
    const asked = question.trim();
    if (!asked || !selected || busy) return;
    const localId = `local-${Date.now()}`;
    const previousMessageCount = messages.length;
    setQuestion(''); setBusy(true); setError(''); setChatError('');
    setMessages((items) => [...items, { id: localId, role: 'user', content: asked, citations: [], created_at: new Date().toISOString() }]);
    try { const reply = await api.ask(selected.id, asked); setMessages((items) => [...items, reply]); }
    catch (reason) {
      const latest = await api.getMessages(selected.id).catch(() => null);
      if (latest) {
        setMessages(latest);
        const requestWasSaved = latest.slice(previousMessageCount).some((message) => message.role === 'user' && message.content === asked);
        setQuestion(requestWasSaved ? '' : asked);
      } else {
        setMessages((items) => items.filter((message) => message.id !== localId));
        setQuestion(asked);
      }
      setChatError(reason instanceof Error ? reason.message : 'The answer could not be generated. Your question is ready to retry.');
    }
    finally { setBusy(false); }
  };
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' }); }, [messages, chatError, reducedMotion]);

  const categories = useMemo(() => [...new Set(documents.map((doc) => doc.category).filter((item): item is string => Boolean(item)))], [documents]);
  const visibleDocuments = documents.filter((doc) => doc.filename.toLowerCase().includes(search.toLowerCase()) && (category === 'all' || doc.category === category));
  const analysis = selected?.analysis || null;
  const doneTasks = selected?.checklist.filter((item) => item.completed).length || 0;
  const language = (LANGUAGES.some((item) => item.code === selected?.language) ? selected?.language : 'en') as LanguageCode;

  useEffect(() => {
    if (screen !== 'workspace' || selected?.status !== 'processing') return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const latest = await api.getDocument(selected.id);
        if (!active) return;
        setSelected(latest);
        setDocuments((items) => items.map((item) => item.id === latest.id ? latest : item));
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not refresh processing status.');
      }
    }, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [screen, selected?.id, selected?.status]);

  return <>
    {screen === 'home' && <>
      <section id="hero" onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={fileDropped} className={`relative z-[2] flex min-h-[100svh] select-none flex-col justify-between px-6 pb-24 pt-6 sm:px-10 sm:pb-24 ${dragging ? 'ring-4 ring-inset ring-[var(--sun)]' : ''}`}>
        <Header onDocuments={() => navigate('library')} count={documents.length} dark />
        <div className="mx-auto mt-auto flex w-full max-w-[960px] flex-col items-center pt-44 text-center sm:pt-56">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[rgba(214,224,200,0.18)] bg-[rgba(23,37,34,0.78)] px-4 py-1.5 font-mono-badge text-[11px] font-bold uppercase tracking-[0.2em] text-[#D6E0C8]"><Globe2 size={14} /> Official documents, explained in your language</div>
          <h1 className="text-[clamp(25px,4vw,38px)] font-extrabold leading-[1.08] tracking-[-0.045em] text-[#F3F0E8]">Official documents are complicated.<br /><span className="text-[#EDD46A]">Understanding them shouldn’t be.</span></h1>
          <p className="mt-4 max-w-[880px] text-[16px] leading-relaxed text-[#D6E0C8] sm:text-[18px]">Upload a notice, scholarship form or circular. Get a clear explanation, deadlines, requirements and next steps grounded in the document.</p>
          {consentPromptOpen && <div ref={consentRef} className="mt-5 w-full max-w-[700px] text-left"><UploadConsent checked={consentGranted} onChange={setConsentGranted} disabled={Boolean(upload)} dark /></div>}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3"><button type="button" disabled={Boolean(upload)} onClick={requestUpload} className="btn-sun inline-flex cursor-pointer items-center gap-2 px-7 py-3.5 text-[16px] disabled:cursor-not-allowed disabled:opacity-50"><UploadCloud size={18} /> {consentGranted ? 'Choose a document' : 'Understand my document'}</button><a href="#features" className="rounded-full border border-[rgba(243,240,232,0.32)] px-6 py-3 text-[15px] font-bold text-[#F3F0E8] transition-colors hover:bg-[rgba(243,240,232,0.08)]">Explore features</a></div>
          <p className="mt-4 font-mono-badge text-[11px] font-bold uppercase tracking-[0.2em] text-[#A9C0A0]">PDF · JPG · PNG · WEBP &nbsp;·&nbsp; English · हिन्दी · मराठी</p>
          <input ref={fileInput} type="file" accept={FILE_ACCEPT} className="hidden" onChange={fileChanged} />
          {error && <p role="alert" className="mt-4 rounded-xl bg-[var(--clay)] px-4 py-2 text-[13px] text-[var(--ink)]">{error}</p>}
          {upload && <UploadProgress data={upload} />}
        </div>
      </section>

      <section id="features" className="mx-auto w-full max-w-[1720px] px-6 pb-8 pt-24 sm:px-10">
        <p className="eyebrow">DOCUMENT INTELLIGENCE</p><h2 className="section-h2 max-w-[1100px]">Know what the document asks of you.</h2><p className="mt-5 max-w-[1000px] text-[18px] leading-relaxed text-[var(--muted)]">Understand official notices in plain language, with the original page evidence close by.</p>
        <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-2">
          <Feature icon={<BookOpenText size={22} />} tone="mist" title="A clear explanation">Short, plain-language overviews and explanations of official terms.</Feature>
          <Feature icon={<Clock3 size={22} />} tone="butter" title="Dates and requirements">Find deadlines, eligibility rules, fees and required documents with page references.</Feature>
          <Feature icon={<FileCheck2 size={22} />} tone="sage" title="A document-based checklist">Turn the instructions in your document into steps you can track.</Feature>
          <Feature icon={<MessageCircle size={22} />} tone="clay" title="Questions with sources">Ask follow-up questions and see the supporting quotation and page.</Feature>
        </div>
      </section>
      <section id="how-it-works" className="mx-auto w-full max-w-[1720px] px-6 py-20 sm:px-10"><p className="eyebrow">A SIMPLE FLOW</p><h2 className="section-h2">From upload to next step.</h2><div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3"><FeatureStep number="01" title="Upload your document" tone="mist">Add a PDF or clear photograph of an official document.</FeatureStep><FeatureStep number="02" title="Read a grounded explanation" tone="butter">Review key details and source quotations from the original pages.</FeatureStep><FeatureStep number="03" title="Ask and take action" tone="sage">Switch language, ask questions, and track document-based tasks.</FeatureStep></div></section>
      <section id="faq" className="mx-auto w-full max-w-[1720px] px-6 py-10 sm:px-10"><p className="eyebrow">GOOD TO KNOW</p><h2 className="section-h2">Clear about what the AI knows.</h2><div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2"><WinCard barLabel="SOURCES" barTone="mist" bodyClassName="p-6"><h3 className="text-[19px] font-extrabold">Where do answers come from?</h3><p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">Answers use the uploaded document’s extracted pages. If the information isn’t found, the assistant says so instead of filling gaps with outside facts.</p></WinCard><WinCard barLabel="LANGUAGES" barTone="butter" bodyClassName="p-6"><h3 className="text-[19px] font-extrabold">Which languages are supported?</h3><p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">Explanations and questions support English, Hindi and Marathi. Original quotations remain in the document’s language.</p></WinCard></div></section>
      <Footer onUpload={requestUpload} onDocuments={() => navigate('library')} uploadDisabled={Boolean(upload)} />
      <FloatingNavigation navigate={navigate} />
    </>}

    {screen === 'library' && <AppShell title="Your document library" subtitle="Documents uploaded in this browser session." onBack={() => navigate('home')} action={<div className="flex flex-wrap items-center gap-2">{documents.length > 0 && <button type="button" onClick={() => setDeleteAllOpen(true)} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2.5 text-[14px] font-bold hover:bg-[var(--clay)] disabled:opacity-50"><Trash2 size={15} /> Delete all my documents</button>}<button type="button" disabled={Boolean(upload)} onClick={requestUpload} className="btn-sun inline-flex items-center gap-2 px-5 py-2.5 text-[14px] disabled:opacity-50"><UploadCloud size={16} /> Upload a document</button></div>}><input ref={fileInput} type="file" accept={FILE_ACCEPT} className="hidden" onChange={fileChanged} />
      {connectionError && <ErrorBanner message={connectionError} onRetry={() => void refresh()} />}{error && <ErrorBanner message={error} onDismiss={() => setError('')} />}{notice && <p role="status" className="mb-5 rounded-[14px] border border-[var(--line)] bg-[var(--mist)] px-4 py-3 text-[14px] font-bold text-[var(--deep)]">{notice}</p>}{upload && <UploadProgress data={upload} />}
      {consentPromptOpen && <div ref={consentRef} className="mb-5"><UploadConsent checked={consentGranted} onChange={setConsentGranted} disabled={Boolean(upload)} /></div>}
      <section onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={fileDropped} className={`mb-6 rounded-[16px] border border-dashed px-5 py-4 text-center transition-colors ${dragging ? 'border-[var(--moss)] bg-[var(--mist)]' : 'border-[var(--line)] bg-white/40'}`}><p className="text-[14px] text-[var(--muted)]"><UploadCloud size={16} className="mr-1 inline" /> Drop a PDF or image here, or use Upload a document above.</p></section>
      {documents.length === 0 ? <EmptyLibrary onUpload={requestUpload} disabled={Boolean(upload)} /> : <><div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_230px]"><label className="flex items-center gap-3 rounded-full border border-[var(--line)] bg-white/60 px-4 py-3"><Search size={18} className="text-[var(--muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by file name" className="w-full bg-transparent text-[15px] outline-none placeholder:text-[var(--muted)]" /></label><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category" className="rounded-full border border-[var(--line)] bg-white/60 px-4 py-3 text-[15px] outline-none"><option value="all">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
        <div className="space-y-4">{visibleDocuments.map((doc) => <DocumentRow key={doc.id} document={doc} onOpen={() => void openDocument(doc)} onDelete={() => void removeDocument(doc)} />)}</div>{visibleDocuments.length === 0 && <p className="rounded-[18px] border border-dashed border-[var(--line)] p-8 text-center text-[var(--muted)]">No documents match those filters.</p>}</>}
    </AppShell>}

    {screen === 'workspace' && <AppShell title={selected?.filename || 'Document workspace'} subtitle={selected ? `${selected.page_count || '—'} pages · ${formatFileSize(selected.file_size)} · Added ${dateLabel(selected.created_at)}` : 'Open a document from your library.'} onBack={() => navigate('library')} action={selected && <button type="button" disabled={busy} onClick={() => void removeDocument(selected)} className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2.5 text-[14px] font-bold transition-colors hover:bg-[var(--clay)]"><Trash2 size={15} /> Delete</button>}>
      {connectionError && <ErrorBanner message={connectionError} onRetry={() => void refresh()} />}{error && <ErrorBanner message={error} onDismiss={() => setError('')} />}{upload && <UploadProgress data={upload} />}
      {!selected ? <EmptyLibrary onUpload={() => { navigate('library'); setConsentPromptOpen(true); window.requestAnimationFrame(() => consentRef.current?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'center' })); }} disabled={Boolean(upload)} /> : <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--line)] bg-[var(--card)] p-4"><div className="flex flex-wrap items-center gap-3"><Status value={selected.status} />{selected.category && <span className="rounded-full bg-[var(--mist)] px-3 py-1 text-[12px] font-bold text-[var(--deep)]">{selected.category}</span>}</div>{selected.status === 'completed' && <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-[14px] font-bold"><Languages size={16} className="text-[var(--moss)]" /><span className="sr-only">Explanation language</span><select value={language} disabled={busy} onChange={(event) => void selectLanguage(event.target.value as LanguageCode)} className="rounded-full border border-[var(--line)] bg-white px-3 py-2 outline-none">{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label><label className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-white px-3 py-2 text-[14px] font-bold"><input type="checkbox" role="switch" aria-label="Simple Mode" checked={selected.simple_mode} disabled={busy} onChange={(event) => void selectSimpleMode(event.target.checked)} className="h-4 w-4 accent-[#3F5A48]" />Simple Mode</label></div>}</div>
        {languageUpdating ? <WinCard barLabel="UPDATING LANGUAGE" barTone="mist" bodyClassName="flex items-center gap-3 p-6"><LoaderCircle className="animate-spin text-[var(--moss)]" /><p className="text-[15px] font-bold">Updating explanation in {LANGUAGES.find((item) => item.code === language)?.label || 'the selected language'}…</p></WinCard> : selected.status === 'failed' || selected.status === 'uploaded' ? <WinCard barLabel="PROCESSING" barTone="clay" bodyClassName="p-6"><div className="flex items-start gap-3"><ShieldAlert className="mt-1 shrink-0 text-[var(--moss)]" /><div className="w-full"><h2 className="text-[22px] font-extrabold">{selected.status === 'failed' ? 'Analysis needs attention' : 'Ready to analyze'}</h2><p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{selected.error_message || 'The file is uploaded. Start document extraction and analysis when you are ready.'}</p>{!selected.consented_at && <div className="mt-4 max-w-[760px]"><UploadConsent checked={consentGranted} onChange={setConsentGranted} disabled={busy} mode="process" /></div>}<button type="button" disabled={busy || (!selected.consented_at && !consentGranted)} onClick={() => void retryAnalysis()} className="btn-ink mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-[14px] disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Sparkles size={15} />} Analyze document</button></div></div></WinCard> : selected.status === 'processing' ? <WinCard barLabel="PROCESSING" barTone="butter" bodyClassName="flex items-center gap-3 p-6"><LoaderCircle className="animate-spin text-[var(--moss)]" /><p className="text-[15px] font-bold">Your document is being processed. Check back shortly for the result.</p></WinCard> : analysis && <>
          <div className="mb-5 flex flex-wrap gap-2">{([['overview', 'Overview'], ['information', 'Key information'], ['conditions', 'Important conditions'], ['actions', 'Action checklist'], ['chat', 'Ask AI']] as [WorkspaceTab, string][]).map(([key, label]) => <button type="button" key={key} onClick={() => setTab(key)} className={`rounded-full px-4 py-2 text-[14px] font-bold transition-colors ${tab === key ? 'bg-[var(--ink)] text-[var(--cream)]' : 'border border-[var(--line)] hover:bg-white/60'}`}>{label}</button>)}</div>
          {tab === 'overview' && <Overview document={selected} analysis={analysis} language={language} completedTasks={doneTasks} onOpenTasks={() => setTab('actions')} />}
          {tab === 'information' && <Information analysis={analysis} documentName={selected.filename} />}
          {tab === 'conditions' && <Conditions conditions={analysis.conditions || []} risks={analysis.risks || []} />}
          {tab === 'actions' && <Checklist document={selected} completed={doneTasks} onToggle={toggleTask} />}
          {tab === 'chat' && <AskAIChat messages={messages} question={question} setQuestion={setQuestion} onSubmit={sendQuestion} busy={busy} error={chatError} chatEnd={chatEnd} language={language} documentId={selected.id} simpleMode={selected.simple_mode} />}
        </>}
      </>}
    </AppShell>}
    {screen !== 'home' && <FloatingNavigation navigate={navigate} />}
    {deleteAllOpen && <DeleteAllDialog busy={busy} onCancel={() => setDeleteAllOpen(false)} onConfirm={() => void deleteAllDocuments()} />}
  </>;
}

function UploadConsent({ checked, onChange, disabled, dark = false, mode = 'upload' }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; dark?: boolean; mode?: 'upload' | 'process' }) {
  const textColor = dark ? 'text-[#D6E0C8]' : 'text-[var(--muted)]';
  return <div className={`rounded-[14px] border p-4 text-left ${dark ? 'border-[rgba(214,224,200,0.22)] bg-[rgba(23,37,34,0.72)] text-[#F3F0E8]' : 'border-[var(--line)] bg-[var(--card)]'}`}>
    <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#3F5A48]" />
      <span>{mode === 'upload' ? 'I understand that my document will be uploaded to the application server and processed using AI. I agree to this processing and understand that I can delete my uploaded document and its associated information.' : 'I agree that this already uploaded document may now be processed using AI under the data-handling terms below.'}</span>
    </label>
    <details className={`mt-2 text-[12px] leading-relaxed ${textColor}`}><summary className="cursor-pointer font-bold underline underline-offset-2">How document processing works</summary><p className="mt-2">The original file and extracted page text are stored in private application storage and sent to Google Gemini to generate an explanation. Documents are associated with this anonymous signed browser session. Storage is not encrypted at rest. Deleting a document removes its database records and private file.</p><p className="mt-1 font-mono-badge text-[10px] font-bold">Consent policy {CONSENT_POLICY_VERSION}</p></details>
    <p className={`mt-3 text-[11px] leading-relaxed ${textColor}`}>{ADVICE_DISCLAIMER}</p>
  </div>;
}

function DeleteAllDialog({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <div className="fixed inset-0 z-[90] grid place-items-center bg-[rgba(20,27,24,0.62)] px-5 py-8" role="presentation"><section role="alertdialog" aria-modal="true" aria-labelledby="delete-all-title" aria-describedby="delete-all-description" className="w-full max-w-[580px] rounded-[20px] border border-[var(--line)] bg-[var(--cream)] p-6 shadow-2xl"><p className="eyebrow">DELETE DOCUMENTS</p><h2 id="delete-all-title" className="mt-2 text-[25px] font-extrabold tracking-[-0.04em]">Delete everything?</h2><p id="delete-all-description" className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">This will permanently delete all your uploaded documents, AI explanations, extracted information, chat history and checklists from this browser session.</p><div className="mt-6 flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} onClick={onCancel} className="rounded-full border border-[var(--line)] px-5 py-2.5 text-[14px] font-bold hover:bg-white/60 disabled:opacity-50">Cancel</button><button type="button" disabled={busy} onClick={onConfirm} className="inline-flex items-center gap-2 rounded-full bg-[var(--clay)] px-5 py-2.5 text-[14px] font-bold text-[var(--ink)] hover:brightness-95 disabled:opacity-50">{busy && <LoaderCircle size={15} className="animate-spin" />}Delete everything</button></div></section></div>;
}

function Header({ onDocuments, count, dark = false }: { onDocuments: () => void; count: number; dark?: boolean }) { return <header className="mx-auto flex w-full max-w-[1720px] items-center justify-between gap-6"><span className={`inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[22px] font-extrabold tracking-[-0.04em] ${dark ? 'text-[#F3F0E8]' : ''}`}><span className="inline-grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--sun)] text-[15px] text-[var(--ink)]">S</span>samjhopatra ai</span><button type="button" onClick={onDocuments} className="btn-sun shrink-0 cursor-pointer px-6 py-2.5 text-[15px] leading-none">My documents <span className="ml-1.5 tabular-nums">{count || ''}</span></button></header>; }

function Feature({ icon, tone, title, children }: { icon: ReactNode; tone: 'mist' | 'butter' | 'sage' | 'clay'; title: string; children: string }) { return <WinCard barLabel="SAMJHOPATRA AI" barTone={tone} bodyClassName="flex h-full items-start gap-4 p-6"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[var(--cream)] text-[var(--moss)]">{icon}</span><div><h3 className="text-[20px] font-extrabold tracking-[-0.03em]">{title}</h3><p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{children}</p></div></WinCard>; }
function FeatureStep({ number, title, tone, children }: { number: string; title: string; tone: 'mist' | 'butter' | 'sage'; children: string }) { return <WinCard barLabel={`STEP ${number}`} barTone={tone} bodyClassName="p-6"><span className="font-mono-badge text-[12px] font-bold tracking-[0.18em] text-[var(--moss)]">{number}</span><h3 className="mt-3 text-[23px] font-extrabold leading-tight">{title}</h3><p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">{children}</p></WinCard>; }
function Footer({ onUpload, onDocuments, uploadDisabled }: { onUpload: () => void; onDocuments: () => void; uploadDisabled: boolean }) { return <footer className="relative z-[2] mt-16 overflow-hidden bg-[var(--ink)] pb-28 pt-16 text-[var(--cream)]"><div className="mx-auto flex w-full max-w-[1720px] flex-col gap-8 px-6 sm:flex-row sm:items-end sm:justify-between sm:px-10"><div><p className="font-mono-badge text-[12px] font-bold uppercase tracking-[0.22em] text-[var(--sage)]">SAMJHOPATRA AI</p><h2 className="mt-3 max-w-[780px] text-[clamp(30px,4.5vw,50px)] font-extrabold leading-[1.04] tracking-[-0.05em]">Understand the fine print. Decide your next step.</h2></div><button type="button" disabled={uploadDisabled} onClick={onUpload} className="btn-sun shrink-0 px-7 py-3.5 text-[16px] disabled:opacity-50">Understand a document</button></div><div className="footer-wordmark-striped mt-10 text-center" aria-hidden="true">SAMJHOPATRA</div><div className="mx-auto mt-5 flex w-full max-w-[1720px] flex-col justify-between gap-3 border-t border-[rgba(243,240,232,0.12)] px-6 pt-5 text-[13px] text-[var(--sage)] sm:flex-row sm:px-10"><p>© 2026 SamjhoPatra AI</p><button type="button" onClick={onDocuments} className="text-left hover:text-[var(--cream)]">Open my documents</button></div></footer>; }
function FloatingNavigation({ navigate }: { navigate: (screen: Screen) => void }) { return <nav aria-label="Main navigation" className="fixed bottom-4 left-1/2 z-[60] max-w-[calc(100vw-24px)] -translate-x-1/2"><div className="bottom-nav-pill flex items-center gap-1 rounded-full px-2 py-1.5"><button type="button" onClick={() => navigate('home')} className="rounded-full px-4 py-2 text-[13px] font-bold text-[var(--mist)] hover:text-white">Home</button><button type="button" onClick={() => navigate('library')} className="rounded-full bg-[var(--cream)] px-4 py-2 text-[13px] font-bold text-[var(--ink)]">My documents</button></div></nav>; }

function AppShell({ title, subtitle, onBack, action, children }: { title: string; subtitle: string; onBack: () => void; action?: ReactNode; children: ReactNode }) { return <div className="min-h-screen bg-[var(--cream)] pb-32 pt-6"><header className="mx-auto flex w-full max-w-[1720px] flex-wrap items-center justify-between gap-5 px-6 sm:px-10"><button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-[20px] font-extrabold tracking-[-0.04em]"><span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--sun)] text-[15px]">S</span>samjhopatra ai</button><div className="flex items-center gap-3">{action}<button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2.5 text-[14px] font-bold hover:bg-white/60"><ArrowLeft size={15} /> Back</button></div></header><div className="mx-auto mt-12 w-full max-w-[1720px] px-6 sm:px-10"><div className="mb-8"><p className="eyebrow">YOUR DOCUMENTS</p><h1 className="text-[clamp(32px,5vw,55px)] font-extrabold leading-[1.02] tracking-[-0.05em]">{title}</h1><p className="mt-3 text-[15px] text-[var(--muted)]">{subtitle}</p></div>{children}</div></div>; }
function ErrorBanner({ message, onRetry, onDismiss }: { message: string; onRetry?: () => void; onDismiss?: () => void }) { return <div role="alert" className="mb-5 flex items-start justify-between gap-4 rounded-[14px] border border-[rgba(149,79,48,0.25)] bg-[var(--clay)]/65 p-4 text-[14px]"><div><p className="font-bold">{message}</p>{onRetry && <button type="button" onClick={onRetry} className="mt-2 font-bold underline underline-offset-2">Try again</button>}</div>{onDismiss && <button type="button" aria-label="Dismiss error" onClick={onDismiss}><X size={17} /></button>}</div>; }
function UploadProgress({ data }: { data: { name: string; percent: number; phase: string } }) { const uploading = data.phase.startsWith('Uploading'); return <div role="status" className="mx-auto mt-5 w-full max-w-[520px] rounded-[14px] border border-[var(--line)] bg-[var(--card)] p-4 text-left"><div className="flex items-center justify-between gap-3"><span className="inline-flex min-w-0 items-center gap-2 text-[14px] font-bold"><LoaderCircle size={16} className="shrink-0 animate-spin text-[var(--moss)]" /><span className="truncate">{data.phase}: {data.name}</span></span><span className="font-mono-badge text-[12px] font-bold">{uploading ? `${data.percent}%` : 'Working'}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--mist)]"><div className={`h-full rounded-full bg-[var(--moss)] ${uploading ? '' : 'w-full animate-pulse'}`} style={uploading ? { width: `${data.percent}%` } : undefined} /></div></div>; }
function EmptyLibrary({ onUpload, disabled }: { onUpload: () => void; disabled: boolean }) { return <div className="rounded-[20px] border border-dashed border-[var(--line)] bg-[var(--card)] px-6 py-16 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--mist)] text-[var(--moss)]"><FolderOpen size={25} /></span><h2 className="mt-5 text-[24px] font-extrabold tracking-[-0.03em]">No documents yet</h2><p className="mx-auto mt-2 max-w-[480px] text-[15px] leading-relaxed text-[var(--muted)]">Upload an official document to get a simple explanation, important details and actions grounded in its pages.</p><button type="button" disabled={disabled} onClick={onUpload} className="btn-ink mt-6 inline-flex items-center gap-2 px-6 py-3 text-[15px] disabled:opacity-50"><UploadCloud size={17} /> Upload a document</button></div>; }
function Status({ value }: { value: DocumentRecord['status'] }) { const names = { uploaded: 'Ready to analyze', processing: 'Processing', completed: 'Analysis ready', failed: 'Needs attention' }; const colors = { uploaded: 'bg-[var(--mist)] text-[var(--deep)]', processing: 'bg-[var(--butter)] text-[var(--ink)]', completed: 'bg-[var(--sage)] text-[var(--ink)]', failed: 'bg-[var(--clay)] text-[var(--ink)]' }; return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${colors[value]}`}>{value === 'processing' && <LoaderCircle size={13} className="animate-spin" />}{value === 'completed' && <CheckCircle2 size={13} />}{names[value]}</span>; }
function DocumentRow({ document, onOpen, onDelete }: { document: DocumentRecord; onOpen: () => void; onDelete: () => void }) { return <div className="win win-hover flex flex-col gap-4 p-5 sm:flex-row sm:items-center"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-[13px] bg-[var(--mist)] text-[var(--moss)]">{document.media_type === 'application/pdf' ? <FileText /> : <FileImage />}</span><button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left"><span className="block truncate text-[17px] font-extrabold">{document.filename}</span><span className="mt-1 block text-[13px] text-[var(--muted)]">{formatFileSize(document.file_size)} · {document.page_count || '—'} pages · {dateLabel(document.created_at)}{document.category ? ` · ${document.category}` : ''}</span></button><div className="flex flex-wrap items-center gap-3"><Status value={document.status} /><button type="button" onClick={onDelete} aria-label={`Delete ${document.filename}`} className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--clay)]"><Trash2 size={16} /></button><button type="button" onClick={onOpen} aria-label={`Open ${document.filename}`} className="grid h-9 w-9 place-items-center rounded-full bg-[var(--ink)] text-[var(--cream)]"><ArrowRight size={16} /></button></div></div>; }

function FactCard({ fact, label, documentName }: { fact: Fact; label?: string; documentName?: string }) { const calendarReady = Boolean(documentName && buildDeadlineIcs(fact, documentName)); return <div className="rounded-[14px] border border-[var(--line)] bg-white/55 p-4">{label && <p className="font-mono-badge text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--moss)]">{label}</p>}{fact.value && <p className="mt-1 text-[16px] font-bold leading-snug">{fact.value}</p>}{fact.explanation && <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--muted)]">{fact.explanation}</p>}{fact.quote && <blockquote className="mt-3 border-l-[3px] border-[var(--sun)] pl-3 text-[14px] italic leading-relaxed text-[var(--muted)]">“{fact.quote}”</blockquote>}{fact.page && <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-[var(--mist)] px-2.5 py-1 font-mono-badge text-[11px] font-bold text-[var(--deep)]">Page {fact.page}</span>}{calendarReady && documentName && <div><button type="button" onClick={() => void downloadDeadlineCalendar(fact, documentName)} className="mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-3 py-2 text-[12px] font-bold text-[var(--deep)] transition-colors hover:bg-[var(--mist)]"><CalendarPlus size={14} /> Add to Calendar</button><p className="mt-1 text-[11px] text-[var(--muted)]">Extracted deadline · page {fact.page}</p></div>}</div>; }
function EvidenceList({ title, facts }: { title: string; facts?: Fact[] }) { const visible = (facts || []).filter((fact) => fact.value || fact.explanation); return <section className="space-y-3"><h3 className="text-[18px] font-extrabold tracking-[-0.03em]">{title}</h3>{visible.length ? <div className="space-y-3">{visible.map((fact, index) => <FactCard key={`${title}-${index}`} fact={fact} />)}</div> : <p className="rounded-[14px] border border-dashed border-[var(--line)] px-4 py-5 text-[15px] text-[var(--muted)]">Not specified in the document.</p>}</section>; }

export function Overview({ document, analysis, language, completedTasks, onOpenTasks }: { document: DocumentRecord; analysis: Analysis; language: LanguageCode; completedTasks: number; onOpenTasks: () => void }) { const spokenText = analysis.explanation || analysis.summary || ''; return <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]"><WinCard barLabel="PLAIN LANGUAGE" barTone="mist" bodyClassName="p-6"><p className="eyebrow">DOCUMENT OVERVIEW</p><h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.04em]">{analysis.title?.value || document.filename}</h2><p className="mt-3 text-[15px] text-[var(--muted)]">{analysis.issuer?.value || 'Issuing authority not specified in the document.'}</p><div className="mt-6 space-y-4"><h3 className="text-[18px] font-extrabold">Simple explanation</h3><p className="whitespace-pre-line text-[16px] leading-[1.75]">{spokenText || 'No explanation was returned for this document.'}</p><NarrationPlayer key={`${document.id}-${language}-${document.simple_mode}-summary`} documentId={document.id} language={language} simpleMode={document.simple_mode} /></div>{analysis.summary && <div className="mt-6 rounded-[14px] bg-[var(--mist)]/55 p-4"><p className="font-mono-badge text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--moss)]">At a glance</p><p className="mt-1 text-[15px] leading-relaxed">{analysis.summary}</p></div>}<p className="mt-6 rounded-[12px] border border-[var(--line)] bg-white/50 p-3 text-[12px] leading-relaxed text-[var(--muted)]">{ADVICE_DISCLAIMER}</p></WinCard><div className="space-y-5"><WinCard barLabel="YOUR NEXT STEPS" barTone="butter" bodyClassName="p-6"><div className="flex items-center justify-between"><h3 className="text-[19px] font-extrabold">Action checklist</h3><span className="font-mono-badge text-[12px] font-bold">{completedTasks}/{document.checklist.length}</span></div>{document.checklist.length ? <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--mist)]"><div className="h-full rounded-full bg-[var(--moss)] transition-[width] duration-300" style={{ width: `${completedTasks / document.checklist.length * 100}%` }} /></div> : <p className="mt-4 text-[14px] leading-relaxed text-[var(--muted)]">No action items were extracted from this document.</p>}<button type="button" onClick={onOpenTasks} className="mt-4 inline-flex items-center gap-1 text-[14px] font-bold text-[var(--moss)]">Open checklist <ArrowRight size={15} /></button></WinCard><WinCard barLabel="KEY DATES" barTone="sage" bodyClassName="p-6"><h3 className="text-[19px] font-extrabold">Dates and deadlines</h3>{analysis.dates?.length ? <div className="mt-4 space-y-3">{analysis.dates.slice(0, 3).map((fact, index) => <FactCard key={index} fact={fact} documentName={document.filename} />)}</div> : <p className="mt-3 text-[14px] text-[var(--muted)]">Not specified in the document.</p>}</WinCard></div></div>; }
function Information({ analysis, documentName }: { analysis: Analysis; documentName: string }) { return <div className="grid grid-cols-1 gap-6 lg:grid-cols-2"><div className="space-y-6"><EvidenceList title="Eligibility" facts={analysis.eligibility} /><EvidenceList title="Requirements and instructions" facts={[...(analysis.requirements || []), ...(analysis.instructions || [])]} /></div><div className="space-y-6"><section className="space-y-3"><h3 className="text-[18px] font-extrabold tracking-[-0.03em]">Dates and deadlines</h3>{analysis.dates?.length ? analysis.dates.map((fact, index) => <FactCard key={index} fact={fact} documentName={documentName} />) : <p className="rounded-[14px] border border-dashed border-[var(--line)] px-4 py-5 text-[15px] text-[var(--muted)]">Not specified in the document.</p>}</section><EvidenceList title="Financial information" facts={analysis.financial_information} /><EvidenceList title="Contact information" facts={analysis.contacts} /></div></div>; }
export function Conditions({ conditions, risks }: { conditions: Condition[]; risks: RiskWarning[] }) { const visible = conditions.filter((item) => item.value || item.title); return <div className="space-y-5"><p className="max-w-[820px] text-[15px] leading-relaxed text-[var(--muted)]">Ordinary important conditions and potential concerns are separated below. A potential concern is only a prompt to review the quoted term; it is not a finding that the term is unfair or unlawful.</p>{risks.length > 0 && <section className="space-y-3"><h2 className="text-[20px] font-extrabold">Potential risks requiring attention</h2>{risks.map((risk, index) => <RiskCard key={`${risk.page}-${index}`} risk={risk} />)}</section>}{visible.length > 0 ? <section className="space-y-3"><h2 className="text-[20px] font-extrabold">Other important conditions</h2>{visible.map((item, index) => <ConditionCard key={index} condition={item} />)}</section> : risks.length === 0 && <div className="rounded-[18px] border border-dashed border-[var(--line)] bg-[var(--card)] p-10 text-center"><ShieldAlert className="mx-auto text-[var(--moss)]" size={25} /><h2 className="mt-4 text-[21px] font-extrabold">No special conditions found</h2><p className="mx-auto mt-2 max-w-[560px] text-[14px] leading-relaxed text-[var(--muted)]">No conditions or potential concerns were verified in the extracted text.</p></div>}<p className="rounded-[12px] border border-[var(--line)] bg-white/50 p-4 text-[12px] leading-relaxed text-[var(--muted)]">{ADVICE_DISCLAIMER}</p></div>; }
function ConditionCard({ condition }: { condition: Condition }) { const level = condition.importance?.toLowerCase(); const tone = level === 'high' ? 'clay' : level === 'medium' ? 'butter' : 'mist'; return <WinCard barLabel={`IMPORTANCE · ${condition.importance || 'DOCUMENT CONDITION'}`} barTone={tone} bodyClassName="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-[19px] font-extrabold">{condition.title || condition.value || 'Condition'}</h3><p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{condition.explanation || condition.value}</p></div><span className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${tone === 'clay' ? 'bg-[var(--clay)]' : tone === 'butter' ? 'bg-[var(--butter)]' : 'bg-[var(--mist)]'}`}>{condition.importance || 'Condition'}</span></div>{condition.quote && <blockquote className="mt-4 border-l-[3px] border-[var(--sun)] pl-3 text-[14px] italic leading-relaxed text-[var(--muted)]">“{condition.quote}”</blockquote>}<div className="mt-3 text-[12px] font-bold text-[var(--moss)]">{condition.page ? `Page ${condition.page} · Source quotation verified` : 'Source page not verified'}</div></WinCard>; }

function RiskCard({ risk }: { risk: RiskWarning }) {
  const tone = risk.importance === 'high' ? 'clay' : risk.importance === 'medium' ? 'butter' : 'mist';
  return <WinCard barLabel={`POTENTIAL CONCERN · ${risk.category.toUpperCase()}`} barTone={tone} bodyClassName="p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1"><h3 className="text-[19px] font-extrabold">{risk.title}</h3><p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{risk.explanation}</p></div>
      <span className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${tone === 'clay' ? 'bg-[var(--clay)]' : tone === 'butter' ? 'bg-[var(--butter)]' : 'bg-[var(--mist)]'}`}>{risk.importance} attention</span>
    </div>
    <p className="mt-4 text-[14px] leading-relaxed"><strong>Why it matters:</strong> {risk.why_it_matters}</p>
    <p className="mt-2 text-[14px] leading-relaxed"><strong>Possible next step:</strong> {risk.recommended_next_step}</p>
    <details className="mt-4 rounded-[12px] border border-[var(--line)] bg-white/55 p-3">
      <summary className="cursor-pointer text-[13px] font-bold text-[var(--moss)]">Supporting document evidence · Page {risk.page}</summary>
      <blockquote className="mt-3 border-l-[3px] border-[var(--sun)] pl-3 text-[14px] italic leading-relaxed text-[var(--muted)]">“{risk.quote}”</blockquote>
    </details>
    <p className="mt-3 text-[12px] leading-relaxed text-[var(--muted)]">This is a potential concern for review, not a legal conclusion.</p>
  </WinCard>;
}

function Checklist({ document, completed, onToggle }: { document: DocumentRecord; completed: number; onToggle: (id: string, complete: boolean) => void }) { return <WinCard barLabel="FROM THIS DOCUMENT" barTone="butter" bodyClassName="p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="eyebrow">YOUR PROGRESS</p><h2 className="text-[24px] font-extrabold">Action checklist</h2></div><span className="rounded-full bg-[var(--mist)] px-3 py-1.5 font-mono-badge text-[13px] font-bold">{completed} of {document.checklist.length} complete</span></div>{document.checklist.length ? <div className="mt-6 space-y-3">{document.checklist.map((item) => <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-[13px] border border-[var(--line)] bg-white/55 p-4"><input type="checkbox" checked={item.completed} onChange={(event) => onToggle(item.id, event.target.checked)} className="mt-1 h-4 w-4 accent-[#3F5A48]" /><span className={`flex-1 text-[15px] leading-relaxed ${item.completed ? 'text-[var(--muted)] line-through' : ''}`}>{item.description}{item.source_page && <span className="ml-2 font-mono-badge text-[11px] font-bold text-[var(--moss)]">Page {item.source_page}</span>}</span>{item.completed && <Check size={16} className="text-[var(--moss)]" />}</label>)}</div> : <p className="mt-5 text-[15px] text-[var(--muted)]">No document-specific action items were identified.</p>}</WinCard>; }
