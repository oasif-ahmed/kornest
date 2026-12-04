# Kornest — Design System & Brand Guidelines
**Version:** 1.0.0  
**Theme Strategy:** Light-First (Primary), Dark Mode (Toggle Support)  
**Core Slogan:** "Your team's work OS, unified."

---

## 1. Executive Brand Identity

### 1.1 The Concept
**Kornest** takes its inspiration from precision engineering, flight dynamics, and atmospheric clarity. An *aileron* is the primary control surface on an aircraft wing that governs stability, banking, and precise steering. For a modern organization, Kornest serves the exact same purpose: it provides the structural framework, alignment, and velocity control required to ship faster and operate flawlessly.

### 1.2 Visual Philosophy
The design language is **Sleek, Modern, and Ultra-Minimalist**. It deliberately avoids heavy UI patterns, intrusive borders, or saturated background containers. Instead, it relies on:
* **Hyper-clean, airy canvas spaces** reminiscent of premium editorial layouts or high-grade paper.
* **Highly intentional color accents** where vivid tones are strictly reserved for focal actions and state changes, allowing human content to occupy center stage.
* **Generous structural whitespace** to facilitate cross-functional context parsing without cognitive fatigue.

---

## 1. Executive Brand Fonts
* **Font-Family Stack:** Stack Sans Headline (Primary), Stack Sans Body, Stack Serif, Georgia, Cambria, "Times New Roman", Times, serif
* **Reference:** [Google Fonts](https://fonts.google.com/specimen/Domine)
* **Implementation:** Loaded via Google Fonts in `index.html`; mapped to Tailwind `font-sans` in `tailwind.config.ts` and applied on `html` / `body` in `global.css`.


## 2. Palette & Semantic Color Tokens

Kornest utilizes a mathematically aligned, light-first dual-theme architecture. Every light token has a corresponding dark-mode equivalent to ensure automated, friction-free theme toggling across the front-end stack.

### 2.1 Core Palette

```
[ Aileron Blue ]   #0256FF  (Vivid sapphire for primary actions and focus)
[ Atmosphere ]     #475569  (Balanced slate for neutral navigation elements)
[ Deep Ink ]       #0F172A  (High-reprography dark gray for stark light typography)
[ Cloud White ]    #F8FAFC  (Soft, anti-glare application canvas)
```

### 2.2 Semantic Token System

| Design Token | Light Theme Value (Primary) | Dark Theme Value (Toggle) | Applied Interface Role |
| :--- | :--- | :--- | :--- |
| `--brand-primary` | `#0256FF` | `#3B82F6` | Primary action buttons, active navigation states, primary focus rings. |
| `--brand-secondary`| `#475569` | `#94A3B8` | Subtitle accent elements, category pills, ancillary active states. |
| `--bg-canvas` | `#F8FAFC` | `#0B0F19` | Top-level layout canvas wrapper. Provides an anti-glare base layer. |
| `--bg-surface` | `#FFFFFF` | `#1E293B` | Structural cards, Kanban rows, chat message clusters, document sheets. |
| `--bg-muted` | `#F1F5F9` | `#334155` | Table row hover states, code snippet blocks, secondary button backdrops. |
| `--border-subtle` | `#E2E8F0` | `#475569` | Micro-fine gridlines, panel dividers, card bounding perimeters. |
| `--text-main` | `#0F172A` | `#F8FAFC` | Standard readability layer: main text, content headings, button text. |
| `--text-muted` | `#64748B` | `#94A3B8` | Secondary labels, timestamps, deactivated menus, descriptive tooltips. |

### 2.3 System Status & Micro-Doses
To preserve a minimalist aesthetic, avoid vast colored callout containers. Status indicators must be rendered as clean `8px` geometric badges or fine, colored text strings set against an optionally muted background block.

* **Success Status** (`--status-success`): `#10B981` *(Emerald)* — Applied to shipped sprints, signed-off HR leaves, or positive burndown metrics.
* **Warning Status** (`--status-warning`): `#F59E0B` *(Amber)* — Applied to pipeline blockages, pending manager reviews, or active Agora recordings.
* **Alert Status** (`--status-error`): `#EF4444` *(Rose)* — Applied to critical software bugs, missed milestones, or structural impediments.

---

## 3. Typography Hierarchy

Kornest uses a single editorial serif typeface across the entire product—application UI, marketing pages, and long-form Docs—so the brand reads as one coherent voice.

### 3.1 Type Spec Scale
* **Font-Family Stack (Global):** Domine, Georgia, Cambria, "Times New Roman", Times, serif;
* **Implementation:** Loaded via Google Fonts in `index.html`; mapped to Tailwind `font-sans` in `tailwind.config.ts` and applied on `html` / `body` in `global.css`.

```
Level      Size      Weight    Line-Height   Tracking    Context / Implementation
---------------------------------------------------------------------------------------------------------
Display    32pt      700       1.20          -0.03em     Analytics Metrics, Primary Launch Headers
Heading 1  22pt      700       1.25          -0.02em     Module Root Levels (Sprints, HR Engine, Chat)
Heading 2  16pt      600       1.35          -0.01em     Kanban Lane Headers, Project Milestones
Heading 3  13pt      600       1.40          0.00em      Card Components, Modals, Section Anchors
Body Main  11pt      400       1.50          0.00em      Global Interface Text, Chat Streams, Settings
Body Docs  11pt      400       1.65          0.01em      Knowledge Base Pages, Rich Text Document View
Metadata   9.5pt     500       1.40          0.02em      Timestamps, Commit Hashes, Task ID Labels
```

---

## 4. Layout & Component Geometry

### 4.1 Interface Layout Matrix
* **Global Layout Mode:** Block-level structure relying on hardcoded percentages and explicit pixel spacing parameters to maintain rigid alignment.
* **Component Padding Matrix:** Consistent unit scales ensure uniformity across all operational screens:
    * `$spacing-xs`: `4px` (Badge text margins, micro-dividers)
    * `$spacing-sm`: `8px` (Dropdown line entries, inner button frames)
    * `$spacing-md`: `16px` (Card internals, standard panel gaps, chat message clusters)
    * `$spacing-lg`: `24px` (Kanban grid gutters, structural application sidebars)

### 4.2 UI Layer System

Three composable layers — implemented as CSS classes in `global.css` and exported from `client/lib/ui-layers.ts`:

| Layer | Classes | Radius | Padding | Shadow |
| :--- | :--- | :--- | :--- | :--- |
| **Page shell** | `ui-shell-page`, `ui-shell-bg`, `ui-shell-inner` | — | `24px` / `32px` (md) | none |
| **Panel / card** | `ui-panel`, `ui-panel-padding` | `6px` (`--radius`) | `20px` / `24px` (md) | `0 2px 24px rgba(15,23,42,0.04)` |
| **Control** | `ui-control`, `ui-control-field`, `ui-control-badge` | `6px` | button `40px` height; badge `px-2.5 py-0.5` | none |

Use `<PageShell>` and `<Panel>` components for shell and panel layers. shadcn `Button`, `Input`, `Badge`, `Card`, and `Select` apply control/panel tokens by default.

### 4.3 Component Design Blueprints

#### 1. The Active Sprint Scrum Board (Kanban Architecture)
* **Lane Framework:** Rendered as independent vertical lanes with a width parameter of exactly `280px`. Lanes are divided using a native 1px vertical stroke colored in `--border-subtle` rather than background fills.
* **Task Card Architecture:** * Background: Set to standard `--bg-surface`.
    * Borders: No borders. Structural isolation is achieved using a low-amplitude, highly diffused drop shadow: `box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);`
    * Corner Geometry: Explicit `6px` corner rounding (`border-radius`).
    * Interactive State: Hovering over cards dynamically alters the drop shadow profile to `0 4px 12px rgba(15, 23, 42, 0.08)` and softly shifts the element by `-1px` on the vertical axis for an elegant, tactical physical feedback loop.

#### 2. Real-Time Chat & Agora Video Rooms
* **Message Stream:** Left-aligned text nodes inside standard chat screens. Sender identities are rendered in `--text-main` (Semi-Bold), paired with a right-aligned timestamp in `--text-muted`.
* **Agora Room Grid:** Video feeds must be rendered as uniform rectangles with sharp `8px` corners. Active speaking states are displayed by wrapping the feed container in an explicit `2px` stroke using color token `--brand-primary`. Secondary control inputs (mute, screen share) are treated with a baseline background of `--bg-canvas` with elements turning to `--status-error` upon interactive cutoff commands.

#### 3. Docs & Organizational Noticeboard
* **The Reading Frame:** The text layout framework relies on a fixed width of exactly `680px`, perfectly centered inside the viewport canvas. This approach establishes a clean layout with ample breathing room to prevent line-length visual fatigue.
* **The Editorial Callout Box:** Informational banners within text nodes utilize a clean `border-left: 3px solid var(--brand-primary);` accent accompanied by a structural padding offset of `12px` along the left axis. Solid, saturated background callout fills are explicitly banned.

---

## 5. UI Implementation Directives

1.  **Drop Shadow Mastery over Border Ingestion:** Rely on fine micro-shadows rather than dark, distinct borders to represent overlapping interactive surfaces. This ensures the app feels airy and light.
2.  **Strict Accent Color Control:** Never color decorative layout elements like borders, lines, or background rows with `--brand-primary`. Blue must strictly represent an action-oriented or focused interface state.
3.  **Whitespace is Content:** Treat space as a functional tool rather than dead estate. If a view feels congested, do not shrink the typography size—increase the outer margin boundaries instead.
