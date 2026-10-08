import {
  Braces, Container, Database, File, FileArchive, FileCog, FileImage, FileTerminal, FileText, FileType, Folder, FolderOpen,
  Globe, Hash, KeyRound, Lock, Palette, Settings2, Code2, Table2,
} from "lucide-react";
import { basename, extname } from "./fs/path";
import { cn } from "@/utils/cn";

export type FileKind = "text" | "image" | "database" | "binary";

const IMAGE = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp", "ico"]);
const DATABASE = new Set(["db", "sqlite", "sqlite3"]);
const BINARY = new Set(["pdf", "zip", "gz", "tgz", "tar", "7z", "rar", "woff", "woff2", "ttf", "otf", "eot", "mp3", "mp4", "wav", "ogg", "mov", "webm", "exe", "dll", "so", "dylib", "bin", "class", "jar", "wasm", "pyc", "psd", "heic"]);

export const MAX_TEXT_BYTES = 5 * 1024 * 1024;

export function fileKind(path: string): FileKind {
  const ext = extname(path);
  if (IMAGE.has(ext)) return "image";
  if (DATABASE.has(ext)) return "database";
  if (BINARY.has(ext)) return "binary";
  return "text";
}
export const isMarkdown = (path: string) => ["md", "markdown", "mdx"].includes(extname(path));

