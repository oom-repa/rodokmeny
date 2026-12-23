"use client";

import { useEffect, useRef, useState } from "react";
import type { FeedbackInput, FeedbackKind } from "@/lib/feedback-format";

// Zpětná vazba: plovoucí tlačítko na každé stránce + jedna otázka ve správnou chvíli (nejvýš jednou za návštěvu).

const ASK_EVENT = "rodokmeny:ask-feedback";
const SESSION_FLAG = "fb-asked-this-visit";

export type Ask = {
  /** Každá otázka se zeptá jen jednou (pamatuje se v prohlížeči). */
  key: string;
  question: string;
  /** Hlášení k přiložení (např. import: jen počty a varování). */
  attachment?: string;
  attachmentLabel?: string;
};

/** Otázky spouštěné odesláním formuláře s atributem data-feedback-ask="…". */
const FORM_QUESTIONS: Record<string, string> = {
  export: "Použili byste to místo svého dosavadního nástroje? Co chybí?",
};

let lastError = "";

function context(): FeedbackInput["context"] {
  return {
    url: location.href,
    viewport: `${innerWidth}×${innerHeight}`,
    userAgent: navigator.userAgent,
    lastError: lastError || undefined,
  };
}

/** Odešle zpětnou vazbu na server (ten doplní účet, verzi a odkaz ?od=). */
export async function sendFeedback(data: Omit<FeedbackInput, "context">) {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, context: context() }),
  });
  if (!res.ok) throw new Error(res.status === 429 ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : "Odeslání se nepovedlo, zkuste to prosím znovu.");
}

/** Zeptá se jednou otázkou (pokud se na ni ještě neptal a v této návštěvě se ještě na nic neptal). */
export function askFeedback(ask: Ask) {
  window.dispatchEvent(new CustomEvent<Ask>(ASK_EVENT, { detail: ask }));
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

/** Diktování přes Web Speech API (Chrome, Edge, Safari); jinde se tlačítko neukáže. */
function useDictation(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  });
  useEffect(() => {
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dostupnost API jde zjistit až v prohlížeči
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  function toggle() {
    if (listening) return rec.current?.stop();
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "cs-CZ";
    r.interimResults = false;
    r.continuous = true;
    r.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      onTextRef.current(last[0].transcript);
    };
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }
  return { supported, listening, toggle };
}

