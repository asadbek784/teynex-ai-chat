import { FsError, normalizePath, join, dirname, basename, extname, isInside, isSameOrInside, remap } from "./path";

/** "browser" = persisted in the Origin Private File System, "memory" = session only. */
export type RootKind = "browser" | "memory";
export type EntryKind = "file" | "directory";
export interface FsEntry { name: string; path: string; kind: EntryKind }
export interface FileStat { kind: EntryKind; size: number; mtime: number }

export type FsEvent =
  | { type: "dirs"; paths: string[] }
  | { type: "file-changed"; path: string; mtime: number; external: boolean }
  | { type: "deleted"; path: string; external: boolean }
  | { type: "renamed"; from: string; to: string };

export interface ContentMatch { path: string; matches: { line: number; col: number; text: string }[] }

/** Folders skipped by search/quick-open and lazily loaded in the tree. */
export const EXCLUDED = new Set([
  "node_modules", ".git", "dist", "build", ".next", ".nuxt", ".cache", ".turbo", "coverage", ".vercel",
  "out", ".parcel-cache", "__pycache__", ".venv", "venv", "target", ".svelte-kit", ".idea",
]);

const BINARY_EXT = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "avif", "pdf", "zip", "gz", "tgz", "tar", "7z", "rar", "woff", "woff2",
  "ttf", "otf", "eot", "mp3", "mp4", "wav", "ogg", "mov", "webm", "exe", "dll", "so", "dylib", "bin", "class", "jar",
  "wasm", "pyc", "db", "sqlite", "sqlite3", "psd", "heic",
]);
export const isBinaryExt = (path: string) => BINARY_EXT.has(extname(path));

const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  avif: "image/avif", bmp: "image/bmp", ico: "image/x-icon", json: "application/json", md: "text/markdown", html: "text/html",
  css: "text/css", js: "text/javascript", ts: "text/plain", txt: "text/plain", pdf: "application/pdf",
};
export const mimeFor = (path: string) => MIME[extname(path)] ?? "application/octet-stream";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
/** Folders first, then files; natural, case-insensitive order within each group. */
export const compareEntries = (a: FsEntry, b: FsEntry) =>
  a.kind !== b.kind ? (a.kind === "directory" ? -1 : 1) : collator.compare(a.name, b.name) || (a.name < b.name ? -1 : 1);

export async function blobText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") return blob.text();
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result ?? "")); r.onerror = () => rej(r.error); r.readAsText(blob); });
}
export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") return new Uint8Array(await blob.arrayBuffer());
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(new Uint8Array(r.result as ArrayBuffer)); r.onerror = () => rej(r.error); r.readAsArrayBuffer(blob); });
}

export function toFsError(e: unknown, path?: string): FsError {
  if (e instanceof FsError) return e;
  const err = e as { name?: string; message?: string } | undefined;
  const label = path ? `"${path}"` : "The item";
  switch (err?.name) {
    case "NotFoundError": return new FsError("NOT_FOUND", `${label} no longer exists.`, path);
    case "NotAllowedError":
    case "SecurityError": return new FsError("PERMISSION", `Permission denied for ${label}.`, path);
    case "NoModificationAllowedError": return new FsError("PERMISSION", `${label} is locked by another program.`, path);
    case "QuotaExceededError": return new FsError("QUOTA", "Not enough storage space to complete the operation.", path);
    case "TypeMismatchError": return new FsError("NOT_A_FILE", `${label} is not the expected type (file vs folder).`, path);
    case "InvalidModificationError": return new FsError("UNKNOWN", `${label} could not be modified.`, path);
    case "InvalidStateError": return new FsError("UNKNOWN", `${label} changed while it was being accessed. Try again.`, path);
    default: return new FsError("UNKNOWN", err?.message || "Unexpected filesystem error.", path);
  }
}

type Listener = (e: FsEvent) => void;

export class FilesystemService {
  private cache = new Map<string, FsEntry[]>();
  private loading = new Map<string, Promise<FsEntry[]>>();
  private listeners = new Set<Listener>();
  private watched = new Map<string, number>();
  private index: FsEntry[] | null = null;
  private indexing: Promise<FsEntry[]> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private polling = false;
  private disposed = false;

