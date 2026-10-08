import { type ReactNode } from "react";
import * as DialogP from "@radix-ui/react-dialog";
import * as DM from "@radix-ui/react-dropdown-menu";
import * as PopoverP from "@radix-ui/react-popover";
import * as CM from "@radix-ui/react-context-menu";
import { Drawer as Vaul } from "vaul";
import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { Button } from "./primitives";

/* --------------------------------- Dialog -------------------------------- */
export function Modal({ open, onOpenChange, title, description, children, footer, size = "md", className }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl"; className?: string;
}) {
  const w = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" }[size];
  return (
    <DialogP.Root open={open} onOpenChange={onOpenChange}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/40" />
        {/* Phones: a bottom sheet (thumb-reachable, keyboard-friendly). Larger screens: a centred dialog. */}
        <DialogP.Content className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] w-full animate-slide-up flex-col rounded-t-2xl border-t bg-popover shadow-2xl outline-none",
          "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[90dvh] sm:w-[calc(100vw-24px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-scale-in sm:rounded-2xl sm:border",
          w, className)}>
          <div aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" />
          <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-3 sm:pt-5">
            <div className="min-w-0">
              <DialogP.Title className="text-[15px] font-semibold tracking-tight">{title}</DialogP.Title>
              {description ? <DialogP.Description className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{description}</DialogP.Description> : <DialogP.Description className="sr-only">Dialog</DialogP.Description>}
            </div>
            <DialogP.Close className="-mr-1.5 -mt-1 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:-mr-1 sm:p-1.5" aria-label="Close"><X className="size-4" /></DialogP.Close>
          </div>
          {children && <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-3">{children}</div>}
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:pb-5">{footer}</div>}
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Delete", onConfirm, tone = "danger" }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description: ReactNode; confirmLabel?: string; onConfirm: () => void; tone?: "danger" | "primary";
}) {
  return (
    <Modal
      open={open} onOpenChange={onOpenChange} size="sm"
      title={<span className="flex items-center gap-2">{tone === "danger" && <AlertTriangle className="size-4 text-danger" />}{title}</span>}
      description={description}
      footer={<>
        <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant={tone} size="sm" onClick={() => { onConfirm(); onOpenChange(false); }}>{confirmLabel}</Button>
      </>}
    />
  );
}

/* ------------------------------ Dropdown menu ----------------------------- */
export const Dropdown = DM.Root;
export const DropdownTrigger = DM.Trigger;
export function DropdownContent({ children, align = "end", className, side }: { children: ReactNode; align?: "start" | "end" | "center"; className?: string; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <DM.Portal>
      <DM.Content align={align} side={side} sideOffset={6} collisionPadding={8} className={cn("z-[60] max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-44 animate-scale-in overflow-y-auto rounded-xl border bg-popover p-1 shadow-[0_12px_40px_-12px_rgba(0,0,0,.25)]", className)}>
        {children}
      </DM.Content>
    </DM.Portal>
  );
}
const itemCls = "flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 text-[13px] outline-none data-[highlighted]:bg-muted data-[state=open]:bg-muted data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";
export function DropdownItem({ children, onSelect, danger, shortcut, disabled }: { children: ReactNode; onSelect?: () => void; danger?: boolean; shortcut?: string; disabled?: boolean }) {
  return (
    <DM.Item onSelect={onSelect} disabled={disabled} className={cn(itemCls, danger && "text-danger data-[highlighted]:bg-danger/10 [&_svg]:text-danger")}>
      {children}
      {shortcut && <span className="ml-auto pl-4 text-[11px] text-muted-foreground">{shortcut}</span>}
    </DM.Item>
  );
}
export const DropdownSeparator = () => <DM.Separator className="-mx-1 my-1 h-px bg-border" />;

