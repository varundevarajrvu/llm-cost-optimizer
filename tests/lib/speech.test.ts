import { describe, expect, it, vi } from "vitest";
import { MAX_INTAKE_CHARS } from "@/intake/schema";
import {
  addSpoken,
  clock,
  listen,
  type Recogniser,
  recogniserIn,
  speechErrorText,
  speechLanguages,
} from "@/lib/speech";

/** Stands in for the browser's SpeechRecognition; tests drive its events by hand. */
class FakeRecognition implements Recogniser {
  static made: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: Recogniser["onresult"] = null;
  onerror: Recogniser["onerror"] = null;
  onend: Recogniser["onend"] = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
  constructor() {
    FakeRecognition.made.push(this);
  }
  say(...parts: string[]) {
    this.onresult?.({ results: parts.map((transcript) => [{ transcript }]) });
  }
  fail(error: string) {
    this.onerror?.({ error });
    this.onend?.();
  }
}

function begin(languages = ["en-GB", "en-IN", "en-US"]) {
  FakeRecognition.made = [];
  const onText = vi.fn();
  const onDone = vi.fn();
  const session = listen({ Recogniser: FakeRecognition, languages, onText, onDone });
  return { session, onText, onDone, mic: () => FakeRecognition.made.at(-1)! };
}

describe("speaking a workload", () => {
  it("is off where the browser has no speech recognition, and finds the prefixed one", () => {
    expect(recogniserIn({})).toBeNull();
    expect(recogniserIn({ webkitSpeechRecognition: FakeRecognition })).toBe(FakeRecognition);
    expect(recogniserIn({ SpeechRecognition: FakeRecognition })).toBe(FakeRecognition);
  });

  it("puts the words after what is already typed, in one piece", () => {
    const { session, onText, onDone, mic } = begin();
    mic().say("we run a support");
    mic().say("we run a support bot", " on GPT-4o ");
    session.stop();
    const heard = onText.mock.lastCall![0];
    expect(heard).toBe("we run a support bot on GPT-4o");
    expect(onDone).toHaveBeenCalledExactlyOnceWith(null);
    expect(addSpoken("", heard, MAX_INTAKE_CHARS)).toBe(heard);
    expect(addSpoken("Hello. ", heard, MAX_INTAKE_CHARS)).toBe(`Hello. ${heard}`);
  });

  it("keeps the box's 2,000 character limit", () => {
    expect(addSpoken("a".repeat(1990), "b".repeat(50), MAX_INTAKE_CHARS)).toHaveLength(2000);
  });

  it("asks for live results in the browser's language, then English", () => {
    const { mic } = begin(speechLanguages("hi-IN"));
    expect(mic().lang).toBe("hi-IN");
    expect(mic().interimResults).toBe(true);
    mic().fail("language-not-supported");
    expect(mic().lang).toBe("en-IN");
    mic().fail("language-not-supported");
    expect(mic().lang).toBe("en-US");
    expect(speechLanguages(undefined)).toEqual(["en-IN", "en-US"]);
    expect(speechLanguages("en-IN")).toEqual(["en-IN", "en-US"]);
  });

  it("explains a refused microphone and silence in one line", () => {
    const refused = begin();
    refused.mic().fail("not-allowed");
    expect(refused.onDone).toHaveBeenCalledExactlyOnceWith(
      "Your browser didn’t allow the microphone. You can type it instead.",
    );
    const silent = begin();
    silent.mic().fail("no-speech");
    expect(silent.onDone).toHaveBeenCalledExactlyOnceWith(speechErrorText("no-speech"));
    const stopped = begin();
    stopped.session.stop();
    expect(stopped.onDone).toHaveBeenCalledExactlyOnceWith(speechErrorText("no-speech"));
  });

  it("keeps the words when the browser fails after hearing some", () => {
    const { onDone, mic } = begin();
    mic().say("two hundred thousand tickets");
    mic().fail("network");
    expect(onDone).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("drops everything on cancel", () => {
    const { session, onText, onDone, mic } = begin();
    session.cancel();
    mic().say("too late");
    expect(onText).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("shows the time as minutes and seconds", () => {
    expect([0, 7, 92].map(clock)).toEqual(["0:00", "0:07", "1:32"]);
  });
});
