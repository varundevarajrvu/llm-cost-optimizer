/**
 * Turning speech into text for the "Describe it" box, with the browser's own Web Speech API. This
 * file has no React in it, so the behaviour can be tested with a fake recogniser. Nothing here
 * talks to our server. Some browsers send the audio to their own speech service (Chrome does).
 */

/** The part of the Web Speech API we use. TypeScript's DOM library doesn't ship it. */
export interface Recogniser {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type RecogniserClass = new () => Recogniser;

/** The browser's recogniser, or null where there is none (then the microphone isn't shown). */
export function recogniserIn(scope: object): RecogniserClass | null {
  const w = scope as {
    SpeechRecognition?: RecogniserClass;
    webkitSpeechRecognition?: RecogniserClass;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Languages to try, in order: the browser's own, then Indian and US English. */
export function speechLanguages(own: string | undefined): string[] {
  return [...new Set([own, "en-IN", "en-US"].filter((l): l is string => !!l))];
}

export function speechErrorText(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Your browser didn’t allow the microphone. You can type it instead.";
    case "no-speech":
      return "We didn’t hear anything. Try again, or type it instead.";
    case "audio-capture":
      return "We couldn’t find a microphone. You can type it instead.";
    default:
      return "Your browser couldn’t turn that into text. You can type it instead.";
  }
}

export interface ListenOptions {
  Recogniser: RecogniserClass;
  languages: string[];
  /** Everything heard so far, including words that may still change. */
  onText: (text: string) => void;
  /** Called once when listening is over, with a plain sentence if nothing usable was heard. */
  onDone: (problem: string | null) => void;
}

/** Starts listening. `stop` keeps what was heard; `cancel` drops it and calls nothing more. */
export function listen({ Recogniser, languages, onText, onDone }: ListenOptions) {
  let current: Recogniser | null = null;
  let heard = "";
  let error: string | null = null;
  let over = false;

  const finish = () => {
    if (over) return;
    over = true;
    onDone(heard ? null : speechErrorText(error ?? "no-speech"));
  };

  const begin = (i: number) => {
    const r = new Recogniser();
    current = r;
    r.lang = languages[i];
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      heard = Array.from(e.results, (x) => x[0].transcript.trim())
        .filter(Boolean)
        .join(" ");
      if (!over) onText(heard);
    };
    r.onerror = (e) => {
      error = e.error;
    };
    r.onend = () => {
      if (over) return;
      if (error === "language-not-supported" && i + 1 < languages.length) {
        error = null;
        begin(i + 1);
      } else finish();
    };
    try {
      r.start();
    } catch {
      error = "failed";
      finish();
    }
  };
  begin(0);

  return {
    stop: () => current?.stop(),
    cancel: () => {
      over = true;
      current?.abort();
    },
  };
}

/** Adds spoken text after whatever is already in the box, within the box's own limit. */
export function addSpoken(existing: string, spoken: string, max: number): string {
  const before = existing.trimEnd();
  return `${before}${before && spoken ? " " : ""}${spoken.trim()}`.slice(0, max);
}

/** 0:07, 1:32 */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
