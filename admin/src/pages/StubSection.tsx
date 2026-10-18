import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Props = {
  title: string;
  description: string;
  endpoint: string;
};

export function StubSection({ title, description, endpoint }: Props) {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [detail, setDetail] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    api<unknown>(endpoint)
      .then((data) => {
        if (cancelled) return;
        setStatus("ok");
        setDetail(JSON.stringify(data, null, 2));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setDetail(err instanceof Error ? err.message : "Request failed");
      });
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy">{title}</h1>
      <p className="mt-2 text-slate-600 max-w-2xl">{description}</p>
      <p className="mt-4 inline-flex rounded-full bg-amber-50 text-amber-800 text-xs font-semibold px-3 py-1 border border-amber-100">
        API stub — Phase 2
      </p>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          GET {endpoint}
        </p>
        {status === "loading" ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : null}
        {status === "error" ? (
          <p className="mt-3 text-sm text-red-600">{detail}</p>
        ) : null}
        {status === "ok" ? (
          <pre className="mt-3 text-xs overflow-auto max-h-96 text-slate-700 whitespace-pre-wrap">
            {detail}
          </pre>
        ) : null}
      </div>
    </div>
  );
}
