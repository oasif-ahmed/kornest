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
    Sparkles,
    Users,
    Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface ShowcaseModule {
    icon: LucideIcon;
    iconClass: string;
    accent: string;
    title: string;
    description: string;
    highlights: string[];
}

interface ShowcaseGroup {
    label: string;
    modules: ShowcaseModule[];
}

const SHOWCASE_GROUPS: ShowcaseGroup[] = [
    {
        label: "Plan & deliver work",
        modules: [
            {
                icon: Briefcase,
                iconClass: "text-primary bg-primary/10 border-primary/20",
                accent: "from-primary/70 via-primary/30 to-transparent",
                title: "Projects",
                description:
                    "See every initiative in one place — who's involved, how it's going, and when it's due.",
                highlights: [
                    "Know at a glance if work is on track or at risk",
                    "Add individual people or whole teams to a project",
                    "Progress updates as related tasks are completed",
                    "Keep all project work together in one workspace",
                ],
            },
            {
                icon: List,
                iconClass: "text-violet-600 bg-violet-500/10 border-violet-500/20",
                accent: "from-violet-500/60 via-violet-500/20 to-transparent",
                title: "Backlog & sprints",
                description:
                    "Plan what comes next, then pull the right work into a focused sprint your team can execute.",
                highlights: [
                    "Keep a prioritized list of upcoming work",
                    "Drag tasks into the current or next sprint",
                    "See which sprint is running, planned, or finished",
                    "Filter by person, work type, or only your tasks",
                ],
            },
            {
                icon: LayoutGrid,
                iconClass: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
                accent: "from-emerald-500/60 via-emerald-500/20 to-transparent",
                title: "Scrum board",
                description:
                    "Run your active sprint on a visual board — move cards as work goes from idea to done.",
                highlights: [
                    "Four clear stages: To Do, In Progress, Review, Done",
                    "Drag cards to update status in seconds",
                    "Track bugs, features, and larger initiatives together",
                    "Set priority, owners, story size, and file attachments",
                ],
            },
            {
                icon: BarChart3,
                iconClass: "text-amber-600 bg-amber-500/10 border-amber-500/20",
                accent: "from-amber-500/60 via-amber-500/20 to-transparent",
                title: "Sprint reports",
                description:
                    "Understand how your team is delivering — past sprints, current progress, and what's left to finish.",
                highlights: [
                    "Summaries of active, upcoming, and completed sprints",
                    "See how much work your team finishes each sprint",
                    "Open any sprint to review its full task list",
                    "Burndown chart on your dashboard for the current sprint",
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
                description:
                    "Talk to your team inside Kornest — no need to switch to a separate messaging app.",
                highlights: [
                    "Team channels plus private groups for smaller conversations",
                    "Message anyone directly from the people directory",
                    "See when colleagues are online or typing a reply",
                    "Share files and choose how you want to be notified",
                ],
            },
            {
                icon: Video,
                iconClass: "text-violet-600 bg-violet-500/10 border-violet-500/20",
                accent: "from-violet-500/60 via-violet-500/20 to-transparent",
                title: "Meetings",
                description:
                    "Schedule video calls or join from the dashboard — with screen sharing and guest access built in.",
                highlights: [
                    "Schedule meetings and resend invites when needed",
                    "HD video, screen sharing, and quick reactions",
                    "In-call chat, hand raise, and live captions",
                    "Meeting recording available on the Business plan",
                ],
            },
            {
                icon: Users,
                iconClass: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
                accent: "from-emerald-500/60 via-emerald-500/20 to-transparent",
                title: "Teams",
                description:
                    "Organize people into departments and groups, invite new colleagues, and find anyone quickly.",
                highlights: [
                    "Create teams with their own icon, color, and members",
                    "Invite people by email as an admin or regular member",
                    "Search the company directory and filter by team",
                    "Start a direct chat from any colleague's profile",
                ],
            },
            {
                icon: Megaphone,
                iconClass: "text-rose-600 bg-rose-500/10 border-rose-500/20",
                accent: "from-rose-500/60 via-rose-500/20 to-transparent",
                title: "Noticeboard",
                description:
                    "Share company updates in one place and see who has read or acknowledged important posts.",
                highlights: [
                    "Separate feeds for engineering, HR, policies, and operations",
                    "Pin posts, mark them urgent, or require a response",
                    "Readers can mark as read or confirm they've seen it",
                    "Add comments, tags, and optional email alerts when you publish",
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
                description:
                    "Write specs, meeting notes, and plans in the same workspace where your team gets work done.",
                highlights: [
                    "Organize documents in folders and collections",
                    "Browse planning docs, specs, or archived material",
                    "Full rich-text editing for team documents",
                    "Password-protect sensitive docs when needed",
                ],
            },
            {
                icon: Calendar,
                iconClass: "text-amber-600 bg-amber-500/10 border-amber-500/20",
                accent: "from-amber-500/60 via-amber-500/20 to-transparent",
                title: "Leave management",
                description:
                    "Request time off, get approvals, and see who's away — without juggling a separate HR system.",
                highlights: [
                    "Annual, sick, casual, and parental leave types",
                    "Approvals routed to a manager or HR, based on policy",
                    "Request half days and note who covers your work",
                    "Team leave calendar, policies, and downloadable reports",
                ],
            },
        ],
    },
];

function ShowcaseCard({ module }: { module: ShowcaseModule }) {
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

                <h3 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">{module.title}</h3>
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

const ProductShowcase = () => {
    return (
        <section className="relative overflow-hidden bg-background py-12 md:py-16">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,hsl(var(--primary)/0.06),transparent)]" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="mb-10 max-w-2xl">
                    <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                        <Sparkles className="size-3.5" />
                        What&apos;s included
                    </div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                        Built-in tools your team uses every day
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                        From planning projects to booking leave — these are the real features inside Kornest, not separate apps you have to wire together.
                    </p>
                </div>

                <div className="space-y-12 md:space-y-14">
                    {SHOWCASE_GROUPS.map((group) => (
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
                                    group.modules.length === 1 && "grid-cols-1",
                                    group.modules.length === 2 && "grid-cols-1 md:grid-cols-2",
                                    group.modules.length === 3 && "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
                                    group.modules.length >= 4 && "grid-cols-1 md:grid-cols-2"
                                )}
                            >
                                {group.modules.map((module) => (
                                    <ShowcaseCard key={module.title} module={module} />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default ProductShowcase;
