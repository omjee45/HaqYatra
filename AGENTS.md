We are building HaqYatra, a checker for Indian domestic flight delay and cancellation rights, for a winter hackathon.
Stack: plain HTML/CSS/JS (no build step), API Gateway HTTP API, Node.js 22 Lambda, @cedar-policy/cedar-wasm/nodejs, DynamoDB, AWS SAM.
Region: ap-south-1. No LLM at runtime.

Rules:
- Never run terminal commands. Give the user each command and wait for the output.
- Keep code small.
- Add no features not asked for.
- Do not invent legal rules.
