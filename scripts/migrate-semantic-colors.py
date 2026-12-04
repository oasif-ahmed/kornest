#!/usr/bin/env python3
"""Replace raw slate-* and cyan-* Tailwind classes with semantic tokens."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRS = [ROOT / "client", ROOT / "platform-admin"]
EXTENSIONS = {".tsx", ".ts", ".css"}

# Longest / most specific replacements first
REPLACEMENTS: list[tuple[str, str]] = [
    # --- compound patterns ---
    ("bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700", "bg-primary hover:bg-primary/90"),
    ("bg-gradient-to-r from-cyan-500 to-blue-600", "bg-primary"),
    ("hover:from-cyan-600 hover:to-blue-700", "hover:from-primary/90 hover:to-primary/90"),
    ("from-cyan-500 to-blue-600", "from-primary to-primary"),
    ("from-cyan-600 to-blue-600", "from-primary to-primary"),
    ("from-cyan-500 to-blue-500", "from-primary to-primary"),
    ("hover:from-cyan-500 hover:to-blue-600", "hover:from-primary hover:to-primary"),
    ("bg-gradient-to-br from-cyan-500 to-blue-600", "bg-primary"),
    ("bg-gradient-to-br from-cyan-400 to-blue-600", "bg-primary"),
    ("bg-white dark:bg-slate-950/20", "bg-card"),
    ("bg-white dark:bg-slate-950", "bg-card"),
    ("bg-white dark:bg-slate-900", "bg-card"),
    ("bg-white dark:bg-slate-800/50", "bg-card/50"),
    ("bg-white dark:bg-slate-800", "bg-card"),
    ("data-[state=active]:bg-white dark:data-[state=active]:bg-slate-700", "data-[state=active]:bg-card dark:data-[state=active]:bg-muted"),
    ("text-slate-900 dark:text-white", "text-foreground"),
    ("text-slate-800 dark:text-white", "text-foreground"),
    ("dark:bg-slate-800/50", "dark:bg-card/50"),
    ("dark:hover:bg-slate-950/25", "dark:hover:bg-primary/10"),
    ("dark:hover:from-cyan-950/50 dark:hover:to-blue-900/40 dark:hover:text-cyan-200", "dark:hover:from-primary/10 dark:hover:to-primary/20 dark:hover:text-primary"),
    ("hover:from-cyan-50 hover:to-blue-100 hover:text-cyan-700 hover:shadow-md hover:shadow-cyan-200/40", "hover:from-primary/5 hover:to-primary/10 hover:text-primary hover:shadow-md hover:shadow-primary/20"),
    ("dark:hover:from-cyan-950/50 dark:hover:to-blue-900/40 dark:hover:text-cyan-200", "dark:hover:from-primary/10 dark:hover:to-primary/20 dark:hover:text-primary"),
    ("focus:bg-cyan-50 focus:text-cyan-700 dark:focus:bg-cyan-950/40 dark:focus:text-cyan-300", "focus:bg-primary/10 focus:text-primary dark:focus:bg-primary/10 dark:focus:text-primary"),
    ("aria-selected:from-cyan-500/20 aria-selected:to-blue-500/20", "aria-selected:from-primary/20 aria-selected:to-primary/20"),
    ("[&:has([aria-selected])]:from-cyan-500/20 [&:has([aria-selected])]:to-blue-500/20", "[&:has([aria-selected])]:from-primary/20 [&:has([aria-selected])]:to-primary/20"),
    ("[&:has([aria-selected].day-outside)]:bg-cyan-500/20", "[&:has([aria-selected].day-outside)]:bg-primary/20"),
    ("hover:bg-gradient-to-r hover:from-cyan-500 hover:to-blue-600", "hover:bg-primary"),
    ("bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-600 hover:to-blue-700", "bg-primary text-primary-foreground hover:bg-primary/90"),
    ("shadow-lg shadow-cyan-500/30", "shadow-lg shadow-primary/30"),
    ("shadow-xl shadow-cyan-500/20", "shadow-xl shadow-primary/20"),
    ("shadow-[0_0_60px_rgba(34,211,238,0.8)]", "shadow-[0_0_60px_hsl(var(--primary)/0.5)]"),
    ("drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]", "drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]"),
    # --- cyan ---
    ("dark:text-cyan-400", "dark:text-primary"),
    ("dark:text-cyan-300", "dark:text-primary"),
    ("dark:text-cyan-200", "dark:text-primary"),
    ("text-cyan-700", "text-primary"),
    ("text-cyan-600", "text-primary"),
    ("text-cyan-500", "text-primary"),
    ("text-cyan-400", "text-primary"),
    ("bg-cyan-600", "bg-primary"),
    ("bg-cyan-500", "bg-primary"),
    ("bg-cyan-50", "bg-primary/10"),
    ("bg-cyan-500/90", "bg-primary/90"),
    ("bg-cyan-500/30", "bg-primary/30"),
    ("bg-cyan-500/20", "bg-primary/20"),
    ("bg-cyan-500/10", "bg-primary/10"),
    ("bg-cyan-400/50", "bg-primary/40"),
    ("bg-cyan-400/40", "bg-primary/30"),
    ("bg-cyan-300/60", "bg-primary/30"),
    ("border-cyan-500", "border-primary"),
    ("border-cyan-400", "border-primary"),
    ("border-cyan-400/60", "border-primary/60"),
    ("border-cyan-400/40", "border-primary/40"),
    ("border-cyan-200", "border-primary/20"),
    ("ring-cyan-500", "ring-primary"),
    ("ring-cyan-400", "ring-primary"),
    ("ring-cyan-400/40", "ring-primary/40"),
    ("ring-cyan-200", "ring-primary/30"),
    ("from-cyan-500", "from-primary"),
    ("from-cyan-400", "from-primary"),
    ("from-cyan-50", "from-primary/5"),
    ("to-cyan-500", "to-primary"),
    ("to-cyan-400", "to-primary"),
    ("to-blue-600", "to-primary"),
    ("to-blue-500", "to-primary"),
    ("to-blue-100", "to-primary/10"),
    ("to-blue-900/40", "to-primary/20"),
    ("from-blue-500/20", "from-primary/20"),
    ("from-blue-600", "from-primary"),
    ("hover:bg-cyan-600", "hover:bg-primary/90"),
    ("hover:bg-cyan-700", "hover:bg-primary/90"),
    ("hover:bg-cyan-50", "hover:bg-primary/10"),
    ("hover:text-cyan-700", "hover:text-primary"),
    ("hover:text-cyan-600", "hover:text-primary"),
    ("hover:border-cyan-500", "hover:border-primary"),
    ("focus:ring-cyan-500", "focus:ring-primary"),
    ("focus:border-cyan-500", "focus:border-primary"),
    ("dark:bg-cyan-950/50", "dark:bg-primary/10"),
    ("dark:bg-cyan-950/40", "dark:bg-primary/10"),
    ("dark:bg-cyan-950/30", "dark:bg-primary/10"),
    ("dark:bg-cyan-900/30", "dark:bg-primary/10"),
    ("dark:bg-cyan-900/40", "dark:bg-primary/10"),
    ("aria-selected:bg-cyan-500/10", "aria-selected:bg-primary/10"),
    ("aria-selected:text-slate-400", "aria-selected:text-muted-foreground"),
    # --- slate text ---
    ("dark:text-slate-600", "dark:text-muted-foreground"),
    ("dark:text-slate-500", "dark:text-muted-foreground"),
    ("dark:text-slate-400", "dark:text-muted-foreground"),
    ("dark:text-slate-300", "dark:text-muted-foreground"),
    ("dark:text-slate-200", "dark:text-foreground"),
    ("text-slate-900", "text-foreground"),
    ("text-slate-800", "text-foreground"),
    ("text-slate-700", "text-foreground"),
    ("text-slate-600", "text-muted-foreground"),
    ("text-slate-500", "text-muted-foreground"),
    ("text-slate-400", "text-muted-foreground"),
    ("text-slate-300", "text-muted-foreground"),
    # --- slate bg ---
    ("dark:bg-slate-950", "dark:bg-background"),
    ("dark:bg-slate-900", "dark:bg-background"),
    ("dark:bg-slate-800", "dark:bg-card"),
    ("dark:bg-slate-700", "dark:bg-muted"),
    ("bg-slate-950", "bg-background"),
    ("bg-slate-900", "bg-foreground"),
    ("bg-slate-900/80", "bg-foreground/80"),
    ("bg-slate-800", "bg-card"),
    ("bg-slate-100", "bg-muted"),
    ("bg-slate-50/50", "bg-muted/50"),
    ("bg-slate-50", "bg-muted"),
    ("bg-slate-200", "bg-muted"),
    # --- slate border ---
    ("dark:border-slate-800", "dark:border-border"),
    ("dark:border-slate-700", "dark:border-border"),
    ("dark:border-slate-600", "dark:border-border"),
    ("border-slate-800", "border-border"),
    ("border-slate-700", "border-border"),
    ("border-slate-600", "border-border"),
    ("border-slate-300", "border-border"),
    ("border-slate-200", "border-border"),
    ("border-slate-100", "border-border"),
    ("border-white/10", "border-border/40"),
    # --- slate hover / ring ---
    ("hover:bg-slate-900", "hover:bg-muted"),
    ("hover:bg-slate-800", "hover:bg-muted"),
    ("hover:bg-slate-100", "hover:bg-muted"),
    ("hover:bg-slate-50", "hover:bg-muted"),
    ("hover:text-slate-900", "hover:text-foreground"),
    ("hover:text-slate-600", "hover:text-muted-foreground"),
    ("ring-slate-950", "ring-background"),
    ("ring-slate-900", "ring-foreground"),
    ("ring-white", "ring-card"),
    # --- misc ---
    ("divide-slate-200", "divide-border"),
    ("divide-slate-800", "divide-border"),
    ("placeholder:text-slate-400", "placeholder:text-muted-foreground"),
    ("placeholder:text-slate-500", "placeholder:text-muted-foreground"),
    ("group-focus-within:text-cyan-500", "group-focus-within:text-primary"),
    ("group-focus-within:text-cyan-600", "group-focus-within:text-primary"),
    ("shadow-cyan-500/50", "shadow-primary/50"),
    ("shadow-cyan-500/25", "shadow-primary/25"),
    ("shadow-cyan-200/40", "shadow-primary/20"),
    # --- pass 2: remaining patterns ---
    ("bg-primary/10/30", "bg-primary/30"),
    ("bg-primary/10/40", "bg-primary/40"),
    ("border-slate-150", "border-border"),
    ("bg-muted0", "bg-muted"),
    ("dark:hover:bg-slate-700", "dark:hover:bg-muted"),
    ("hover:bg-slate-700", "hover:bg-muted"),
    ("bg-slate-700/50", "bg-muted/50"),
    ("bg-slate-700", "bg-muted"),
    ("border-slate-900", "border-background"),
    ("ring-offset-slate-900", "ring-offset-background"),
    ("dark:border-slate-900", "dark:border-background"),
    ("from-slate-800 to-slate-900", "from-card to-background"),
    ("from-slate-900 via-slate-800 to-slate-900", "from-background via-card to-background"),
    ("dark:from-slate-900 dark:to-slate-800", "dark:from-background dark:to-card"),
    ("from-slate-50 to-slate-100", "from-muted to-muted"),
    ("via-slate-950 to-slate-950", "via-background to-background"),
    ("from-cyan-900/20", "from-primary/20"),
    ("text-slate-200", "text-muted-foreground"),
    ("text-slate-100", "text-foreground"),
    ("dark:text-slate-100", "dark:text-foreground"),
    ("bg-slate-300", "bg-muted"),
    ("decoration-slate-300", "decoration-muted"),
    ("bg-slate-400", "bg-muted-foreground"),
    ("divide-slate-50", "divide-border/50"),
    ("divide-slate-100", "divide-border"),
    ("ring-slate-200", "ring-border"),
    ("dark:ring-slate-800", "dark:ring-border"),
    ("dark:bg-cyan-950/30", "dark:bg-primary/10"),
    ("dark:bg-cyan-950/25", "dark:bg-primary/10"),
    ("dark:bg-cyan-950/20", "dark:bg-primary/10"),
    ("dark:bg-cyan-950", "dark:bg-primary/10"),
    ("dark:hover:bg-cyan-950/30", "dark:hover:bg-primary/10"),
    ("dark:hover:bg-cyan-950/25", "dark:hover:bg-primary/10"),
    ("bg-cyan-950/20", "bg-primary/10"),
    ("bg-cyan-100/50", "bg-primary/10"),
    ("hover:bg-cyan-100", "hover:bg-primary/10"),
    ("dark:hover:bg-cyan-900/30", "dark:hover:bg-primary/10"),
    ("dark:bg-cyan-900/30", "dark:bg-primary/10"),
    ("dark:bg-cyan-900/20", "dark:bg-primary/10"),
    ("dark:hover:bg-cyan-900/20", "dark:hover:bg-primary/10"),
    ("dark:border-cyan-900", "dark:border-primary/20"),
    ("dark:border-cyan-800", "dark:border-primary/30"),
    ("border-cyan-100", "border-primary/20"),
    ("border-cyan-900", "border-primary/20"),
    ("text-cyan-100", "text-primary-foreground"),
    ("text-cyan-300", "text-primary"),
    ("text-cyan-800", "text-primary"),
    ("text-cyan-900", "text-primary"),
    ("dark:text-cyan-100", "dark:text-primary"),
    ("dark:hover:text-cyan-300", "dark:hover:text-primary"),
    ("hover:from-cyan-700 hover:to-blue-700", "hover:bg-primary/90"),
    ("focus:from-cyan-600 focus:to-blue-700", "focus:bg-primary/90"),
    ("from-cyan-600 via-blue-600 to-blue-800", "from-primary via-primary to-primary"),
    ("bg-cyan-400/20", "bg-primary/20"),
    ("from-cyan-300 to-emerald-300", "from-primary to-success"),
    ("shadow-cyan-500/10", "shadow-primary/10"),
    ("shadow-slate-200/50", "shadow-muted/50"),
    ("dark:shadow-slate-900/50", "dark:shadow-background/50"),
    ("border-t-cyan-500", "border-t-primary"),
    ("shadow-blue-500/30", "shadow-primary/30"),
    ("shadow-blue-500/40", "shadow-primary/40"),
    ("dark:stroke-slate-800", "dark:stroke-border"),
    ("bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-primary", "bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary"),
    ("border-slate-500/20", "border-muted-foreground/20"),
    ("dark:data-[state=active]:bg-cyan-950/30", "dark:data-[state=active]:bg-primary/10"),
    ("border-slate-50", "border-border/50"),
    ("shadow-cyan-500/20", "shadow-primary/20"),
    ("bg-cyan-100", "bg-primary/10"),
    ("scrollbar-thumb-slate-600", "scrollbar-thumb-muted"),
]


def migrate_file(path: Path) -> bool:
    text = path.read_text(encoding="utf-8")
    original = text
    for old, new in REPLACEMENTS:
        text = text.replace(old, new)
    if text != original:
        path.write_text(text, encoding="utf-8")
        return True
    return False


def main() -> None:
    changed = 0
    for base in DIRS:
        if not base.exists():
            continue
        for path in base.rglob("*"):
            if path.suffix not in EXTENSIONS:
                continue
            if ".history" in path.parts:
                continue
            if migrate_file(path):
                changed += 1
                print(f"updated: {path.relative_to(ROOT)}")
    print(f"\n{changed} files updated")


if __name__ == "__main__":
    main()
