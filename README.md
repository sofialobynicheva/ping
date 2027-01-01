# Swarm

An encrypted iPhone push companion and live remote controller for Claude Code and Antigravity CLI (`agy`) sessions running on macOS.

This repository hosts the standalone iPhone web app (PWA). The Mac companion server and CLI (`ping`) run locally.

## What it does

- **End-to-end encrypted Web Push:** Sends RFC 8291 (`aes128gcm`) encrypted notifications straight to the iPhone Home Screen PWA over Apple Push, so the push service never sees what is inside. Keys stay locally on the Mac.
- **Live agent dashboard and replies over Tailscale:** Lists every running Claude Code and Antigravity session grouped by project, streams live conversations and git diffs (with secret files redacted), lets me attach photos and reply into tmux panes, stop or close sessions, or start new sessions in trusted folders.
- **Permission prompt guardrails:** Never types text while a permission prompt or question is visible. Prompts are answered only through explicit buttons for the exact prompt currently on screen, offering only **Allow once** or **Deny** (never "always allow"), and `!` and `/` commands are blocked from the phone.
- **CEO-gated team mode:** Recognizes multi-agent setups via tmux `@role` labels so worker agents check in with their coordinator before waking the phone, unless the coordinator lets a request through or I messaged that worker directly.
