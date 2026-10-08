import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Mail, ArrowLeft, CheckCircle2, Lock, Home, RefreshCw, WifiOff, ServerCrash, ShieldAlert, SearchX, PlugZap } from "lucide-react";
import { toast } from "sonner";
import { TeynexMark } from "@/lib/format";
import { Button, Field, Input } from "@/components/ui/primitives";

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid h-dvh overflow-y-auto lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/chat" className="flex items-center gap-2"><TeynexMark /><span className="text-[13px] font-bold tracking-[0.14em]">TEYNEX</span></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-slide-up">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p>
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-[13px] text-muted-foreground">{footer}</div>}
        </div>
        <p className="text-center text-[11px] text-muted-foreground">© 2026 TEYNEX · Terms · Privacy</p>
      </div>
      <div className="relative hidden overflow-hidden border-l bg-subtle lg:block">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="relative flex h-full flex-col justify-center p-12">
          <div className="max-w-md space-y-3">
            {[["user", "Refactor this service to use the repository pattern."], ["ai", "Done — I split data access into `UserRepository`, added interfaces, and updated 14 call sites. All tests pass."], ["user", "Now design a settings page for it."]].map(([r, t], i) => (
              <div key={i} className={r === "user" ? "ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-muted px-3.5 py-2 text-[13px]" : "flex gap-2.5 text-[13px] leading-relaxed"}>
                {r === "ai" && <TeynexMark className="mt-0.5 shrink-0" />}<span>{t}</span>
              </div>
            ))}
          </div>
          <div className="mt-12 max-w-md">
            <p className="text-2xl font-semibold tracking-tight">One workspace for chat, code and design.</p>
            <p className="mt-2 text-[13px] text-muted-foreground">Multi-model routing across providers with automatic fallback — built for teams that ship.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const GoogleBtn = () => (
  <Button variant="outline" size="lg" className="w-full" onClick={() => toast("Google sign-in", { description: "OAuth will be connected to the auth backend" })}>
    <svg viewBox="0 0 24 24" className="!size-4" aria-hidden><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.1 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4 9.6-9.8 0-.7-.1-1.2-.2-1.8H12z" /></svg>
    Continue with Google
  </Button>
);
const Divider = () => <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wide text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>;

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; icon?: ReactNode; ref?: React.Ref<HTMLInputElement> }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="[&_input]:pr-9" />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
    </div>
  );
}

const loginSchema = z.object({ email: z.string().email("Enter a valid email"), password: z.string().min(8, "At least 8 characters") });
export function LoginPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  return (
    <AuthLayout title="Welcome back" subtitle="Log in to your TEYNEX workspace." footer={<>Don't have an account? <Link to="/register" className="font-medium text-foreground hover:underline">Sign up</Link></>}>
      <GoogleBtn /><Divider />
      <form className="space-y-3.5" onSubmit={handleSubmit(() => { setLoading(true); setTimeout(() => { setLoading(false); toast.success("Signed in"); navigate("/chat"); }, 800); })} noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" placeholder="you@company.com" invalid={!!errors.email} {...register("email")} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint={<Link to="/forgot-password" className="hover:text-foreground">Forgot?</Link>}><PasswordInput id="password" autoComplete="current-password" invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>Log in</Button>
      </form>
    </AuthLayout>
  );
}

