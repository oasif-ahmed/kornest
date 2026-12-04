import {
    BarChart3,
    Briefcase,
    Calendar,
    Check,
    FileText,
    LayoutGrid,
    List,
    Megaphone,
    MessageSquare,
    Shield,
    Users,
    Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface ModuleCard {
    icon: LucideIcon;
    iconClass: string;
    accent: string;
    title: string;
    description: string;
    highlights: string[];
    wide?: boolean;
}

interface ModuleGroup {
    label: string;
    modules: ModuleCard[];
}

const MODULE_GROUPS: ModuleGroup[] = [
    {
        label: "Plan & deliver work",
        modules: [
            {
                icon: Briefcase,
                iconClass: "text-primary bg-primary/10 border-primary/20",
                accent: "from-primary/70 via-primary/30 to-transparent",
                title: "Projects",
                description: "Track initiatives with status, progress, due dates, and the people involved.",
                highlights: [
                    "See if work is on track or at risk",
                    "Add people or whole teams to a project",
                    "Follow tasks and sprints under each project",
                ],
            },
            {
                icon: List,
                iconClass: "text-violet-600 bg-violet-500/10 border-violet-500/20",
                accent: "from-violet-500/60 via-violet-500/20 to-transparent",
                title: "Backlog & sprints",
                description: "Plan upcoming work and pull items into focused sprints your team can execute.",
                highlights: [
                    "Prioritized backlog you can reorder",
                    "Drag work into current or future sprints",
                    "Filter by person, type, or only your tasks",
                ],
            },
            {
                icon: LayoutGrid,
                iconClass: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
                accent: "from-emerald-500/60 via-emerald-500/20 to-transparent",
                title: "Scrum board",
                description: "Move cards across To Do, In Progress, Review, and Done as work moves forward.",
                highlights: [
                    "Visual board for the active sprint",
                    "Drag cards to update status quickly",
                    "Priorities, owners, story size, and attachments",
                ],
                wide: true,
            },
            {
                icon: BarChart3,
                iconClass: "text-amber-600 bg-amber-500/10 border-amber-500/20",
                accent: "from-amber-500/60 via-amber-500/20 to-transparent",
                title: "Sprint reports",
                description: "Review how your team delivers over time and what's left in the current sprint.",
                highlights: [
                    "Summaries of past and active sprints",
                    "See team pace sprint over sprint",
                    "Burndown chart on your dashboard",
                ],
            },
        ],
    },
    {
        label: "Work together",
        modules: [
            {
                icon: MessageSquare,
                iconClass: "text-primary bg-primary/10 border-primary/20",
                accent: "from-primary/60 via-primary/20 to-transparent",
                title: "Chat",
                description: "Team channels and direct messages without leaving your workspace.",
                highlights: [
                    "Public and private channels",
                    "Message anyone from the people directory",
                    "Share files and control notifications",
                ],
            },
            {
                icon: Video,
                iconClass: "text-violet-600 bg-violet-500/10 border-violet-500/20",
                accent: "from-violet-500/60 via-violet-500/20 to-transparent",
                title: "Meetings",
                description: "Schedule video calls with screen sharing, recording, and guest access.",
                highlights: [
                    "Scheduled meetings with email invites",
                    "HD video, screen share, and reactions",
                    "Recording available on the Business plan",
                ],
            },
            {
                icon: Users,
                iconClass: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
                accent: "from-emerald-500/60 via-emerald-500/20 to-transparent",
                title: "Teams",
                description: "Organize colleagues into groups, send invites, and browse the company directory.",
                highlights: [
                    "Teams with custom icons and members",
                    "Invite by email as admin or member",
                    "Start a chat from any profile",
                ],
            },
            {
                icon: Megaphone,
                iconClass: "text-rose-600 bg-rose-500/10 border-rose-500/20",
                accent: "from-rose-500/60 via-rose-500/20 to-transparent",
                title: "Noticeboard",
                description: "Share company news and track who has read important updates.",
                highlights: [
                    "Feeds for engineering, HR, and policies",
                    "Pin urgent posts or require acknowledgement",
                    "Comments and optional email alerts",
                ],
            },
        ],
    },
    {
        label: "Docs & people",
        modules: [
            {
                icon: FileText,
                iconClass: "text-primary bg-primary/10 border-primary/20",
                accent: "from-primary/60 via-primary/20 to-transparent",
                title: "Docs & planning",
                description: "Write specs, notes, and plans alongside the work your team delivers.",
                highlights: [
                    "Documents organized in folders",
                    "Views for planning, specs, and archives",
                    "Password-protect sensitive docs",
                ],
            },
            {
                icon: Calendar,
                iconClass: "text-amber-600 bg-amber-500/10 border-amber-500/20",
                accent: "from-amber-500/60 via-amber-500/20 to-transparent",
                title: "Leave management",
                description: "Request time off and see who's away — available on the Business plan.",
                highlights: [
                    "Annual, sick, casual, and parental leave",
                    "Manager or HR approval workflows",
                    "Team leave calendar and policies",
                ],
            },
        ],
    },
];

function ModuleCard({ module }: { module: ModuleCard }) {
    const Icon = module.icon;

    return (
        <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-border/40 bg-card/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
            <div className={cn("h-1 w-full shrink-0 bg-gradient-to-r", module.accent)} />
            <div className="flex flex-1 flex-col p-6 md:p-7">
                <div
                    className={cn(
                        "mb-4 flex size-11 items-center justify-center rounded-lg border transition-transform group-hover:scale-105",
                        module.iconClass
                    )}
                >
                    <Icon className="size-5" />
                </div>
                <h3 className="text-lg font-extrabold tracking-tight text-foreground">{module.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{module.description}</p>
                <ul className="mt-5 space-y-2.5 border-t border-border/40 pt-5">
                    {module.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
                                <Check className="size-3 text-emerald-600" strokeWidth={2.5} />
                            </span>
                            {item}
                        </li>
                    ))}
                </ul>
            </div>
        </article>
    );
}

const CoreModulesBento = () => {
    return (
        <section id="modules" className="relative overflow-hidden bg-background py-12 md:py-16">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.2)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.2)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,black,transparent)]" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="mb-10 max-w-2xl">
                    <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                        <Shield className="size-3.5" />
                        Core modules
                    </div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                        What you get out of the box
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                        Every feature below is part of Kornest — not a separate subscription or integration you have to set up yourself.
                    </p>
                </div>

                <div className="space-y-12 md:space-y-14">
                    {MODULE_GROUPS.map((group) => (
                        <div key={group.label}>
                            <div className="mb-6 flex items-center gap-3">
                                <h3 className="text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">
                                    {group.label}
                                </h3>
                                <div className="h-px flex-1 bg-border/40" />
                            </div>
                            <div
                                className={cn(
                                    "grid gap-5",
                                    group.modules.length === 2 && "grid-cols-1 md:grid-cols-2",
                                    group.modules.length === 4 && "grid-cols-1 md:grid-cols-2",
                                )}
                            >
                                {group.modules.map((module) => (
                                    <ModuleCard key={module.title} module={module} />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default CoreModulesBento;
