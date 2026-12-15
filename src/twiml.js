// Pure TwiML builders for the SentinelRelay call flow.
// Extracted from the HTTP handlers so the generated XML can be asserted in tests
// (ConversationRelay wiring, dual-channel recording for Voice Intelligence,
// warm-handoff dial, and the supervisor whisper briefing).

import twilio from "twilio";

const VoiceResponse = twilio.twiml.VoiceResponse;

export const WELCOME_GREETING =
  "SentinelRelay Dispatch. Tell me what happened and your location in English or Hindi—you can interrupt me anytime.";

// <Start><Record> (dual channel) + <Connect><ConversationRelay> with <Parameter>s.
export function buildIntakeTwiml({ host, callSid, from, env = process.env }) {
  const response = new VoiceResponse();

  response.start().recording({
    recordingStatusCallback: `https://${host}/twiml/recording-status`,
    recordingStatusCallbackEvent: ["completed"],
    channels: "dual",
  });

  const connect = response.connect({ action: `https://${host}/twiml/handoff` });

  const relayConfig = {
    url: `wss://${host}/ws/voice`,
    welcomeGreeting: WELCOME_GREETING,
    interruptible: "true",
    dtmfDetection: "true",
  };
  if (env.TTS_PROVIDER) relayConfig.ttsProvider = env.TTS_PROVIDER;
  if (env.TTS_VOICE) relayConfig.voice = env.TTS_VOICE;

  const relay = connect.conversationRelay(relayConfig);
  relay.parameter({ name: "callSid", value: callSid });
  relay.parameter({ name: "callerNumber", value: from });

  return response.toString();
}

export function handoffSummary(handoff = {}) {
  return `${handoff.urgency || "HIGH"} priority: ${
    handoff.issue || handoff.reason || "Caller escalation"
  } at ${handoff.location || "unverified location"}`;
}

// Warm transfer: dial the supervisor with a whisper URL, or, if no supervisor
// line is configured, tell the caller the verified packet is saved and hang up.
export function buildHandoffTwiml({ host, handoff = {}, env = process.env }) {
  const response = new VoiceResponse();
  const supervisor = env.ESCALATION_SUPERVISOR_NUMBER;

  if (supervisor) {
    const summaryParam = encodeURIComponent(handoffSummary(handoff));
    const dial = response.dial({ callerId: env.TWILIO_PHONE_NUMBER });
    dial.number({ url: `https://${host}/twiml/whisper?summary=${summaryParam}` }, supervisor);
  } else {
    response.say(
      "No live supervisor line is configured in this environment. Your verified incident packet has been saved."
    );
    response.hangup();
  }

  return response.toString();
}

export function buildWhisperTwiml(summary = "Urgent SentinelRelay escalation.") {
  const response = new VoiceResponse();
  response.say(`SentinelRelay warm transfer. ${summary}. Connecting caller now.`);
  return response.toString();
}
