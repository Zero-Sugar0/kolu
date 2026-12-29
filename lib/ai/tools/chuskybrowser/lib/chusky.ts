import { AsyncLocalStorage } from "node:async_hooks";
import { recordBrowserMinute } from "@/lib/browser/usage";

// Shared runtime for the chuskybrowser tools.
//
// Ported from mcp/lib/tool-contracts.mjs (buildRequest + fetchSpec). Keep the two
// in step: a route or body change in the contract must be made here too.
//
// Auth: every request sends `Authorization: Bearer ${CHUSKYBROWSER_API_KEY}`. The key
// is read from the server environment only. It is never a tool input and is never
// returned to the model.
//
// userId: the chuskybrowser session owner. It is NOT a tool input. If the model could
// choose it, the agent could reach any user's tabs, cookies and cards with the key.
// Yed is multi-user, so the owner is bound per request from the signed-in session
// with runAsChuskyUser (see for-user.ts). CHUSKY_AGENT_USER_ID is not used.

const GATEWAY_URL = "https://chuskybrowser.up.railway.app/v1";

type Args = Record<string, any>;

type Spec = {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  body?: unknown;
  responseKind: "json" | "snapshot" | "image";
};

const boundUser = new AsyncLocalStorage<string>();

// Runs fn with every chuskybrowser call inside it owned by userId.
export function runAsChuskyUser<T>(userId: string, fn: () => T): T {
  return boundUser.run(userId.trim(), fn);
}

function resolveUserId(): string {
  const id = boundUser.getStore();
  if (!id) {
    throw new Error("No chuskybrowser user is bound to this request.");
  }
  return id;
}

function apiKey(): string {
  const key = (process.env.CHUSKYBROWSER_API_KEY || "").trim();
  if (!key) {
    throw new Error("CHUSKYBROWSER_API_KEY is not set");
  }
  return key;
}

function baseUrl(): string {
  return (process.env.CHUSKYBROWSER_BASE_URL || GATEWAY_URL).replace(/\/$/, "");
}

const enc = encodeURIComponent;

// URLSearchParams from the defined, non-empty entries only (same as the contract).
function qs(params: Record<string, unknown>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      p.set(k, String(v));
    }
  }
  return p.toString();
}

// Everything except the routing key, plus userId: the REST body for tab routes.
function bodyWithout(
  args: Args,
  userId: string,
  drop = "tabId"
): Record<string, unknown> {
  const { [drop]: _omit, ...rest } = args;
  return { ...rest, userId };
}

