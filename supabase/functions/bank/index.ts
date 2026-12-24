// Bank sync through Enable Banking (PSD2), for the household budget app.
// Secrets (Supabase > Edge Functions > Secrets): EB_APP_ID, EB_PRIVATE_KEY (the .pem).
// Actions (POST JSON { action, ... }), called by a signed-in member of the household:
//   aspsps  { }                         -> list of French banks
//   start   { household_id, aspsp }     -> { url } to send the browser to the bank
//   finish  { code, state }             -> stores the consent and the accounts
//   sync    { household_id }            -> fetches new booked transactions
//   unlink  { link_id }                 -> ends a consent
// and by the nightly job with the x-cron-token header: sync_all (and health, a check of the key).
import { createClient } from "npm:@supabase/supabase-js@2";

const EB_API = "https://api.enablebanking.com";
const REDIRECT_URL = "https://mkh676.github.io/budget/";
const COUNTRY = "FR";
const MAX_CONSENT_SECONDS = 180 * 86400;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

// ---------- Enable Banking JWT (RS256, signed with the application's private key) ----------
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const derLen = (n: number) =>
  n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : n < 0x10000 ? [0x82, n >> 8, n & 0xff] : [0x83, n >> 16, (n >> 8) & 0xff, n & 0xff];
// Turns a PKCS#1 "RSA PRIVATE KEY" into PKCS#8, which WebCrypto imports.
const pkcs1ToPkcs8 = (pkcs1: Uint8Array) => {
  const algo = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const octet = [0x04, ...derLen(pkcs1.length)];
  const inner = [0x02, 0x01, 0x00, ...algo, ...octet];
  const total = inner.length + pkcs1.length;
  const out = new Uint8Array([0x30, ...derLen(total), ...inner, ...pkcs1]);
  return out;
};
let keyPromise: Promise<CryptoKey> | null = null;
const signingKey = () => {
  if (!keyPromise) {
    const pem = (Deno.env.get("EB_PRIVATE_KEY") || "").replace(/\\n/g, "\n");
    const isPkcs1 = /BEGIN RSA PRIVATE KEY/.test(pem);
    const body = pem.replace(/-----(BEGIN|END)[^-]*-----/g, "").replace(/[^A-Za-z0-9+/=]/g, "");
    let der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    if (isPkcs1) der = pkcs1ToPkcs8(der);
    keyPromise = crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  }
  return keyPromise;
};
const ebToken = async () => {
  const enc = new TextEncoder();
  const iat = Math.floor(Date.now() / 1000);
  const header = b64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "RS256", kid: Deno.env.get("EB_APP_ID") })));
  const payload = b64url(enc.encode(JSON.stringify({ iss: "enablebanking.com", aud: "api.enablebanking.com", iat, exp: iat + 3600 })));
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", await signingKey(), enc.encode(header + "." + payload)));
  return header + "." + payload + "." + b64url(sig);
};
class EbError extends Error { constructor(public status: number, message: string) { super(message); } }
const eb = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(EB_API + path, {
    method,
    headers: { Authorization: "Bearer " + (await ebToken()), "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new EbError(res.status, `Enable Banking ${res.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : {};
};

// ---------- Helpers ----------
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const sha = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);

const userFrom = async (req: Request) => {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data?.user || null;
};
const isMember = async (userId: string, householdId: string) => {
  const { data } = await admin.from("household_members").select("household_id").eq("user_id", userId).eq("household_id", householdId).maybeSingle();
  return !!data;
};

const aspspList = async () => {
  const r = await eb("GET", `/aspsps?country=${COUNTRY}&psu_type=personal`);
  return (r.aspsps || []).map((a: any) => ({ name: a.name, country: a.country, logo: a.logo, maxConsent: a.maximum_consent_validity }));
};

// One bank transaction -> the app's shape (positive = spent).
const toRow = async (t: any) => {
  if (t.status && t.status !== "BOOK") return null;
  const date = t.booking_date || t.value_date || t.transaction_date;
  const raw = Math.abs(parseFloat(t.transaction_amount?.amount ?? "NaN"));
  if (!date || !isFinite(raw)) return null;
  const amount = t.credit_debit_indicator === "CRDT" ? -raw : raw;
  const info = (Array.isArray(t.remittance_information) ? t.remittance_information : [t.remittance_information])
    .filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  const party = (t.credit_debit_indicator === "CRDT" ? t.debtor?.name : t.creditor?.name) || "";
  const label = info && party && !info.toLowerCase().includes(party.toLowerCase()) ? `${party} · ${info}` : info || party || "Opération bancaire";
  const ref = t.entry_reference || t.transaction_id || "";
  const tx_key = ref ? "ref:" + ref : "h:" + (await sha(`${date}|${amount.toFixed(2)}|${label}`));
  // The other side of the transaction (who sent or received the money), when the bank gives it.
  const otherParty = t.credit_debit_indicator === "CRDT" ? t.debtor : t.creditor;
  const otherAccount = t.credit_debit_indicator === "CRDT" ? t.debtor_account : t.creditor_account;
  const iban = String(otherAccount?.iban || otherAccount?.other?.identification || "").replace(/\s+/g, "").toUpperCase();
  return {
    tx_key, booking_date: date, amount: Math.round(amount * 100) / 100, label,
    bank_cat: t.bank_transaction_code?.description || null,
    counterparty_name: (otherParty?.name || "").trim() || null,
    counterparty_iban: iban || null,
  };
};

const syncAccount = async (acc: any) => {
  const start = acc.start_date as string;
  // Accounts synced before the counterparty columns existed fetch their whole history once more.
  let from = acc.synced_until && acc.details_backfilled ? addDays(acc.synced_until, -7) : start;
  if (from < start) from = start;
  const fetchAll = async (dateFrom: string) => {
    const out: any[] = [];
    let cont: string | undefined;
    for (let page = 0; page < 50; page++) {
      const q = new URLSearchParams({ date_from: dateFrom, transaction_status: "BOOK" });
      if (cont) q.set("continuation_key", cont);
      const r = await eb("GET", `/accounts/${encodeURIComponent(acc.uid)}/transactions?${q}`);
      out.push(...(r.transactions || []));
      cont = r.continuation_key;
      if (!cont) break;
    }
    return out;
  };
  let txs: any[];
  let note = "";
  try {
    txs = await fetchAll(from);
  } catch (e) {
    // Many banks give only the last 90 days once the first connection is past.
    const recent = addDays(today(), -89);
    if (e instanceof EbError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 403 && from < recent) {
      txs = await fetchAll(recent);
      note = `history before ${recent} not available from the bank`;
    } else throw e;
  }
  const rows = [];
  for (const t of txs) {
    const r = await toRow(t);
    if (r && r.booking_date >= start) rows.push({ ...r, account_id: acc.id, household_id: acc.household_id });
  }
  let added = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await admin.from("bank_transactions")
      .upsert(rows.slice(i, i + 200), { onConflict: "account_id,tx_key", ignoreDuplicates: true }).select("id");
    if (error) throw new Error("save: " + error.message);
    added += (data || []).length;
  }
  // Lines saved earlier get the counterparty once the bank sends it. The payload holds the
  // same bank data as before, so only the two counterparty columns really change.
  // (one row per key: an update may not touch the same row twice in one statement)
  const withParty = [...new Map(rows.filter((r) => r.counterparty_name || r.counterparty_iban).map((r) => [r.tx_key, r])).values()];
  for (let i = 0; i < withParty.length; i += 200) {
    const { error } = await admin.from("bank_transactions")
      .upsert(withParty.slice(i, i + 200), { onConflict: "account_id,tx_key" });
    if (error) throw new Error("save counterparty: " + error.message);
  }
  // The account's balance as the bank gives it (booked balance first, as the lines above are booked
  // ones). A bank that refuses it doesn't stop the sync.
  const upd: Record<string, unknown> = { synced_until: today(), details_backfilled: true };
  try {
    const r = await eb("GET", `/accounts/${encodeURIComponent(acc.uid)}/balances`);
    const list: any[] = r.balances || [];
    const order = ["CLBD", "ITBD", "XPCD", "CLAV", "ITAV", "OTHR"];
    const rank = (x: any) => { const i = order.indexOf(x.balance_type); return i < 0 ? 99 : i; };
    const pick = [...list].sort((x, y) => rank(x) - rank(y))[0];
    const amt = parseFloat(pick?.balance_amount?.amount ?? "NaN");
    if (isFinite(amt)) {
      upd.balance = Math.round(amt * 100) / 100;
      upd.balance_type = pick.balance_type || null;
      upd.balance_date = pick.reference_date || pick.last_change_date_time?.slice(0, 10) || today();
      upd.balance_at = new Date().toISOString();
    }
  } catch (e) {
    note = (note ? note + "; " : "") + "balance: " + String((e as Error).message || e).slice(0, 120);
  }
  await admin.from("bank_accounts").update(upd).eq("id", acc.id);
  return { fetched: rows.length, added, note };
};

