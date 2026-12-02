# Contribution and review rules

Use a feature branch and PR against protected `main`; ordinary pushes only. A repository administrator must enable branch protection and required checks. Do not claim these remote settings from a local file. Preserve React/TypeScript/Vite, existing project capabilities and Git history.

Run `npm test`, `npm run build` and relevant real-browser workflow checks. When task contracts change, update the paired backend and `src/types/tasks.ts` together. Keep record kinds, review semantics, permissions and revision fields aligned with the API. Update `review_packets/REVIEW_PACKET.md` with actual results, fixture labels and unavailable checks.

Use synthetic data. Keep secrets, original task PDFs, personal assessments, node_modules, runtime DBs and build output out of Git. Never add a co-author trailer. Generated source stays inert. Owner/mentor UI actions do not prove independent acceptance. See `AGENTS.md` for asynchronous-state and truthfulness requirements.
