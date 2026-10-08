import { Compartment, EditorState, Facet, type Extension } from "@codemirror/state";
import {
  EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, dropCursor,
  rectangularSelection, crosshairCursor, highlightActiveLine,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import {
  foldGutter, indentOnInput, syntaxHighlighting, bracketMatching, foldKeymap, HighlightStyle, indentUnit, StreamLanguage, defaultHighlightStyle,
} from "@codemirror/language";
import { searchKeymap, highlightSelectionMatches, openSearchPanel, search } from "@codemirror/search";
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { sql } from "@codemirror/lang-sql";
import { yaml } from "@codemirror/lang-yaml";
import { xml } from "@codemirror/lang-xml";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
// Stream languages (CodeMirror 5 parsers) — these cover the rest of the ecosystem.
import {
  c as cLang, cpp as cppLang, java as javaLang, csharp as csharpLang, scala as scalaLang, kotlin as kotlinLang,
  dart as dartLang, objectiveC as objcLang, objectiveCpp as objcppLang, shader as shaderLang,
} from "@codemirror/legacy-modes/mode/clike";
import { go } from "@codemirror/legacy-modes/mode/go";
import { rust } from "@codemirror/legacy-modes/mode/rust";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { r } from "@codemirror/legacy-modes/mode/r";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { erlang } from "@codemirror/legacy-modes/mode/erlang";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { gas } from "@codemirror/legacy-modes/mode/gas";
import { pascal } from "@codemirror/legacy-modes/mode/pascal";
import { fortran } from "@codemirror/legacy-modes/mode/fortran";
import { scheme } from "@codemirror/legacy-modes/mode/scheme";
import { protobuf } from "@codemirror/legacy-modes/mode/protobuf";
import { verilog } from "@codemirror/legacy-modes/mode/verilog";
import { vhdl } from "@codemirror/legacy-modes/mode/vhdl";
import { tcl } from "@codemirror/legacy-modes/mode/tcl";
import { gql as gqlLang } from "@codemirror/legacy-modes/mode/sql";
import { sass } from "@codemirror/legacy-modes/mode/sass";
import { stylus } from "@codemirror/legacy-modes/mode/stylus";
import { tags as t } from "@lezer/highlight";
import { basename, extname } from "../fs/path";

/* ------------------------------ languages ------------------------------ */
export interface LanguageInfo { id: string; label: string; ext: () => Extension }
const L = (id: string, label: string, ext: () => Extension): LanguageInfo => ({ id, label, ext });
const plain = L("plaintext", "Plain Text", () => []);
type StreamMode = Parameters<typeof StreamLanguage.define>[0];
const S = (mode: StreamMode) => () => StreamLanguage.define(mode);

/**
 * Extension → language. Anything not listed still opens and edits fine; it just
 * shows the correct language name without syntax colours (see LABELS below).
 */
const BY_EXT: Record<string, LanguageInfo> = {
  /* JavaScript / TypeScript */
  ts: L("typescript", "TypeScript", () => javascript({ typescript: true })), mts: L("typescript", "TypeScript", () => javascript({ typescript: true })),
  cts: L("typescript", "TypeScript", () => javascript({ typescript: true })), tsx: L("typescriptreact", "TypeScript React", () => javascript({ typescript: true, jsx: true })),
  js: L("javascript", "JavaScript", () => javascript()), mjs: L("javascript", "JavaScript", () => javascript()), cjs: L("javascript", "JavaScript", () => javascript()),
  jsx: L("javascriptreact", "JavaScript React", () => javascript({ jsx: true })),
  /* C family */
  c: L("c", "C", S(cLang)), h: L("c", "C Header", S(cLang)),
  cpp: L("cpp", "C++", S(cppLang)), cc: L("cpp", "C++", S(cppLang)), cxx: L("cpp", "C++", S(cppLang)),
  hpp: L("cpp", "C++ Header", S(cppLang)), hh: L("cpp", "C++ Header", S(cppLang)), hxx: L("cpp", "C++ Header", S(cppLang)),
  cs: L("csharp", "C#", S(csharpLang)), csx: L("csharp", "C#", S(csharpLang)),
  java: L("java", "Java", S(javaLang)), kt: L("kotlin", "Kotlin", S(kotlinLang)), kts: L("kotlin", "Kotlin", S(kotlinLang)),
  scala: L("scala", "Scala", S(scalaLang)), sc: L("scala", "Scala", S(scalaLang)),
  dart: L("dart", "Dart", S(dartLang)), swift: L("swift", "Swift", S(swift)),
  m: L("objectivec", "Objective-C", S(objcLang)), mm: L("objectivec", "Objective-C++", S(objcppLang)),
  glsl: L("shader", "GLSL", S(shaderLang)), vert: L("shader", "GLSL", S(shaderLang)), frag: L("shader", "GLSL", S(shaderLang)),
  /* Modern systems languages */
  go: L("go", "Go", S(go)), rs: L("rust", "Rust", S(rust)), rb: L("ruby", "Ruby", S(ruby)), gemspec: L("ruby", "Ruby", S(ruby)),
  /* Scripting */
  py: L("python", "Python", () => python()), pyw: L("python", "Python", () => python()), pyi: L("python", "Python", () => python()),
  lua: L("lua", "Lua", S(lua)), r: L("r", "R", S(r)), jl: L("julia", "Julia", S(julia)),
  pl: L("perl", "Perl", S(perl)), pm: L("perl", "Perl", S(perl)),
  ps1: L("powershell", "PowerShell", S(powerShell)), psm1: L("powershell", "PowerShell", S(powerShell)), psd1: L("powershell", "PowerShell", S(powerShell)),
  sh: L("shell", "Shell", S(shell)), bash: L("shell", "Shell", S(shell)), zsh: L("shell", "Shell", S(shell)), ksh: L("shell", "Shell", S(shell)), fish: L("shell", "Shell", S(shell)),
  groovy: L("groovy", "Groovy", S(groovy)), gradle: L("groovy", "Gradle", S(groovy)),
  /* Functional */
  hs: L("haskell", "Haskell", S(haskell)), lhs: L("haskell", "Haskell", S(haskell)),
  erl: L("erlang", "Erlang", S(erlang)), hrl: L("erlang", "Erlang", S(erlang)),
  clj: L("clojure", "Clojure", S(clojure)), cljs: L("clojure", "Clojure", S(clojure)), cljc: L("clojure", "Clojure", S(clojure)),
  scm: L("scheme", "Scheme", S(scheme)), rkt: L("scheme", "Racket", S(scheme)), lisp: L("scheme", "Lisp", S(scheme)),
  /* Data, config, docs */
  json: L("json", "JSON", () => json()), jsonc: L("jsonc", "JSON with Comments", () => json()), json5: L("jsonc", "JSON5", () => json()),
  yml: L("yaml", "YAML", () => yaml()), yaml: L("yaml", "YAML", () => yaml()),
  toml: L("toml", "TOML", S(toml)), ini: L("ini", "INI", S(properties)), conf: L("properties", "Properties", S(properties)), properties: L("properties", "Properties", S(properties)),
  xml: L("xml", "XML", () => xml()), svg: L("xml", "SVG", () => xml()), plist: L("xml", "PLIST", () => xml()),
  graphql: L("graphql", "GraphQL", S(gqlLang)), gql: L("graphql", "GraphQL", S(gqlLang)),
  proto: L("protobuf", "Protocol Buffers", S(protobuf)), prisma: L("prisma", "Prisma", () => sql()),
  md: L("markdown", "Markdown", () => markdown()), markdown: L("markdown", "Markdown", () => markdown()), mdx: L("markdown", "MDX", () => markdown()),
  css: L("css", "CSS", () => css()), scss: L("scss", "SCSS", () => css()), less: L("less", "Less", () => css()),
  sass: L("sass", "Sass", S(sass)), styl: L("stylus", "Stylus", S(stylus)), stylus: L("stylus", "Stylus", S(stylus)),
  html: L("html", "HTML", () => html()), htm: L("html", "HTML", () => html()), vue: L("vue", "Vue", () => html()), svelte: L("svelte", "Svelte", () => html()), astro: L("astro", "Astro", () => html()),
  /* SQL */
  sql: L("sql", "SQL", () => sql()), pgsql: L("sql", "PostgreSQL", () => sql()), mysql: L("sql", "MySQL", () => sql()), ddl: L("sql", "SQL", () => sql()),
  /* Hardware, numeric, other */
  asm: L("assembly", "Assembly", S(gas)), s: L("assembly", "Assembly", S(gas)), v: L("verilog", "Verilog", S(verilog)),
  sv: L("verilog", "SystemVerilog", S(verilog)), vhd: L("vhdl", "VHDL", S(vhdl)), vhdl: L("vhdl", "VHDL", S(vhdl)),
  pas: L("pascal", "Pascal", S(pascal)), pp: L("pascal", "Pascal", S(pascal)), f90: L("fortran", "Fortran", S(fortran)), f95: L("fortran", "Fortran", S(fortran)),
  tcl: L("tcl", "Tcl", S(tcl)), sqlx: L("sql", "SQLx", () => sql()),
  lock: L("lock", "Lockfile", () => []), txt: plain, log: L("log", "Log", () => []),
};

/** Languages without a bundled parser still get a correct name in the status bar. */
const LABELS: Record<string, string> = {
  php: "PHP", phtml: "PHP", blade: "Blade", ex: "Elixir", exs: "Elixir", heex: "HEEx",
  ml: "OCaml", mli: "OCaml", fs: "F#", fsi: "F#", zig: "Zig", nim: "Nim", sol: "Solidity",
  tf: "Terraform", hcl: "Terraform", tfvars: "Terraform", nix: "Nix", elm: "Elm", cr: "Crystal",
  m: "MATLAB", octave: "Octave", tex: "LaTeX", bib: "BibTeX", rst: "reStructuredText", adoc: "AsciiDoc",
  astro: "Astro", hbs: "Handlebars", mustache: "Mustache", pug: "Pug", jade: "Pug", erb: "ERB",
  vb: "Visual Basic", vbs: "VBScript", cshtml: "Razor", aspx: "ASP.NET", apex: "Apex",
  c3: "C3", d: "D", odin: "Odin", rbw: "Ruby", vuehtml: "Vue",
};

export function languageFor(path: string): LanguageInfo {
  const name = basename(path).toLowerCase();
  if (name === "dockerfile" || name.startsWith("dockerfile.")) return L("dockerfile", "Dockerfile", S(dockerFile));
  if (name === "caddyfile") return L("caddyfile", "Caddyfile", S(nginx));
  if (name === ".env" || name.startsWith(".env.")) return L("dotenv", "Environment", S(properties));
  if (/^\.?(git|docker|eslint|prettier|npm|vercel|terraform)?ignore$/.test(name) || name === ".npmrc" || name === ".editorconfig") return L("ignore", "Ignore", S(properties));
  if (name === "tsconfig.json" || name === "jsconfig.json") return BY_EXT.jsonc;
  if (name === "makefile" || name === "gnumakefile" || name.endsWith(".mk")) return L("makefile", "Makefile", S(shell));
  if (name === "gemfile" || name === "rakefile" || name === "vagrantfile" || name === "capfile") return BY_EXT.rb;
  if (name === "cmakelists.txt") return L("cmake", "CMake", S(properties));
  if (name === "go.mod" || name === "go.sum") return L("gomod", "Go Module", S(properties));
  if (name === "cargo.toml" || name === "pyproject.toml") return BY_EXT.toml;
  if (name === "package.json" || name === "composer.json") return BY_EXT.json;
  const ext = extname(path);
  return BY_EXT[ext] ?? L("plaintext", LABELS[ext] ?? (ext ? ext.toUpperCase() : "Plain Text"), () => []);
}

/* ------------------------------ theme ---------------------------------- */
/** One theme for light and dark: every colour is a CSS variable from index.css. */
const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "13px", color: "hsl(var(--foreground))", backgroundColor: "hsl(var(--background))" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65" },
  ".cm-content": { caretColor: "hsl(var(--foreground))", padding: "6px 0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "hsl(var(--foreground))", borderLeftWidth: "2px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": { backgroundColor: "hsl(var(--accent) / .24) !important" },
  ".cm-gutters": { backgroundColor: "hsl(var(--background))", color: "hsl(var(--muted-foreground) / .6)", borderRight: "1px solid hsl(var(--border))" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 10px 0 14px", minWidth: "40px" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "hsl(var(--foreground))" },
  ".cm-activeLine": { backgroundColor: "hsl(var(--foreground) / .025)" },
  ".cm-foldGutter .cm-gutterElement": { padding: "0 2px", cursor: "pointer", color: "hsl(var(--muted-foreground) / .7)", opacity: "0", transition: "opacity .15s" },
  ".cm-gutters:hover .cm-foldGutter .cm-gutterElement": { opacity: "1" },
  ".cm-content .cm-line": { paddingLeft: "10px" },
  ".cm-foldPlaceholder": { backgroundColor: "hsl(var(--muted))", border: "none", color: "hsl(var(--muted-foreground))", padding: "0 6px", borderRadius: "4px" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "hsl(var(--accent) / .16)", outline: "1px solid hsl(var(--accent) / .45)", borderRadius: "2px" },
  ".cm-nonmatchingBracket": { color: "hsl(var(--danger))" },
  ".cm-selectionMatch": { backgroundColor: "hsl(var(--accent) / .12)" },
  ".cm-searchMatch": { backgroundColor: "hsl(var(--warning) / .22)", outline: "1px solid hsl(var(--warning) / .45)" },
  ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: "hsl(var(--warning) / .5)" },
  ".cm-panels": { backgroundColor: "hsl(var(--subtle))", color: "hsl(var(--foreground))" },
  ".cm-panels.cm-panels-top": { borderBottom: "1px solid hsl(var(--border))" },
  ".cm-panels.cm-panels-bottom": { borderTop: "1px solid hsl(var(--border))" },
  ".cm-search": { padding: "8px 10px", fontSize: "12px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" },
  ".cm-search br": { flexBasis: "100%", height: 0 },
  ".cm-search label": { display: "inline-flex", alignItems: "center", gap: "4px", color: "hsl(var(--muted-foreground))" },
  ".cm-textfield": { height: "26px", padding: "0 8px", borderRadius: "6px", border: "1px solid hsl(var(--input))", backgroundColor: "hsl(var(--background))", color: "hsl(var(--foreground))", fontSize: "12px", outline: "none" },
  ".cm-textfield:focus": { borderColor: "hsl(var(--ring))" },
  ".cm-button": { height: "26px", padding: "0 10px", borderRadius: "6px", border: "1px solid hsl(var(--border))", backgroundImage: "none", backgroundColor: "transparent", color: "hsl(var(--foreground))", fontSize: "12px", cursor: "pointer" },
  ".cm-button:hover": { backgroundColor: "hsl(var(--muted))" },
  ".cm-panel.cm-search [name=close]": { color: "hsl(var(--muted-foreground))", fontSize: "16px", right: "8px", top: "6px" },
  ".cm-tooltip": { backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: "8px", color: "hsl(var(--foreground))", boxShadow: "0 12px 32px -12px rgba(0,0,0,.3)" },
  ".cm-tooltip-autocomplete > ul": { fontFamily: "var(--font-mono)", fontSize: "12px", maxHeight: "16em" },
  ".cm-tooltip-autocomplete > ul > li": { padding: "2px 8px !important" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "hsl(var(--muted))", color: "hsl(var(--foreground))" },
  ".cm-completionIcon": { opacity: ".6" },
});

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword, t.modifier], color: "var(--syn-keyword)" },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: "var(--syn-string)" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: "var(--syn-number)" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "var(--syn-comment)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: "var(--syn-function)" },
  { tag: [t.typeName, t.className, t.namespace, t.definition(t.typeName)], color: "var(--syn-type)" },
  { tag: [t.propertyName, t.attributeName], color: "var(--syn-property)" },
  { tag: [t.tagName, t.angleBracket], color: "var(--syn-tag)" },
  { tag: [t.variableName, t.definition(t.variableName)], color: "var(--syn-variable)" },
  { tag: [t.operator, t.punctuation, t.separator, t.bracket], color: "var(--syn-punct)" },
  { tag: [t.heading, t.heading1, t.heading2, t.heading3], color: "var(--syn-keyword)", fontWeight: "600" },
  { tag: t.emphasis, fontStyle: "italic" }, { tag: t.strong, fontWeight: "600" },
  { tag: [t.link, t.url], color: "var(--syn-string)", textDecoration: "underline" },
  { tag: [t.meta, t.processingInstruction], color: "var(--syn-comment)" },
  { tag: t.invalid, color: "hsl(var(--danger))" },
]);

