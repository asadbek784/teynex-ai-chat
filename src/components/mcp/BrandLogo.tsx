import {
  siGithub, siGitlab, siLinear, siJira, siSentry, siVercel, siCloudflare, siDocker, siPostman, siNotion, siGoogledrive, siGmail,
  siGooglecalendar, siAsana, siTodoist, siConfluence, siAirtable, siDropbox, siDiscord, siIntercom, siZendesk, siFigma, siMiro,
  siWebflow, siPostgresql, siSupabase, siMongodb, siRedis, siSqlite, siNeon, siStripe, siHubspot, siShopify, siPaypal, siBrave,
  siPuppeteer, siDuckduckgo, siGooglesheets, siNetlify, siClickup,
  type SimpleIcon,
} from "simple-icons";
import { Brain, Folder, Globe, Plug, Terminal, type LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

/** Brand marks from simple-icons (CC0). Slack is not in simple-icons, so its official mark is inlined. */
const ICONS: Record<string, SimpleIcon> = {
  github: siGithub, gitlab: siGitlab, linear: siLinear, jira: siJira, sentry: siSentry, vercel: siVercel, cloudflare: siCloudflare,
  docker: siDocker, postman: siPostman, notion: siNotion, "google-drive": siGoogledrive, gmail: siGmail, "google-calendar": siGooglecalendar,
  "google-sheets": siGooglesheets, asana: siAsana, todoist: siTodoist, confluence: siConfluence, airtable: siAirtable, dropbox: siDropbox,
  discord: siDiscord, intercom: siIntercom, zendesk: siZendesk, figma: siFigma, miro: siMiro, webflow: siWebflow, postgres: siPostgresql,
  supabase: siSupabase, mongodb: siMongodb, redis: siRedis, sqlite: siSqlite, neon: siNeon, stripe: siStripe, hubspot: siHubspot,
  shopify: siShopify, paypal: siPaypal, "brave-search": siBrave, puppeteer: siPuppeteer, duckduckgo: siDuckduckgo, netlify: siNetlify,
  clickup: siClickup,
};
const GLYPHS: Record<string, LucideIcon> = { filesystem: Folder, memory: Brain, fetch: Globe, shell: Terminal };

function SlackMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 127 127" className={className} aria-hidden>
      <path fill="#E01E5A" d="M27.2 80c0 7.3-5.9 13.2-13.2 13.2C6.7 93.2.8 87.3.8 80c0-7.3 5.9-13.2 13.2-13.2h13.2V80zm6.6 0c0-7.3 5.9-13.2 13.2-13.2 7.3 0 13.2 5.9 13.2 13.2v33c0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V80z" />
      <path fill="#36C5F0" d="M47 27c-7.3 0-13.2-5.9-13.2-13.2C33.8 6.5 39.7.6 47 .6c7.3 0 13.2 5.9 13.2 13.2V27H47zm0 6.7c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H13.9C6.6 60.1.7 54.2.7 46.9c0-7.3 5.9-13.2 13.2-13.2H47z" />
      <path fill="#2EB67D" d="M99.9 46.9c0-7.3 5.9-13.2 13.2-13.2 7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H99.9V46.9zm-6.6 0c0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V13.8C66.9 6.5 72.8.6 80.1.6c7.3 0 13.2 5.9 13.2 13.2v33.1z" />
      <path fill="#ECB22E" d="M80.1 99.8c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V99.8h13.2zm0-6.6c-7.3 0-13.2-5.9-13.2-13.2 0-7.3 5.9-13.2 13.2-13.2h33.1c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H80.1z" />
    </svg>
  );
}

/** Near-black marks (GitHub, Notion, Vercel…) would vanish on a dark background: draw them in the text colour. */
function isDark(hex: string) {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 48;
}

export const hasBrandLogo = (id: string) => id in ICONS || id === "slack" || id in GLYPHS;

export function BrandLogo({ id, name, size = "md", className }: { id: string; name?: string; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const box = { xs: "size-4 rounded-[4px]", sm: "size-6 rounded-md", md: "size-8 rounded-lg", lg: "size-11 rounded-xl" }[size];
  const glyph = { xs: "size-2.5", sm: "size-3.5", md: "size-[18px]", lg: "size-6" }[size];
  const icon = ICONS[id];
  const Glyph = GLYPHS[id];
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center border bg-background", box, size === "xs" && "border-transparent bg-transparent", className)}>
      {id === "slack" ? <SlackMark className={glyph} />
        : icon ? (
          <svg viewBox="0 0 24 24" className={cn(glyph, isDark(icon.hex) && "text-foreground")} fill={isDark(icon.hex) ? "currentColor" : `#${icon.hex}`}><path d={icon.path} /></svg>
        ) : Glyph ? <Glyph className={cn(glyph, "text-foreground/75")} strokeWidth={1.75} />
        : name ? <span className="text-[11px] font-semibold text-foreground/70">{name.slice(0, 2)}</span>
        : <Plug className={cn(glyph, "text-foreground/70")} />}
    </span>
  );
}
