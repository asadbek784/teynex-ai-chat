import type { FilesystemService, FsEntry } from "./fs/service";
import { EXCLUDED, isBinaryExt } from "./fs/service";
import { FsError, basename, dirname, join, nameError, resolveShellPath } from "./fs/path";

/**
 * Workspace shell for the terminal panel.
 * Commands run against the same FilesystemService as the explorer and editor, so every
 * change is reflected everywhere immediately. It is not a system shell: it can only
 * reach files inside the open workspace.
 */

export type Line = { text: string; tone?: "error" | "muted" | "dir" | "ok" | "cmd" };
export interface ShellContext { svc: FilesystemService; cwd: string; open: (path: string) => Promise<boolean> }
export interface ShellResult { lines: Line[]; cwd: string; clear?: boolean }

export const COMMANDS: Record<string, string> = {
  help: "List available commands",
  pwd: "Print the current folder",
  cd: "cd <folder>  Change folder (.., /, ~ supported)",
  ls: "ls [-a] [path]  List a folder",
  tree: "tree [path] [-L depth]  Show a folder tree",
  cat: "cat <file>  Print a file",
  head: "head [-n N] <file>  Print the first lines of a file",
  touch: "touch <file…>  Create files (supports {1..3} and {a,b})",
  mkdir: "mkdir [-p] <folder…>  Create folders",
  rm: "rm [-r] <path…>  Delete files or folders",
  rmdir: "rmdir <folder>  Delete an empty folder",
  mv: "mv <src> <dest>  Move or rename",
  cp: "cp [-r] <src> <dest>  Copy",
  echo: "echo <text> [> file | >> file]  Print or write text",
  find: "find [path] <pattern>  Find files by name (* wildcards)",
  grep: "grep [-i] <text> [path]  Search file contents",
  open: "open <file>  Open a file in the editor (alias: code)",
  clear: "Clear the terminal",
  history: "Show command history",
};

/* ------------------------------- parsing ------------------------------- */
function tokenize(input: string): string[] {
  const out: string[] = []; let cur = ""; let quote: string | null = null; let has = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quote) { if (c === quote) quote = null; else if (c === "\\" && quote === '"' && i + 1 < input.length) cur += input[++i]; else cur += c; continue; }
    if (c === '"' || c === "'") { quote = c; has = true; continue; }
    if (c === "\\" && i + 1 < input.length) { cur += input[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ""; has = false; continue; }
    if (c === ">") { if (cur || has) out.push(cur); cur = ""; has = false; if (input[i + 1] === ">") { out.push(">>"); i++; } else out.push(">"); continue; }
    cur += c; has = true;
  }
  if (quote) throw new FsError("INVALID_PATH", "Unterminated quote");
  if (cur || has) out.push(cur);
  return out;
}

/** Bash-style brace expansion: f{1..3}.txt, {a,b}.ts */
export function expandBraces(word: string): string[] {
  const m = /\{([^{}]*)\}/.exec(word);
  if (!m) return [word];
  const [pre, post] = [word.slice(0, m.index), word.slice(m.index + m[0].length)];
  let items: string[];
  const range = /^(-?\d+)\.\.(-?\d+)$/.exec(m[1]);
  if (range) {
    const [a, b] = [Number(range[1]), Number(range[2])];
    if (Math.abs(b - a) > 10000) throw new FsError("INVALID_PATH", "Brace range is too large (max 10000)");
    items = []; for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) items.push(String(i));
  } else if (m[1].includes(",")) items = m[1].split(",");
  else return [word];
  return items.flatMap((it) => expandBraces(pre + it + post));
}

function splitCommands(line: string): { cmd: string; op: "&&" | ";" | null }[] {
  const parts: { cmd: string; op: "&&" | ";" | null }[] = []; let cur = ""; let q: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; cur += c; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === ";" ) { parts.push({ cmd: cur, op: ";" }); cur = ""; continue; }
    if (c === "&" && line[i + 1] === "&") { parts.push({ cmd: cur, op: "&&" }); cur = ""; i++; continue; }
    cur += c;
  }
  parts.push({ cmd: cur, op: null });
  return parts.filter((p) => p.cmd.trim());
}

