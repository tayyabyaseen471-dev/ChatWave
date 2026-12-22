# Figma Screen Inventory

Source: `ChatWave_Figma_Design_Package.zip` — 7 SVG screens (1440×900) + `design-tokens.json`. The package is an SVG export, not a native `.fig`; it was inspected by reading the SVG geometry/text (positions, sizes, colours, fonts). **No side-by-side pixel comparison with a running browser has been performed** (no browser/network in the build environment), so no screen is marked "Verified".

| # | Figma screen | Route / component | Status | Intentional deviations (and why) |
|---|---|---|---|---|
| 01 | Sign in | `/signin` → `pages/SignIn.jsx` | Implemented (not visually verified) | Also hosts Register + Forgot-password modes (SRS FR-01/02). Logo text on the purple panel is white (Figma shows dark ink on purple = illegible). Google/GitHub buttons are real OAuth calls and work only after you enable those providers in Supabase |
| 02 | Workspace chat | `/w/:id/c/:cid` → `Chat.jsx`, `Sidebar.jsx`, `MessageItem.jsx`, `WorkspaceLayout.jsx` | Implemented (not visually verified) | Composer icons `＋ ◉ Aa` omitted (attachments/emoji/formatting are not in scope; no dead buttons). Added hint "Enter to send". Own-message header is labelled "You". "Workspace plan: Pro · 12 of 25 members" is live data |
| 03 | Create workspace | `/onboarding` → `Onboarding.jsx` | Implemented (not visually verified) | Pending invitations card added (FR-09). Slug auto-generated from name |
| 04 | Create group | `CreateGroupModal.jsx` (over chat) | Implemented (not visually verified) | Role label per member shows the real workspace role; "Cancel" button added |
| 05 | Workspace settings | `/w/:id/settings` → `Settings.jsx` | Implemented (not visually verified) | Added: pending invitations, My profile, Account & data (export/leave/close/delete) |
| 06 | Plan & billing | `/w/:id/billing` → `Billing.jsx` | Implemented (not visually verified) | Storage meter shows "Not available" (no file sharing). "Manage plan" files a plan-change request (no checkout, TBD-03) |
| 07 | Platform operations | `/platform` → `PlatformLayout.jsx`, `pages/platform/*` | Implemented (not visually verified) | Card labels changed to what can be measured honestly: Active workspaces, Active users, Platform health, Open support requests. Realtime not probed. Added Customers, Audit log, Support pages (menu items in Figma) |

## Components & states

| Item | Status |
|---|---|
| Left rail (76 px), conversation sidebar (270 px), 68 px header | Implemented |
| Workspace switcher dropdown | Implemented |
| Avatars with deterministic pastel colours + initials | Implemented |
| Online dot, unread badge, typing line, day separator | Implemented |
| Loading, empty, error, offline/reconnecting states | Implemented |
| Modals (group, DM, invite, members, plan detail, manage plan, confirm) | Implemented |
| Design tokens (colours, Inter, radii 8/9/12/18) | `styles/tokens.css` |

## Responsive behaviour
Figma only defines 1440×900 (README: mobile layouts are TBD-08). The mobile layout is a **proposal**: ≤860 px the sidebar becomes a slide-in drawer, ≤720 px the auth hero is hidden and grids collapse to one column. Needs approval and device testing.