/* ------------------------------ state ---------------------------------- */
/** Path of the document a state belongs to (read by the shared update listener). */
export const docPath = Facet.define<string, string>({ combine: (v) => v[0] ?? "" });
export const pathComp = new Compartment();
export const langComp = new Compartment();
export const wrapComp = new Compartment();

/** Opens the search panel with the replace field focused (Ctrl/Cmd+H). */
export function openReplace(view: EditorView) {
  openSearchPanel(view);
  requestAnimationFrame(() => {
    const el = view.dom.querySelector<HTMLInputElement>(".cm-search input[name=replace]");
    el?.focus(); el?.select();
  });
  return true;
}

export const editorHooks: { onUpdate: (path: string, docChanged: boolean, state: EditorState) => void } = { onUpdate: () => {} };

export function createDocState(path: string, text: string, opts: { wordWrap: boolean }) {
  return EditorState.create({
    doc: text,
    extensions: [
      pathComp.of(docPath.of(path)),
      lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), foldGutter(), drawSelection(), dropCursor(),
      EditorState.allowMultipleSelections.of(true), indentOnInput(), syntaxHighlighting(highlight), syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      bracketMatching(), closeBrackets(), autocompletion(), rectangularSelection(), crosshairCursor(), highlightActiveLine(), highlightSelectionMatches(),
      search({ top: true }), indentUnit.of("  "), EditorState.tabSize.of(2),
      keymap.of([{ key: "Mod-h", run: openReplace }, ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, indentWithTab]),
      langComp.of(languageFor(path).ext()),
      wrapComp.of(opts.wordWrap ? EditorView.lineWrapping : []),
      theme,
      EditorView.updateListener.of((u) => {
        if (u.docChanged || u.selectionSet || u.focusChanged) editorHooks.onUpdate(u.state.facet(docPath), u.docChanged, u.state);
      }),
    ],
  });
}

/** The single mounted editor view (null when no text document is visible). */
export const editorBridge: { view: EditorView | null; path: string | null } = { view: null, path: null };
