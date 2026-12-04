#!/usr/bin/env python3
"""Reintroduce rounded-full for avatars, status dots, pill chips, and loading spinners."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRS = [ROOT / "client", ROOT / "platform-admin"]
EXTENSIONS = {".tsx", ".ts", ".css"}

# Longest matches first
REPLACEMENTS: list[tuple[str, str]] = [
    # --- loading spinners ---
    ("size-10 animate-spin rounded-lg", "size-10 animate-spin rounded-full"),
    ("size-5 animate-spin rounded-lg", "size-5 animate-spin rounded-full"),
    ("animate-spin rounded-lg", "animate-spin rounded-full"),
    ("rounded-lg border-4 border-t-primary animate-spin", "rounded-full border-4 border-t-primary animate-spin"),
    ("border-t-transparent rounded-lg animate-spin", "border-t-transparent rounded-full animate-spin"),
    ("w-10 h-10 border-4 border-primary border-t-transparent rounded-lg animate-spin",
     "w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"),
    ("w-8 h-8 border-3 border-white border-t-transparent rounded-lg animate-spin",
     "w-8 h-8 border-3 border-white border-t-transparent rounded-full animate-spin"),
    ("w-5 h-5 border-2 border-white border-t-transparent rounded-lg animate-spin",
     "w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"),
    ("border-t-primary rounded-lg animate-spin", "border-t-primary rounded-full animate-spin"),
    # --- status dots ---
    ("size-1.5 animate-pulse rounded-lg", "size-1.5 animate-pulse rounded-full"),
    ("size-2 animate-pulse rounded-lg", "size-2 animate-pulse rounded-full"),
    ("ml-auto size-1.5 rounded-lg", "ml-auto size-1.5 rounded-full"),
    ("size-2.5 shrink-0 rounded-lg", "size-2.5 shrink-0 rounded-full"),
    ("size-2.5 rounded-lg border-2 border-card", "size-2.5 rounded-full border-2 border-card"),
    ("size-2.5 rounded-lg ring-2 ring-card", "size-2.5 rounded-full ring-2 ring-card"),
    ("size-3 rounded-lg ring-2 ring-card", "size-3 rounded-full ring-2 ring-card"),
    ("w-1.5 h-1.5 rounded-lg", "w-1.5 h-1.5 rounded-full"),
    ("absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-lg", "absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full"),
    ("-left-[30px] w-4 h-4 rounded-lg", "-left-[30px] w-4 h-4 rounded-full"),
    ("-left-[31px] w-4.5 h-4.5 rounded-lg", "-left-[31px] w-4.5 h-4.5 rounded-full"),
    ("w-4 h-4 rounded-lg border-4", "w-4 h-4 rounded-full border-4"),
    ("w-4.5 h-4.5 rounded-lg", "w-4.5 h-4.5 rounded-full"),
    ("size-2 rounded-lg bg-", "size-2 rounded-full bg-"),
    ("size-1.5 rounded-lg bg-", "size-1.5 rounded-full bg-"),
    # --- avatars (custom divs + stacks) ---
    ("justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground ring-2 ring-card",
     "justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-2 ring-card"),
    ("justify-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground ring-2 ring-card",
     "justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground ring-2 ring-card"),
    ("justify-center rounded-lg bg-muted text-sm font-bold text-muted-foreground ring-2 ring-card",
     "justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground ring-2 ring-card"),
    ("justify-center rounded-lg border-2 border-card", "justify-center rounded-full border-2 border-card"),
    ("justify-center rounded-lg border border-border/40 bg-muted text-[10px] font-extrabold text-muted-foreground shadow-sm ring-2 ring-card",
     "justify-center rounded-full border border-border/40 bg-muted text-[10px] font-extrabold text-muted-foreground shadow-sm ring-2 ring-card"),
    ("h-8 w-8 rounded-lg bg-muted dark:bg-background ring-2 ring-card",
     "h-8 w-8 rounded-full bg-muted dark:bg-background ring-2 ring-card"),
    ("flex size-24 items-center justify-center rounded-lg bg-primary text-3xl font-black",
     "flex size-24 items-center justify-center rounded-full bg-primary text-3xl font-black"),
    ("w-8 h-8 rounded-lg bg-primary text-white text-sm font-black", "w-8 h-8 rounded-full bg-primary text-white text-sm font-black"),
    ("absolute bottom-1 right-1 flex size-9 items-center justify-center rounded-lg border-2 border-card",
     "absolute bottom-1 right-1 flex size-9 items-center justify-center rounded-full border-2 border-card"),
    ("flex h-4 w-4 items-center justify-center rounded-lg bg-rose-500",
     "flex h-4 w-4 items-center justify-center rounded-full bg-rose-500"),
    ("flex size-4 items-center justify-center rounded-lg bg-primary text-[9px]",
     "flex size-4 items-center justify-center rounded-full bg-primary text-[9px]"),
    ("min-w-5 items-center justify-center rounded-lg px-1.5",
     "min-w-5 items-center justify-center rounded-full px-1.5"),
    # --- pill chips / badges ---
    ("px-3.5 py-1.5 font-bold text-sm rounded-lg", "px-3.5 py-1.5 font-bold text-sm rounded-full"),
    ("px-2.5 py-0.5 rounded-lg", "px-2.5 py-0.5 rounded-full"),
    ("px-2 py-0.5 rounded-lg", "px-2 py-0.5 rounded-full"),
    ("px-1.5 py-0.5 rounded-lg", "px-1.5 py-0.5 rounded-full"),
    ("py-0.5 rounded-lg", "py-0.5 rounded-full"),
    ("px-2.5 py-1 rounded-lg", "px-2.5 py-1 rounded-full"),
    ("px-3 py-1 rounded-lg", "px-3 py-1 rounded-full"),
    ("px-3 py-1.5 rounded-lg", "px-3 py-1.5 rounded-full"),
    ("px-4 py-2 rounded-lg flex", "px-4 py-2 rounded-full flex"),
    ("rounded-lg capitalize", "rounded-full capitalize"),
    ("rounded-lg uppercase", "rounded-full uppercase"),
    ("shrink-0 rounded-lg border px-2.5 py-1", "shrink-0 rounded-full border px-2.5 py-1"),
    ("inline-flex items-center gap-2 rounded-lg border px-3 py-1.5",
     "inline-flex items-center gap-2 rounded-full border px-3 py-1.5"),
    ("inline-flex items-center gap-1.5 rounded-lg border",
     "inline-flex items-center gap-1.5 rounded-full border"),
    ("inline-flex items-center gap-2 rounded-lg border",
     "inline-flex items-center gap-2 rounded-full border"),
    ("inline-flex items-center gap-1 rounded-lg border",
     "inline-flex items-center gap-1 rounded-full border"),
    ("ml-auto rounded-lg border", "ml-auto rounded-full border"),
    ("rounded-lg bg-primary px-2 py-0.5", "rounded-full bg-primary px-2 py-0.5"),
    ("min-w-[1.25rem] rounded-lg px-2 py-0.5", "min-w-[1.25rem] rounded-full px-2 py-0.5"),
    ("rounded-lg px-3 py-1.5 text-sm font-semibold", "rounded-full px-3 py-1.5 text-sm font-semibold"),
    ("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5",
     "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5"),
    ("rounded-lg border px-2 py-0.5 text-sm font-bold uppercase",
     "rounded-full border px-2 py-0.5 text-sm font-bold uppercase"),
    ("rounded-lg bg-primary/10 px-1.5 py-0.5", "rounded-full bg-primary/10 px-1.5 py-0.5"),
    ("rounded-lg bg-emerald-500/10 px-1.5 py-0.5", "rounded-full bg-emerald-500/10 px-1.5 py-0.5"),
    ("rounded-lg bg-amber-500/10 px-1.5 py-0.5", "rounded-full bg-amber-500/10 px-1.5 py-0.5"),
    ("rounded-lg px-1.5 py-0.5 font-bold uppercase", "rounded-full px-1.5 py-0.5 font-bold uppercase"),
    ("rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold uppercase",
     "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold uppercase"),
    ("truncate rounded-lg border border-primary/20 bg-primary/10 px-2 py-0.5",
     "truncate rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5"),
    ("truncate rounded-lg border border-violet-500/20",
     "truncate rounded-full border border-violet-500/20"),
    ("rounded-lg border border-border/40 bg-muted/50 px-2 py-0.5 text-sm font-bold tabular-nums",
     "rounded-full border border-border/40 bg-muted/50 px-2 py-0.5 text-sm font-bold tabular-nums"),
    ("rounded-lg border border-amber-500/20 bg-amber-500/10 px-2 py-0.5",
     "rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5"),
    ("rounded-lg border border-rose-500/20 bg-rose-500/10 px-2 py-0.5",
     "rounded-full border border-rose-500/20 bg-rose-500/10 px-2 py-0.5"),
    ("rounded-lg border border-violet-500/20 bg-violet-500/10 px-2 py-0.5",
     "rounded-full border border-violet-500/20 bg-violet-500/10 px-2 py-0.5"),
    ("rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5",
     "rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5"),
    ("rounded-lg border border-primary/20 bg-primary/10 px-2 py-0.5",
     "rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5"),
    ("rounded-lg border border-border/40 bg-muted/40 px-2 py-0.5",
     "rounded-full border border-border/40 bg-muted/40 px-2 py-0.5"),
    ("inline-flex items-center gap-0.5 rounded-lg border", "inline-flex items-center gap-0.5 rounded-full border"),
    ("rounded-lg text-[11px] font-bold px-3 py-1.5 h-auto", "rounded-full text-[11px] font-bold px-3 py-1.5 h-auto"),
    ("inline-flex items-center rounded-lg px-3 py-1 text-sm font-semibold",
     "inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold"),
    ("inline-flex items-center gap-2 rounded-lg border border-border/30 bg-card/40 px-3 py-1.5",
     "inline-flex items-center gap-2 rounded-full border border-border/30 bg-card/40 px-3 py-1.5"),
    ("inline-flex items-center gap-1.5 rounded-lg border border-border/40 bg-card/80 px-3 py-1.5",
     "inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-card/80 px-3 py-1.5"),
    ("inline-flex items-center gap-1.5 rounded-lg border border-border/40 bg-muted/30 px-3 py-1.5",
     "inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-muted/30 px-3 py-1.5"),
    ("rounded-lg bg-white px-2 py-0.5", "rounded-full bg-white px-2 py-0.5"),
    ("rounded-lg bg-white px-1.5 py-0.5", "rounded-full bg-white px-1.5 py-0.5"),
    ("rounded-lg bg-emerald-500/20 px-1.5 py-0.5", "rounded-full bg-emerald-500/20 px-1.5 py-0.5"),
    ("[&>div]:rounded-lg", "[&>div]:rounded-full"),
    # --- misc chips missed by patterns ---
    ("rounded-lg border-none px-2.5 py-1 text-sm font-bold uppercase",
     "rounded-full border-none px-2.5 py-1 text-sm font-bold uppercase"),
    ("shrink-0 rounded-lg border px-2 py-0.5 text-sm font-bold uppercase",
     "shrink-0 rounded-full border px-2 py-0.5 text-sm font-bold uppercase"),
    ("flex cursor-pointer items-center gap-2 rounded-lg px-2 py-0.5",
     "flex cursor-pointer items-center gap-2 rounded-full px-2 py-0.5"),
    ("mt-1 inline-flex w-fit items-center rounded-lg border border-border/40 bg-muted/50 px-2 py-0.5",
     "mt-1 inline-flex w-fit items-center rounded-full border border-border/40 bg-muted/50 px-2 py-0.5"),
    ("mt-1 inline-block rounded-lg border border-border/40 bg-card px-2.5 py-0.5",
     "mt-1 inline-block rounded-full border border-border/40 bg-card px-2.5 py-0.5"),
    ("inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold",
     "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold"),
    ("inline-flex w-fit items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5",
     "inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5"),
    ("mb-4 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1",
     "mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1"),
    ("bg-primary text-white rounded-lg font-black uppercase", "bg-primary text-white rounded-full font-black uppercase"),
    ("bg-amber-500 text-white rounded-lg font-black uppercase", "bg-amber-500 text-white rounded-full font-black uppercase"),
    ("size-1.5 rounded-lg", "size-1.5 rounded-full"),
    ("size-2 rounded-lg", "size-2 rounded-full"),
    ("size-1 rounded-lg", "size-1 rounded-full"),
    ("size-2.5 rounded-lg bg-", "size-2.5 rounded-full bg-"),
    ("size-3 flex-shrink-0 rounded-lg", "size-3 flex-shrink-0 rounded-full"),
    ("flex size-6 items-center justify-center rounded-lg bg-muted text-[10px] font-bold text-muted-foreground ring-2 ring-card",
     "flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground ring-2 ring-card"),
    ("flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold shadow-lg",
     "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold shadow-lg"),
    ("flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-bold text-muted-foreground",
     "flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground"),
    ("flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/40 bg-card text-[11px] font-bold text-primary shadow-sm",
     "flex size-7 shrink-0 items-center justify-center rounded-full border border-border/40 bg-card text-[11px] font-bold text-primary shadow-sm"),
    ("flex size-7 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold uppercase text-primary",
     "flex size-7 items-center justify-center rounded-full bg-primary/10 text-sm font-bold uppercase text-primary"),
    ("flex size-6 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-bold capitalize text-muted-foreground",
     "flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold capitalize text-muted-foreground"),
    ("size-1.5 animate-bounce rounded-lg", "size-1.5 animate-bounce rounded-full"),
    ("size-16 rounded-lg border-4 border-border", "size-16 rounded-full border-4 border-border"),
    ("flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground",
     "flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"),
    ("flex size-20 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-xl",
     "flex size-20 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-xl"),
    ("mx-auto mb-6 flex size-16 items-center justify-center rounded-lg bg-primary text-3xl font-bold text-primary-foreground",
     "mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-primary text-3xl font-bold text-primary-foreground"),
    ("flex size-24 items-center justify-center rounded-lg bg-primary text-4xl font-black text-primary-foreground shadow-xl",
     "flex size-24 items-center justify-center rounded-full bg-primary text-4xl font-black text-primary-foreground shadow-xl"),
    ("flex size-12 items-center justify-center rounded-lg bg-primary text-lg font-black text-primary-foreground shadow-lg",
     "flex size-12 items-center justify-center rounded-full bg-primary text-lg font-black text-primary-foreground shadow-lg"),
    ("absolute left-0 top-0 z-10 flex size-10 items-center justify-center rounded-lg border-4 border-card bg-card",
     "absolute left-0 top-0 z-10 flex size-10 items-center justify-center rounded-full border-4 border-card bg-card"),
    ("size-10 rounded-lg bg-muted", "size-10 rounded-full bg-muted"),
    ("size-3 rounded-lg bg-", "size-3 rounded-full bg-"),
    ("size-1 shrink-0 rounded-lg bg-primary", "size-1 shrink-0 rounded-full bg-primary"),
    ("rounded-lg border px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider",
     "rounded-full border px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider"),
    ("rounded-lg px-2.5 py-0.5 text-sm font-bold capitalize", "rounded-full px-2.5 py-0.5 text-sm font-bold capitalize"),
    ("rounded-lg px-3 py-1 text-sm font-bold uppercase tracking-wide text-white",
     "rounded-full px-3 py-1 text-sm font-bold uppercase tracking-wide text-white"),
    ("rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-sm font-bold uppercase text-amber-600",
     "rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-sm font-bold uppercase text-amber-600"),
    ("mr-1 rounded-lg border border-border/40 bg-card px-3 py-1 text-sm font-bold uppercase tracking-widest",
     "mr-1 rounded-full border border-border/40 bg-card px-3 py-1 text-sm font-bold uppercase tracking-widest"),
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