// Stores the accounts of a consent. Some banks (LCL) send no account list with the
// new session, so it is read again from GET /sessions/{id} when empty.
const registerAccounts = async (link: any, sessionId: string, list: any[] | undefined) => {
  let items: any[] = Array.isArray(list) ? list : [];
  const saved: string[] = [];
  const errors: string[] = [];
  if (!items.length && sessionId) {
    try {
      const s = await eb("GET", `/sessions/${encodeURIComponent(sessionId)}`);
      items = (s?.accounts_data?.length ? s.accounts_data : s?.accounts) || [];
      if (!items.length) errors.push(`no accounts in session (status ${s?.status || "?"})`);
    } catch (e) {
      errors.push(String((e as Error).message || e));
    }
  }
  for (const a of items) {
    try {
      const uid = typeof a === "string" ? a : a.uid;
      if (!uid) { errors.push("account without uid"); continue; }
      let acc: any = typeof a === "string" ? { uid } : { ...a };
      if (!acc.account_id && !acc.name) acc = { ...acc, ...(await eb("GET", `/accounts/${encodeURIComponent(uid)}/details`).catch(() => ({}))), uid };
      const iban = acc.account_id?.iban || acc.iban || "";
      const key = iban || uid;
      const row = {
        household_id: link.household_id, account_key: key, uid, link_id: link.id,
        name: acc.name || acc.product || acc.details || link.aspsp_name,
        iban_tail: iban ? iban.slice(-4) : null, currency: acc.currency || null,
      };
      const { data: existing } = await admin.from("bank_accounts").select("id").eq("household_id", link.household_id).eq("account_key", key).maybeSingle();
      const { error } = existing
        ? await admin.from("bank_accounts").update(row).eq("id", existing.id)
        : await admin.from("bank_accounts").insert(row);
      if (error) errors.push(error.message); else saved.push(row.name);
    } catch (e) {
      errors.push(String((e as Error).message || e));
    }
  }
  return { saved, errors, found: items.length };
};

