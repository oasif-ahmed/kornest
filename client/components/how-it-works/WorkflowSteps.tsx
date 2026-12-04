import { Building2, Check, Kanban, Rocket, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface WorkflowStep {
    step: string;
    icon: LucideIcon;
    title: string;
    description: string;
    highlights: string[];
}

const steps: WorkflowStep[] = [
    {
        step: "01",
        icon: Building2,
        title: "Create your workspace",
        description:
            "Sign up and name your company workspace. Everything your team creates stays private to your organization.",
        highlights: [
            "Quick signup with your work email",
            "One shared workspace for your whole company",
            "New accounts include a 30-day Business trial",
        ],
    },
    {
        step: "02",
        icon: Users,
        title: "Invite your team",
        description:
            "Bring colleagues into the workspace and give them the right level of access from day one.",
        highlights: [
            "Send invites by email from the Teams page",
            "Choose admin or member for each person",
            "Organize people into teams for projects and chat",
        ],
    },
    {
        step: "03",
        icon: Kanban,
        title: "Plan and run sprints",
        description:
            "Turn ideas into a backlog, pull work into a sprint, and move cards forward on the Scrum board.",
        highlights: [
            "Build and prioritize your backlog",
            "Start sprints and assign work to the team",
            "Track tasks across To Do, In Progress, Review, and Done",
        ],
    },
    {
        step: "04",
        icon: Rocket,
        title: "Collaborate and deliver",
        description:
            "Once work is underway, your team can communicate, meet, document, and share updates in the same app.",
        highlights: [
            "Chat in channels or message someone directly",
            "Schedule meetings and join video calls",
            "Write docs and post company news on the Noticeboard",
        ],
    },
];

const WorkflowSteps = () => {
    return (
        <section id="workflow" className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
            <div className="pointer-events-none absolute left-1/4 top-1/4 size-96 rounded-lg bg-primary/5 blur-3xl" />
            <div className="pointer-events-none absolute bottom-1/4 right-1/4 size-96 rounded-lg bg-blue-500/5 blur-3xl" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="mb-10 max-w-2xl">
                    <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                        <Rocket className="size-3.5" />
                        Step by step
                    </div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                        Up and running in minutes
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                        Here is what getting started actually looks like — from creating your workspace to running your first sprint with the whole team.
                    </p>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                    {steps.map((item) => (
                        <article
                            key={item.step}
                            className="group rounded-lg border border-border/40 bg-card/80 p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)] md:p-8"
                        >
                            <div className="mb-6 flex items-start gap-4">
                                <div className="flex shrink-0 flex-col items-center gap-2">
                                    <span className="text-sm font-extrabold tracking-widest text-primary">{item.step}</span>
                                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 transition-transform group-hover:scale-105">
                                        <item.icon className="size-5 text-primary" />
                                    </div>
                                </div>
                                <div>
                                    <h3 className="mb-2 text-lg font-bold text-foreground">{item.title}</h3>
                                    <p className="text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                                </div>
                            </div>
                            <ul className="space-y-2.5 border-t border-border/40 pt-5">
                                {item.highlights.map((highlight) => (
                                    <li key={highlight} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
                                            <Check className="size-3 text-emerald-600" strokeWidth={2.5} />
                                        </span>
                                        {highlight}
                                    </li>
                                ))}
                            </ul>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default WorkflowSteps;