  constructor(readonly root: FileSystemDirectoryHandle, readonly kind: RootKind, readonly displayName = root.name) {}

  /* ------------------------------- events ------------------------------- */
  on(fn: Listener) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit(e: FsEvent) {
    if (e.type !== "file-changed") this.index = null;
    for (const fn of [...this.listeners]) { try { fn(e); } catch (err) { console.error(err); } }
  }

  /* ------------------------------ handles ------------------------------- */
  private async dirHandle(path: string, create = false): Promise<FileSystemDirectoryHandle> {
    let h = this.root;
    if (!path) return h;
    let walked = "";
    for (const seg of path.split("/")) {
      walked = join(walked, seg);
      try { h = await h.getDirectoryHandle(seg, { create }); }
      catch (e) {
        const n = (e as { name?: string }).name;
        if (n === "TypeMismatchError") throw new FsError("NOT_A_DIRECTORY", `"${walked}" is a file, not a folder.`, walked);
        if (n === "NotFoundError") throw new FsError("NOT_FOUND", `Folder "${walked}" was not found.`, walked);
        throw toFsError(e, walked);
      }
    }
    return h;
  }
  private async fileHandle(path: string, create = false): Promise<FileSystemFileHandle> {
    const dir = await this.dirHandle(dirname(path));
    try { return await dir.getFileHandle(basename(path), { create }); }
    catch (e) {
      const n = (e as { name?: string }).name;
      if (n === "TypeMismatchError") throw new FsError("NOT_A_FILE", `"${path}" is a folder, not a file.`, path);
      if (n === "NotFoundError") throw new FsError("NOT_FOUND", `File "${path}" was not found.`, path);
      throw toFsError(e, path);
    }
  }

  /* ------------------------------- reads -------------------------------- */
  async stat(path: string): Promise<FileStat | null> {
    const p = normalizePath(path);
    if (!p) return { kind: "directory", size: 0, mtime: 0 };
    let dir: FileSystemDirectoryHandle;
    try { dir = await this.dirHandle(dirname(p)); } catch { return null; }
    try {
      const f = await (await dir.getFileHandle(basename(p))).getFile();
      return { kind: "file", size: f.size, mtime: f.lastModified };
    } catch (e) {
      const n = (e as { name?: string }).name;
      if (n === "TypeMismatchError") return { kind: "directory", size: 0, mtime: 0 };
      if (n !== "NotFoundError") throw toFsError(e, p);
    }
    try { await dir.getDirectoryHandle(basename(p)); return { kind: "directory", size: 0, mtime: 0 }; } catch { return null; }
  }
  async exists(path: string) { return (await this.stat(path)) !== null; }

  /** Cached listing (undefined until the folder has been loaded). */
  cached(path: string) { return this.cache.get(path); }
  isLoaded(path: string) { return this.cache.has(path); }

  async listDir(path: string, opts: { fresh?: boolean } = {}): Promise<FsEntry[]> {
    const p = normalizePath(path);
    if (!opts.fresh && this.cache.has(p)) return this.cache.get(p)!;
    if (!opts.fresh && this.loading.has(p)) return this.loading.get(p)!;
    const job = (async () => {
      const dir = await this.dirHandle(p);
      const out: FsEntry[] = [];
      try {
        for await (const [name, h] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
          if (!name || name.includes("/") || name === "." || name === "..") continue;
          out.push({ name, path: join(p, name), kind: h.kind === "directory" ? "directory" : "file" });
        }
      } catch (e) { throw toFsError(e, p); }
      out.sort(compareEntries);
      this.cache.set(p, out);
      return out;
    })();
    this.loading.set(p, job);
    try { return await job; } finally { this.loading.delete(p); }
  }

  async readFile(path: string): Promise<File> {
    const p = normalizePath(path);
    try {
      const f = await (await this.fileHandle(p)).getFile();
      return f.type ? f : new File([f], f.name, { type: mimeFor(p), lastModified: f.lastModified });
    } catch (e) { throw toFsError(e, p); }
  }
  async readText(path: string) {
    const f = await this.readFile(path);
    return { text: await blobText(f), mtime: f.lastModified, size: f.size };
  }