const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Required"), lastName: z.string().trim().min(1, "Required"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters").regex(/[0-9]/, "Include a number").regex(/[A-Z]/, "Include an uppercase letter"),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: "Passwords don't match", path: ["confirm"] });
export function RegisterPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });
  const pw = watch("password") ?? "";
  const strength = [pw.length >= 8, /[A-Z]/.test(pw), /[0-9]/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  return (
    <AuthLayout title="Create your account" subtitle="Start building with TEYNEX in seconds." footer={<>Already have an account? <Link to="/login" className="font-medium text-foreground hover:underline">Log in</Link></>}>
      <GoogleBtn /><Divider />
      <form className="space-y-3.5" onSubmit={handleSubmit(() => { setLoading(true); setTimeout(() => { setLoading(false); toast.success("Account created", { description: "Check your inbox to verify your email" }); navigate("/chat"); }, 900); })} noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" htmlFor="fn" error={errors.firstName?.message}><Input id="fn" autoComplete="given-name" invalid={!!errors.firstName} {...register("firstName")} /></Field>
          <Field label="Last name" htmlFor="ln" error={errors.lastName?.message}><Input id="ln" autoComplete="family-name" invalid={!!errors.lastName} {...register("lastName")} /></Field>
        </div>
        <Field label="Email" htmlFor="remail" error={errors.email?.message}><Input id="remail" type="email" autoComplete="email" placeholder="you@company.com" invalid={!!errors.email} {...register("email")} /></Field>
        <Field label="Password" htmlFor="rpw" error={errors.password?.message}>
          <PasswordInput id="rpw" autoComplete="new-password" invalid={!!errors.password} {...register("password")} />
          <div className="flex gap-1 pt-1" aria-label={`Password strength ${strength} of 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < strength ? (strength < 3 ? "bg-warning" : "bg-success") : "bg-muted"}`} />)}</div>
        </Field>
        <Field label="Confirm password" htmlFor="rcpw" error={errors.confirm?.message}><PasswordInput id="rcpw" autoComplete="new-password" invalid={!!errors.confirm} {...register("confirm")} /></Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>Create account</Button>
        <p className="text-center text-[11px] text-muted-foreground">By continuing you agree to the Terms and Privacy Policy.</p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors }, getValues } = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().email("Enter a valid email") })) });
  return (
    <AuthLayout title={sent ? "Check your email" : "Reset your password"} subtitle={sent ? `We sent a reset link to ${getValues("email")}.` : "Enter your email and we'll send you a reset link."}
      footer={<Link to="/login" className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"><ArrowLeft className="size-3.5" />Back to login</Link>}>
      {sent ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg border bg-success/5 p-3 text-[13px] text-success"><CheckCircle2 className="size-4" />Reset link sent. It expires in 30 minutes.</div>
          <Link to="/reset-password"><Button variant="outline" size="lg" className="w-full">Open reset page (demo)</Button></Link>
        </div>
      ) : (
        <form className="space-y-3.5" onSubmit={handleSubmit(() => setSent(true))} noValidate>
          <Field label="Email" htmlFor="femail" error={errors.email?.message}><Input id="femail" type="email" icon={<Mail />} placeholder="you@company.com" invalid={!!errors.email} {...register("email")} /></Field>
          <Button type="submit" size="lg" className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}

const resetSchema = z.object({ password: z.string().min(8, "At least 8 characters"), confirm: z.string() }).refine((d) => d.password === d.confirm, { message: "Passwords don't match", path: ["confirm"] });
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  return (
    <AuthLayout title="Set a new password" subtitle="Choose a strong password you haven't used before.">
      <form className="space-y-3.5" onSubmit={handleSubmit(() => { toast.success("Password updated"); navigate("/login"); })} noValidate>
        <Field label="New password" htmlFor="np" error={errors.password?.message}><PasswordInput id="np" icon={<Lock />} invalid={!!errors.password} {...register("password")} /></Field>
        <Field label="Confirm password" htmlFor="ncp" error={errors.confirm?.message}><PasswordInput id="ncp" invalid={!!errors.confirm} {...register("confirm")} /></Field>
        <Button type="submit" size="lg" className="w-full">Update password</Button>
      </form>
    </AuthLayout>
  );
}

/* ------------------------------- Error pages ------------------------------ */
const ERRORS = {
  "404": { icon: SearchX, code: "404", title: "Page not found", desc: "The page you're looking for doesn't exist or has been moved." },
  "403": { icon: ShieldAlert, code: "403", title: "Access denied", desc: "You don't have permission to view this page. Ask a workspace admin for access." },
  "500": { icon: ServerCrash, code: "500", title: "Something went wrong", desc: "An unexpected error occurred on our side. Our team has been notified." },
  network: { icon: WifiOff, code: "Offline", title: "Network error", desc: "We couldn't reach TEYNEX. Check your connection and try again." },
  api: { icon: PlugZap, code: "API", title: "Provider error", desc: "All configured providers for this model failed to respond. Fallbacks were exhausted." },
} as const;
export function ErrorPage({ kind }: { kind: keyof typeof ERRORS }) {
  const e = ERRORS[kind];
  const navigate = useNavigate();
  return (
    <div className="relative flex h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_65%)]" />
      <div className="relative animate-slide-up">
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-xl border bg-card"><e.icon className="size-5 text-muted-foreground" /></div>
        <p className="font-mono text-xs text-muted-foreground">{e.code}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{e.title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-[13px] text-muted-foreground">{e.desc}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" icon={<ArrowLeft />} onClick={() => navigate(-1)}>Go back</Button>
          {kind === "network" || kind === "api" || kind === "500" ? <Button icon={<RefreshCw />} onClick={() => navigate("/chat")}>Try again</Button> : <Button icon={<Home />} onClick={() => navigate("/chat")}>Home</Button>}
        </div>
        {kind === "api" && <p className="mt-6 font-mono text-[11px] text-muted-foreground">request_id: req_8f2k1m9x · teynex-pro · 3/3 providers failed</p>}
      </div>
    </div>
  );
}
