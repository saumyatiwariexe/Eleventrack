import { useState } from "react";
import { ArrowRight, BookOpen, Check, Sparkles } from "lucide-react";
import { supabase } from "../data/supabase";
import { Brand } from "../components/UI";

export function Auth({
  recovery = false,
  onRecovered,
}: {
  recovery?: boolean;
  onRecovered: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      if (recovery) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onRecovered();
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes("invalid login") || msg.includes("email not confirmed")) {
            throw new Error(
              "Could not sign in. Check your email, password and email confirmation.",
            );
          }
          throw error;
        }
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: location.origin },
        });
        if (error) throw error;
        setMessage("Check your email to confirm your account, then sign in.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: location.origin,
          },
        );
        if (error) throw error;
        setMessage(
          "If this email has an account, a recovery link is on its way.",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="auth-layout">
      <section className="auth-story">
        <Brand />
        <div className="auth-story-content">
          <div className="leaf-illustration" aria-hidden="true">
            <Sparkles size={82} strokeWidth={1.25} />
          </div>
          <h1>
            A little progress.
            <br />
            Every single day.
          </h1>
          <p>
            Your syllabus, your focus, your next chapter.
            <br />A shared space for the journey to DU.
          </p>
          <div className="auth-points">
            <span>
              <Check size={17} /> Plan with purpose
            </span>
            <span>
              <Check size={17} /> See your progress
            </span>
            <span>
              <Check size={17} /> Grow together
            </span>
          </div>
        </div>
        <span className="auth-foot">Made for your next chapter.</span>
      </section>
      <main className="auth-main">
        <div className="auth-form">
          <BookOpen className="auth-icon" size={28} />
          <h2>
            {recovery
              ? "Choose a new password"
              : mode === "signup"
                ? "Make room for progress."
                : mode === "reset"
                  ? "Let’s get you back in."
                  : "Welcome to your study space."}
          </h2>
          <p>
            {recovery
              ? "Use a unique password for your account."
              : mode === "signup"
                ? "Your own login. A study journey you can share."
                : mode === "reset"
                  ? "We’ll email you a password recovery link."
                  : "Sign in to pick up where you left off."}
          </p>
          {!supabase && (
            <div className="setup-note" role="status">
              <strong>Supabase connection required</strong>
              <p>
                Set <code>VITE_SUPABASE_URL</code> and{" "}
                <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in your environment
                and apply the SQL migrations in <code>supabase/migrations</code>{" "}
                to enable accounts and saving.
              </p>
            </div>
          )}
          <form onSubmit={submit}>
            {!recovery && (
              <label className="field">
                <span>Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
            )}
            {(recovery || mode !== "reset") && (
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </label>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="success" role="status">
                {message}
              </p>
            )}
            <button
              className="button primary full"
              disabled={!supabase || pending}
            >
              {pending
                ? "Please wait…"
                : recovery
                  ? "Update password"
                  : mode === "signup"
                    ? "Create account"
                    : mode === "reset"
                      ? "Send recovery link"
                      : "Sign in"}
              <ArrowRight size={17} />
            </button>
          </form>
          {recovery ? (
            <div className="auth-links">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  onRecovered();
                }}
              >
                Back to study space
              </button>
            </div>
          ) : (
            <div className="auth-links">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signup" ? "signin" : "signup");
                  setError("");
                  setMessage("");
                }}
              >
                {mode === "signup"
                  ? "Already have an account? Sign in"
                  : "Create an account"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "reset" ? "signin" : "reset");
                  setError("");
                  setMessage("");
                }}
              >
                {mode === "reset" ? "Back to sign in" : "Forgot password?"}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
