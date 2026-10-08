import type { McpTransport } from "./types";

/**
 * Ready-made MCP connectors. Each entry carries everything needed to connect in one step:
 * how the user signs in, which fields (if any) they must fill, and the tools it exposes.
 * A real backend performs the OAuth handshake / stores secrets; the UI only collects input.
 */
export type McpAuth = "oauth" | "apikey" | "local" | "none";
export type McpCategory = "Developer" | "Productivity" | "Communication" | "Design" | "Data" | "Sales & Finance" | "Web" | "System";

export interface CatalogField {
  key: string; label: string; placeholder: string; secret?: boolean; help?: string;
  /** Returns an error message, or null when valid. */
  validate?: (v: string) => string | null;
}
export interface CatalogEntry {
  id: string; name: string; publisher: string; category: McpCategory; description: string;
  auth: McpAuth; transport: McpTransport; endpoint: string; fields?: CatalogField[];
  tools: [name: string, description: string][]; verified?: boolean; popular?: boolean; docs?: string;
}

export const CATEGORIES: McpCategory[] = ["Developer", "Productivity", "Communication", "Design", "Data", "Sales & Finance", "Web", "System"];

const prefixed = (label: string, ...prefixes: string[]) => (v: string) =>
  prefixes.some((p) => v.startsWith(p)) ? null : `${label} should start with ${prefixes.map((p) => `“${p}”`).join(" or ")}.`;
const url = (schemes: string[]) => (v: string) =>
  schemes.some((s) => v.startsWith(s)) ? null : `Use a ${schemes.map((s) => s.replace("://", "")).join(" / ")} URL, e.g. ${schemes[0]}user:password@host:port/db`;
const token = (label: string, placeholder: string, validate?: CatalogField["validate"], help?: string): CatalogField =>
  ({ key: "token", label, placeholder, secret: true, validate, help });