const KINDS: [FeedbackKind, string][] = [
  ["chyba", "Chyba"],
  ["napad", "Nápad"],
  ["dojem", "Dojem"],
];

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);

  useEffect(() => {
    // Odkaz pro konkrétního člověka: ?od=jmeno → cookie, server ji přidá ke všemu, co pošle.
    const od = new URLSearchParams(location.search).get("od");
    if (od) document.cookie = `od=${encodeURIComponent(od.slice(0, 100))}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;

    // Poslední chyba z konzole.
    const remember = (msg: unknown) => {
      lastError = (msg instanceof Error ? `${msg.name}: ${msg.message}` : String(msg)).slice(0, 1000);
    };
    const onError = (e: ErrorEvent) => remember(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => remember(e.reason);
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      remember(args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : String(a))).join(" "));
      origError(...args);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    const onAsk = (e: Event) => {
      const detail = (e as CustomEvent<Ask>).detail;
      if (sessionStorage.getItem(SESSION_FLAG) || localStorage.getItem(`fb-asked:${detail.key}`)) return;
      sessionStorage.setItem(SESSION_FLAG, "1");
      localStorage.setItem(`fb-asked:${detail.key}`, "1");
      setAsk(detail);
    };
    // Otázka po odeslání formuláře (např. export stromu) – chvíli počkat, až se soubor stáhne.
    const onSubmit = (e: SubmitEvent) => {
      const key = (e.target as HTMLElement | null)?.dataset?.feedbackAsk;
      if (key && FORM_QUESTIONS[key]) setTimeout(() => askFeedback({ key, question: FORM_QUESTIONS[key] }), 1500);
    };
    window.addEventListener(ASK_EVENT, onAsk);
    document.addEventListener("submit", onSubmit);
    return () => {
      console.error = origError;
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener(ASK_EVENT, onAsk);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2 print:hidden">
      {ask && !open && <AskCard ask={ask} onClose={() => setAsk(null)} />}
      {open && <FeedbackPanel onClose={() => setOpen(false)} />}
      {!open && (
        <button
          className="rounded-full bg-[#2f2a24] px-4 py-2 text-sm font-medium text-stone-100 shadow-lg hover:bg-stone-700"
          onClick={() => setOpen(true)}
          data-testid="feedback-button"
        >
          Zpětná vazba
        </button>
      )}
    </div>
  );
}

function useSend() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  async function send(data: Omit<FeedbackInput, "context">) {
    setState("sending");
    try {
      await sendFeedback(data);
      setState("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Odeslání se nepovedlo, zkuste to prosím znovu.");
      setState("error");
    }
  }
  return { state, error, send };
}

function Card({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <section className="card w-80 max-w-[calc(100vw-2rem)] space-y-3 bg-white shadow-xl" role="dialog" aria-label={title}>
      <div className="flex items-start gap-2">
        <h2 className="mr-auto text-lg">{title}</h2>
        <button className="text-stone-500 hover:text-stone-900" onClick={onClose} aria-label="Zavřít">
          ✕
        </button>
      </div>
      {children}
    </section>
  );
}

function FeedbackPanel({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<FeedbackKind>("chyba");
  const [message, setMessage] = useState("");
  const [who, setWho] = useState("");
  const { state, error, send } = useSend();
  const dictation = useDictation((t) => setMessage((m) => (m ? `${m} ${t}` : t)));

  useEffect(() => {
    setWho(localStorage.getItem("fb-who") ?? ""); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  if (state === "sent")
    return (
      <Card title="Zpětná vazba" onClose={onClose}>
        <p className="text-sm text-emerald-800">Děkujeme, odesláno.</p>
      </Card>
    );

  return (
    <Card title="Zpětná vazba" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          localStorage.setItem("fb-who", who);
          send({ kind, message, who });
        }}
      >
        <div className="flex gap-1" role="radiogroup" aria-label="Typ">
          {KINDS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              className={kind === value ? "btn-primary flex-1 !px-2 !py-1.5" : "btn flex-1"}
              onClick={() => setKind(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="label">Co nefunguje, co chybí, co se líbí?</span>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="input"
            data-testid="feedback-message"
          />
        </label>
        {dictation.supported && (
          <button type="button" className="btn" onClick={dictation.toggle}>
            {dictation.listening ? "■ Zastavit diktování" : "🎤 Diktovat"}
          </button>
        )}
        <label className="block">
          <span className="label">Kdo jste (nepovinné)</span>
          <input value={who} onChange={(e) => setWho(e.target.value)} className="input" placeholder="jméno nebo e-mail" />
        </label>
        <p className="text-xs text-stone-500">
          Přiloží se adresa stránky, verze appky, přihlášený účet, prohlížeč a velikost okna a poslední chyba z konzole. Nikdy
          obsah vašeho rodokmenu.
        </p>
        {state === "error" && <p className="text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={state === "sending" || !message.trim()}>
          {state === "sending" ? "Odesílám…" : "Odeslat"}
        </button>
      </form>
    </Card>
  );
}

function AskCard({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  const [rating, setRating] = useState<1 | -1 | undefined>();
  const [message, setMessage] = useState("");
  const [attach, setAttach] = useState(true);
  const { state, error, send } = useSend();

  if (state === "sent")
    return (
      <Card title="Děkujeme" onClose={onClose}>
        <p className="text-sm text-emerald-800">Odpověď odeslána.</p>
      </Card>
    );

  return (
    <Card title={ask.question} onClose={onClose}>
      <div className="flex gap-2" data-testid="feedback-ask">
        <button className={rating === 1 ? "btn-primary flex-1" : "btn flex-1"} onClick={() => setRating(1)} aria-label="Ano">
          👍
        </button>
        <button className={rating === -1 ? "btn-primary flex-1" : "btn flex-1"} onClick={() => setRating(-1)} aria-label="Ne">
          👎
        </button>
      </div>
      <input value={message} onChange={(e) => setMessage(e.target.value)} className="input" placeholder="Jedna věta (nepovinné)" />
      {ask.attachment && (
        <div className="space-y-1 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
            {ask.attachmentLabel ?? "Přiložit hlášení"}
          </label>
          <details>
            <summary className="cursor-pointer text-stone-500">Co se pošle</summary>
            <pre className="mt-1 max-h-40 overflow-auto rounded bg-stone-100 p-2 text-xs whitespace-pre-wrap">{ask.attachment}</pre>
          </details>
        </div>
      )}
      {state === "error" && <p className="text-sm text-red-700">{error}</p>}
      <button
        className="btn-primary w-full"
        disabled={state === "sending" || (!rating && !message.trim())}
        onClick={() =>
          send({
            kind: "otazka",
            question: ask.question,
            rating,
            message,
            attachment: attach ? ask.attachment : undefined,
          })
        }
      >
        Odeslat
      </button>
    </Card>
  );
}

/** Tlačítko „Poslat hlášení importu“ – jedním klikem, jen počty a varování bez jmen. */
export function SendReportButton({ report }: { report: string }) {
  const { state, send } = useSend();
  if (state === "sent") return <p className="text-sm">Hlášení importu odesláno, děkujeme.</p>;
  return (
    <button
      className="btn"
      disabled={state === "sending"}
      onClick={() => send({ kind: "import", message: "", attachment: report })}
      data-testid="send-import-report"
      title={report}
    >
      {state === "sending" ? "Odesílám…" : state === "error" ? "Nepovedlo se – zkusit znovu" : "Poslat hlášení importu (bez jmen)"}
    </button>
  );
}