const syncHousehold = async (householdId: string) => {
  const { data: links } = await admin.from("bank_links").select("*").eq("household_id", householdId).eq("status", "active");
  const results: any[] = [];
  for (const link of links || []) {
    if (link.valid_until && Date.parse(link.valid_until) < Date.now()) {
      await admin.from("bank_links").update({ status: "expired" }).eq("id", link.id);
      continue;
    }
    let error: string | null = null;
    const { count } = await admin.from("bank_accounts").select("id", { count: "exact", head: true }).eq("link_id", link.id);
    if (!count && link.session_id) {
      const r = await registerAccounts(link, link.session_id, []);
      results.push({ bank: link.aspsp_name, accounts_found: r.found, saved: r.saved.length, errors: r.errors });
      if (!r.saved.length) error = r.errors.join("; ") || "no accounts shared by the bank";
    }
    const { data: accounts } = await admin.from("bank_accounts").select("*").eq("link_id", link.id).neq("target", "none");
    for (const acc of accounts || []) {
      try {
        results.push({ account: acc.name, ...(await syncAccount(acc)) });
      } catch (e) {
        error = String((e as Error).message || e);
        results.push({ account: acc.name, error });
        if (e instanceof EbError && (e.status === 401 || e.status === 403)) {
          await admin.from("bank_links").update({ status: "expired", last_error: error }).eq("id", link.id);
          break;
        }
      }
    }
    await admin.from("bank_links").update({ last_sync_at: new Date().toISOString(), last_error: error }).eq("id", link.id);
  }
  return results;
};

