import {
    Layers,
    Link2,
    Network,
    Shield,
    Users,
    Zap,
} from "lucide-react";
import { PLATFORM_NAV_MODULES } from "@shared/platformNavModules";

const TOGGLEABLE_MODULES = PLATFORM_NAV_MODULES.filter((m) => !m.locked);

const STATS = [
    { value: String(TOGGLEABLE_MODULES.length), label: "Built-in tools" },
    { value: "1", label: "Shared workspace" },
    { value: "3", label: "Permission levels" },
];

const CONNECTIONS = [
    {
        icon: Layers,
        title: "Your company's private workspace",
        description:
            "Everything your team creates — tasks, messages, documents, and announcements — stays inside your organization. Other companies never see your data.",
    },
    {
        icon: Link2,
        title: "Work stays connected",
        description:
            "Tasks belong to projects and sprints. Documents can link back to the work they describe, so plans and execution stay in sync.",
    },
    {
        icon: Zap,
        title: "Updates happen instantly",
        description:
            "Chat, online status, and meeting activity refresh in real time. You see changes as they happen without reloading the page.",
    },
    {
        icon: Shield,
        title: "Plans that grow with you",
        description:
            "Start with essentials like tasks and sprints on the free Starter plan. Upgrade to add chat, video, docs, and HR when your team needs them.",
    },
    {
        icon: Users,
        title: "Clear roles for everyone",
        description:
            "Owners manage billing and settings. Admins help run the organization. Members focus on their day-to-day work — all on one roster.",
    },
];

const UnifiedCanvas = () => {
    return (
        <section className="relative overflow-hidden py-12 md:py-16">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-xs backdrop-blur-sm">
                    <div className="h-1 w-full bg-gradient-to-r from-primary/80 via-primary/40 to-violet-500/40" />

                    <div className="grid gap-10 p-4 md:p-10 lg:grid-cols-2 lg:gap-12 lg:p-12">
                        <div>
                            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-extrabold uppercase tracking-widest text-primary">
                                <Network className="size-3.5" />
                                One workspace
                            </div>

                            <h2 className="mb-4 text-3xl font-extrabold leading-tight tracking-tight text-foreground md:text-4xl">
                                Everything works together — not as separate apps
                            </h2>

                            <p className="mb-8 text-base leading-relaxed text-muted-foreground">
                                Your dashboard, task boards, chat, meetings, documents, and leave tools all live in the same place. Sign in once, and your whole team shares the same workspace.
                            </p>

                            <div className="mb-8 grid grid-cols-3 gap-1 lg:gap-4">
                                {STATS.map((stat) => (
                                    <div
                                        key={stat.label}
                                        className="rounded-lg border border-border/40 bg-muted/25 p-0.5 lg:p-4 text-center"
                                    >
                                        <div className="text-xl font-extrabold text-primary md:text-3xl">{stat.value}</div>
                                        <div className="mt-1 text-sm font-semibold text-muted-foreground">{stat.label}</div>
                                    </div>
                                ))}
                            </div>

                            <p className="mb-3 text-sm font-semibold text-foreground">Tools included in your workspace:</p>
                            <div className="flex flex-wrap gap-2">
                                {TOGGLEABLE_MODULES.map((module) => (
                                    <span
                                        key={module.id}
                                        className="inline-flex items-center rounded-lg border border-border/40 bg-background/80 px-3 py-1.5 text-sm font-medium text-muted-foreground"
                                    >
                                        {module.name}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-4">
                            {CONNECTIONS.map(({ icon: Icon, title, description }) => (
                                <div
                                    key={title}
                                    className="rounded-lg border border-border/40 bg-muted/20 p-5 transition-colors hover:border-primary/20 hover:bg-muted/30"
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                                            <Icon className="size-4 text-primary" />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-bold text-foreground">{title}</h3>
                                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default UnifiedCanvas;
