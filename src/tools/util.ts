/** Shared helpers for tool handlers: results, errors, confirmations. */
import {
  acceptedContent,
  type CallToolResult,
  type InputRequiredResult,
  inputRequired,
  inputResponse,
  type McpServer,
  type ServerContext,
} from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { AppToolMeta } from "../app/meta.js";
import { ChartInputError } from "../charts/service.js";
import type { Config } from "../config.js";
import { DatawrapperApiError, type DatawrapperClient } from "../dw/client.js";

export interface ToolEnv {
  server: McpServer;
  config: Config;
  /** Returns the client for the current caller, or throws a helpful auth error. */
  client: () => DatawrapperClient;
  /** `_meta` that links chart tools to the chart viewer (its URI carries a hash of the viewer HTML). */
  appMeta: AppToolMeta;
}

/** The caller's `cacheScope`, or undefined when no token is available (then no tool reaches the API). */
export function scopeOf(env: Pick<ToolEnv, "client">): string | undefined {
  try {
    return env.client().cacheScope;
  } catch {
    return undefined;
  }
}

export type ToolResult = CallToolResult;

export function text(t: string, extra: Partial<CallToolResult> = {}): CallToolResult {
  return { content: [{ type: "text", text: t }], ...extra };
}

export function toolError(e: unknown): CallToolResult {
  if (e instanceof ChartInputError) {
    const details = e.details.length ? `\n${e.details.map((d) => `- ${d}`).join("\n")}` : "";
    return text(`${e.message}${details}`, { isError: true });
  }
  if (e instanceof DatawrapperApiError) return text(e.message, { isError: true });
  if ((e as Error)?.name === "AbortError") return text("The request was cancelled.", { isError: true });
  return text(`Error: ${(e as Error)?.message ?? String(e)}`, { isError: true });
}

/**
 * Some clients (e.g. Claude Code) hand the model only `structuredContent` when a result has it,
 * dropping the text blocks — and with them warnings, diffs, metadata, data and next steps.
 * Mirror the text into `structuredContent.message` so nothing is lost either way.
 */
export function withMessage<R extends CallToolResult | InputRequiredResult>(r: R): R {
  const res = r as CallToolResult;
  const sc = res.structuredContent as Record<string, unknown> | undefined;
  if (!sc || "message" in sc || !Array.isArray(res.content)) return r;
  const message = res.content
    .flatMap((c) => (c.type === "text" ? [c.text] : []))
    .join("\n")
    .trim();
  return message ? ({ ...res, structuredContent: { ...sc, message } } as R) : r;
}

const SIGN_IN_TTL_MS = 6 * 60 * 1000; // the links are valid for 5 minutes
const SIGN_INS_PER_USER = 20;
/** Per user (`cacheScope`): secrets of the one-time sign-in links issued lately → expiry time. */
const signInSecrets = new Map<string, Map<string, number>>();

/**
 * Remember the secret parts of a one-time sign-in link (open_in_editor) for as long as it works.
 * Short strings are skipped: they could match ordinary text.
 */
export function rememberSignInSecrets(scope: string, secrets: (string | undefined)[], now = Date.now()) {
  for (const [s, mine] of signInSecrets) {
    for (const [secret, expires] of mine) if (expires <= now) mine.delete(secret);
    if (!mine.size) signInSecrets.delete(s);
  }
  // A flood of users cannot grow the map without bound: the oldest users go first.
  while (signInSecrets.size >= 5000) signInSecrets.delete(signInSecrets.keys().next().value!);
  const mine = signInSecrets.get(scope) ?? new Map<string, number>();
  for (const secret of secrets) if (secret && secret.length >= 16) mine.set(secret, now + SIGN_IN_TTL_MS);
  while (mine.size > SIGN_INS_PER_USER) mine.delete(mine.keys().next().value!);
  if (mine.size) signInSecrets.set(scope, mine);
}

/** Does a tool call carry a sign-in link that was issued to this user and may still work? */
export function carriesSignInSecret(scope: string, args: unknown, now = Date.now()): boolean {
  const mine = signInSecrets.get(scope);
  if (!mine) return false;
  let haystack: string | undefined;
  for (const [secret, expires] of mine) {
    if (expires <= now) continue;
    haystack ??= JSON.stringify(args) ?? "";
    // Also when the link was percent-encoded into another URL.
    if (haystack.includes(secret) || haystack.includes(encodeURIComponent(secret))) return true;
  }
  return false;
}

export const SIGN_IN_LINK_REFUSED =
  "Nothing done: this call contains a one-time sign-in link from open_in_editor. The link signs into the user's Datawrapper account and is for the user alone, so it is not written into charts, comments or URLs. Use the plain editor URL (https://app.datawrapper.de/…) instead.";

/** Wrap a handler so every failure becomes a model-readable isError result. */
export function safe<A, R extends CallToolResult | InputRequiredResult>(
  fn: (args: A, ctx: ServerContext) => Promise<R>,
) {
  return async (args: A, ctx: ServerContext): Promise<R | CallToolResult> => {
    try {
      return withMessage(await fn(args, ctx));
    } catch (e) {
      return toolError(e);
    }
  };
}

/** Does the connected client support form elicitation (either protocol era)? */
export function supportsElicitation(server: McpServer, ctx: ServerContext): boolean {
  const envelope = ctx.mcpReq.envelope as Record<string, unknown> | undefined;
  const modern = envelope?.["io.modelcontextprotocol/clientCapabilities"] as
    | { elicitation?: unknown }
    | undefined;
  if (modern) return !!modern.elicitation;
  const legacy = server.server.getClientCapabilities();
  return !!legacy?.elicitation;
}

const confirmSchema = z.object({
  confirm: z.boolean().meta({ title: "Confirm" }).describe("Tick to proceed."),
});