  /* ------------------------------- writes ------------------------------- */
  private async refreshDirs(dirs: string[], silent = false) {
    const unique = [...new Set(dirs)].filter((d) => this.cache.has(d));
    for (const d of unique) {
      try { await this.listDir(d, { fresh: true }); } catch { this.dropCache(d); }
    }
    if (!silent) this.emit({ type: "dirs", paths: [...new Set(dirs)] });
  }
  private dropCache(base: string) {
    for (const k of [...this.cache.keys()]) if (isSameOrInside(base, k)) this.cache.delete(k);
  }

  async writeFile(path: string, data: string | Blob, opts: { createParents?: boolean; mustNotExist?: boolean; silent?: boolean } = {}) {
    const p = normalizePath(path);
    if (!p) throw new FsError("INVALID_PATH", "Can't write to the workspace root.");
    const before = await this.stat(p).catch(() => null);
    if (before?.kind === "directory") throw new FsError("EXISTS", `A folder named "${basename(p)}" already exists.`, p);
    if (before && opts.mustNotExist) throw new FsError("EXISTS", `A file named "${basename(p)}" already exists.`, p);
    try {
      const dir = await this.dirHandle(dirname(p), !!opts.createParents);
      const fh = await dir.getFileHandle(basename(p), { create: true });
      const w = await fh.createWritable();
      await w.write(data as Blob);
      await w.close();
      const f = await fh.getFile();
      if (this.watched.has(p)) this.watched.set(p, f.lastModified);
      if (before) { if (!opts.silent) this.emit({ type: "file-changed", path: p, mtime: f.lastModified, external: false }); }
      else await this.refreshDirs([dirname(p), ...(opts.createParents ? parentChain(p) : [])], opts.silent);
      return { mtime: f.lastModified, size: f.size };
    } catch (e) { throw toFsError(e, p); }
  }

  async createFile(path: string, content = "") { return this.writeFile(path, content, { createParents: true, mustNotExist: true }); }

  async createDir(path: string) {
    const p = normalizePath(path);
    if (!p) throw new FsError("INVALID_PATH", "The workspace root already exists.");
    const st = await this.stat(p);
    if (st) throw new FsError("EXISTS", `A ${st.kind === "file" ? "file" : "folder"} named "${basename(p)}" already exists.`, p);
    try { await this.dirHandle(p, true); } catch (e) { throw toFsError(e, p); }
    await this.refreshDirs([dirname(p), ...parentChain(p)]);
  }

  async delete(path: string) {
    const p = normalizePath(path);
    if (!p) throw new FsError("INVALID_PATH", "The workspace root can't be deleted.");
    try {
      const dir = await this.dirHandle(dirname(p));
      await dir.removeEntry(basename(p), { recursive: true });
    } catch (e) { throw toFsError(e, p); }
    this.dropCache(p);
    for (const k of [...this.watched.keys()]) if (isSameOrInside(p, k)) this.watched.delete(k);
    this.emit({ type: "deleted", path: p, external: false });
    await this.refreshDirs([dirname(p)]);
  }

  private async copyRecursive(src: string, dest: string) {
    const st = await this.stat(src);
    if (!st) throw new FsError("NOT_FOUND", `"${src}" no longer exists.`, src);
    if (st.kind === "file") {
      const f = await this.readFile(src);
      const dir = await this.dirHandle(dirname(dest), true);
      const w = await (await dir.getFileHandle(basename(dest), { create: true })).createWritable();
      await w.write(f); await w.close();
      return;
    }
    await this.dirHandle(dest, true);
    for (const e of await this.listDir(src, { fresh: true })) await this.copyRecursive(e.path, join(dest, e.name));
  }

  /** Copies `src` into `destDir`, returning the new path. */
  async copy(src: string, destDir: string, newName?: string) {
    const s = normalizePath(src), d = normalizePath(destDir);
    if (!s) throw new FsError("INVALID_MOVE", "The workspace root can't be copied.");
    const st = await this.stat(s);
    if (!st) throw new FsError("NOT_FOUND", `"${s}" no longer exists.`, s);
    if (st.kind === "directory" && isSameOrInside(s, d)) throw new FsError("INVALID_MOVE", "A folder can't be copied into itself.", s);
    const target = join(d, newName ?? basename(s));
    if (await this.exists(target)) throw new FsError("EXISTS", `"${basename(target)}" already exists in ${d || "the workspace root"}.`, target);
    try { await this.copyRecursive(s, target); } catch (e) { throw toFsError(e, s); }
    await this.refreshDirs([d]);
    return target;
  }