export const MCP_DIRECTORY: CatalogEntry[] = [
  /* ------------------------------ Developer ------------------------------ */
  { id: "github", name: "GitHub", publisher: "GitHub", category: "Developer", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://api.githubcopilot.com/mcp/",
    description: "Search code, review pull requests and manage issues across your repositories.",
    tools: [["search_code", "Search code across repositories"], ["get_pull_request", "Read a pull request and its diff"], ["create_issue", "Open a new issue"], ["list_commits", "List commits on a branch"], ["review_pull_request", "Leave review comments"]] },
  { id: "gitlab", name: "GitLab", publisher: "GitLab", category: "Developer", verified: true, auth: "oauth", transport: "http", endpoint: "https://gitlab.com/api/v4/mcp",
    description: "Projects, merge requests, pipelines and issues on GitLab.",
    tools: [["list_merge_requests", "List merge requests"], ["get_pipeline", "Inspect a CI pipeline"], ["create_issue", "Open an issue"]] },
  { id: "linear", name: "Linear", publisher: "Linear", category: "Developer", verified: true, popular: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.linear.app/sse",
    description: "Find, create and update issues, projects and cycles.",
    tools: [["list_issues", "List issues by team or cycle"], ["create_issue", "Create a new issue"], ["update_issue", "Change status, assignee or priority"]] },
  { id: "jira", name: "Jira", publisher: "Atlassian", category: "Developer", verified: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.atlassian.com/v1/sse",
    description: "Search and update Jira issues, sprints and boards.",
    tools: [["search_issues", "Search issues with JQL"], ["create_issue", "Create an issue"], ["transition_issue", "Move an issue to another status"]] },
  { id: "sentry", name: "Sentry", publisher: "Sentry", category: "Developer", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://mcp.sentry.dev/mcp",
    description: "Investigate errors, releases and performance issues.",
    tools: [["list_issues", "List unresolved issues"], ["get_event", "Fetch an error event with stack trace"], ["resolve_issue", "Mark an issue resolved"]] },
  { id: "vercel", name: "Vercel", publisher: "Vercel", category: "Developer", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.vercel.com",
    description: "Deployments, build logs, domains and environment variables.",
    tools: [["list_deployments", "List recent deployments"], ["get_build_logs", "Read build output"], ["list_domains", "List project domains"]] },
  { id: "netlify", name: "Netlify", publisher: "Netlify", category: "Developer", verified: true, auth: "oauth", transport: "http", endpoint: "https://netlify-mcp.netlify.app/mcp",
    description: "Create sites, trigger deploys and read deploy logs.",
    tools: [["list_sites", "List sites"], ["create_deploy", "Deploy a site"], ["get_deploy", "Deploy status and logs"]] },
  { id: "cloudflare", name: "Cloudflare", publisher: "Cloudflare", category: "Developer", verified: true, auth: "oauth", transport: "sse", endpoint: "https://observability.mcp.cloudflare.com/sse",
    description: "Workers, DNS, logs and analytics on your Cloudflare account.",
    tools: [["list_workers", "List Workers"], ["query_logs", "Query Workers logs"], ["list_zones", "List DNS zones"]] },
  { id: "docker", name: "Docker", publisher: "Docker", category: "Developer", auth: "local", transport: "stdio", endpoint: "docker mcp gateway run",
    description: "Manage local containers, images and volumes.",
    fields: [{ key: "command", label: "Command", placeholder: "docker mcp gateway run", help: "Runs on your machine through the TEYNEX desktop bridge." }],
    tools: [["list_containers", "List containers"], ["container_logs", "Read container logs"], ["run_container", "Start a container"]] },
  { id: "postman", name: "Postman", publisher: "Postman", category: "Developer", verified: true, auth: "apikey", transport: "http", endpoint: "https://mcp.postman.com/mcp",
    description: "Collections, requests and API environments.",
    fields: [token("Postman API key", "PMAK-…", prefixed("Postman keys", "PMAK-"), "Postman → Settings → API keys")],
    tools: [["list_collections", "List collections"], ["run_request", "Send a saved request"], ["list_environments", "List environments"]] },

  /* ---------------------------- Productivity ----------------------------- */
  { id: "notion", name: "Notion", publisher: "Notion", category: "Productivity", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://mcp.notion.com/mcp",
    description: "Search your workspace, read pages and update databases.",
    tools: [["search", "Search pages and databases"], ["get_page", "Read a page"], ["create_page", "Create a page"], ["update_database", "Add or edit database rows"]] },
  { id: "google-drive", name: "Google Drive", publisher: "Google", category: "Productivity", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://mcp.googleapis.com/drive/v1",
    description: "Find and read Docs, Sheets, Slides and PDFs in your Drive.",
    tools: [["search_files", "Search files by name or content"], ["read_file", "Read a document"], ["list_folder", "List a folder"]] },
  { id: "gmail", name: "Gmail", publisher: "Google", category: "Productivity", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://mcp.googleapis.com/gmail/v1",
    description: "Search threads, read messages and draft replies.",
    tools: [["search_threads", "Search email threads"], ["read_message", "Read a message"], ["create_draft", "Draft a reply (never sends)"]] },
  { id: "google-calendar", name: "Google Calendar", publisher: "Google", category: "Productivity", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.googleapis.com/calendar/v1",
    description: "See your schedule, find free time and create events.",
    tools: [["list_events", "List events in a range"], ["find_free_time", "Find open slots"], ["create_event", "Create an event"]] },
  { id: "google-sheets", name: "Google Sheets", publisher: "Google", category: "Productivity", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.googleapis.com/sheets/v1",
    description: "Read ranges, append rows and update spreadsheets.",
    tools: [["read_range", "Read a cell range"], ["append_rows", "Append rows"], ["update_cells", "Update cells"]] },
  { id: "confluence", name: "Confluence", publisher: "Atlassian", category: "Productivity", verified: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.atlassian.com/v1/sse",
    description: "Search and read Confluence spaces and pages.",
    tools: [["search_pages", "Search pages with CQL"], ["get_page", "Read a page"], ["create_page", "Create a page"]] },
  { id: "asana", name: "Asana", publisher: "Asana", category: "Productivity", verified: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.asana.com/sse",
    description: "Tasks, projects and portfolios in Asana.",
    tools: [["list_tasks", "List tasks"], ["create_task", "Create a task"], ["update_task", "Update a task"]] },
  { id: "clickup", name: "ClickUp", publisher: "ClickUp", category: "Productivity", auth: "apikey", transport: "http", endpoint: "https://mcp.clickup.com/mcp",
    description: "Tasks, lists and docs across ClickUp spaces.",
    fields: [token("ClickUp API token", "pk_…", prefixed("ClickUp tokens", "pk_"), "ClickUp → Settings → Apps")],
    tools: [["list_tasks", "List tasks"], ["create_task", "Create a task"], ["search_docs", "Search docs"]] },
  { id: "todoist", name: "Todoist", publisher: "Doist", category: "Productivity", auth: "apikey", transport: "http", endpoint: "https://ai.todoist.net/mcp",
    description: "Add, complete and organise your to-dos.",
    fields: [token("Todoist API token", "0123456789abcdef…", (v) => (/^[a-f0-9]{40}$/i.test(v) ? null : "Todoist tokens are 40 hexadecimal characters."), "Todoist → Settings → Integrations → Developer")],
    tools: [["list_tasks", "List tasks"], ["add_task", "Add a task"], ["complete_task", "Complete a task"]] },
  { id: "airtable", name: "Airtable", publisher: "Airtable", category: "Productivity", auth: "apikey", transport: "http", endpoint: "https://mcp.airtable.com/mcp",
    description: "Query and update records in your bases.",
    fields: [token("Personal access token", "pat…", prefixed("Airtable tokens", "pat"), "airtable.com/create/tokens")],
    tools: [["list_records", "List records"], ["create_record", "Create a record"], ["update_record", "Update a record"]] },
  { id: "dropbox", name: "Dropbox", publisher: "Dropbox", category: "Productivity", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.dropbox.com/mcp",
    description: "Search and read files stored in Dropbox.",
    tools: [["search", "Search files"], ["read_file", "Read a file"], ["list_folder", "List a folder"]] },

  /* ---------------------------- Communication ---------------------------- */
  { id: "slack", name: "Slack", publisher: "Slack", category: "Communication", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://mcp.slack.com/mcp",
    description: "Search channels and threads, and post messages.",
    tools: [["search_messages", "Search messages"], ["read_channel", "Read recent channel history"], ["post_message", "Post a message"]] },
  { id: "discord", name: "Discord", publisher: "Community", category: "Communication", auth: "apikey", transport: "stdio", endpoint: "npx -y mcp-discord",
    description: "Read and send messages in servers where your bot is installed.",
    fields: [token("Bot token", "MTA…", (v) => (v.split(".").length === 3 ? null : "A Discord bot token has three parts separated by dots."), "Discord Developer Portal → Bot → Reset token")],
    tools: [["read_messages", "Read channel messages"], ["send_message", "Send a message"]] },
  { id: "intercom", name: "Intercom", publisher: "Intercom", category: "Communication", verified: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.intercom.com/sse",
    description: "Conversations, contacts and help-center articles.",
    tools: [["search_conversations", "Search conversations"], ["get_contact", "Look up a contact"]] },
  { id: "zendesk", name: "Zendesk", publisher: "Zendesk", category: "Communication", auth: "apikey", transport: "http", endpoint: "https://{subdomain}.zendesk.com/mcp",
    description: "Tickets, users and macros in Zendesk Support.",
    fields: [
      { key: "subdomain", label: "Subdomain", placeholder: "acme", validate: (v) => (/^[a-z0-9-]+$/i.test(v) ? null : "Only letters, numbers and dashes.") , help: "From acme.zendesk.com" },
      token("API token", "Zendesk API token", (v) => (v.length >= 20 ? null : "That token looks too short.")),
    ],
    tools: [["search_tickets", "Search tickets"], ["update_ticket", "Update a ticket"]] },

  /* -------------------------------- Design ------------------------------- */
  { id: "figma", name: "Figma", publisher: "Figma", category: "Design", verified: true, popular: true, auth: "oauth", transport: "http", endpoint: "https://mcp.figma.com/mcp",
    description: "Read frames, components and design tokens to build UI faithfully.",
    tools: [["get_file", "Read a file's structure"], ["get_node", "Inspect a frame or component"], ["get_variables", "Read design tokens"]] },
  { id: "miro", name: "Miro", publisher: "Miro", category: "Design", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.miro.com",
    description: "Read and add stickies, shapes and frames on boards.",
    tools: [["get_board", "Read a board"], ["create_sticky", "Add a sticky note"]] },
  { id: "webflow", name: "Webflow", publisher: "Webflow", category: "Design", verified: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.webflow.com/sse",
    description: "CMS collections, pages and site publishing.",
    tools: [["list_collections", "List CMS collections"], ["create_item", "Create a CMS item"], ["publish_site", "Publish a site"]] },

  /* --------------------------------- Data -------------------------------- */
  { id: "postgres", name: "PostgreSQL", publisher: "Community", category: "Data", popular: true, auth: "apikey", transport: "stdio", endpoint: "npx -y @modelcontextprotocol/server-postgres",
    description: "Read-only SQL queries and schema inspection.",
    fields: [{ key: "url", label: "Connection string", placeholder: "postgresql://user:password@host:5432/db", secret: true, validate: url(["postgresql://", "postgres://"]), help: "Use a read-only role." }],
    tools: [["query", "Run a read-only SQL query"], ["describe_table", "Inspect a table schema"], ["list_tables", "List tables"]] },
  { id: "supabase", name: "Supabase", publisher: "Supabase", category: "Data", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.supabase.com/mcp",
    description: "Projects, tables, SQL and edge functions.",
    tools: [["execute_sql", "Run SQL"], ["list_tables", "List tables"], ["get_logs", "Read project logs"]] },
  { id: "neon", name: "Neon", publisher: "Neon", category: "Data", verified: true, auth: "oauth", transport: "sse", endpoint: "https://mcp.neon.tech/sse",
    description: "Serverless Postgres: branches, queries and migrations.",
    tools: [["run_sql", "Run SQL"], ["create_branch", "Create a database branch"]] },
  { id: "mongodb", name: "MongoDB", publisher: "MongoDB", category: "Data", verified: true, auth: "apikey", transport: "stdio", endpoint: "npx -y mongodb-mcp-server",
    description: "Query collections and inspect indexes.",
    fields: [{ key: "url", label: "Connection string", placeholder: "mongodb+srv://user:password@cluster.mongodb.net", secret: true, validate: url(["mongodb://", "mongodb+srv://"]) }],
    tools: [["find", "Query documents"], ["aggregate", "Run an aggregation"], ["list_collections", "List collections"]] },
  { id: "redis", name: "Redis", publisher: "Redis", category: "Data", verified: true, auth: "apikey", transport: "stdio", endpoint: "uvx redis-mcp-server",
    description: "Read and write keys, streams and JSON.",
    fields: [{ key: "url", label: "Redis URL", placeholder: "redis://default:password@host:6379", secret: true, validate: url(["redis://", "rediss://"]) }],
    tools: [["get", "Read a key"], ["set", "Write a key"], ["scan", "Scan keys"]] },
  { id: "sqlite", name: "SQLite", publisher: "Community", category: "Data", auth: "local", transport: "stdio", endpoint: "uvx mcp-server-sqlite",
    description: "Query a local SQLite database file.",
    fields: [{ key: "path", label: "Database file", placeholder: "./data/app.db", validate: (v) => (/\.(db|sqlite3?)$/i.test(v) ? null : "Use a .db, .sqlite or .sqlite3 file.") }],
    tools: [["read_query", "Run a SELECT query"], ["list_tables", "List tables"]] },

  /* --------------------------- Sales & Finance --------------------------- */
  { id: "stripe", name: "Stripe", publisher: "Stripe", category: "Sales & Finance", verified: true, popular: true, auth: "apikey", transport: "http", endpoint: "https://mcp.stripe.com",
    description: "Customers, payments, invoices and subscriptions.",
    fields: [token("Restricted API key", "rk_live_…", prefixed("Stripe keys", "rk_", "sk_"), "Use a restricted key (rk_) with only the permissions you need.")],
    tools: [["list_customers", "List customers"], ["list_payments", "List payments"], ["create_invoice", "Create an invoice"]] },
  { id: "hubspot", name: "HubSpot", publisher: "HubSpot", category: "Sales & Finance", verified: true, auth: "oauth", transport: "http", endpoint: "https://mcp.hubspot.com",
    description: "Contacts, companies and deals in your CRM.",
    tools: [["search_contacts", "Search contacts"], ["get_deal", "Read a deal"], ["create_note", "Log a note"]] },
  { id: "shopify", name: "Shopify", publisher: "Shopify", category: "Sales & Finance", verified: true, auth: "oauth", transport: "http", endpoint: "https://{shop}.myshopify.com/api/mcp",
    description: "Products, orders and inventory for your store.",
    tools: [["list_orders", "List orders"], ["search_products", "Search products"], ["update_inventory", "Adjust inventory"]] },
  { id: "paypal", name: "PayPal", publisher: "PayPal", category: "Sales & Finance", verified: true, auth: "apikey", transport: "http", endpoint: "https://mcp.paypal.com/mcp",
    description: "Transactions, invoices and disputes.",
    fields: [{ key: "clientId", label: "Client ID", placeholder: "AX…", validate: (v) => (v.length >= 20 ? null : "That client ID looks too short.") }, token("Client secret", "EL…", (v) => (v.length >= 20 ? null : "That secret looks too short."))],
    tools: [["list_transactions", "List transactions"], ["create_invoice", "Create an invoice"]] },

  /* --------------------------------- Web --------------------------------- */
  { id: "brave-search", name: "Brave Search", publisher: "Brave", category: "Web", verified: true, popular: true, auth: "apikey", transport: "stdio", endpoint: "npx -y @brave/brave-search-mcp-server",
    description: "Private web, news and image search.",
    fields: [token("Brave Search API key", "BSA…", prefixed("Brave keys", "BSA"), "api.search.brave.com → API keys")],
    tools: [["web_search", "Search the web"], ["news_search", "Search news"]] },
  { id: "fetch", name: "Fetch", publisher: "MCP reference", category: "Web", auth: "none", transport: "stdio", endpoint: "uvx mcp-server-fetch",
    description: "Download any web page and convert it to Markdown.",
    tools: [["fetch", "Fetch a URL as Markdown"]] },
  { id: "puppeteer", name: "Puppeteer", publisher: "MCP reference", category: "Web", auth: "local", transport: "stdio", endpoint: "npx -y @modelcontextprotocol/server-puppeteer",
    description: "Control a headless browser: navigate, click and screenshot.",
    fields: [{ key: "command", label: "Command", placeholder: "npx -y @modelcontextprotocol/server-puppeteer" }],
    tools: [["navigate", "Open a URL"], ["click", "Click an element"], ["screenshot", "Take a screenshot"]] },
  { id: "duckduckgo", name: "DuckDuckGo", publisher: "Community", category: "Web", auth: "none", transport: "stdio", endpoint: "uvx duckduckgo-mcp-server",
    description: "Keyless web search, great as a fallback.",
    tools: [["search", "Search the web"], ["fetch_content", "Read a result page"]] },

  /* -------------------------------- System ------------------------------- */
  { id: "filesystem", name: "Filesystem", publisher: "MCP reference", category: "System", auth: "local", transport: "stdio", endpoint: "npx -y @modelcontextprotocol/server-filesystem",
    description: "Read and write files inside folders you allow.",
    fields: [{ key: "path", label: "Allowed folder", placeholder: "~/Projects/my-app", validate: (v) => (v.trim() === "/" || v.trim() === "~" ? "Choose a specific folder, not your whole disk." : null) }],
    tools: [["read_file", "Read a file"], ["write_file", "Create or overwrite a file"], ["list_directory", "List a folder"]] },
  { id: "memory", name: "Memory", publisher: "MCP reference", category: "System", auth: "none", transport: "stdio", endpoint: "npx -y @modelcontextprotocol/server-memory",
    description: "A persistent knowledge graph TEYNEX can remember facts in.",
    tools: [["create_entities", "Remember entities"], ["search_nodes", "Recall facts"]] },
];

export const catalogById = (id: string) => MCP_DIRECTORY.find((e) => e.id === id);

/** Finds the directory entry for a connected server (by id, name or vendor). */
export function catalogFor(vendor: string): CatalogEntry | undefined {
  const v = vendor.toLowerCase().replace(/\s+/g, "-");
  return MCP_DIRECTORY.find((e) => e.id === v || e.name.toLowerCase().replace(/\s+/g, "-") === v) ?? (v === "postgresql" ? catalogById("postgres") : undefined);
}

export const AUTH_LABEL: Record<McpAuth, string> = { oauth: "Sign in", apikey: "API key", local: "Runs locally", none: "No sign-in" };
