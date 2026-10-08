import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/* ------------------------------- haptics ------------------------------- */
/** Short vibration on supported phones (Android); silently ignored elsewhere. */
export function haptic(kind: "light" | "medium" | "success" = "light") {
  try { navigator.vibrate?.(kind === "light" ? 8 : kind === "medium" ? 16 : [10, 40, 10]); } catch { /* not allowed */ }
}

/* -------------------------------- share -------------------------------- */
/** Uses the system share sheet on phones; falls back to copying. */
export async function shareContent(data: { title?: string; text?: string; url?: string }) {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void>; canShare?: (d: ShareData) => boolean };
  if (nav.share && (!nav.canShare || nav.canShare(data))) {
    try { await nav.share(data); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const payload = [data.text, data.url].filter(Boolean).join("\n\n");
  try { await navigator.clipboard?.writeText(payload); toast.success(data.url && !data.text ? "Link copied" : "Copied to clipboard"); }
  catch { toast.error("Sharing isn't available in this browser"); }
}

/* ----------------------------- read aloud ------------------------------ */
const plain = (md: string) => md
  .replace(/```[\s\S]*?```/g, " Code block omitted. ")
  .replace(/`([^`]+)`/g, "$1").replace(/!\[[^\]]*\]\([^)]*\)/g, "")
  .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^#{1,6}\s+/gm, "")
  .replace(/[*_~>|]/g, "").replace(/\[\d+\]/g, "").replace(/\n{2,}/g, ". ").replace(/\s+/g, " ").trim();

let speakingId: string | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function speak(id: string, markdown: string) {
  if (!canSpeak()) { toast.error("Read aloud isn't supported in this browser"); return; }
  const synth = window.speechSynthesis;
  synth.cancel();
  if (speakingId === id) { speakingId = null; notify(); return; }
  const u = new SpeechSynthesisUtterance(plain(markdown).slice(0, 12000));
  u.lang = document.documentElement.lang || "en-US";
  u.onend = u.onerror = () => { if (speakingId === id) { speakingId = null; notify(); } };
  speakingId = id; notify();
  synth.speak(u);
}
export function stopSpeaking() { if (canSpeak()) window.speechSynthesis.cancel(); speakingId = null; notify(); }

/** True while this message is being read aloud. */
export function useSpeaking(id: string) {
  const [on, setOn] = useState(speakingId === id);
  useEffect(() => { const f = () => setOn(speakingId === id); listeners.add(f); return () => { listeners.delete(f); }; }, [id]);
  return on;
}

/* ------------------------------ dictation ------------------------------ */
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
const Recognizer = () => (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;
export const canDictate = () => typeof window !== "undefined" && !!Recognizer();

/**
 * Real speech-to-text through the browser (Chrome/Edge/Android, Safari 14.5+).
 * `onText(final, interim)` streams the transcript while the user speaks.
 */
export function useDictation(onText: (finalText: string, interim: string) => void) {
  const rec = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const cb = useRef(onText); cb.current = onText;

  const stop = useCallback(() => { rec.current?.stop(); }, []);
  const start = useCallback(() => {
    const R = Recognizer();
    if (!R) { toast.error("Voice input isn't supported in this browser", { description: "Try Chrome, Edge or Safari." }); return false; }
    const r = new R();
    r.lang = navigator.language || "en-US"; r.interimResults = true; r.continuous = true;
    let finalText = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript; else interim += res[0].transcript;
      }
      cb.current(finalText, interim);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") toast.error("Microphone access was denied", { description: "Allow the microphone for this site in your browser settings." });
      else if (e.error !== "aborted" && e.error !== "no-speech") toast.error("Voice input stopped", { description: e.error });
    };
    r.onend = () => { setListening(false); rec.current = null; };
    try { r.start(); rec.current = r; setListening(true); haptic("medium"); return true; }
    catch { toast.error("Couldn't start voice input"); return false; }
  }, []);
  useEffect(() => () => rec.current?.abort(), []);
  return { listening, start, stop, supported: canDictate() };
}

/* ------------------------------ long press ----------------------------- */
/**
 * Touch long-press (≈450ms, cancelled by movement). Use only on elements whose text
 * doesn't need native selection — answers keep normal long-press-to-select.
 */
export function useLongPress(onLongPress: () => void, { ms = 450, enabled = true } = {}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; start.current = null; };
  if (!enabled) return { fired };
  return {
    fired,
    onTouchStart: (e: React.TouchEvent) => {
      fired.current = false;
      const t = e.touches[0]; start.current = { x: t.clientX, y: t.clientY };
      timer.current = setTimeout(() => { fired.current = true; haptic("medium"); onLongPress(); clear(); }, ms);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const t = e.touches[0]; const s = start.current;
      if (s && Math.hypot(t.clientX - s.x, t.clientY - s.y) > 10) clear();
    },
    // After a long-press the browser still synthesises a tap on release; cancel it so it can't
    // land on the sheet that just opened under the finger (it would pick an option by itself).
    onTouchEnd: (e: React.TouchEvent) => { if (fired.current && e.cancelable) e.preventDefault(); clear(); },
    onTouchCancel: () => clear(),
    onContextMenu: (e: React.MouseEvent) => { if (fired.current || timer.current) e.preventDefault(); },
  };
}
