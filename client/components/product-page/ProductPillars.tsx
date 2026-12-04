import { Kanban, MessageSquare, Users } from "lucide-react";

const pillars = [
    {
        icon: Kanban,
        label: "Plan",
        tagline: "From backlog to burndown",
        description: "Sprint boards, backlog grooming, project portfolios, and velocity reports — all in one planning layer.",
        items: ["Scrum & Kanban boards", "Backlog prioritization", "Burndown & velocity", "Project portfolios"],
        accent: "from-primary/15 to-primary/5",
    },
    {
        icon: MessageSquare,
        label: "Collaborate",
        tagline: "Stay in context",
        description: "Chat threads, collaborative docs, video meetings, and noticeboard announcements without leaving your workspace.",
        items: ["Real-time chat", "TipTap docs editor", "Video meetings", "Company noticeboard"],
        accent: "from-blue-500/15 to-primary/5",
    },
    {
        icon: Users,
        label: "Operate",
        tagline: "Run the organization",
        description: "Teams, roles, leave management, and HR approvals integrated directly where your delivery work happens.",
        items: ["Team & role management", "Leave requests & approvals", "Holiday calendars", "Admin controls"],
        accent: "from-emerald-500/15 to-emerald-500/5",
    },
];

const ProductPillars = () => {
    return (
        <section className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-[300px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-primary/5 blur-[100px]" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                    <div className="max-w-xl">
                        <p className="mb-3 text-sm font-extrabold uppercase tracking-[0.2em] text-primary">Product pillars</p>
                        <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-foreground md:text-4xl">
                            Three layers.<br />One operating system.
                        </h2>
                    </div>
                    <p className="max-w-sm text-sm leading-relaxed text-muted-foreground md:text-right">
                        Every module maps to how modern teams actually work — plan delivery, collaborate in real time, and operate the org.
                    </p>
                </div>

                <div className="grid gap-5 md:grid-cols-3">
                    {pillars.map((pillar, i) => (
                        <div
                            key={pillar.label}
                            className="group relative overflow-hidden rounded-lg border border-border/40 bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]"
                        >
                            <div className={`absolute inset-0 bg-gradient-to-b ${pillar.accent} opacity-0 transition-opacity duration-300 group-hover:opacity-100`} />
                            <div className="relative p-7 md:p-8">
                                <div className="mb-6 flex items-center justify-between">
                                    <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 transition-transform group-hover:scale-105">
                                        <pillar.icon className="size-5 text-primary" />
                                    </div>
                                    <span className="text-sm font-extrabold tracking-widest text-muted-foreground/50">
                                        0{i + 1}
                                    </span>
                                </div>
                                <h3 className="mb-1 text-xl font-extrabold text-foreground">{pillar.label}</h3>
                                <p className="mb-3 text-sm font-bold text-primary">{pillar.tagline}</p>
                                <p className="mb-6 text-sm leading-relaxed text-muted-foreground">{pillar.description}</p>
                                <ul className="space-y-2 border-t border-border/30 pt-5">
                                    {pillar.items.map((item) => (
                                        <li key={item} className="flex items-center gap-2 text-sm font-medium text-foreground">
                                            <span className="size-1 shrink-0 rounded-full bg-primary" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default ProductPillars;
