# SentinelRelay 3D — Twilio Voice AI Hackathon Submission

> **Track 1: The Voice AI Agent** | Multi-view 3D WebGL Command Center + Sub-second, guardrail-verified bilingual voice dispatch built with **Twilio ConversationRelay**, **Voice Intelligence**, **Programmable Messaging**, and **Warm Supervisor Transfer**

## Quickstart
```bash
cp .env.example .env
npm install
npm test
npm start
```
Set your Twilio phone number's **A Call Comes In** webhook (`HTTP POST`) to `https://<PUBLIC_HOST>/twiml` and open `https://<PUBLIC_HOST>/`.

## Command Center Views (Sidebar or Keys `1`–`4`)
1. **Live 3D Dispatch Core (`#live`):** Interactive Three.js neural voice waveform + guardrail shield, 4-stage pipeline stepper, TTFT sparkline, live incident JSON, and judge dialer.
2. **SQLite Call Logs & Intel (`#history`):** Live table of persisted tickets, languages, TTFT metrics, and Twilio Voice Intelligence extraction statuses.
3. **Guardrail & Injection Lab (`#guardrails`):** Interactive sandbox to test English & Hindi prompt-injection strings against the deterministic safety gate.
4. **Twilio Stack & Judging (`#architecture`):** Visual breakdown mapped directly to all 5 Devpost judging criteria.

## License
MIT License — see `LICENSE`.
