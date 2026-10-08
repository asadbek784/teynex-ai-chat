/**
 * Storage backends.
 *
 * The filesystem service works on the standard `FileSystemDirectoryHandle` API:
 *  - the browser's Origin Private File System (persistent, all modern browsers),
 *  - an in-memory directory with the same interface when OPFS is unavailable.
 * Each AI creation is mounted on its own sub-directory handle. A directory handle
 * cannot navigate to its parent, so a creation can never reach anything outside it.
 */

type Node = MemFile | MemDir;
interface MemFile { kind: "file"; data: Blob; lastModified: number }
interface MemDir { kind: "directory"; children: Map<string, Node> }

let clock = 0;
const tick = () => (clock = Math.max(Date.now(), clock + 1));
const domError = (name: string, message: string) => new DOMException(message, name);

class MemWritable {
  private parts: BlobPart[] = [];
  constructor(private node: MemFile, keep: boolean) { if (keep) this.parts.push(node.data); }
  async write(data: unknown) {
    const d = data && typeof data === "object" && "type" in (data as object) && (data as { type: string }).type === "write" ? (data as { data: BlobPart }).data : data;
    this.parts.push(d as BlobPart);
  }
  async truncate(size: number) { const b = new Blob(this.parts); this.parts = [b.slice(0, size)]; }
  async close() { this.node.data = new Blob(this.parts); this.node.lastModified = tick(); }
  async abort() { this.parts = []; }
}

class MemFileHandle {
  readonly kind = "file" as const;
  constructor(readonly name: string, private node: MemFile) {}
  async getFile() { return new File([this.node.data], this.name, { lastModified: this.node.lastModified }); }
  async createWritable(opts?: { keepExistingData?: boolean }) { return new MemWritable(this.node, !!opts?.keepExistingData); }
  async isSameEntry(other: unknown) { return other instanceof MemFileHandle && (other as MemFileHandle).node === this.node; }
  async queryPermission() { return "granted" as const; }
  async requestPermission() { return "granted" as const; }
}

class MemDirHandle {
  readonly kind = "directory" as const;
  constructor(readonly name: string, private node: MemDir) {}
  async getDirectoryHandle(name: string, opts?: { create?: boolean }) {
    const n = this.node.children.get(name);
    if (n) {
      if (n.kind !== "directory") throw domError("TypeMismatchError", `${name} is not a directory`);
      return new MemDirHandle(name, n);
    }
    if (!opts?.create) throw domError("NotFoundError", `${name} was not found`);
    const dir: MemDir = { kind: "directory", children: new Map() };
    this.node.children.set(name, dir);
    return new MemDirHandle(name, dir);
  }
  async getFileHandle(name: string, opts?: { create?: boolean }) {
    const n = this.node.children.get(name);
    if (n) {
      if (n.kind !== "file") throw domError("TypeMismatchError", `${name} is not a file`);
      return new MemFileHandle(name, n);
    }
    if (!opts?.create) throw domError("NotFoundError", `${name} was not found`);
    const file: MemFile = { kind: "file", data: new Blob([]), lastModified: tick() };
    this.node.children.set(name, file);
    return new MemFileHandle(name, file);
  }
  async removeEntry(name: string, opts?: { recursive?: boolean }) {
    const n = this.node.children.get(name);
    if (!n) throw domError("NotFoundError", `${name} was not found`);
    if (n.kind === "directory" && n.children.size && !opts?.recursive) throw domError("InvalidModificationError", `${name} is not empty`);
    this.node.children.delete(name);
  }
  async *entries(): AsyncGenerator<[string, MemDirHandle | MemFileHandle]> {
    for (const [name, n] of [...this.node.children]) yield [name, n.kind === "directory" ? new MemDirHandle(name, n) : new MemFileHandle(name, n)];
  }
  async *keys() { for (const [k] of [...this.node.children]) yield k; }
  async *values() { for await (const [, h] of this.entries()) yield h; }
  [Symbol.asyncIterator]() { return this.entries(); }
  async isSameEntry(other: unknown) { return other instanceof MemDirHandle && (other as MemDirHandle).node === this.node; }
  async queryPermission() { return "granted" as const; }
  async requestPermission() { return "granted" as const; }
}

export function createMemoryRoot(name: string): FileSystemDirectoryHandle {
  return new MemDirHandle(name, { kind: "directory", children: new Map() }) as unknown as FileSystemDirectoryHandle;
}

/** Browser workspace in OPFS, or null when the browser doesn't provide it. */
export async function getOpfsRoot(name: string): Promise<FileSystemDirectoryHandle | null> {
  try {
    const storage = (typeof navigator !== "undefined" ? navigator.storage : undefined) as StorageManager | undefined;
    if (!storage?.getDirectory) return null;
    const root = await storage.getDirectory();
    const dir = await root.getDirectoryHandle(name, { create: true });
    // Ask the browser not to evict the workspace under storage pressure (best effort).
    storage.persist?.().catch(() => {});
    return dir;
  } catch {
    return null;
  }
}