  /** Moves (or renames) `src` to `destDir/newName`, returning the new path. */
  async move(src: string, destDir: string, newName?: string) {
    const s = normalizePath(src), d = normalizePath(destDir);
    if (!s) throw new FsError("INVALID_MOVE", "The workspace root can't be moved.");
    const name = newName ?? basename(s);
    const target = join(d, name);
    if (target === s) return s;
    const st = await this.stat(s);
    if (!st) throw new FsError("NOT_FOUND", `"${s}" no longer exists.`, s);
    if (st.kind === "directory" && isSameOrInside(s, d)) throw new FsError("INVALID_MOVE", "A folder can't be moved into itself.", s);
    const caseOnly = dirname(s) === d && basename(s).toLowerCase() === name.toLowerCase();
    if (!caseOnly && (await this.exists(target))) throw new FsError("EXISTS", `"${name}" already exists in ${d || "the workspace root"}.`, target);
    try {
      if (caseOnly) {
        // Case-insensitive disks see "readme.md" and "README.md" as the same entry: go through a temp name.
        const tmp = join(d, `.${name}.teynex-rename-${Date.now()}`);
        await this.copyRecursive(s, tmp);
        await (await this.dirHandle(dirname(s))).removeEntry(basename(s), { recursive: true });
        await this.copyRecursive(tmp, target);
        await (await this.dirHandle(d)).removeEntry(basename(tmp), { recursive: true });
      } else {
        await this.copyRecursive(s, target);
        await (await this.dirHandle(dirname(s))).removeEntry(basename(s), { recursive: true });
      }
    } catch (e) { throw toFsError(e, s); }
    for (const [k, v] of [...this.watched]) if (isSameOrInside(s, k)) { this.watched.delete(k); this.watched.set(remap(k, s, target), v); }
    this.dropCache(s);
    this.emit({ type: "renamed", from: s, to: target });
    await this.refreshDirs([dirname(s), d]);
    for (const k of this.watched.keys()) if (isSameOrInside(target, k)) { const st2 = await this.stat(k); if (st2) this.watched.set(k, st2.mtime); }
    return target;
  }

  async rename(path: string, newName: string) { const p = normalizePath(path); return this.move(p, dirname(p), newName); }

  /** "name.ext" → "name copy.ext" → "name copy 2.ext" … */
  async uniqueName(dir: string, name: string) {
    if (!(await this.exists(join(dir, name)))) return name;
    const dot = name.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    for (let i = 1; i < 1000; i++) {
      const candidate = `${stem} copy${i > 1 ? ` ${i}` : ""}${ext}`;
      if (!(await this.exists(join(dir, candidate)))) return candidate;
    }
    throw new FsError("EXISTS", `Couldn't find a free name for "${name}".`);
  }

  /* ------------------------------- search ------------------------------- */
  /** Every file and folder outside excluded folders (capped), cached until the tree changes. */
  async getIndex(limit = 20000): Promise<FsEntry[]> {
    if (this.index) return this.index;
    if (this.indexing) return this.indexing;
    this.indexing = (async () => {
      const out: FsEntry[] = [];
      const queue = [""];
      while (queue.length && out.length < limit) {
        const dir = queue.shift()!;
        let list: FsEntry[];
        try { list = await this.listDir(dir); } catch { continue; }
        for (const e of list) {
          out.push(e);
          if (e.kind === "directory" && !EXCLUDED.has(e.name)) queue.push(e.path);
        }
      }
      this.index = out;
      return out;
    })();
    try { return await this.indexing; } finally { this.indexing = null; }
  }

