# Kornest — Presentation Deck

A complete 17-slide deck built from the HTML you exported from the AI PPT tool.
The original file contained 7 unique slides (the title was duplicated). The
missing problem, future-plan, demo and conclusion slides were rebuilt in the
same visual language, and the deck was expanded with detail slides for a task,
leave, real-time updates, the dashboard and the admin panel.

## What is in this folder

| File | What it is |
|---|---|
| **`Kornest-Deck-Editable.pptx`** | **Main deliverable. Every slide is real PowerPoint text, shapes and icons, so you can edit text and add images. Speaker notes included.** |
| `Kornest-Deck.pdf` | 17-page PDF, ready to submit or present. |
| `Kornest-Deck.pptx` | Backup version: one full-slide image per slide. Design is locked, text is not editable. |
| `index.html` | The presentation viewer. Open this to present. |
| `print.html` | Print / Save-as-PDF helper for the browser. |
| `editable-source.html` | The flattened HTML used to generate the editable PPTX. |
| `slides/` | One standalone HTML file per slide. Edit text here. |
| `assets/theme.css` | Shared design tokens (colors, type scale, components). |
| `assets/fonts.css` + `Inter-latin.woff2` | Self-hosted Inter font. No internet needed. |
| `export/` | PNG and PDF renders of each slide. |

## Edit the PowerPoint

Open `Kornest-Deck-Editable.pptx` in PowerPoint, Keynote or Google Slides.

- **Text** — click any text and type. Each text box is a normal PowerPoint text box.
  Text keeps the design's original line breaks. If you make a line much longer,
  press Delete at the end of the line so it reflows inside the box.
- **Images** — every screenshot spot is a real picture placeholder, not text.
  Right-click the dashed “App screenshot” image and choose **Change Picture**
  (*Change Image* in Keynote / *Replace image* in Google Slides). The new image
  keeps the exact frame, size and cropping, so nothing shifts. If your version
  has no Change Picture, use *Insert → Pictures*, place the image over the
  placeholder, then delete the placeholder picture.
- **Name / course** — on slide 1, edit `Student Name · Course Code · December 2026`.
- **Speaker notes** — each slide has its "Say" line in the notes pane.

The deck uses the **Inter** font. It is embedded in the PPTX. If PowerPoint asks
or falls back to another font, install Inter once (free, from
`https://rsms.me/inter/`) and the slides will look exactly like the PDF.

## Present it

1. Open `index.html` in Chrome, Edge, or Safari.
2. Press `F` for fullscreen.
3. Use `→` / `Space` to go forward, `←` to go back.
4. Press `O` to see all slides, `N` to show speaker notes, `?` for help.
5. Press `P` or click the printer icon to open the print page.

The viewer scales the 1920×1080 slides to any screen, so it works on a laptop or
a projector without changing the layout.

## The slide order

1. Title
2. The Problem
3. Our Solution
4. Tasks & Projects
5. Inside a Task
6. Chat & Meetings
7. People & Notices
8. Leave Workflow
9. Notifications & Presence
10. Dashboard & Reports
11. Admin Panel: Members & Roles
12. Admin Panel: Settings & Policies
13. Architecture & Tech Stack
14. Impact (Before / After)
15. Future Plan (Redis)
16. Demo Preview
17. Conclusion

## Add your real screenshots

Every screenshot spot is a dashed placeholder labelled “App screenshot” with the
target screen written on it. There are nine of them:

- Slide 1: dashboard overview
- Slide 4: task board / kanban
- Slide 6: chat with online dots, and video meeting
- Slide 7: noticeboard
- Slide 16: dashboard, task board, chat, leave approval

**In `Kornest-Deck-Editable.pptx`** each one is an embedded picture. Right-click
it → *Change Picture* → pick your screenshot. The frame stays put, so the deck
layout never breaks.

**In the HTML** each one is a text span inside a `.kn-shot` block. Replace that
`<span>` with an `<img>`:

```html
<div class="kn-shot" style="border:none; border-radius:0; background:var(--c-bg); height:calc(100% - 46px);">
  <img src="../assets/screens/dashboard.png"
       alt="Kornest dashboard"
       style="width:100%; height:100%; object-fit:cover; display:block;">
</div>
```

Then re-export so the PDF and both PPTX files pick up the new screenshots.

## Edit the title slide

Open `slides/01-title.html` and change:

```html
Student Name&nbsp;&nbsp;·&nbsp;&nbsp;Course Code&nbsp;&nbsp;·&nbsp;&nbsp;December 2026
```

## Re-export after editing

The PDF and PPTX in this folder were generated from the HTML. If you edit the
slides, ask me to re-export, or run the export script from the project if
Playwright is available.

## Two PPTX files

- `Kornest-Deck-Editable.pptx` — native text and shapes. Use this one.
- `Kornest-Deck.pptx` — the same slides as flat images. Keep it as a fallback
  if a computer refuses to open the editable file; nothing inside it can be
  edited.

## Presenting tip

The presentation is followed immediately by the team's live project showcase.
The deck therefore uses screenshots on slide 16 and ends with “Now: live project
demo”. Do not run the live app inside the deck; switch to the live demo after
the last slide.
