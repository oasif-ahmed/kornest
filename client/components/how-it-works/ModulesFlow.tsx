import {
    Briefcase,
    CalendarCheck,
    FileText,
    LayoutGrid,
    MessageSquare,
    Network,
    Video,
} from "lucide-react";
import { PLATFORM_NAV_MODULES } from "@shared/platformNavModules";
import type { LucideIcon } from "lucide-react";

const TOGGLEABLE_MODULES = PLATFORM_NAV_MODULES.filter((m) => !m.locked);

interface ConnectionModule {
    icon: LucideIcon;
    name: string;
    description: string;
    connectsTo: string[];
}

const connections: ConnectionModule[] = [
    {
        icon: LayoutGrid,
        name: "Backlog & Scrum board",
        description: "Plan work in the backlog, run it on the board, and review progress in Reports — all tied to the same tasks.",
        connectsTo: ["Projects", "Reports", "Dashboard"],
    },
    {
        icon: MessageSquare,
        name: "Chat",
        description: "Talk to teammates in channels or direct messages while your tasks and projects live in the same workspace.",
        connectsTo: ["Teams", "Projects"],
    },
    {
        icon: FileText,
        name: "Docs & planning",
        description: "Write specs and notes that can link back to the tasks and sprints they relate to.",
        connectsTo: ["Backlog", "Scrum Board"],
    },
    {
        icon: Video,
        name: "Meetings",
        description: "Schedule calls for standups, reviews, and team check-ins — with screen sharing and guest links built in.",
        connectsTo: ["Teams", "Meetings"],
    },
    {
        icon: Briefcase,
        name: "Projects",
        description: "Group related tasks and sprints under a project so everyone sees progress in one place.",
        connectsTo: ["Backlog", "Reports"],
    },
    {
        icon: CalendarCheck,
        name: "Leave management",
        description: "Request time off and see who is away on the team calendar — available on the Business plan.",
        connectsTo: ["Teams", "Dashboard"],
    },
];

const ModulesFlow = () => {
    return (
        <section className="relative overflow-hidden bg-background py-12 md:py-16">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.2)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.2)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,black,transparent)]" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="mb-10 max-w-2xl">
                    <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                        <Network className="size-3.5" />
                        Connected tools
                    </div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                        Everything works together
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                        Your planning, chat, docs, video, and HR tools share one workspace — so your team does not have to copy context between apps.
                    </p>
                </div>

                <div className="mb-10 rounded-lg border border-border/40 bg-card/90 p-6 text-center shadow-sm md:p-8">
                    <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                        <Network className="size-7 text-primary" />
                    </div>
                    <p className="text-lg font-bold text-foreground">Kornest workspace</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {TOGGLEABLE_MODULES.length} built-in tools · one login · one company roster
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                        {TOGGLEABLE_MODULES.map((module) => (
                            <span
                                key={module.id}
                                className="rounded-lg border border-border/40 bg-muted/30 px-3 py-1.5 text-sm font-medium text-muted-foreground"
                            >
                                {module.name}
                            </span>
                        ))}
                    </div>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                    {connections.map((mod) => (
                        <div
                            key={mod.name}
                            className="group rounded-lg border border-border/40 bg-card/80 p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)] md:p-7"
                        >
                            <div className="flex items-start gap-4">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 transition-transform group-hover:scale-105">
                                    <mod.icon className="size-5 text-primary" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h3 className="mb-1 text-base font-bold text-foreground">{mod.name}</h3>
                                    <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{mod.description}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm font-semibold text-muted-foreground">Works with</span>
                                        {mod.connectsTo.map((target) => (
                                            <span
                                                key={target}
                                                className="rounded-lg bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary"
                                            >
                                                {target}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default ModulesFlow;
