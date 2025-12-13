# AGENTS GUIDE

1. **Install**: `pnpm install` (pnpm v10).
2. **Dev server**: `pnpm run dev:workers` (Cloudflare Workers with D1).
3. **Build**: `pnpm run build`; preview via `pnpm run preview`.
4. **Static checks**: `pnpm run lint` (Prettier+ESLint) and `pnpm run check` (svelte-check).
5. **Single file check**: `pnpm exec svelte-check path/to/file.svelte`; no unit tests defined yet.
6. **Formatting**: Prettier config (.prettierrc) uses tabs, single quotes, width 100, Tailwind plugin.
7. **Imports**: use ES modules; group external > $lib > relative; prefer named exports.
8. **Types**: TypeScript strict mode; avoid `any`; enable `$state` stores responsibly.
9. **Svelte components**: `script lang="ts"`; keep markup semantic; reuse Skeleton classes.
10. **State**: prefer Svelte stores/`$state`; avoid global mutable state.
11. **Error handling**: throw `error(status, message)` from `@sveltejs/kit`; log via `console.error` sparingly.
12. **Async**: await promises before returning; handle fetch failures with try/catch.
13. **Styling**: Tailwind v4 `@import 'tailwindcss';` plus Skeleton theme; keep custom CSS minimal.
14. **Accessibility**: ensure components have ARIA labels, focus handling.
15. **Files**: place API routes in `src/routes/api`; keep services/utilities in `$lib` (create if missing).
16. **Git**: follow existing scripts; do not commit build artefacts.
17. **Environment**: document new vars in `.env.example`; never commit secrets.
18. **Documentation**: update `docs/architecture.md` and `docs/delivery-plan.md` when workflows change.
