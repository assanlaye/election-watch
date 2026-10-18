import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-full flex items-center justify-center px-4 bg-gradient-to-b from-[#e8eef8] to-[#f3f5f9]">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-sm"
      >
        <div className="text-center mb-8">
          <p className="text-2xl font-extrabold tracking-tight">
            <span className="text-brand">Marble</span>{" "}
            <span className="text-utg">UTG</span>
          </p>
          <p className="mt-2 text-sm text-slate-500">Election Command Center</p>
          <h1 className="mt-4 text-xl font-bold text-navy">Sign in</h1>
        </div>

        <label className="block text-sm font-medium text-slate-700 mb-1">
          Username
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 mb-4 focus:outline-none focus:ring-2 focus:ring-navy/30"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />

        <label className="block text-sm font-medium text-slate-700 mb-1">
          Password
        </label>
        <div className="relative mb-4">
          <input
            type={showPassword ? "text" : "password"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-10 focus:outline-none focus:ring-2 focus:ring-navy/30"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {error ? (
          <p className="mb-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-navy text-white font-semibold py-2.5 hover:bg-navy/90 disabled:opacity-60"
        >
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
