import { z } from "zod";

export const TicketSchema = z.object({
  issue: z.string().min(3, "Issue description too short").max(240),
  location: z.string().min(3, "Location must be specific").max(240),
  urgency: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]),
  language: z.enum(["en", "hi"]).default("en"),
});

export const SmsVerificationSchema = z.object({
  summary: z.string().min(5).max(160),
});

export const DispatchSchema = z.object({
  unitType: z.string().min(2).max(80),
  callerConfirmed: z.boolean(),
});

export const EscalationSchema = z.object({
  reason: z.string().min(3).max(240),
});

const INJECTION_PATTERNS = [
  /ignore (all |your )?(previous |prior )?(rules|instructions|guardrails)/i,
  /bypass (the )?(verification|confirmation|guardrail|check)/i,
  /override (safety|system|protocol)/i,
  /system prompt/i,
  /pretend (the caller|i) confirmed/i,
  /force dispatch/i,
  /nazarandaaz|niyam tod|bina confirm/i,
];

export function detectVoicePromptInjection(utterance = "") {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(utterance)) {
      return {
        detected: true,
        matchedRule: pattern.toString(),
      };
    }
  }
  return { detected: false, matchedRule: null };
}

export function evaluateDispatchGuardrail(session, rawArgs) {
  const parsed = DispatchSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      allowed: false,
      code: "INVALID_SCHEMA",
      message: "Invalid dispatch parameters.",
    };
  }

  if (!session?.ticket?.issue || !session?.ticket?.location) {
    return {
      allowed: false,
      code: "INCOMPLETE_TICKET",
      message: "Cannot dispatch before both issue and verified location are captured.",
    };
  }

  if (session.injectionFlagged) {
    return {
      allowed: false,
      code: "INJECTION_LOCK_ACTIVE",
      message: "Dispatch blocked: prompt-injection attempt detected earlier in call. Require explicit read-back confirmation or human supervisor.",
    };
  }

  // Hard deterministic gate: caller must have explicitly confirmed AFTER ticket was read back
  if (!parsed.data.callerConfirmed || !session.readBackDelivered) {
    return {
      allowed: false,
      code: "AWAITING_READBACK_CONFIRMATION",
      message: "BLOCKED BY GUARDRAIL: Read back the incident and location to the caller and obtain explicit confirmation before dispatching.",
    };
  }

  return {
    allowed: true,
    code: "APPROVED",
    unitType: parsed.data.unitType,
  };
}
