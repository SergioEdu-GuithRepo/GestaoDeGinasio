import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  QrCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

interface LoginPageProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onEntrarDemo: () => void;
  demoAvailable: boolean;
  backendConfigured: boolean;
  externalError: string | null;
}

export function LoginPage({
  onLogin,
  onEntrarDemo,
  demoAvailable,
  backendConfigured,
  externalError,
}: LoginPageProps) {
  const [step, setStep] = useState<1 | 2>(externalError ? 2 : 1);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (externalError) {
      setDirection("forward");
      setStep(2);
    }
  }, [externalError]);

  const irParaLogin = () => {
    setDirection("forward");
    setStep(2);
  };

  const voltarBoasVindas = () => {
    setDirection("back");
    setStep(1);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao entrar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#102f20] text-white">
      {/* Subtle organic botanical layered shapes in background (Ambient layer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#2d6a4f]/28 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-[#40916c]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#091e14]/70 to-transparent"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-8 pb-8">
        {/* Top Progress Bar + Skip to Demo (Screen 1 Signature) */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="tabular-nums text-xs font-semibold tracking-wide text-[#c8e6c9]/90">
              {step === 1 ? "01 / 02" : "02 / 02"}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-1 w-9 overflow-hidden rounded-full bg-white/20">
                <span
                  className="block h-full w-full origin-left rounded-full bg-[#b7e4c7] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
                  style={{ transform: "scaleX(1)" }}
                />
              </span>
              <span className="h-1 w-9 overflow-hidden rounded-full bg-white/20">
                <span
                  className="block h-full w-full origin-left rounded-full bg-[#b7e4c7] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
                  style={{ transform: step === 2 ? "scaleX(1)" : "scaleX(0)" }}
                />
              </span>
            </div>
          </div>

          {demoAvailable ? (
            <button
              type="button"
              onClick={onEntrarDemo}
              className="pressable rounded-full px-3 py-1.5 text-xs font-bold text-[#d8f3dc] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b7e4c7]"
            >
              Modo Demo
            </button>
          ) : (
            <span className="rounded-full border border-[#b7e4c7]/20 bg-white/[0.06] px-3 py-1 text-[11px] font-bold tracking-wide text-[#d8f3dc]">
              AcessoGym
            </span>
          )}
        </header>

        {step === 1 ? (
          <div
            key="onboarding-step"
            className={`flex flex-1 flex-col justify-between pt-8 ${
              direction === "back" ? "step-enter-back" : "tab-panel-enter"
            }`}
          >
            {/* Editorial Two-Tone Headline */}
            <div>
              <h1 className="text-[2.45rem] leading-[1.06] font-extrabold tracking-tight text-white">
                Seu Ginásio
                <span className="block text-[#c7e6cb]">Controlo Total</span>
              </h1>
              <p className="mt-4 max-w-[290px] text-[15px] leading-relaxed font-medium text-[#d8f3dc]/80">
                Portaria QR, mensalidades e caixa — tudo num só lugar simples e rápido.
              </p>
            </div>

            {/* Tactile 3D-Styled Forest Gym Pass & QR Wallet Illustration */}
            <div className="relative my-8 flex items-center justify-center py-4">
              {/* Soft podium pedestal */}
              <div
                aria-hidden="true"
                className="absolute bottom-0 h-10 w-56 rounded-[100%] bg-[#081911]/70 blur-xl"
              />

              <div className="ambient-float relative w-64">
                {/* Back metallic membership card peeking out */}
                <div
                  aria-hidden="true"
                  className="absolute -top-7 right-3 left-6 h-32 rotate-[8deg] rounded-2xl border border-[#b7e4c7]/25 bg-gradient-to-br from-[#345946] via-[#244434] to-[#173024] p-4 shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold tracking-widest text-[#d8f3dc]/80 uppercase">
                      AcessoGym Pass
                    </span>
                    <span className="h-5 w-7 rounded-md bg-gradient-to-br from-[#e2d4a8] to-[#b59f67] opacity-85" />
                  </div>
                  <div className="mt-5 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#74c69d]" />
                    <span className="font-mono text-[11px] font-semibold tracking-wider text-white/85">
                      FOR-A1029B
                    </span>
                  </div>
                </div>

                {/* Front matte dark forest leather/card sleeve */}
                <div className="relative z-10 mt-8 rounded-[24px] border border-[#b7e4c7]/18 bg-gradient-to-br from-[#163827] via-[#10291c] to-[#0a1d13] p-5 shadow-[0_24px_45px_-12px_rgba(0,0,0,0.65)]">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#c8e6c9]/15 text-[#c8e6c9]">
                      <QrCode className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#224e38] px-2.5 py-1 text-[11px] font-bold text-[#a8e0b7]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ativo • 16d
                    </span>
                  </div>

                  <div className="mt-5 flex items-end justify-between">
                    <div>
                      <p className="text-[11px] font-medium text-[#c8e6c9]/65">Validação Instantânea</p>
                      <p className="mt-0.5 text-sm font-extrabold tracking-tight text-white">
                        Luanda • Angola
                      </p>
                    </div>
                    <div
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#d6c28f]/40 bg-[#1a3e2c]"
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-[#d6c28f]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Crisp Off-White Compact CTA */}
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={irParaLogin}
                className="pressable pressable-lift inline-flex min-w-[210px] items-center justify-center gap-2 rounded-xl bg-[#f5f5f0] px-7 py-3 text-sm font-extrabold text-[#102f20] shadow-[0_12px_24px_-10px_rgba(0,0,0,0.4)] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b7e4c7]"
              >
                <span>Começar Agora</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              {demoAvailable && (
                <button
                  type="button"
                  onClick={onEntrarDemo}
                  className="pressable inline-flex min-w-[210px] items-center justify-center gap-2 rounded-xl border border-[#b7e4c7]/25 bg-white/[0.06] px-6 py-2.5 text-xs font-bold text-[#d8f3dc] hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-[#b7e4c7]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#95d5b2]" aria-hidden="true" />
                  <span>Explorar Modo Demo</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div key="login-step" className="step-enter-forward flex flex-1 flex-col justify-between pt-6">
            <div>
              <button
                type="button"
                onClick={voltarBoasVindas}
                className="pressable mb-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-[#d8f3dc] hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#b7e4c7]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Voltar
              </button>

              <h1 className="text-3xl font-extrabold tracking-tight text-white">Entrar na Conta</h1>
              <p className="mt-1.5 text-sm text-[#c8e6c9]/80">
                Aceda à portaria QR, alunos e caixa do seu ginásio.
              </p>

              {/* Elevated Alabaster/Card Login Sheet */}
              <section className="surface-card mt-6 rounded-[28px] p-6 text-[var(--text-primary)]">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="email" className="mb-1 block text-sm font-bold">
                      E-mail de acesso
                    </label>
                    <span id="email-hint" className="mb-1.5 block text-xs text-muted">
                      Formato: dono@ginasio.ao
                    </span>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      aria-describedby="email-hint"
                      data-error="email-error"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="field-input"
                      placeholder="dono@ginasio.ao"
                    />
                    <div id="email-error" className="field-error-msg">
                      <span role="img" aria-label="Erro">
                        ❌
                      </span>{" "}
                      Introduza um endereço de e-mail válido.
                    </div>
                  </div>

                  <div>
                    <label htmlFor="current-password" className="mb-1 block text-sm font-bold">
                      Palavra-passe
                    </label>
                    <div className="relative">
                      <input
                        id="current-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        enterKeyHint="done"
                        required
                        minLength={6}
                        data-error="password-error"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="field-input pr-11"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Ocultar palavra-passe" : "Mostrar palavra-passe"}
                        className="pressable absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-2 text-muted hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <div id="password-error" className="field-error-msg">
                      <span role="img" aria-label="Erro">
                        ❌
                      </span>{" "}
                      A palavra-passe precisa de pelo menos 6 caracteres.
                    </div>
                  </div>

                  {(formError || externalError) && (
                    <div
                      role="alert"
                      className="status-toast rounded-2xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
                    >
                      {formError || externalError}
                    </div>
                  )}

                  <div className="flex justify-center pt-1">
                    <button
                      type="submit"
                      disabled={submitting || !backendConfigured}
                      className="pressable pressable-lift inline-flex min-w-[180px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-7 py-2.5 text-sm font-extrabold text-white shadow-sm hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span>{submitting ? "A entrar..." : "Entrar"}</span>
                      {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                </form>

                {!backendConfigured && (
                  <p className="mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                    {demoAvailable ? (
                      <>
                        <strong>.env sem Neon Postgres:</strong> crie a base em <code>neon.com</code>,
                        adicione <code>DATABASE_URL</code> no <code>.env</code> e execute{" "}
                        <code>npm run db:setup</code> (ou teste agora no Modo Demo).
                      </>
                    ) : (
                      "Ligação ao servidor temporariamente indisponível. Atualize a página ou tente novamente em instantes."
                    )}
                  </p>
                )}
              </section>
            </div>

            {demoAvailable && (
              <div className="mt-5 rounded-3xl border border-[#b7e4c7]/18 bg-white/[0.06] p-4 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-[#d8f3dc]">
                  <ShieldCheck className="h-4 w-4 text-[#95d5b2]" aria-hidden="true" />
                  <span>Testar sem configurar servidor</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#c8e6c9]/75">
                  Abra o Modo Demo Local com alunos de exemplo (Ativo, Vence em 2d e Vencido) para testar QR,
                  pagamentos e análises.
                </p>
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={onEntrarDemo}
                    className="pressable inline-flex min-w-[180px] items-center justify-center rounded-xl bg-[#f5f5f0] px-6 py-2.5 text-xs font-extrabold text-[#102f20] hover:bg-white"
                  >
                    Abrir Modo Demo
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