const globToRegex = (g: string) => new RegExp("^" + g.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$", "i");

/* ------------------------------- commands ------------------------------ */
export async function runLine(line: string, ctx: ShellContext, history: string[]): Promise<ShellResult> {
  const lines: Line[] = [];
  let cwd = ctx.cwd;
  let clear = false;
  if (cwd && (await ctx.svc.stat(cwd).catch(() => null))?.kind !== "directory") {
    lines.push({ text: `cwd "/${cwd}" no longer exists — returned to the workspace root`, tone: "muted" });
    cwd = "";
  }
  let prevOk = true;
  for (const { cmd, op } of splitCommands(line)) {
    if (!prevOk) break;
    try {
      const r = await runOne(cmd, { ...ctx, cwd }, history);
      lines.push(...r.lines); cwd = r.cwd; if (r.clear) { clear = true; lines.length = 0; }
      prevOk = true;
    } catch (e) {
      lines.push({ text: e instanceof FsError ? e.message : (e as Error).message ?? String(e), tone: "error" });
      prevOk = op !== "&&";
      if (op === "&&") break;
    }
  }
  return { lines, cwd, clear };
}

async function runOne(input: string, ctx: ShellContext, history: string[]): Promise<ShellResult> {
  const { svc } = ctx;
  let cwd = ctx.cwd;
  const out: Line[] = [];
  let tokens = tokenize(input);
  // redirection
  let redirect: { mode: ">" | ">>"; target: string } | null = null;
  const ri = tokens.findIndex((t) => t === ">" || t === ">>");
  if (ri >= 0) {
    if (!tokens[ri + 1]) throw new FsError("INVALID_PATH", "Missing file after redirection");
    redirect = { mode: tokens[ri] as ">" | ">>", target: tokens[ri + 1] };
    tokens = [...tokens.slice(0, ri), ...tokens.slice(ri + 2)];
  }
  const [name, ...rawArgs] = tokens;
  if (!name) return { lines: [], cwd };
  const args = rawArgs.flatMap(expandBraces);
  const flags = new Set(args.filter((a) => /^-[a-zA-Z]+$/.test(a)).flatMap((a) => a.slice(1).split("")));
  const pos = args.filter((a) => !/^-[a-zA-Z]+$/.test(a));
  const R = (p: string) => resolveShellPath(cwd, p);
  const disp = (p: string) => "/" + p;
  const need = (n: number, usage: string) => { if (pos.length < n) throw new FsError("INVALID_PATH", `usage: ${usage}`); };
  const emit: string[] = [];

  switch (name) {
    case "help":
      out.push({ text: "Workspace shell — commands run inside the open workspace only.", tone: "muted" });
      for (const [k, v] of Object.entries(COMMANDS)) out.push({ text: `  ${k.padEnd(8)} ${v}` });
      out.push({ text: "Chain with && or ;   Arrow keys: history   Tab: complete paths", tone: "muted" });
      break;
    case "pwd": emit.push(disp(cwd)); break;
    case "cd": {
      const target = R(pos[0] ?? "/");
      const st = await svc.stat(target);
      if (!st) throw new FsError("NOT_FOUND", `cd: ${pos[0]}: no such folder`);
      if (st.kind !== "directory") throw new FsError("NOT_A_DIRECTORY", `cd: ${pos[0]}: not a folder`);
      cwd = target; break;
    }
    case "ls": {
      const target = R(pos[0] ?? ".");
      const st = await svc.stat(target);
      if (!st) throw new FsError("NOT_FOUND", `ls: ${pos[0]}: no such file or folder`);
      if (st.kind === "file") { emit.push(basename(target)); break; }
      const list = (await svc.listDir(target, { fresh: true })).filter((e) => flags.has("a") || !e.name.startsWith("."));
      if (!list.length) out.push({ text: "(empty)", tone: "muted" });
      for (const e of list) out.push({ text: e.kind === "directory" ? e.name + "/" : e.name, tone: e.kind === "directory" ? "dir" : undefined });
      break;
    }
    case "tree": {
      const li = args.indexOf("-L"); const depth = li >= 0 ? Math.max(1, Number(args[li + 1]) || 3) : 3;
      const target = R(pos.find((p, i) => !(li >= 0 && args.indexOf(p) === li + 1 && i >= 0 && /^\d+$/.test(p))) ?? ".");
      let count = 0;
      out.push({ text: target ? basename(target) + "/" : "/", tone: "dir" });
      const walk = async (dir: string, prefix: string, d: number) => {
        if (d > depth || count > 500) return;
        const list = await svc.listDir(dir, { fresh: true });
        for (const [i, e] of list.entries()) {
          if (++count > 500) { out.push({ text: prefix + "… (truncated)", tone: "muted" }); return; }
          const last = i === list.length - 1;
          out.push({ text: prefix + (last ? "└── " : "├── ") + e.name + (e.kind === "directory" ? "/" : ""), tone: e.kind === "directory" ? "dir" : undefined });
          if (e.kind === "directory" && !EXCLUDED.has(e.name)) await walk(e.path, prefix + (last ? "    " : "│   "), d + 1);
        }
      };
      await walk(target, "", 1);
      break;
    }
    case "cat": case "head": {
      need(1, `${name} <file>`);
      const ni = args.indexOf("-n"); const n = ni >= 0 ? Number(args[ni + 1]) || 10 : name === "head" ? 10 : Infinity;
      const files = pos.filter((p, i) => !(ni >= 0 && rawArgs[ni + 1] === p && i === 0 && /^\d+$/.test(p)));
      for (const f of files) {
        const p = R(f);
        if (isBinaryExt(p)) throw new FsError("NOT_A_FILE", `${name}: ${f}: binary file`);
        const { text } = await svc.readText(p);
        const all = text.split(/\r?\n/);
        emit.push(...all.slice(0, Math.min(n, 2000)));
        if (all.length > 2000 && n === Infinity) out.push({ text: `… ${all.length - 2000} more lines (open ${f} to see everything)`, tone: "muted" });
      }
      break;
    }
    case "touch": {
      need(1, "touch <file…>");
      for (const f of pos) {
        const p = R(f); const err = nameError(basename(p)); if (err) throw new FsError("INVALID_NAME", `touch: ${f}: ${err}`);
        const st = await svc.stat(p);
        if (st?.kind === "directory") continue;
        if (st) { const { text } = await svc.readText(p); await svc.writeFile(p, text); }
        else await svc.writeFile(p, "", { mustNotExist: true, silent: pos.length > 50 });
      }
      if (pos.length > 50) await svc.refresh([...new Set(pos.map((f) => dirname(R(f))))]);
      break;
    }
    case "mkdir": {
      need(1, "mkdir [-p] <folder…>");
      for (const f of pos) {
        const p = R(f);
        for (const seg of p.split("/")) { const err = nameError(seg); if (err) throw new FsError("INVALID_NAME", `mkdir: ${f}: ${err}`); }
        const st = await svc.stat(p);
        if (st) { if (flags.has("p") && st.kind === "directory") continue; throw new FsError("EXISTS", `mkdir: ${f}: already exists`); }
        if (!flags.has("p") && dirname(p) && !(await svc.exists(dirname(p)))) throw new FsError("NOT_FOUND", `mkdir: ${f}: parent folder doesn't exist (use -p)`);
        await svc.createDir(p);
      }
      break;
    }
    case "rm": case "rmdir": {
      need(1, `${name} <path…>`);
      for (const f of pos) {
        const p = R(f);
        if (!p) throw new FsError("INVALID_PATH", `${name}: refusing to delete the workspace root`);
        const st = await svc.stat(p);
        if (!st) { if (flags.has("f")) continue; throw new FsError("NOT_FOUND", `${name}: ${f}: no such file or folder`); }
        if (st.kind === "directory") {
          const empty = (await svc.listDir(p, { fresh: true })).length === 0;
          if (name === "rmdir" && !empty) throw new FsError("INVALID_MOVE", `rmdir: ${f}: folder not empty`);
          if (name === "rm" && !flags.has("r") && !flags.has("R")) throw new FsError("INVALID_MOVE", `rm: ${f}: is a folder (use rm -r)`);
        } else if (name === "rmdir") throw new FsError("NOT_A_DIRECTORY", `rmdir: ${f}: not a folder`);
        await svc.delete(p);
      }
      break;
    }
    case "mv": case "cp": {
      need(2, `${name} <src> <dest>`);
      const dest = R(pos[pos.length - 1]);
      const destSt = await svc.stat(dest);
      const sources = pos.slice(0, -1).map(R);
      if (sources.length > 1 && destSt?.kind !== "directory") throw new FsError("NOT_A_DIRECTORY", `${name}: target '${pos[pos.length - 1]}' is not a folder`);
      for (const s of sources) {
        const st = await svc.stat(s);
        if (!st) throw new FsError("NOT_FOUND", `${name}: ${s}: no such file or folder`);
        if (name === "cp" && st.kind === "directory" && !flags.has("r") && !flags.has("R")) throw new FsError("INVALID_MOVE", `cp: ${s}: is a folder (use cp -r)`);
        const [dir, newName] = destSt?.kind === "directory" ? [dest, basename(s)] : [dirname(dest), basename(dest)];
        const err = nameError(newName); if (err) throw new FsError("INVALID_NAME", `${name}: ${newName}: ${err}`);
        if (name === "mv") await svc.move(s, dir, newName); else await svc.copy(s, dir, newName);
      }
      break;
    }
    case "echo": emit.push(pos.join(" ")); break;
    case "find": {
      const [where, pattern] = pos.length >= 2 ? [pos[0], pos[1]] : [".", pos[0] ?? "*"];
      const base = R(where); const re = globToRegex(pattern.includes("*") ? pattern : `*${pattern}*`);
      const hits = (await svc.getIndex()).filter((e) => (!base || e.path.startsWith(base + "/")) && re.test(e.name));
      if (!hits.length) out.push({ text: "no matches", tone: "muted" });
      for (const e of hits.slice(0, 500)) out.push({ text: disp(e.path) + (e.kind === "directory" ? "/" : ""), tone: e.kind === "directory" ? "dir" : undefined });
      break;
    }
    case "grep": {
      need(1, "grep [-i] <text> [path]");
      const base = pos[1] ? R(pos[1]) : "";
      const res = (await svc.searchContent(pos[0], { caseSensitive: !flags.has("i") })).filter((r) => !base || r.path === base || r.path.startsWith(base + "/"));
      if (!res.length) out.push({ text: "no matches", tone: "muted" });
      for (const r of res.slice(0, 100)) for (const m of r.matches.slice(0, 20)) out.push({ text: `${r.path}:${m.line}: ${m.text.trim()}` });
      break;
    }
    case "open": case "code": {
      need(1, `${name} <file>`);
      const p = R(pos[0]);
      if ((await svc.stat(p))?.kind !== "file") throw new FsError("NOT_FOUND", `${name}: ${pos[0]}: no such file`);
      await ctx.open(p);
      out.push({ text: `Opened ${disp(p)}`, tone: "ok" });
      break;
    }
    case "clear": return { lines: [], cwd, clear: true };
    case "history": history.forEach((h, i) => out.push({ text: `${String(i + 1).padStart(4)}  ${h}` })); break;
    default:
      throw new FsError("UNSUPPORTED", `${name}: command not found. Type "help" to see the commands this workspace shell supports.`);
  }

  if (redirect) {
    const target = R(redirect.target);
    const err = nameError(basename(target)); if (err) throw new FsError("INVALID_NAME", `${redirect.target}: ${err}`);
    const text = emit.join("\n") + (emit.length ? "\n" : "");
    let prev = "";
    if (redirect.mode === ">>" && (await svc.stat(target))?.kind === "file") prev = (await svc.readText(target)).text;
    await svc.writeFile(target, prev + text);
  } else out.push(...emit.map((t) => ({ text: t })));
  return { lines: out, cwd };
}

/** Completes the last word of the input against paths in the workspace. */
export async function complete(input: string, cwd: string, svc: FilesystemService): Promise<string> {
  const m = /(\S*)$/.exec(input); const word = m?.[1] ?? "";
  if (!input.includes(" ")) {
    const hits = Object.keys(COMMANDS).filter((c) => c.startsWith(word));
    return hits.length === 1 ? hits[0] + " " : input;
  }
  const slash = word.lastIndexOf("/");
  const dirPart = slash >= 0 ? word.slice(0, slash + 1) : "";
  const prefix = word.slice(slash + 1);
  let dir: string;
  try { dir = resolveShellPath(cwd, dirPart || "."); } catch { return input; }
  let list: FsEntry[];
  try { list = await svc.listDir(dir); } catch { return input; }
  const hits = list.filter((e) => e.name.startsWith(prefix));
  if (!hits.length) return input;
  if (hits.length === 1) return input.slice(0, input.length - word.length) + dirPart + hits[0].name + (hits[0].kind === "directory" ? "/" : " ");
  let common = hits[0].name;
  for (const h of hits) while (!h.name.startsWith(common)) common = common.slice(0, -1);
  return input.slice(0, input.length - word.length) + dirPart + common;
}

export const joinPath = join;