// ---------- Handler ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === "sync_all" || action === "health" || action === "diag") {
      const token = req.headers.get("x-cron-token") || "";
      const { data: cfg } = await admin.from("bank_cron").select("token").maybeSingle();
      if (!cfg?.token || token !== cfg.token) return json({ error: "forbidden" }, 403);
      if (action === "health") {
        // Checks the key and the application ID, and which of our banks Enable Banking lists.
        const r = await eb("GET", `/aspsps?country=${COUNTRY}`);
        const all = r.aspsps || [];
        const ours = all.filter((b: any) => /bourso|lcl|cr[eé]dit lyonnais/i.test(b.name))
          .map((b: any) => Object.fromEntries(Object.entries(b).filter(([k]) => k !== "logo")));
        return json({ ok: true, banks: all.length, ours });
      }
      if (action === "diag") {
        // Application state and the shape of one consent (no personal data), to debug a bank that shares no accounts.
        const app = await eb("GET", "/application").catch((e) => ({ error: String(e.message) }));
        const { data: link } = await admin.from("bank_links").select("session_id, aspsp_name").eq("id", body.link_id).maybeSingle();
        const ses = link?.session_id ? await eb("GET", `/sessions/${encodeURIComponent(link.session_id)}`).catch((e) => ({ error: String(e.message) })) : null;
        const pick = (o: any) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : v && typeof v === "object" ? Object.keys(v) : v]));
        return json({ app: { active: app.active, environment: app.environment, restricted: app.restricted, keys: Object.keys(app || {}), error: app.error }, session: pick(ses), access: ses?.access });
      }
      const { data: hh } = await admin.from("bank_links").select("household_id").eq("status", "active");
      const ids = [...new Set((hh || []).map((r: any) => r.household_id))];
      const out: Record<string, unknown> = {};
      for (const id of ids) out[id as string] = await syncHousehold(id as string);
      return json({ ok: true, households: ids.length, out });
    }

    const user = await userFrom(req);
    if (!user) return json({ error: "not signed in" }, 401);

    if (action === "aspsps") return json({ aspsps: await aspspList() });

    if (action === "start") {
      const { household_id, aspsp } = body;
      if (!household_id || !aspsp || !(await isMember(user.id, household_id))) return json({ error: "forbidden" }, 403);
      const banks = await aspspList();
      const bank = banks.find((b: any) => b.name === aspsp);
      if (!bank) return json({ error: "unknown bank" }, 400);
      const seconds = Math.min(Number(bank.maxConsent) || MAX_CONSENT_SECONDS, MAX_CONSENT_SECONDS) - 3600;
      const validUntil = new Date(Date.now() + seconds * 1000).toISOString();
      const state = crypto.randomUUID();
      const { error } = await admin.from("bank_links").insert({ household_id, user_id: user.id, aspsp_name: bank.name, aspsp_country: bank.country, state });
      if (error) return json({ error: error.message }, 500);
      try {
        const r = await eb("POST", "/auth", {
          access: { valid_until: validUntil },
          aspsp: { name: bank.name, country: bank.country },
          state,
          redirect_url: REDIRECT_URL,
          psu_type: "personal",
        });
        return json({ url: r.url });
      } catch (e) {
        await admin.from("bank_links").update({ status: "error", state: null, last_error: String((e as Error).message) }).eq("state", state);
        throw e;
      }
    }

    if (action === "finish") {
      const { code, state } = body;
      const { data: link } = await admin.from("bank_links").select("*").eq("state", state).eq("user_id", user.id).maybeSingle();
      if (!link || link.status !== "pending") return json({ error: "unknown or used link" }, 400);
      let s: any;
      try {
        s = await eb("POST", "/sessions", { code });
      } catch (e) {
        await admin.from("bank_links").update({ status: "error", last_error: String((e as Error).message) }).eq("id", link.id);
        throw e;
      }
      await admin.from("bank_links").update({ status: "active", session_id: s.session_id, valid_until: s.access?.valid_until || null, state: null }).eq("id", link.id);
      const { saved, errors } = await registerAccounts(link, s.session_id, s.accounts);
      if (errors.length || !saved.length) {
        await admin.from("bank_links").update({ last_error: errors.join("; ") || "no accounts shared by the bank" }).eq("id", link.id);
      }
      return json({ ok: true, bank: link.aspsp_name, accounts: saved });
    }

    if (action === "sync") {
      const { household_id } = body;
      if (!household_id || !(await isMember(user.id, household_id))) return json({ error: "forbidden" }, 403);
      return json({ ok: true, results: await syncHousehold(household_id) });
    }

    if (action === "unlink") {
      const { data: link } = await admin.from("bank_links").select("*").eq("id", body.link_id).maybeSingle();
      if (!link || !(await isMember(user.id, link.household_id))) return json({ error: "forbidden" }, 403);
      if (link.session_id) await eb("DELETE", `/sessions/${encodeURIComponent(link.session_id)}`).catch(() => {});
      await admin.from("bank_links").update({ status: "revoked" }).eq("id", link.id);
      return json({ ok: true });
    }

    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