  async searchContent(query: string, opts: { caseSensitive?: boolean; signal?: AbortSignal; maxFiles?: number; maxMatches?: number } = {}): Promise<ContentMatch[]> {
    if (!query) return [];
    const needle = opts.caseSensitive ? query : query.toLowerCase();
    const results: ContentMatch[] = [];
    let total = 0;
    const files = (await this.getIndex()).filter((e) => e.kind === "file" && !isBinaryExt(e.path));
    for (const [i, f] of files.slice(0, opts.maxFiles ?? 4000).entries()) {
      if (opts.signal?.aborted) break;
      if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0));
      let text: string;
      try { const file = await this.readFile(f.path); if (file.size > 1_000_000) continue; text = await blobText(file); } catch { continue; }
      if (text.slice(0, 8000).includes("\0")) continue;
      const matches: ContentMatch["matches"] = [];
      text.split(/\r?\n/).forEach((line, idx) => {
        const col = (opts.caseSensitive ? line : line.toLowerCase()).indexOf(needle);
        if (col >= 0 && matches.length < 50) matches.push({ line: idx + 1, col, text: line.length > 240 ? line.slice(Math.max(0, col - 60), col + 180) : line });
      });
      if (matches.length) { results.push({ path: f.path, matches }); total += matches.length; }
      if (total >= (opts.maxMatches ?? 2000)) break;
    }
    return results;
  }

  /* ------------------------------ watching ------------------------------ */
  watchFile(path: string, mtime: number) { this.watched.set(path, mtime); }
  unwatchFile(path: string) { this.watched.delete(path); }

  /** Polls the given folders and watched files for changes made outside this app. */
  startWatching(getDirs: () => string[], intervalMs = 2000) {
    this.stopWatching();
    this.timer = setInterval(() => { if (typeof document === "undefined" || !document.hidden) void this.poll(getDirs()); }, intervalMs);
  }
  stopWatching() { if (this.timer) clearInterval(this.timer); this.timer = null; }

  async poll(dirs: string[]) {
    if (this.polling || this.disposed) return;
    this.polling = true;
    try {
      const changed: string[] = [];
      for (const d of new Set(["", ...dirs])) {
        if (!this.cache.has(d)) continue;
        const prev = this.cache.get(d)!;
        try {
          const dir = await this.dirHandle(d);
          const names: string[] = [];
          for await (const [name, h] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) names.push(`${h.kind}:${name}`);
          const sig = names.sort().join("\n");
          const prevSig = prev.map((e) => `${e.kind}:${e.name}`).sort().join("\n");
          if (sig !== prevSig) {
            await this.listDir(d, { fresh: true });
            const now = new Set(this.cache.get(d)!.map((e) => e.path));
            for (const e of prev) if (!now.has(e.path)) { this.dropCache(e.path); if (e.kind === "directory") this.emit({ type: "deleted", path: e.path, external: true }); }
            changed.push(d);
          }
        } catch { this.dropCache(d); changed.push(dirname(d)); }
      }
      for (const [path, known] of [...this.watched]) {
        const st = await this.stat(path).catch(() => null);
        if (!st || st.kind !== "file") { this.watched.delete(path); this.emit({ type: "deleted", path, external: true }); }
        else if (st.mtime > known) { this.watched.set(path, st.mtime); this.emit({ type: "file-changed", path, mtime: st.mtime, external: true }); }
      }
      if (changed.length) this.emit({ type: "dirs", paths: changed });
    } finally { this.polling = false; }
  }

  /** Clears cached listings and re-reads the given folders from storage. */
  async refresh(dirs: string[]) {
    const keep = new Set(["", ...dirs]);
    for (const k of [...this.cache.keys()]) if (!keep.has(k)) this.cache.delete(k);
    this.index = null;
    for (const d of keep) { try { await this.listDir(d, { fresh: true }); } catch { this.cache.delete(d); } }
    await this.poll([...keep]);
    this.emit({ type: "dirs", paths: [...keep] });
  }

  async clearAll() {
    for (const e of await this.listDir("", { fresh: true })) await (await this.dirHandle("")).removeEntry(e.name, { recursive: true });
    this.cache.clear(); this.watched.clear(); this.index = null;
  }

  dispose() { this.disposed = true; this.stopWatching(); this.listeners.clear(); }
}

function parentChain(p: string) {
  const out: string[] = [];
  let d = dirname(p);
  while (d) { const parent = dirname(d); out.push(parent); d = parent; }
  return out;
}

export { isInside, isSameOrInside };
