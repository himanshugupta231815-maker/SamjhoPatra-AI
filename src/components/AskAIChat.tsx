import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { ArrowRight, LoaderCircle, MessageCircle, Mic } from 'lucide-react';
import { WinCard } from './WinCard';
import { NarrationPlayer } from './NarrationPlayer';
import type { ChatMessage } from '../lib/api';
import { isSpeechRecognitionAvailable, SPEECH_LANGUAGE_NAMES, startSpeechRecognition, type RecognitionPort, type SpokenLanguage } from '../lib/speech';

type AskAIChatProps = {
  messages: ChatMessage[];
  question: string;
  setQuestion: (value: string | ((current: string) => string)) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
  error?: string;
  chatEnd: RefObject<HTMLDivElement | null>;
  language: SpokenLanguage;
  documentId: string;
  simpleMode: boolean;
};

export function AskAIChat({ messages, question, setQuestion, onSubmit, busy, error, chatEnd, language, documentId, simpleMode }: AskAIChatProps) {
  const recognitionRef = useRef<RecognitionPort | null>(null);
  const [listening, setListening] = useState(false);
  const [listenMessage, setListenMessage] = useState('');
  const recognitionSupported = isSpeechRecognitionAvailable();

  useEffect(() => {
    setListening(false);
    setListenMessage('');
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, [language]);

  const startListening = () => {
    if (!recognitionSupported) {
      setListenMessage('Voice input is unavailable in this browser. You can type your question instead.');
      return;
    }
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setListenMessage('Listening… speak your question, then review the transcript before asking.');
    try {
      let capturedSpeech = false;
      const recognition = startSpeechRecognition(language, {
        onResult: (transcript) => {
          capturedSpeech = true;
          setQuestion((current) => {
            const combined = current.trim() ? `${current.trim()} ${transcript}` : transcript;
            return combined.slice(0, 2000);
          });
          setListenMessage('Voice question captured. Review it before sending.');
        },
        onError: (error) => {
          setListening(false);
          const message = error === 'not-allowed' || error === 'service-not-allowed'
            ? 'Microphone access is blocked. Allow it in your browser settings or type your question.'
            : 'Voice input could not be started. Please type your question and try again.';
          setListenMessage(message);
        },
        onEnd: () => {
          setListening(false);
          recognitionRef.current = null;
          if (!capturedSpeech) {
            setListenMessage((current) => current.startsWith('Listening…')
              ? 'No speech was detected. Please try again or type your question.'
              : current);
          }
        },
      });
      if (!recognition) {
        setListenMessage('Voice input is unavailable in this browser. You can type your question instead.');
        return;
      }
      recognitionRef.current = recognition;
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setListenMessage('Voice input could not start. Check microphone permission or type your question.');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) recognitionRef.current.stop();
    else setListening(false);
  };

  const submit = (event: FormEvent) => {
    if (recognitionRef.current) stopListening();
    onSubmit(event);
  };

  return <div className="grid min-h-[65vh] grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
    <WinCard barLabel="DOCUMENT-GROUNDED CHAT" barTone="mist" bodyClassName="flex min-h-[62vh] flex-col p-0">
      <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
        {!messages.length && <div className="mx-auto mt-10 max-w-[480px] text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--mist)] text-[var(--moss)]"><MessageCircle /></span><h2 className="mt-4 text-[21px] font-extrabold">Ask about this document</h2><p className="mt-2 text-[14px] text-[var(--muted)]">Answers use the uploaded pages and include source quotations.</p><div className="mt-5 flex flex-wrap justify-center gap-2">{['What is the deadline?', 'Which documents are required?', 'Am I eligible?'].map((item) => <button key={item} type="button" onClick={() => setQuestion(item)} className="rounded-full border border-[var(--line)] px-3 py-1.5 text-[12px] font-bold hover:bg-[var(--mist)]">{item}</button>)}</div></div>}
        {messages.map((message, index) => <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-[16px] px-4 py-3 ${message.role === 'user' ? 'bg-[var(--ink)] text-[var(--cream)]' : 'bg-[var(--mist)]/70 text-[var(--ink)]'}`}><p className="whitespace-pre-line text-[14px] leading-relaxed">{message.content}</p>{message.citations?.map((citation, citationIndex) => <blockquote key={citationIndex} className="mt-3 border-l-[3px] border-[var(--sun)] pl-3 text-[13px] italic leading-relaxed text-[var(--muted)]">“{citation.quote}”<span className="mt-1 block font-mono-badge text-[10px] font-bold not-italic">PAGE {citation.page}</span></blockquote>)}{message.role === 'assistant' && <NarrationPlayer key={`${documentId}-${language}-${simpleMode}-${message.id}`} documentId={documentId} language={language} simpleMode={simpleMode} messageId={message.id} />}</div></div>)}
        {busy && <div className="inline-flex items-center gap-2 rounded-full bg-[var(--mist)] px-4 py-2 text-[13px] font-bold"><LoaderCircle size={14} className="animate-spin" /> Finding an answer in the document…</div>}
        {error && <p role="alert" className="rounded-[12px] bg-[var(--clay)] px-4 py-3 text-[13px] leading-relaxed">{error} Your question is available to retry.</p>}
        <div ref={chatEnd} />
      </div>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] p-4">
        <input value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={2000} aria-label="Ask a question about this document" placeholder="Ask a question about the document" className="min-w-[160px] flex-1 rounded-full border border-[var(--line)] bg-white px-4 py-3 text-[14px] outline-none focus:border-[var(--moss)]" />
        <button type="button" disabled={!recognitionSupported && !listening} onClick={listening ? stopListening : startListening} aria-label={listening ? 'Stop listening for a question' : `Speak your question in ${SPEECH_LANGUAGE_NAMES[language]}`} title={listening ? 'Stop listening' : `Speak in ${SPEECH_LANGUAGE_NAMES[language]}`} aria-pressed={listening} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)] transition-colors hover:bg-[var(--mist)] disabled:opacity-45 ${listening ? 'bg-[var(--butter)] text-[var(--ink)]' : 'bg-white'}`}><Mic size={17} /></button>
        <button type="submit" disabled={!question.trim() || busy} className="btn-ink inline-flex shrink-0 items-center gap-2 px-5 py-3 text-[14px] disabled:opacity-45">Ask <ArrowRight size={15} /></button>
        {listenMessage && <span role="status" className="w-full text-[12px] leading-relaxed text-[var(--muted)]">{listenMessage}</span>}
      </form>
    </WinCard>
    <WinCard barLabel="SUGGESTED TOPICS" barTone="butter" bodyClassName="p-5"><h3 className="text-[17px] font-extrabold">Ask about</h3><div className="mt-4 space-y-2">{['Eligibility criteria', 'Dates and deadlines', 'Fees or amounts', 'Required documents', 'Conditions and exceptions'].map((item) => <button type="button" key={item} onClick={() => setQuestion(`What does the document say about ${item.toLowerCase()}?`)} className="flex w-full items-center justify-between rounded-[11px] border border-[var(--line)] px-3 py-2.5 text-left text-[13px] font-bold hover:bg-white/70">{item}<ArrowRight size={14} /></button>)}</div><p className="mt-5 text-[12px] leading-relaxed text-[var(--muted)]">If the answer isn’t in the uploaded document, SamjhoPatra AI will say so.</p><p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">Voice input follows {SPEECH_LANGUAGE_NAMES[language]}. Answers use the Professional Documentary narrator in the selected language.</p>{!recognitionSupported && <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">This browser does not support voice input. You can still type your question.</p>}</WinCard>
  </div>;
}
