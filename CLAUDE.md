# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

Always reply to the user in Traditional Chinese (繁體中文), regardless of what language they write in.

## Commands

```bash
npm run dev      # start dev server (Next.js 16, Turbopack by default) on :3000
npm run build    # production build (Turbopack by default; no custom webpack config — a custom one makes `next build` fail under Turbopack unless passed --turbopack/--webpack explicitly)
npm run start    # run production build
npm run lint     # eslint . (flat config: eslint.config.mjs) — `next lint` was removed in Next 16, `next build` no longer runs lint at all
```

There is no test suite configured in this repo (no Jest/Vitest, no `*.test.*`/`*.spec.*` files). Don't assume one exists.

Next.js 16 requires Node.js 20.9+ and TypeScript 5.1+ (this repo pins `typescript` at `5.9.3`, the latest 5.x — deliberately not jumped to the TS 6/7 line to keep this upgrade scoped). `next-auth` must stay on `^4.24.15`+ (earlier 4.x patches declare a peer range that caps at Next 15 and make `npm install` hard-fail against Next 16; `4.24.15` added Next 16 support without needing the v5/Auth.js migration). `eslint` is pinned at the latest 9.x (`9.39.5`), not 10, because `eslint-config-next@16.2.6`'s bundled `eslint-plugin-react`/`eslint-plugin-jsx-a11y`/`eslint-plugin-import` don't yet support ESLint 10's API (crashes with `contextOrFilename.getFilename is not a function`) — revisit this pin when those plugins catch up.

Formatting is enforced by Prettier (`.prettierrc`): single quotes, semicolons, tabWidth 4, printWidth 200, no space inside brackets. Run through your editor's Prettier integration or `npx prettier --write <file>`.

## Environment