export function buildRequest(
  name: string,
  a: Args,
  userId: string,
  sessionKey: string
): Spec {
  switch (name) {
    case "chusky_create_tab":
      return {
        body: { sessionKey, url: a.url, userId },
        method: "POST",
        path: "/tabs",
        responseKind: "json",
      };
    case "chusky_snapshot":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/snapshot?${qs({ includeScreenshot: "true", offset: a.offset, userId })}`,
        responseKind: "snapshot",
      };
    case "chusky_click":
      return {
        body: bodyWithout(a, userId),
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/click`,
        responseKind: "json",
      };
    case "chusky_type":
      return {
        body: bodyWithout(a, userId),
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/type`,
        responseKind: "json",
      };
    case "chusky_navigate":
      return {
        body: bodyWithout(a, userId),
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/navigate`,
        responseKind: "json",
      };
    case "chusky_scroll":
      return {
        body: bodyWithout(a, userId),
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/scroll`,
        responseKind: "json",
      };
    case "chusky_screenshot":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/screenshot?${qs({ userId })}`,
        responseKind: "image",
      };
    case "chusky_close_tab":
      return {
        method: "DELETE",
        path: `/tabs/${enc(a.tabId)}?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_vault_list_logins":
      return {
        method: "GET",
        path: `/vault/logins?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_vault_fill_login":
      return {
        body: { loginId: a.loginId, submit: a.submit === true, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/vault/fill`,
        responseKind: "json",
      };
    case "chusky_vault_delete_login":
      return {
        method: "DELETE",
        path: `/vault/logins/${enc(a.loginId)}?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_evaluate":
      return {
        body: { expression: a.expression, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/evaluate`,
        responseKind: "json",
      };
    case "chusky_list_tabs":
      return {
        method: "GET",
        path: `/tabs?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_import_cookies":
      // The Eve tool takes parsed cookies (an agent cannot read a file on the user's disk).
      return {
        body: { cookies: a.cookies },
        method: "POST",
        path: `/sessions/${enc(userId)}/cookies`,
        responseKind: "json",
      };
    case "chusky_handoff_start":
      return {
        body: { idleMs: a.idleMs, reason: a.reason, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/handoff`,
        responseKind: "json",
      };
    case "chusky_handoff_release":
      return {
        body: { userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/handoff/release`,
        responseKind: "json",
      };
    case "chusky_pay_arm":
      return {
        body: {
          amount: a.amount,
          cardId: a.cardId,
          checkoutOrigin: a.checkoutOrigin,
          currency: a.currency,
          merchant: a.merchant,
          userId,
        },
        method: "POST",
        path: `/agentcard/tabs/${enc(a.tabId)}/payment`,
        responseKind: "json",
      };
    case "chusky_pay_status":
      return {
        method: "GET",
        path: `/agentcard/tabs/${enc(a.tabId)}/payment/${enc(a.attachmentId)}?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_pay_disarm":
      return {
        method: "DELETE",
        path: `/agentcard/tabs/${enc(a.tabId)}/payment/${enc(a.attachmentId)}?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_pay_confirm_order": {
      const body: Record<string, unknown> = {};
      if (a.orderId) {
        body.orderId = a.orderId;
      }
      if (a.confirmedWithoutOrderId) {
        body.confirmedWithoutOrderId = true;
      }
      return {
        body,
        method: "POST",
        path: `/agentcard/tabs/${enc(a.tabId)}/payment/${enc(a.attachmentId)}/order?${qs({ userId })}`,
        responseKind: "json",
      };
    }
    case "chusky_card_enrol":
      return {
        body: { addAnother: a.addAnother === true, userId },
        method: "POST",
        path: "/agentcard/vault/enrol",
        responseKind: "json",
      };
    case "chusky_card_placeholder":
      return {
        method: "GET",
        path: `/agentcard/cards/placeholder?${qs({ cardId: a.cardId, userId })}`,
        responseKind: "json",
      };
    case "chusky_cards":
      return {
        method: "GET",
        path: `/agentcard/vault/cards?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_buy": {
      const body: Record<string, unknown> = { userId };
      for (const key of [
        "ask",
        "threadId",
        "confirm",
        "new_order",
        "product_id",
        "store_id",
      ]) {
        if (a[key] !== undefined) {
          body[key] = a[key];
        }
      }
      return {
        body,
        method: "POST",
        path: "/agentcard/commerce/buy",
        responseKind: "json",
      };
    }
    case "chusky_merchants":
      return {
        method: "GET",
        path: `/agentcard/merchants?${qs({ cursor: a.cursor, kind: a.kind, limit: a.limit, q: a.q, userId })}`,
        responseKind: "json",
      };
    case "chusky_presets":
      return {
        method: "GET",
        path: `/agentcard/presets?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_preset_set":
      return {
        body: { rules: a.rules, userId },
        method: "PUT",
        path: `/agentcard/presets/${enc(a.label)}`,
        responseKind: "json",
      };
    case "chusky_preset_attach":
      return {
        body: { cardId: a.cardId, userId },
        method: "POST",
        path: `/agentcard/presets/${enc(a.label)}/attach`,
        responseKind: "json",
      };
    case "chusky_viewer_link":
      return {
        body: {
          control: a.control,
          tabId: a.tabId,
          ttlSeconds: a.ttlSeconds,
          userId,
        },
        method: "POST",
        path: "/live-viewer/links",
        responseKind: "json",
      };
    case "chusky_extract":
      return {
        body: { kinds: a.kinds, schema: a.schema, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/extract`,
        responseKind: "json",
      };
    case "chusky_select":
      return {
        body: { option: a.option, ref: a.ref, selector: a.selector, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/select`,
        responseKind: "json",
      };
    case "chusky_upload":
      return {
        body: {
          path: a.path,
          ref: a.ref,
          selector: a.selector,
          timeout: a.timeout,
          userId,
        },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/upload`,
        responseKind: "json",
      };
    case "chusky_wait":
      return {
        body: { selector: a.selector, timeout: a.timeout, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/wait`,
        responseKind: "json",
      };
    case "chusky_viewport":
      return {
        body: { height: a.height, userId, width: a.width },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/viewport`,
        responseKind: "json",
      };
    case "chusky_checkpoint":
      return {
        body: { idleMs: a.idleMs, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/checkpoint`,
        responseKind: "json",
      };
    case "chusky_dismiss_overlays":
      return {
        body: { maxClicks: a.maxClicks, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/overlays/dismiss`,
        responseKind: "json",
      };
    case "chusky_page_state":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/state?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_list_downloads":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/downloads?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_list_traces":
      return {
        method: "GET",
        path: `/sessions/${enc(userId)}/traces`,
        responseKind: "json",
      };
    case "chusky_session_status":
      return {
        method: "GET",
        path: `/sessions/${enc(userId)}/status`,
        responseKind: "json",
      };
    case "chusky_proxy_set": {
      const geo: Record<string, unknown> = {};
      for (const key of [
        "country",
        "state",
        "city",
        "zip",
        "sessionDurationMinutes",
      ]) {
        if (a[key] !== undefined && a[key] !== "") {
          geo[key] = a[key];
        }
      }
      return {
        body: geo,
        method: "POST",
        path: `/sessions/${enc(userId)}/proxy`,
        responseKind: "json",
      };
    }
    case "chusky_proxy_usage":
      return {
        method: "GET",
        path: `/sessions/${enc(userId)}/proxy-usage`,
        responseKind: "json",
      };
    case "chusky_trace_replay_link":
      return {
        body: a.ttlMinutes ? { ttlMs: a.ttlMinutes * 60 * 1000 } : {},
        method: "POST",
        path: `/sessions/${enc(userId)}/traces/${enc(a.filename)}/replay`,
        responseKind: "json",
      };
    case "chusky_activate":
      return {
        body: { userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/activate`,
        responseKind: "json",
      };
    case "chusky_ax":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/ax?${qs({ userId })}`,
        responseKind: "json",
      };
    case "chusky_actionables":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/actionables?${qs({ limit: a.limit, userId })}`,
        responseKind: "json",
      };
    case "chusky_table_rows":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/tables/${enc(a.tableId)}/rows?${qs({ limit: a.limit, offset: a.offset, userId })}`,
        responseKind: "json",
      };
    case "chusky_mouse_wheel":
      return {
        body: bodyWithout(a, userId),
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/mouse-wheel`,
        responseKind: "json",
      };
    case "chusky_drag":
      return {
        body: bodyWithout(a, userId),
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/drag`,
        responseKind: "json",
      };
    case "chusky_init_script": {
      const body: Record<string, unknown> = { script: a.script, userId };
      if (a.world !== undefined) {
        body.world = a.world;
      }
      return {
        body,
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/init-script`,
        responseKind: "json",
      };
    }
    case "chusky_export_storage_state":
      return {
        method: "GET",
        path: `/sessions/${enc(userId)}/storage_state`,
        responseKind: "json",
      };
    case "chusky_import_local_storage":
      return {
        body: { origins: a.origins },
        method: "POST",
        path: `/sessions/${enc(userId)}/local-storage`,
        responseKind: "json",
      };
    case "chusky_back":
      return {
        body: { userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/back`,
        responseKind: "json",
      };
    case "chusky_forward":
      return {
        body: { userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/forward`,
        responseKind: "json",
      };
    case "chusky_refresh":
      return {
        body: { userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/refresh`,
        responseKind: "json",
      };
    case "chusky_press":
      return {
        body: { key: a.key, userId },
        method: "POST",
        path: `/tabs/${enc(a.tabId)}/press`,
        responseKind: "json",
      };
    case "chusky_links":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/links?${qs({ limit: a.limit, offset: a.offset, userId })}`,
        responseKind: "json",
      };
    case "chusky_images":
      return {
        method: "GET",
        path: `/tabs/${enc(a.tabId)}/images?${qs({
          includeData: a.includeData === true ? "true" : undefined,
          limit: a.limit,
          maxBytes: a.maxBytes,
          userId,
        })}`,
        responseKind: "json",
      };
    default:
      throw new Error(`Unknown chuskybrowser tool: ${name}`);
  }
}

// Single entry point for every tool's execute().
export async function callChusky(name: string, input: Args): Promise<unknown> {
  const userId = resolveUserId();
  const sessionKey = (process.env.CHUSKY_SESSION_KEY || "default").trim();
  const spec = buildRequest(name, input, userId, sessionKey);

  const res = await fetch(`${baseUrl()}${spec.path}`, {
    body: spec.body === undefined ? undefined : JSON.stringify(spec.body),
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    method: spec.method,
  });

  if (!res.ok) {
    throw new Error(`chuskybrowser ${res.status}: ${await res.text()}`);
  }

  if (spec.responseKind === "image") {
    const mimeType = res.headers.get("content-type") || "";
    if (!mimeType.startsWith("image/")) {
      throw new Error(`Screenshot failed: ${await res.text()}`);
    }
    const data = Buffer.from(await res.arrayBuffer()).toString("base64");
    await recordBrowserMinute(userId);
    return { data, mimeType };
  }
  const body = await res.json();
  await recordBrowserMinute(userId);
  return body;
}