/** Menu row with an inline switch (Claude/ChatGPT style). Toggling keeps the menu open. */
export function DropdownToggleItem({ checked, onCheckedChange, children }: { checked: boolean; onCheckedChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <DM.CheckboxItem checked={checked} onCheckedChange={onCheckedChange} onSelect={(e) => e.preventDefault()} className={itemCls}>
      {children}
      <span aria-hidden className={cn("ml-auto flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors", checked ? "bg-foreground" : "bg-input")}>
        <span className={cn("size-3 rounded-full shadow-sm transition-transform", checked ? "translate-x-3 bg-background" : "bg-white")} />
      </span>
    </DM.CheckboxItem>
  );
}
export const DropdownLabel = ({ children }: { children: ReactNode }) => <DM.Label className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">{children}</DM.Label>;
export const DropdownSub = DM.Sub;
export function DropdownSubTrigger({ children }: { children: ReactNode }) {
  return <DM.SubTrigger className={cn(itemCls, "data-[state=open]:bg-muted")}>{children}</DM.SubTrigger>;
}
export function DropdownSubContent({ children, className }: { children: ReactNode; className?: string }) {
  return <DM.Portal><DM.SubContent sideOffset={6} collisionPadding={8} className={cn("z-[61] max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-48 animate-scale-in overflow-y-auto rounded-xl border bg-popover p-1 shadow-[0_12px_40px_-12px_rgba(0,0,0,.25)]", className)}>{children}</DM.SubContent></DM.Portal>;
}
export function DropdownCheckbox({ checked, onCheckedChange, children }: { checked: boolean; onCheckedChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <DM.CheckboxItem checked={checked} onCheckedChange={onCheckedChange} onSelect={(e) => e.preventDefault()} className={itemCls}>
      <span className={cn("flex size-3.5 items-center justify-center rounded-[3px] border", checked && "border-foreground bg-foreground")}>
        {checked && <svg viewBox="0 0 12 12" className="size-2.5 !text-background"><path d="M2.5 6l2.5 2.5 4.5-5" stroke="currentColor" strokeWidth="1.8" fill="none" /></svg>}
      </span>
      {children}
    </DM.CheckboxItem>
  );
}

/* --------------------------------- Popover -------------------------------- */
export const Popover = PopoverP.Root;
export const PopoverTrigger = PopoverP.Trigger;
export function PopoverContent({ children, className, align = "start", side }: { children: ReactNode; className?: string; align?: "start" | "end" | "center"; side?: "top" | "bottom" }) {
  return (
    <PopoverP.Portal>
      <PopoverP.Content align={align} side={side} sideOffset={6} collisionPadding={8} className={cn("z-[60] animate-scale-in rounded-xl border bg-popover shadow-2xl outline-none", className)}>
        {children}
      </PopoverP.Content>
    </PopoverP.Portal>
  );
}

/* ------------------------------ Context menu ------------------------------ */
export const ContextMenu = CM.Root;
export const ContextMenuTrigger = CM.Trigger;
export function ContextMenuContent({ children }: { children: ReactNode }) {
  return <CM.Portal><CM.Content className="z-[60] min-w-44 animate-scale-in rounded-xl border bg-popover p-1 shadow-[0_12px_40px_-12px_rgba(0,0,0,.25)]">{children}</CM.Content></CM.Portal>;
}
export function ContextMenuItem({ children, onSelect, danger }: { children: ReactNode; onSelect?: () => void; danger?: boolean }) {
  return <CM.Item onSelect={onSelect} className={cn(itemCls, danger && "text-danger data-[highlighted]:bg-danger/10 [&_svg]:text-danger")}>{children}</CM.Item>;
}
export const ContextMenuSeparator = () => <CM.Separator className="-mx-1 my-1 h-px bg-border" />;

/* --------------------------------- Drawer --------------------------------- */
export function Drawer({ open, onOpenChange, children, direction = "left", title }: { open: boolean; onOpenChange: (v: boolean) => void; children: ReactNode; direction?: "left" | "bottom" | "right"; title: string }) {
  return (
    <Vaul.Root open={open} onOpenChange={onOpenChange} direction={direction}>
      <Vaul.Portal>
        <Vaul.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Vaul.Content
          className={cn(
            "fixed z-50 flex flex-col bg-background outline-none",
            direction === "left" && "inset-y-0 left-0 w-[85vw] max-w-[320px] border-r pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
            direction === "right" && "inset-y-0 right-0 w-[90vw] max-w-sm border-l pt-[env(safe-area-inset-top)]",
            direction === "bottom" && "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl border-t",
          )}
        >
          <Vaul.Title className="sr-only">{title}</Vaul.Title>
          <Vaul.Description className="sr-only">{title}</Vaul.Description>
          {direction === "bottom" && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-border" />}
          {children}
        </Vaul.Content>
      </Vaul.Portal>
    </Vaul.Root>
  );
}