Required env vars (see `.env.local`, gitignored): `DB_URI`, `DB_NAME` (MongoDB), `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `NEXTAUTH_URL` (NextAuth/Google OAuth), `DRAWING_APP_BLOB_READ_WRITE_TOKEN` (Vercel Blob image hosting — a dedicated store for this project, connected under the Vercel project's Storage tab; Vercel prefixes the token env var with the store's name, so it's not the SDK's default `BLOB_READ_WRITE_TOKEN` — `app/actions/uploadImgBlob.ts` passes it explicitly via `token:`).

Image hosting history: Firebase Storage (original) → Imgur → Vercel Blob (current). Firebase Storage was fully replaced by Imgur (see `lib/firebase.ts`, `app/actions/removeimgStorage.ts` — both are dead code, entirely commented out, kept only as history/reference; do not resurrect without removing this dead code first). Imgur was then replaced by Vercel Blob after Imgur started rejecting uploads from this app with a 400 `"These actions are forbidden."` error (an account/app-level restriction Imgur applies to third-party API uploaders, not something fixable by rotating credentials — reproducible with any Client ID/token via `curl` against `/3/image`). Don't resurrect the Imgur path (`app/actions/uploadImgImgur.ts`, already deleted) expecting it to work again without checking Imgur's current API policy first.

## Architecture

This is a Next.js 16 App Router app (with a legacy `pages/api/hello.ts` left over from `create-next-app` — unused, safe to ignore/remove) implementing a browser-based drawing canvas (like a minimal Excalidraw) with Google-authenticated users who can save canvas snapshots to a profile gallery.

### Drawing engine (components/page/drawing/, hooks/, lib/draw.ts, enums/draw.ts, types/draw.d.ts)

All drawing state lives in `DrawingComponent` (`components/page/drawing/drawing.tsx`), which is the orchestrator: it owns the `elements` array (via `useHistory` for undo/redo), the current `tool`, the current `action` (state machine: `none`/`drawing`/`moving`/`resize`/`writing`/`panning`), pan offset, zoom scale, and the currently selected element. Mouse handlers (`handleMouseDown`/`handleMouseMove`/`handleMouseUp`) are passed down to the plain `<canvas>` in `canvas.tsx` and dispatch based on `tool` + `action`.

`lib/draw.ts` is the pure geometry/rendering layer — no React, no state. It builds `DrawElement`s (via `roughjs` for line/rectangle "sketchy" rendering, `perfect-freehand` for pencil strokes, native canvas text for the text tool), hit-tests a point against elements (`getElementAtPosition`/`positionWithinElement`), computes resize handle positions/cursors, and normalizes element coordinates after a drag. `types/draw.d.ts` (`DrawElement`, `SelectedDrawElement`, `PositionXY(XY)`) and `enums/draw.ts` (`ToolModeEnum`, `ActionEnum`, `ElementPositionEnum`, `CursorStyleEnum`) are ambient/shared types used throughout without explicit imports in some files (global `.d.ts`).

Note: `hooks/useDraw.ts` is an older/alternate freehand-drawing hook (temp-canvas + line/rect only) that is not wired into `DrawingComponent` — the component drives drawing directly through its own mouse handlers and `lib/draw.ts` instead. Check whether it's actually referenced before assuming it's live.

Canvas render loop: a single `useEffect` in `drawing.tsx` clears and redraws every element from scratch on every state change (translate/scale applied via `ctx.save/translate/scale/restore` for pan+zoom), rather than incremental drawing — this is the standard Excalidraw-tutorial pattern this app is based on.

### Server actions & data (app/actions/, lib/mongodb.ts, models/user.ts, lib/auth.ts)

All backend calls are Next.js Server Actions (`'use server'`), not API routes (the one API route, `app/api/auth/[...nextauth]/route.ts`, is just NextAuth). Auth is NextAuth with a Google provider only (`lib/auth.ts`), JWT sessions, `session.user.id` set from the JWT `sub`. `proxy.ts` (renamed from `middleware.ts` in the Next 16 upgrade — the exported function is now `proxy`, not `middleware`; the `config.matcher` export is unchanged) gates `/profile` (requires session) and `/sign-in` (redirects away if already signed in) — no other routes are protected. `proxy.ts` always runs on the `nodejs` runtime in Next 16 (the `edge` runtime option is gone from this convention), which is what it already effectively needed for `next-auth/jwt`'s `getToken`.

Data model: one Mongoose `User` document per authenticated user (`models/user.ts`), keyed by `userId` (the NextAuth id), embedding a `canvasImages` subdocument array (name, imageUrl, timestamps, and an optional `elements` array). `elements` (when present) is a serializable form of `DrawElement[]` — `id/type/x1/y1/x2/y2/text/points`, deliberately excluding `roughElement` (a `roughjs` `Drawable` derived purely from the other fields; `lib/draw.ts`'s `hydrateElement()` regenerates it via `createElement()` when reloading). Canvases saved before this field existed have no `elements` and are view/delete-only; `finduser.ts` exposes this per-image as a lightweight `hasElements` boolean rather than shipping the full array to the gallery list.

Save flow: `DrawingComponent` calls `canvas.toDataURL()` → `app/actions/uploadimg.ts` uploads the base64 PNG to Vercel Blob (`uploadImgBlob.ts`) → looks up the user (`finduser.ts`) → creates the user if new (`register.ts`) or `$push`es the new image onto `canvasImages`. Passing a `canvasId` instead makes it overwrite that existing subdocument in place (`$set` on `canvasImages.$`) rather than pushing a new one, and best-effort deletes the previous Blob file — this is the "re-edit a saved canvas" path: `DrawingComponent` reads `?canvasId=` (via `useSearchParams`, hence `app/page.tsx` needs a `Suspense` boundary around it), fetches that canvas's `elements` through `app/actions/getcanvas.ts`, and hydrates them into `useHistory` state (so undo naturally can't reach further back than the load point — no extra work needed for that). Delete flow (`deleteimg.ts`) does a `$pull` on `canvasImages` by subdocument `_id` and also deletes the file from Vercel Blob using the stored `imageUrl`.

`connectDB()` (`lib/mongodb.ts`) caches the Mongoose connection on `global.mongoose` to survive hot-reload/serverless invocations — always call it at the top of any new server action that touches Mongo, following the existing actions' pattern.

### UI components

`components/ui/` are shadcn/radix-style primitives (button, card, dialog, popover, tooltip, avatar, toast) built with `class-variance-authority` + `tailwind-merge` (`lib/utils.ts`'s `cn()`). `components/layout/` holds the navbar and auth-related chrome. `components/page/` holds page-specific composites (drawing tools, profile image dialog/delete dialog).

Most interactive components are Chinese-language UI strings (labels, alerts, comments) — the codebase's primary developer comments and user-facing copy are in Traditional Chinese; preserve this convention when editing existing files rather than switching to English.
