import type { Metadata } from "next";
import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { AppData, Worker } from "@/lib/storage/schema";
import { copy, ErrorPage, ShareView, type Lang } from "./ShareView";

type PageProps = {
  params: Promise<{ token: string }>;
  searchParams?: Promise<{ month?: string; lang?: string }>;
};

/* ── data ── */

type Loaded = { ok: false; reason: "expired" | "notfound" } | { ok: true; app: AppData; worker: Worker };

const load = cache(async (token: string): Promise<Loaded> => {
  const { data: link } = await supabaseAdmin
    .from("worker_share_links")
    .select("owner_key, worker_id, revoked, expires_at")
    .eq("token", token)
    .maybeSingle();
  if (!link || link.revoked || (link.expires_at && new Date(link.expires_at).getTime() < Date.now())) {
    return { ok: false, reason: "expired" };
  }

  const { data: blob } = await supabaseAdmin.from("app_blobs").select("data").eq("key", link.owner_key).maybeSingle();
  if (!blob?.data) return { ok: false, reason: "notfound" };

  const app = blob.data as AppData;
  const worker = app.workers.find((w) => w.id === link.worker_id);
  if (!worker) return { ok: false, reason: "notfound" };
  return {
    ok: true,
    app: { ...app, deductions: app.deductions ?? [], monthLocks: app.monthLocks ?? [], personCountLog: app.personCountLog ?? [] },
    worker,
  };
});

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const sp = searchParams ? await searchParams : {};
  const lang: Lang = sp.lang === "en" ? "en" : "hi";
  const res = await load(token);
  const robots = { index: false, follow: false };
  if (!res.ok) return { title: copy[lang].slip, robots };
  const first = res.worker.name.split(" ")[0] ?? res.worker.name;
  return { title: `${first} · ${copy[lang].slip}`, robots };
}

/* ═══════════════════════════════════════
   PAGE
═══════════════════════════════════════ */

export default async function ShareWorkerPage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const sp = searchParams ? await searchParams : {};
  const lang: Lang = sp.lang === "en" ? "en" : "hi";

  const res = await load(token);
  if (!res.ok) return <ErrorPage lang={lang} reason={res.reason} />;
  const { app, worker } = res;
  return <ShareView app={app} worker={worker} token={token} lang={lang} month={sp.month} />;
}

