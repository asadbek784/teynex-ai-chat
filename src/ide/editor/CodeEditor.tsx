import { useEffect, useRef } from "react";
import { EditorView } from "@codemirror/view";
import type { EditorState } from "@codemirror/state";
import { editorBridge, wrapComp } from "./setup";
import { docs } from "../controller";
import { ide, useIde } from "../store";

function syncCursor(state: EditorState) {
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  ide.set({ cursor: { line: line.number, col: head - line.from + 1, selected: state.selection.ranges.reduce((a, r) => a + (r.to - r.from), 0) } });
}
const wrapExt = () => (ide.get().settings.wordWrap ? EditorView.lineWrapping : []);

/**
 * A single CodeMirror view shared by every text tab. Switching tabs swaps the
 * EditorState (undo history, selection and folds are kept per document).
 */
export function CodeEditor({ path }: { path: string }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const current = useRef<string | null>(null);
  const wrap = useIde((s) => s.settings.wordWrap);
  const jump = useIde((s) => s.jump);

  useEffect(() => {
    const d = docs.get(path);
    if (!host.current || !d?.state) return;
    const v = new EditorView({ state: d.state, parent: host.current });
    view.current = v; current.current = path;
    editorBridge.view = v; editorBridge.path = path;
    v.dispatch({ effects: wrapComp.reconfigure(wrapExt()) });
    const top = d.scrollTop ?? 0;
    requestAnimationFrame(() => { v.scrollDOM.scrollTop = top; });
    syncCursor(v.state);
    return () => {
      const p = current.current;
      const dd = p ? docs.get(p) : undefined;
      if (dd) { dd.state = v.state; dd.scrollTop = v.scrollDOM.scrollTop; }
      v.destroy();
      if (editorBridge.view === v) { editorBridge.view = null; editorBridge.path = null; }
      view.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = view.current;
    if (!v || current.current === path) return;
    if (editorBridge.path === path) { current.current = path; return; } // file was renamed/moved while open
    const prev = current.current ? docs.get(current.current) : undefined;
    if (prev) { prev.state = v.state; prev.scrollTop = v.scrollDOM.scrollTop; }
    const d = docs.get(path);
    if (!d?.state) return;
    editorBridge.path = path; current.current = path;
    v.setState(d.state);
    v.dispatch({ effects: wrapComp.reconfigure(wrapExt()) });
    const top = d.scrollTop ?? 0;
    requestAnimationFrame(() => { v.scrollDOM.scrollTop = top; });
    syncCursor(v.state);
    v.focus();
  }, [path]);

  useEffect(() => { view.current?.dispatch({ effects: wrapComp.reconfigure(wrap ? EditorView.lineWrapping : []) }); }, [wrap]);

  useEffect(() => {
    const v = view.current;
    if (!v || !jump || jump.path !== path) return;
    const line = v.state.doc.line(Math.min(Math.max(1, jump.line), v.state.doc.lines));
    const pos = Math.min(line.from + jump.col, line.to);
    v.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: "center" }) });
    v.focus();
  }, [jump?.tick, path]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className="h-full min-h-0 overflow-hidden" data-editor-path={path} />;
}
