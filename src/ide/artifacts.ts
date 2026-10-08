import { nameError } from "./fs/path";

/**
 * Detects files the AI created in a reply.
 *
 * A fenced code block becomes a file when it names one — ```tsx title="src/App.tsx"```,
 * ```ts src/App.tsx```, or a preceding line like **`src/App.tsx`** — or when it is a
 * real source block (a known language, 3+ lines). Shell commands, program output and
 * short inline examples never become files.
 */
export interface ArtifactFile { path: string; lang: string; content: string; partial: boolean }

const NOT_FILES = new Set([
  "bash", "sh", "shell", "zsh", "fish", "console", "terminal", "powershell", "ps", "ps1", "cmd", "bat",
  "text", "txt", "plaintext", "plain", "output", "log", "math", "latex", "tex", "diff", "patch",
]);
const EXT: Record<string, string> = {
  typescript: "ts", ts: "ts", tsx: "tsx", javascript: "js", js: "js", jsx: "jsx", mjs: "mjs", python: "py", py: "py",
  html: "html", css: "css", scss: "scss", less: "less", json: "json", sql: "sql", yaml: "yaml", yml: "yml",
  markdown: "md", md: "md", go: "go", golang: "go", rust: "rs", rs: "rs", java: "java", c: "c", cpp: "cpp", "c++": "cpp",
  csharp: "cs", cs: "cs", php: "php", ruby: "rb", rb: "rb", swift: "swift", kotlin: "kt", kt: "kt", xml: "xml", svg: "svg",
  toml: "toml", vue: "vue", svelte: "svelte", graphql: "graphql", prisma: "prisma",
  /* languages beyond web dev */
  scala: "scala", sc: "scala", dart: "dart", objectivec: "m", "objective-c": "m", objc: "m",
  cheader: "h", hpp: "hpp", hxx: "hpp", cc: "cc", cxx: "cxx", laravel: "php",
  lua: "lua", r: "r", julia: "jl", perl: "pl", powershell: "ps1", ps1: "ps1", haskell: "hs",
  erlang: "erl", clojure: "clj", lisp: "lisp", scheme: "scm", elixir: "ex", ocaml: "ml",
  fsharp: "fs", graphql2: "graphql", protobuf: "proto", proto: "proto", terraform: "tf", hcl: "hcl",
  solidity: "sol", zig: "zig", nim: "nim", assembly: "asm", asm: "asm", verilog: "v", systemverilog: "sv",
  vhdl: "vhd", pascal: "pas", fortran: "f90", tcl: "tcl", latex: "tex", rst: "rst", asciidoc: "adoc",
  astro: "astro", handlebars: "hbs", pug: "pug", blade: "blade", sass: "sass", stylus: "styl", glsl: "glsl",
};
const DEFAULT_NAME: Record<string, string> = {
  html: "index.html", css: "styles.css", js: "script.js", ts: "main.ts", py: "main.py", go: "main.go", rs: "main.rs",
  java: "Main.java", json: "data.json", sql: "query.sql", md: "README.md", jsx: "App.jsx", tsx: "App.tsx",
};
const BARE_NAMES = /^(Dockerfile|Makefile|Caddyfile|Procfile|Gemfile|\.env(\.\w+)?|\.gitignore)$/i;

/** Accepts only safe, workspace-relative file paths. */
export function cleanPath(raw: string): string | null {
  const p = raw.trim().replace(/^["'`]+|["'`]+$/g, "").replace(/^\.\//, "").replace(/^\/+/, "");
  if (!p || p.length > 200 || p.includes("\\")) return null;
  const segs = p.split("/");
  if (segs.some((s) => !s || s === "." || s === ".." || nameError(s))) return null;
  const last = segs[segs.length - 1];
  if (!/\.[A-Za-z0-9]{1,10}$/.test(last) && !BARE_NAMES.test(last)) return null;
  return segs.join("/");
}

function pathFromMeta(meta: string): string | null {
  const kv = /(?:title|filename|file|path|name)\s*=\s*(?:"([^"]+)"|'([^']+)'|(\S+))/i.exec(meta);
  if (kv) return cleanPath(kv[1] ?? kv[2] ?? kv[3]);
  for (const tok of meta.split(/\s+/)) { const c = tok ? cleanPath(tok) : null; if (c) return c; }
  return null;
}

/** "**`src/App.tsx`**", "### index.html", "`styles.css`:" or "Create `src/api.ts`:" */
function pathFromHint(line: string): string | null {
  const formatted = /[`*#_]/.test(line) || /:\s*$/.test(line);
  if (!formatted) return null;
  const whole = /^\s*(?:#{1,6}\s+)?(?:\*\*|__)?\s*`?([\w@.\-/]+)`?\s*(?:\*\*|__)?\s*:?\s*$/.exec(line);
  if (whole) return cleanPath(whole[1]);
  const tail = /`([\w@.\-/]+)`\s*(?:\*\*|__)?\s*:\s*$/.exec(line);
  return tail ? cleanPath(tail[1]) : null;
}

function dedupe(path: string, used: Set<string>) {
  if (!used.has(path.toLowerCase())) return path;
  const dot = path.lastIndexOf(".");
  const [stem, ext] = dot > path.lastIndexOf("/") + 0 && dot > 0 ? [path.slice(0, dot), path.slice(dot)] : [path, ""];
  for (let i = 2; ; i++) { const c = `${stem}-${i}${ext}`; if (!used.has(c.toLowerCase())) return c; }
}

export function extractFiles(markdown: string): ArtifactFile[] {
  const lines = markdown.split("\n");
  const out: ArtifactFile[] = [];
  const used = new Set<string>();
  let prev = "";
  for (let i = 0; i < lines.length; i++) {
    const open = /^(\s*)(`{3,}|~{3,})\s*([^\s`]*)\s*(.*)$/.exec(lines[i]);
    if (!open) { if (lines[i].trim()) prev = lines[i]; continue; }
    const [, indent, fence, langRaw, meta] = open;
    const close = new RegExp(`^\\s*${fence[0] === "`" ? "`" : "~"}{${fence.length},}\\s*$`);
    const body: string[] = [];
    let j = i + 1, closed = false;
    for (; j < lines.length; j++) {
      if (close.test(lines[j])) { closed = true; break; }
      body.push(indent && lines[j].startsWith(indent) ? lines[j].slice(indent.length) : lines[j]);
    }
    i = j;
    const hint = prev; prev = "";
    const lang = langRaw.toLowerCase();
    const named = pathFromMeta(meta) ?? pathFromHint(hint);
    if (!named && (!lang || NOT_FILES.has(lang))) continue;
    if (!named && body.length < 3) continue;
    const ext = EXT[lang] ?? (/^[a-z0-9]{1,8}$/.test(lang) ? lang : "txt");
    const path = dedupe(named ?? DEFAULT_NAME[ext] ?? `snippet.${ext}`, used);
    used.add(path.toLowerCase());
    out.push({ path, lang, content: body.join("\n"), partial: !closed });
  }
  return out;
}

/** The file to show first: an entry point if there is one. */
export function entryFile(files: { path: string }[]): string | undefined {
  const order = [/^index\.html$/i, /(^|\/)(main|index|app)\.(tsx?|jsx?|py)$/i, /^README\.md$/i];
  for (const re of order) { const f = files.find((x) => re.test(x.path)); if (f) return f.path; }
  return files[0]?.path;
}

export const artifactTitle = (conversationTitle: string | undefined) => {
  const t = (conversationTitle ?? "").trim() || "Generated project";
  return t.length > 48 ? t.slice(0, 47).trimEnd() + "…" : t;
};
