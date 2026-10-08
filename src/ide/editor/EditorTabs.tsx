import { useEffect, useRef } from "react";
import * as CM from "@radix-ui/react-context-menu";
import { X, AlertCircle } from "lucide-react";
import { useIde } from "../store";
import * as C from "../controller";
import { basename } from "../fs/path";
import { cn } from "@/utils/cn";

const itemCls = "flex h-7 cursor-default select-none items-center gap-2 rounded-md px-2 text-[13px] outline-none data-[highlighted]:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-40";
function Item({ children, onSelect, shortcut, disabled }: { children: React.ReactNode; onSelect: () => void; shortcut?: string; disabled?: boolean }) {
  return <CM.Item onSelect={onSelect} disabled={disabled} className={itemCls}><span className="flex-1">{children}</span>{shortcut && <span className="pl-6 text-[11px] text-muted-foreground">{shortcut}</span>}</CM.Item>;
}

export function EditorTabs() {
  const tabs = useIde((s) => s.tabs);
  const active = useIde((s) => s.active);
  const dirty = useIde((s) => s.dirty);
  const deleted = useIde((s) => s.deleted);
  const conflicts = useIde((s) => s.conflicts);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    const el = strip.current?.querySelector<HTMLElement>(`[data-tab-path="${CSS.escape(active)}"]`);
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active, tabs.length]);

  if (!tabs.length) return null;

  return (
    <div className="flex h-10 shrink-0 items-stretch border-b bg-muted/60">
      <div ref={strip} role="tablist" aria-label="Open editors" className="no-scrollbar flex min-w-0 flex-1 items-stretch overflow-x-auto"
        onWheel={(e) => { if (e.deltaY && strip.current) strip.current.scrollLeft += e.deltaY; }}>
        {tabs.map((t, i) => {
          const name = basename(t.path);
          const isActive = t.path === active;
          const isDirty = dirty.has(t.path);
          const isDeleted = deleted.has(t.path);
          const hasConflict = conflicts.has(t.path);
          const label = `${name}${isDirty ? " •" : ""}`;
          return (
            <CM.Root key={t.path}>
              <CM.Trigger asChild>
                <div
                  role="tab" aria-selected={isActive} aria-label={`${label}${isDeleted ? " (deleted on disk)" : ""}`} data-tab-path={t.path} data-dirty={isDirty || undefined}
                  title={`${t.path}${isDirty ? " • unsaved changes" : ""}${isDeleted ? " — deleted on disk" : ""}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => C.activateTab(t.path)}
                  onDoubleClick={() => C.pinTab(t.path)}
                  onMouseDown={(e) => { if (e.button === 1) { e.preventDefault(); void C.closeTab(t.path); } }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length]; C.activateTab(n.path); }
                  }}
                  className={cn(
                    "group relative flex max-w-[260px] shrink-0 cursor-pointer select-none items-center gap-2 pl-4 pr-2 text-[13px] transition-colors",
                    isActive ? "-mb-px bg-background font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="sr-only">{name}</span>
                  <span aria-hidden className={cn("truncate", t.preview && "italic", isDeleted && "line-through decoration-danger/70")}>{t.path}</span>
                  {hasConflict && <AlertCircle className="size-3.5 shrink-0 text-warning" aria-label="Changed on disk" />}
                  <button
                    aria-label={`Close ${name}`} onClick={(e) => { e.stopPropagation(); void C.closeTab(t.path); }}
                    className="relative flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
                  >
                    {isDirty ? (
                      <>
                        <span aria-hidden className="size-2 rounded-full bg-foreground/70 group-hover:hidden" />
                        <X className="hidden size-3.5 group-hover:block" />
                      </>
                    ) : <X className="size-3.5" />}
                  </button>
                </div>
              </CM.Trigger>
              <CM.Portal>
                <CM.Content className="z-[70] min-w-52 animate-scale-in rounded-lg border bg-popover p-1 shadow-[0_12px_40px_-12px_rgba(0,0,0,.3)]">
                  <Item onSelect={() => void C.closeTab(t.path)} shortcut="Alt+W">Close</Item>
                  <Item onSelect={() => void C.closeOthers(t.path)} disabled={tabs.length < 2}>Close Others</Item>
                  <Item onSelect={() => void C.closeToRight(t.path)} disabled={i === tabs.length - 1}>Close to the Right</Item>
                  <Item onSelect={() => void C.closeAll()} shortcut="Alt+Shift+W">Close All</Item>
                  <CM.Separator className="-mx-1 my-1 h-px bg-border" />
                  {t.preview && <Item onSelect={() => C.pinTab(t.path)}>Keep Open</Item>}
                  <Item onSelect={() => void C.saveFile(t.path)} shortcut="Ctrl+S" disabled={!isDirty && !isDeleted}>Save</Item>
                  <Item onSelect={() => C.copyPath(t.path)}>Copy Path</Item>
                  <Item onSelect={() => void C.reveal(t.path)} disabled={isDeleted}>Reveal in Explorer</Item>
                </CM.Content>
              </CM.Portal>
            </CM.Root>
          );
        })}
      </div>
    </div>
  );
}
