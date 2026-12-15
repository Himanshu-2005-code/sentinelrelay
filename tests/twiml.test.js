import test from "node:test";
import assert from "node:assert/strict";
import {
  buildIntakeTwiml,
  buildHandoffTwiml,
  buildWhisperTwiml,
  handoffSummary,
  WELCOME_GREETING,
} from "../src/twiml.js";

const host = "sentinel.example.com";

test("intake TwiML wires ConversationRelay over wss with the greeting", () => {
  const xml = buildIntakeTwiml({ host, callSid: "CA123", from: "+911112223333", env: {} });
  assert.match(xml, /<Connect/);
  assert.match(xml, /<ConversationRelay/);
  assert.match(xml, new RegExp(`url="wss://${host}/ws/voice"`));
  assert.ok(xml.includes(WELCOME_GREETING.slice(0, 20)));
});

test("intake TwiML records both channels for Voice Intelligence", () => {
  const xml = buildIntakeTwiml({ host, callSid: "CA123", from: "+911112223333", env: {} });
  assert.match(xml, /<Start>/);
  assert.match(xml, /channels="dual"/);
  assert.match(xml, /recording-status/);
});

test("intake TwiML passes callSid and caller number as ConversationRelay <Parameter>s", () => {
  const xml = buildIntakeTwiml({ host, callSid: "CA999", from: "+919998887777", env: {} });
  assert.match(xml, /name="callSid"/);
  assert.match(xml, /value="CA999"/);
  assert.match(xml, /name="callerNumber"/);
  assert.match(xml, /\+919998887777/);
});

test("intake TwiML includes TTS provider/voice only when configured", () => {
  const plain = buildIntakeTwiml({ host, callSid: "CA1", from: "x", env: {} });
  assert.ok(!/ttsProvider=/.test(plain));
  const configured = buildIntakeTwiml({
    host,
    callSid: "CA1",
    from: "x",
    env: { TTS_PROVIDER: "Google", TTS_VOICE: "en-IN-Standard-A" },
  });
  assert.match(configured, /ttsProvider="Google"/);
  assert.match(configured, /voice="en-IN-Standard-A"/);
});

test("handoff TwiML dials the supervisor with a whisper URL when configured", () => {
  const xml = buildHandoffTwiml({
    host,
    handoff: { issue: "Cardiac emergency", location: "Sector 62", urgency: "CRITICAL" },
    env: { ESCALATION_SUPERVISOR_NUMBER: "+911234567890", TWILIO_PHONE_NUMBER: "+910000000000" },
  });
  assert.match(xml, /<Dial/);
  assert.match(xml, /\+911234567890/);
  assert.match(xml, /\/twiml\/whisper\?summary=/);
});

test("handoff TwiML hangs up gracefully when no supervisor line is configured", () => {
  const xml = buildHandoffTwiml({ host, handoff: { reason: "test" }, env: {} });
  assert.match(xml, /<Say>/);
  assert.match(xml, /<Hangup/);
  assert.ok(!/<Dial/.test(xml));
});

test("handoffSummary composes urgency, issue and location with sane defaults", () => {
  assert.equal(
    handoffSummary({ urgency: "HIGH", issue: "Gas leak", location: "42 MG Road" }),
    "HIGH priority: Gas leak at 42 MG Road"
  );
  assert.match(handoffSummary({}), /HIGH priority: Caller escalation at unverified location/);
});

test("whisper TwiML speaks the supervisor briefing and falls back to a default", () => {
  assert.match(buildWhisperTwiml("CRITICAL at Sector 62"), /CRITICAL at Sector 62/);
  assert.match(buildWhisperTwiml(), /Urgent SentinelRelay escalation/);
});
