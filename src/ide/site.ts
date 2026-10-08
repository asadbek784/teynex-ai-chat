import { dirname } from "./fs/path";
import { mimeFor } from "./fs/service";

/**
 * Turns an HTML page of a creation into one self-contained document: local stylesheets,
 * scripts and images are inlined, so it runs in a sandboxed iframe (Preview) or as a
 * single file (Publish) without a web server.
 */
export type SiteReader = (path: string) => Promise<{ text?: string; blob?: Blob } | null>;

const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
export const isHtml = (p: string) => /\.html?$/i.test(p);

/** index.html at the top level, else the shallowest index.html, else the first page. */
export function htmlEntry(pages: string[]): string | undefined {
  const byDepth = [...pages].sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
  return byDepth.find((p) => /(^|\/)index\.html?$/i.test(p)) ?? byDepth[0];
}

/** Resolves a relative URL from `base` to a workspace path; null when it leaves the project. */
export function resolveRef(base: string, ref: string): string | null {
  const clean = ref.split(/[?#]/)[0];
  if (!clean) return null;
  let decoded = clean;
  try { decoded = decodeURIComponent(clean); } catch { /* keep raw */ }
  const stack = decoded.startsWith("/") ? [] : dirname(base) ? dirname(base).split("/") : [];
  for (const seg of decoded.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") { if (!stack.length) return null; stack.pop(); } else stack.push(seg);
  }
  return stack.join("/") || null;
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

async function replaceAsync(str: string, re: RegExp, fn: (m: RegExpMatchArray) => Promise<string>) {
  const parts: string[] = [];
  let last = 0;
  for (const m of str.matchAll(re)) { parts.push(str.slice(last, m.index), await fn(m)); last = (m.index ?? 0) + m[0].length; }
  parts.push(str.slice(last));
  return parts.join("");
}

async function asset(path: string, read: SiteReader): Promise<string | null> {
  const f = await read(path);
  if (!f) return null;
  return toDataUrl(f.blob ?? new Blob([f.text ?? ""], { type: mimeFor(path) }));
}

async function inlineCss(css: string, cssPath: string, read: SiteReader, depth = 0): Promise<string> {
  let out = css;
  if (depth < 4) {
    out = await replaceAsync(out, /@import\s+(?:url\(\s*)?(['"])([^'"]+)\1\s*\)?\s*([^;]*);/g, async (m) => {
      if (EXTERNAL.test(m[2]) || m[3].trim()) return m[0];
      const p = resolveRef(cssPath, m[2]);
      const f = p ? await read(p) : null;
      return f?.text !== undefined && p ? `/* ${p} */\n${await inlineCss(f.text, p, read, depth + 1)}` : m[0];
    });
  }
  out = await replaceAsync(out, /url\(\s*(['"]?)([^'")]+)\1\s*\)/g, async (m) => {
    if (EXTERNAL.test(m[2]) || m[2].startsWith("data:")) return m[0];
    const p = resolveRef(cssPath, m[2]);
    const url = p ? await asset(p, read) : null;
    return url ? `url("${url}")` : m[0];
  });
  return out.replace(/<\/style/gi, "<\\/style");
}

const NAV_HOOK = `document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a||e.defaultPrevented||a.target==="_blank")return;var h=a.getAttribute("href");if(!h||/^(?:[a-z][a-z0-9+.-]*:|\\/\\/|#)/i.test(h))return;e.preventDefault();parent.postMessage({__teynex:"nav",href:h},"*");});`;

export async function buildSite(entry: string, read: SiteReader, opts: { navHook?: boolean } = {}): Promise<string> {
  const src = await read(entry);
  if (src?.text === undefined) throw new Error(`${entry} could not be read.`);
  const doc = new DOMParser().parseFromString(src.text, "text/html");

  for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"][href]'))) {
    const href = link.getAttribute("href")!;
    if (EXTERNAL.test(href)) continue;
    const p = resolveRef(entry, href);
    const f = p ? await read(p) : null;
    if (!p || f?.text === undefined) continue;
    const style = doc.createElement("style");
    style.setAttribute("data-source", p);
    const media = link.getAttribute("media");
    if (media) style.setAttribute("media", media);
    style.textContent = await inlineCss(f.text, p, read);
    link.replaceWith(style);
  }
  for (const style of Array.from(doc.querySelectorAll("style:not([data-source])"))) {
    style.textContent = await inlineCss(style.textContent ?? "", entry, read);
  }
  for (const s of Array.from(doc.querySelectorAll("script[src]"))) {
    const srcAttr = s.getAttribute("src")!;
    if (EXTERNAL.test(srcAttr)) continue;
    const p = resolveRef(entry, srcAttr);
    const f = p ? await read(p) : null;
    if (!p || f?.text === undefined) continue;
    const inline = doc.createElement("script");
    for (const a of Array.from(s.attributes)) if (!["src", "defer", "async", "integrity", "crossorigin"].includes(a.name)) inline.setAttribute(a.name, a.value);
    inline.setAttribute("data-source", p);
    inline.textContent = f.text.replace(/<\/script/gi, "<\\/script");
    // Inline scripts ignore defer/async: move them to the end of <body> to keep the load order.
    const deferred = (s.hasAttribute("defer") || s.hasAttribute("async")) && s.getAttribute("type") !== "module";
    if (deferred) { s.remove(); doc.body.appendChild(inline); } else s.replaceWith(inline);
  }
  const media: [string, string][] = [["img", "src"], ["source", "src"], ["video", "src"], ["video", "poster"], ["audio", "src"], ["link[rel~='icon']", "href"], ["input[type='image']", "src"]];
  for (const [sel, attr] of media) {
    for (const el of Array.from(doc.querySelectorAll(`${sel}[${attr}]`))) {
      const v = el.getAttribute(attr)!;
      if (EXTERNAL.test(v)) continue;
      const p = resolveRef(entry, v);
      const url = p ? await asset(p, read) : null;
      if (url) el.setAttribute(attr, url);
    }
  }
  if (opts.navHook) {
    const hook = doc.createElement("script");
    hook.setAttribute("data-teynex-preview", "");
    hook.textContent = NAV_HOOK;
    doc.head.prepend(hook);
  }
  return "<!doctype html>\n" + doc.documentElement.outerHTML;
}

/** Opens a document in a new tab inside a sandboxed frame, so it can't reach this app's data. */
export function openStandalone(html: string, title: string): boolean {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const wrapper = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block;background:#fff}</style></head>
<body><iframe title="${esc(title)}" sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox" srcdoc="${esc(html)}"></iframe></body></html>`;
  const url = URL.createObjectURL(new Blob([wrapper], { type: "text/html" }));
  const w = window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  if (!w) return false;
  try { w.opener = null; } catch { /* cross-origin */ }
  return true;
}
