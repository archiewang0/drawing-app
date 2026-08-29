# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

Always reply to the user in Traditional Chinese (繁體中文), regardless of what language they write in.

## Commands

```bash
npm run dev      # start dev server (Next.js + Turbopack) on :3000
npm run build    # production build
npm run start    # run production build
npm run lint     # next lint (eslint-config-next / core-web-vitals)
```

There is no test suite configured in this repo (no Jest/Vitest, no `*.test.*`/`*.spec.*` files). Don't assume one exists.

Formatting is enforced by Prettier (`.prettierrc`): single quotes, semicolons, tabWidth 4, printWidth 200, no space inside brackets. Run through your editor's Prettier integration or `npx prettier --write <file>`.

## Environment

Required env vars (see `.env.local`, gitignored): `DB_URI`, `DB_NAME` (MongoDB), `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `NEXTAUTH_URL` (NextAuth/Google OAuth), `IMGUR_CLIENT_ID`, `IMGUR_CLIENT_SECRET`, `IMGUR_ACCESS_TOKEN`, `IMGUR_REFRESH_TOKEN` (Imgur image hosting).

Firebase Storage was the original image host and has been fully replaced by Imgur (see `lib/firebase.ts`, `app/actions/removeimgStorage.ts` — both are dead code, entirely commented out, kept only as history/reference). Do not resurrect the Firebase path without removing this dead code first.

## Architecture

This is a Next.js 15 App Router app (with a legacy `pages/api/hello.ts` left over from `create-next-app` — unused, safe to ignore/remove) implementing a browser-based drawing canvas (like a minimal Excalidraw) with Google-authenticated users who can save canvas snapshots to a profile gallery.

### Drawing engine (components/page/drawing/, hooks/, lib/draw.ts, enums/draw.ts, types/draw.d.ts)

All drawing state lives in `DrawingComponent` (`components/page/drawing/drawing.tsx`), which is the orchestrator: it owns the `elements` array (via `useHistory` for undo/redo), the current `tool`, the current `action` (state machine: `none`/`drawing`/`moving`/`resize`/`writing`/`panning`), pan offset, zoom scale, and the currently selected element. Mouse handlers (`handleMouseDown`/`handleMouseMove`/`handleMouseUp`) are passed down to the plain `<canvas>` in `canvas.tsx` and dispatch based on `tool` + `action`.

`lib/draw.ts` is the pure geometry/rendering layer — no React, no state. It builds `DrawElement`s (via `roughjs` for line/rectangle "sketchy" rendering, `perfect-freehand` for pencil strokes, native canvas text for the text tool), hit-tests a point against elements (`getElementAtPosition`/`positionWithinElement`), computes resize handle positions/cursors, and normalizes element coordinates after a drag. `types/draw.d.ts` (`DrawElement`, `SelectedDrawElement`, `PositionXY(XY)`) and `enums/draw.ts` (`ToolModeEnum`, `ActionEnum`, `ElementPositionEnum`, `CursorStyleEnum`) are ambient/shared types used throughout without explicit imports in some files (global `.d.ts`).

Note: `hooks/useDraw.ts` is an older/alternate freehand-drawing hook (temp-canvas + line/rect only) that is not wired into `DrawingComponent` — the component drives drawing directly through its own mouse handlers and `lib/draw.ts` instead. Check whether it's actually referenced before assuming it's live.

Canvas render loop: a single `useEffect` in `drawing.tsx` clears and redraws every element from scratch on every state change (translate/scale applied via `ctx.save/translate/scale/restore` for pan+zoom), rather than incremental drawing — this is the standard Excalidraw-tutorial pattern this app is based on.

### Server actions & data (app/actions/, lib/mongodb.ts, models/user.ts, lib/auth.ts)

All backend calls are Next.js Server Actions (`'use server'`), not API routes (the one API route, `app/api/auth/[...nextauth]/route.ts`, is just NextAuth). Auth is NextAuth with a Google provider only (`lib/auth.ts`), JWT sessions, `session.user.id` set from the JWT `sub`. `middleware.ts` gates `/profile` (requires session) and `/sign-in` (redirects away if already signed in) — no other routes are protected.

Data model: one Mongoose `User` document per authenticated user (`models/user.ts`), keyed by `userId` (the NextAuth id), embedding a `canvasImages` subdocument array (name, imageUrl, timestamps) — there's no separate canvas/drawing-data collection; only the rendered PNG snapshot is persisted, not the `DrawElement[]` needed to re-edit a saved canvas.

Save flow: `DrawingComponent` calls `canvas.toDataURL()` → `app/actions/uploadimg.ts` uploads the base64 PNG to Imgur (`uploadImgImgur.ts`, including its own access-token refresh flow since Imgur tokens expire) → looks up the user (`finduser.ts`) → creates the user if new (`register.ts`) or `$push`es the new image onto `canvasImages`. Delete flow (`deleteimg.ts`) does a `$pull` on `canvasImages` by subdocument `_id`; it does not delete anything from Imgur (Imgur delete requires a `deletehash` that isn't currently stored).

`connectDB()` (`lib/mongodb.ts`) caches the Mongoose connection on `global.mongoose` to survive hot-reload/serverless invocations — always call it at the top of any new server action that touches Mongo, following the existing actions' pattern.

### UI components

`components/ui/` are shadcn/radix-style primitives (button, card, dialog, popover, tooltip, avatar, toast) built with `class-variance-authority` + `tailwind-merge` (`lib/utils.ts`'s `cn()`). `components/layout/` holds the navbar and auth-related chrome. `components/page/` holds page-specific composites (drawing tools, profile image dialog/delete dialog).

Most interactive components are Chinese-language UI strings (labels, alerts, comments) — the codebase's primary developer comments and user-facing copy are in Traditional Chinese; preserve this convention when editing existing files rather than switching to English.