export type ConfirmOutcome =
  | { status: "confirmed" }
  | { status: "declined" }
  | { status: "ask"; result: InputRequiredResult };

/**
 * Ask the human to confirm a consequential action.
 * - `user_confirmed: true` (the user explicitly agreed in the conversation) is the confirmation,
 *   unless the server requires a dialog (DW_REQUIRE_ELICITATION).
 * - Otherwise clients with elicitation get a confirmation dialog (MRTR `input_required`).
 * - Other clients get a `needs_arg` answer telling the model to ask the user and pass the flag.
 *
 * The flag wins over the dialog because some clients advertise elicitation but cannot show it in
 * every session and answer `decline` on their own (the Claude desktop app does this); a declined
 * dialog is indistinguishable from a human "no", so a dialog-first order blocked those users even
 * after they had agreed in the chat.
 */
export function confirmAction(
  server: McpServer,
  ctx: ServerContext,
  message: string,
  userConfirmedArg: boolean | undefined,
  requireElicitation = false,
): ConfirmOutcome | { status: "needs_arg" } | { status: "unsupported" } {
  if (userConfirmedArg === true && !requireElicitation) return { status: "confirmed" };
  if (supportsElicitation(server, ctx)) {
    const view = inputResponse(ctx.mcpReq.inputResponses, "confirm");
    if (view.kind === "elicit" && view.action !== "accept") return { status: "declined" };
    const answer = acceptedContent(ctx.mcpReq.inputResponses, "confirm", confirmSchema);
    if (answer?.confirm === true) return { status: "confirmed" };
    if (answer && answer.confirm === false) return { status: "declined" };
    return {
      status: "ask",
      result: inputRequired({
        inputRequests: { confirm: inputRequired.elicit({ message, requestedSchema: confirmSchema }) },
      }),
    };
  }
  if (requireElicitation) return { status: "unsupported" };
  return { status: "needs_arg" };
}

/**
 * Error text for a declined confirmation dialog. Clients that cannot show the dialog also answer
 * "decline", so the text names the `user_confirmed` way out (not offered when a dialog is required).
 */
/** Datawrapper chart ids: 5 letters/digits. */
export const CHART_ID_RE = /^[A-Za-z0-9]{5}$/;
export const chartId = z.string().regex(CHART_ID_RE, "Chart ids are 5 characters, e.g. 'aBc12'.");

export const userConfirmed = z
  .boolean()
  .optional()
  .describe(
    "true means the user explicitly approved this exact action in the conversation; it then counts as the confirmation and no client dialog is shown. Without it, clients with elicitation show a confirmation dialog.",
  );

/** Charts are looked up one by one to see where they are now; above this number the user is asked anyway. */
const TEAM_CHECK_MAX = 25;

/** A team or workspace named as the destination of a move or copy ("your personal charts" is none). */
export function teamTarget(teamId: string | null | undefined, workspace: string | undefined): string {
  return [typeof teamId === "string" ? `team "${teamId}"` : "", workspace ? `workspace "${workspace}"` : ""]
    .filter(Boolean)
    .join(" in ");
}

/**
 * Would the call bring charts into a team or workspace they are not in yet? Its members then see
 * (and can edit) them, so that is a confirmed step. Charts that already are there need none.
 */
export async function entersOtherTeam(
  c: DatawrapperClient,
  ids: string[],
  teamId: string | null | undefined,
  workspace: string | undefined,
  signal: AbortSignal,
): Promise<boolean> {
  if (typeof teamId !== "string" && !workspace) return false;
  if (ids.length > TEAM_CHECK_MAX) return true;
  for (let i = 0; i < ids.length; i += 5) {
    const charts = await Promise.all(ids.slice(i, i + 5).map((id) => c.getChart(id, signal)));
    if (
      charts.some(
        (ch) =>
          (typeof teamId === "string" && ch.organizationId !== teamId) ||
          (!!workspace && ch.workspace !== workspace),
      )
    )
      return true;
  }
  return false;
}

/** Copies of more charts than this in one call ask for confirmation (each copy costs a create). */
export const BULK_COPY_CONFIRM_ABOVE = 5;

/** The result to return when a confirmation did not (yet) succeed, or undefined when confirmed. */
export function notConfirmed(
  conf: ReturnType<typeof confirmAction>,
  cancelled: string,
  ask: string,
): CallToolResult | InputRequiredResult | undefined {
  if (conf.status === "ask") return conf.result;
  if (conf.status === "unsupported")
    return text(
      "This server requires a confirmation dialog for this action, but the client does not support elicitation. Do it in the Datawrapper app or use a client with confirmation support.",
      { isError: true },
    );
  if (conf.status === "declined") return text(cancelled, { isError: true });
  if (conf.status === "needs_arg") return text(ask, { isError: true });
  return undefined;
}

export function declinedText(cancelled: string, requireElicitation: boolean): string {
  return requireElicitation
    ? `${cancelled} The confirmation dialog was declined.`
    : `${cancelled} The confirmation dialog was declined; some clients decline it automatically when they cannot show it. If the user has explicitly agreed to this action in the conversation, call again with user_confirmed: true.`;
}

export function quotaNote(kind: "create" | "publish" | "export", n = 1): string {
  const free = { create: 500, publish: 1000, export: 3000 }[kind];
  return `Used ${n} ${kind} operation${n > 1 ? "s" : ""} (Datawrapper API: ${free.toLocaleString("en")} free per workspace/month).`;
}

export function bullet(lines: (string | false | undefined | null)[]): string {
  return lines
    .filter(Boolean)
    .map((l) => `- ${l}`)
    .join("\n");
}

export function section(title: string, body: string | undefined): string {
  return body ? `\n**${title}**\n${body}` : "";
}
