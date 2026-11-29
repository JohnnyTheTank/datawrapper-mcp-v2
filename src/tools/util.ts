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
import { ChartInputError } from "../charts/service.js";
import type { Config } from "../config.js";
import { DatawrapperApiError, type DatawrapperClient } from "../dw/client.js";

export interface ToolEnv {
  server: McpServer;
  config: Config;
  /** Returns the client for the current caller, or throws a helpful auth error. */
  client: () => DatawrapperClient;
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
 * - Clients with elicitation get a real confirmation dialog (MRTR `input_required`).
 * - Other clients must pass `user_confirmed: true`, which the tool description tells the model
 *   to set only after the user explicitly agreed in the conversation.
 */
export function confirmAction(
  server: McpServer,
  ctx: ServerContext,
  message: string,
  userConfirmedArg: boolean | undefined,
  requireElicitation = false,
): ConfirmOutcome | { status: "needs_arg" } | { status: "unsupported" } {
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
  return userConfirmedArg === true ? { status: "confirmed" } : { status: "needs_arg" };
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
