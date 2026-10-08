/**
 * Workspace path rules.
 *
 * Every path handled by the filesystem service is *relative to the workspace root*
 * ("" is the root itself, "src/App.tsx" is a file). Absolute paths, drive letters,
 * backslashes, NUL bytes and "." / ".." segments are rejected, so no input can
 * address anything outside the workspace.
 */

export type FsErrorCode =
  | "NOT_FOUND" | "EXISTS" | "INVALID_NAME" | "INVALID_PATH" | "PERMISSION" | "QUOTA"
  | "NOT_A_DIRECTORY" | "NOT_A_FILE" | "INVALID_MOVE" | "UNSUPPORTED" | "UNKNOWN";

export class FsError extends Error {
  constructor(public code: FsErrorCode, message: string, public path?: string) {
    super(message);
    this.name = "FsError";
  }
}

export const MAX_NAME = 255;
export const MAX_PATH = 1024;
export const MAX_DEPTH = 64;

// Characters that are invalid on at least one major OS — rejected when *creating* names.
const INVALID_CHARS = /[<>:"\\|?*\u0000-\u001F]/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Strict, cross-platform validation for names the user creates or renames to. */
export function nameError(name: string): string | null {
  if (!name) return "A file or folder name must be provided.";
  if (name !== name.trim()) return "Names can't start or end with a space.";
  if (name === "." || name === "..") return `"${name}" is not a valid name.`;
  if (name.includes("/")) return "Names can't contain \"/\".";
  if (INVALID_CHARS.test(name)) return "Names can't contain < > : \" \\ | ? * or control characters.";
  if (name.endsWith(".")) return "Names can't end with a period.";
  if (RESERVED.test(name)) return `"${name}" is a reserved name on Windows.`;
  if (name.length > MAX_NAME) return `Names must be ${MAX_NAME} characters or fewer.`;
  return null;
}

/**
 * Safety normalization for any path that reaches the filesystem layer.
 * Deliberately less strict than `nameError` so existing files with unusual
 * (but harmless) names can still be opened.
 */
export function normalizePath(input: unknown): string {
  if (typeof input !== "string") throw new FsError("INVALID_PATH", "Path must be a string.");
  if (input === "") return "";
  if (input.length > MAX_PATH) throw new FsError("INVALID_PATH", "Path is too long.", input);
  if (input.includes("\0")) throw new FsError("INVALID_PATH", "Path contains a NUL byte.", input);
  if (input.includes("\\")) throw new FsError("INVALID_PATH", "Backslashes are not allowed in workspace paths.", input);
  if (input.startsWith("/") || input.startsWith("~") || /^[a-zA-Z]:/.test(input)) {
    throw new FsError("INVALID_PATH", "Absolute paths are not allowed — paths are relative to the workspace root.", input);
  }
  const parts = (input.endsWith("/") ? input.slice(0, -1) : input).split("/");
  if (parts.length > MAX_DEPTH) throw new FsError("INVALID_PATH", "Path is nested too deeply.", input);
  for (const p of parts) {
    if (p === "") throw new FsError("INVALID_PATH", "Path contains an empty segment.", input);
    if (p === "." || p === "..") throw new FsError("INVALID_PATH", "Relative segments (. and ..) are not allowed.", input);
    if (p.length > MAX_NAME) throw new FsError("INVALID_PATH", "A path segment is too long.", input);
  }
  return parts.join("/");
}

export const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);
export const dirname = (p: string) => { const i = p.lastIndexOf("/"); return i < 0 ? "" : p.slice(0, i); };
export const basename = (p: string) => p.slice(p.lastIndexOf("/") + 1);
export const extname = (p: string) => { const b = basename(p); const i = b.lastIndexOf("."); return i <= 0 ? "" : b.slice(i + 1).toLowerCase(); };

/** True when `child` is strictly inside `parent` ("" = workspace root). */
export const isInside = (parent: string, child: string) => (parent === "" ? child !== "" : child.startsWith(parent + "/"));
/** True when `p` equals `base` or is inside it. */
export const isSameOrInside = (base: string, p: string) => p === base || isInside(base, p);
/** Rewrites `p` from under `from` to under `to` (used after renames/moves). */
export const remap = (p: string, from: string, to: string) => (p === from ? to : isInside(from, p) ? to + p.slice(from.length) : p);

export function ancestors(p: string): string[] {
  const out: string[] = [];
  let d = dirname(p);
  while (d) { out.unshift(d); d = dirname(d); }
  return out;
}

/**
 * Resolves a shell-style path (supports "/", "~", ".", "..") against a cwd,
 * refusing to climb above the workspace root.
 */
export function resolveShellPath(cwd: string, input: string): string {
  const raw = input.trim();
  const fromRoot = raw.startsWith("/") || raw === "~" || raw.startsWith("~/");
  const stack = fromRoot ? [] : cwd ? cwd.split("/") : [];
  for (const seg of raw.replace(/^~/, "").split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      if (!stack.length) throw new FsError("INVALID_PATH", `${input}: outside the workspace root`, input);
      stack.pop();
    } else stack.push(seg);
  }
  return normalizePath(stack.join("/"));
}