type IconSpec = { icon: typeof File; color: string };
const BY_EXT: Record<string, IconSpec> = {
  ts: { icon: Code2, color: "#3b82f6" }, tsx: { icon: Code2, color: "#3b82f6" }, mts: { icon: Code2, color: "#3b82f6" },
  js: { icon: Code2, color: "#d4a72c" }, jsx: { icon: Code2, color: "#d4a72c" }, mjs: { icon: Code2, color: "#d4a72c" }, cjs: { icon: Code2, color: "#d4a72c" },
  py: { icon: Code2, color: "#3776ab" }, go: { icon: Code2, color: "#00add8" }, rs: { icon: Code2, color: "#c2410c" },
  json: { icon: Braces, color: "#ca8a04" }, jsonc: { icon: Braces, color: "#ca8a04" },
  md: { icon: FileText, color: "#60a5fa" }, mdx: { icon: FileText, color: "#60a5fa" }, txt: { icon: FileText, color: "" },
  css: { icon: Hash, color: "#8b5cf6" }, scss: { icon: Hash, color: "#db2777" }, less: { icon: Hash, color: "#6366f1" },
  html: { icon: Globe, color: "#ea580c" }, htm: { icon: Globe, color: "#ea580c" }, xml: { icon: Code2, color: "#ea580c" },
  svg: { icon: Palette, color: "#f59e0b" }, png: { icon: FileImage, color: "#a855f7" }, jpg: { icon: FileImage, color: "#a855f7" },
  jpeg: { icon: FileImage, color: "#a855f7" }, webp: { icon: FileImage, color: "#a855f7" }, gif: { icon: FileImage, color: "#a855f7" },
  ico: { icon: FileImage, color: "#a855f7" }, avif: { icon: FileImage, color: "#a855f7" },
  sql: { icon: Database, color: "#0ea5e9" }, db: { icon: Database, color: "#0ea5e9" }, sqlite: { icon: Database, color: "#0ea5e9" }, sqlite3: { icon: Database, color: "#0ea5e9" },
  csv: { icon: Table2, color: "#16a34a" }, yml: { icon: FileCog, color: "#dc2626" }, yaml: { icon: FileCog, color: "#dc2626" }, toml: { icon: FileCog, color: "#9ca3af" },
  sh: { icon: FileTerminal, color: "#22c55e" }, bash: { icon: FileTerminal, color: "#22c55e" }, zsh: { icon: FileTerminal, color: "#22c55e" },
  lock: { icon: Lock, color: "#9ca3af" }, zip: { icon: FileArchive, color: "#9ca3af" }, gz: { icon: FileArchive, color: "#9ca3af" }, tar: { icon: FileArchive, color: "#9ca3af" },
  woff: { icon: FileType, color: "#9ca3af" }, woff2: { icon: FileType, color: "#9ca3af" }, ttf: { icon: FileType, color: "#9ca3af" },
  /* languages beyond web dev */
  java: { icon: Code2, color: "" }, kt: { icon: Code2, color: "" }, kts: { icon: Code2, color: "" }, scala: { icon: Code2, color: "" },
  dart: { icon: Code2, color: "" }, swift: { icon: Code2, color: "" }, cs: { icon: Code2, color: "" }, csx: { icon: Code2, color: "" },
  c: { icon: Code2, color: "" }, h: { icon: Code2, color: "" }, cpp: { icon: Code2, color: "" }, cc: { icon: Code2, color: "" }, cxx: { icon: Code2, color: "" }, hpp: { icon: Code2, color: "" },
  m: { icon: Code2, color: "" }, mm: { icon: Code2, color: "" },
  php: { icon: Code2, color: "" }, phtml: { icon: Code2, color: "" }, lua: { icon: Code2, color: "" }, r: { icon: Code2, color: "" }, jl: { icon: Code2, color: "" },
  pl: { icon: Code2, color: "" }, pm: { icon: Code2, color: "" }, rb: { icon: Code2, color: "" }, ex: { icon: Code2, color: "" }, exs: { icon: Code2, color: "" },
  hs: { icon: Braces, color: "" }, erl: { icon: Braces, color: "" }, clj: { icon: Braces, color: "" }, scm: { icon: Braces, color: "" },
  ml: { icon: Braces, color: "" }, fs: { icon: Braces, color: "" }, lisp: { icon: Braces, color: "" }, zig: { icon: Code2, color: "" }, nim: { icon: Code2, color: "" }, sol: { icon: Code2, color: "" },
  ps1: { icon: FileTerminal, color: "" }, tcl: { icon: FileTerminal, color: "" }, asm: { icon: FileTerminal, color: "" }, s: { icon: FileTerminal, color: "" },
  graphql: { icon: Braces, color: "" }, gql: { icon: Braces, color: "" }, proto: { icon: Braces, color: "" }, prisma: { icon: Database, color: "" },
  tf: { icon: Settings2, color: "" }, hcl: { icon: Settings2, color: "" }, nix: { icon: Settings2, color: "" }, ini: { icon: Settings2, color: "" }, conf: { icon: Settings2, color: "" },
  vue: { icon: Globe, color: "" }, svelte: { icon: Globe, color: "" }, astro: { icon: Globe, color: "" }, hbs: { icon: Globe, color: "" }, pug: { icon: Globe, color: "" },
  tex: { icon: FileText, color: "" }, rst: { icon: FileText, color: "" }, adoc: { icon: FileText, color: "" }, f90: { icon: Code2, color: "" }, pas: { icon: Code2, color: "" },
  v: { icon: Code2, color: "" }, sv: { icon: Code2, color: "" }, vhd: { icon: Code2, color: "" }, glsl: { icon: Palette, color: "" },
};
const BY_NAME: Record<string, IconSpec> = {
  dockerfile: { icon: Container, color: "#0ea5e9" }, "docker-compose.yml": { icon: Container, color: "#0ea5e9" },
  caddyfile: { icon: Settings2, color: "#10b981" }, makefile: { icon: FileTerminal, color: "#9ca3af" },
  ".gitignore": { icon: Settings2, color: "#f97316" }, ".gitattributes": { icon: Settings2, color: "#f97316" },
  ".editorconfig": { icon: Settings2, color: "#9ca3af" }, ".prettierrc": { icon: Settings2, color: "#9ca3af" },
  "package.json": { icon: Braces, color: "#16a34a" }, "tsconfig.json": { icon: Braces, color: "#3b82f6" },
  "bun.lock": { icon: Lock, color: "#9ca3af" }, "package-lock.json": { icon: Lock, color: "#9ca3af" }, "yarn.lock": { icon: Lock, color: "#9ca3af" },
};

export function iconSpec(path: string): IconSpec {
  const name = basename(path).toLowerCase();
  if (BY_NAME[name]) return BY_NAME[name];
  if (name === ".env" || name.startsWith(".env.")) return { icon: KeyRound, color: "#eab308" };
  if (/^dockerfile/.test(name)) return BY_NAME.dockerfile;
  if (/\.config\.(m?[jt]s|json)$/.test(name) || /^\.?[\w-]+rc(\.\w+)?$/.test(name)) return { icon: FileCog, color: "#9ca3af" };
  return BY_EXT[extname(path)] ?? { icon: File, color: "" };
}

/** Single-colour glyph by file type (the minimal look of the reference design). */
export function FileIcon({ path, className }: { path: string; className?: string }) {
  const { icon: I } = iconSpec(path);
  return <I aria-hidden className={cn("size-4 shrink-0 text-foreground/65", className)} strokeWidth={1.75} />;
}
export function FolderIcon({ open, className }: { open?: boolean; className?: string }) {
  const I = open ? FolderOpen : Folder;
  return <I aria-hidden className={cn("size-4 shrink-0 text-muted-foreground", className)} />;
}
