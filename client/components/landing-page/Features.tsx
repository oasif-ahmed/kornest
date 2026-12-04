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

interface FeatureModule {
  icon: LucideIcon;
  iconClass: string;
  title: string;
  description: string;
  capabilities: string[];
}

interface FeatureGroup {
  label: string;
  modules: FeatureModule[];
}

const FEATURE_GROUPS: FeatureGroup[] = [
  {
    label: "Plan & deliver work",
    modules: [
      {
        icon: Briefcase,
        iconClass: "text-primary bg-primary/10 border-primary/20",
        title: "Projects",
        description:
          "Keep every initiative in one place — who's on it, how it's progressing, and when it's due.",
        capabilities: [
          "See if work is on track or needs attention",
          "Add people or whole teams to a project",
          "Follow tasks and sprints tied to each project",
        ],
      },
      {
        icon: List,
        iconClass: "text-violet-600 bg-violet-500/10 border-violet-500/20",
        title: "Backlog & sprints",
        description:
          "Decide what to work on next, then pull items into a sprint your team can focus on.",
        capabilities: [
          "Create, start, and finish sprints",
          "Move work between the backlog and active sprints",
          "Filter by person, work type, or larger initiatives",
        ],
      },
      {
        icon: LayoutGrid,
        iconClass: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        title: "Task board",
        description:
          "Run day-to-day work on a visual board — drag cards as tasks move toward completion.",
        capabilities: [
          "To Do, In Progress, Review, and Done columns",
          "Add owners, priorities, due dates, and attachments",
          "Status updates appear right away for the whole team",
        ],
      },
      {
        icon: BarChart3,
        iconClass: "text-amber-600 bg-amber-500/10 border-amber-500/20",
        title: "Reports",
        description:
          "See how much your team delivers sprint over sprint, and what's still in progress.",
        capabilities: [
          "Summaries of current and past sprints",
          "Track completed work and team pace over time",
          "Drill into any sprint to review its tasks",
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
        title: "Chat",
        description:
          "Message your team inside Kornest — channels for groups and direct chats for one-on-one conversations.",
        capabilities: [
          "Open team channels or private groups",
          "Direct messages with online status",
          "Messages arrive instantly as people send them",
        ],
      },
      {
        icon: Video,
        iconClass: "text-violet-600 bg-violet-500/10 border-violet-500/20",
        title: "Meetings",
        description:
          "Schedule and join video calls with screen sharing, in-call chat, and guest links — no extra meeting app required.",
        capabilities: [
          "Schedule meetings and send invites",
          "HD video, screen sharing, and in-call chat",
          "Guest links and session history",
        ],
      },
      {
        icon: Users,
        iconClass: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
        title: "Teams",
        description:
          "Organize people into departments and groups, invite colleagues, and find anyone on the company roster.",
        capabilities: [
          "Create teams with custom icons and colors",
          "Invite members by email with the right access level",
          "Browse who's online and what team they're on",
        ],
      },
      {
        icon: Megaphone,
        iconClass: "text-rose-600 bg-rose-500/10 border-rose-500/20",
        title: "Noticeboard",
        description:
          "Post company news and updates, and know who has read or responded to important announcements.",
        capabilities: [
          "Feeds for company-wide and department updates",
          "Pin urgent posts or ask people to confirm they've read them",
          "Comments, tags, and optional email alerts",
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
        title: "Docs & planning",
        description:
          "Write specs, notes, and plans in the same workspace where your team tracks and delivers work.",
        capabilities: [
          "Organize documents in folders and collections",
          "Separate views for planning, specs, and archives",
          "Lock sensitive documents with a password",
        ],
      },
      {
        icon: Calendar,
        iconClass: "text-amber-600 bg-amber-500/10 border-amber-500/20",
        title: "Leave management",
        description:
          "Request time off, get manager approval, and see who's away — built into your work calendar.",
        capabilities: [
          "Apply for leave and check your remaining balance",
          "Managers review and approve requests in one queue",
          "Team leave calendar, policies, and reports",
        ],
      },
    ],
  },
];

const Features = () => {
  return (
    <section id="features" className="relative overflow-hidden bg-background py-12 md:py-16">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.2)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.2)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,black,transparent)]" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
            <Shield className="size-3.5" />
            Production platform
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-5xl">
            Everything your team needs, already included
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
            Plan projects, chat with colleagues, run video calls, share company updates, and manage time off — all in one place, no extra tools required.
          </p>
        </div>

        <div className="space-y-12 md:space-y-14">
          {FEATURE_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="mb-6 flex items-center gap-3">
                <h3 className="text-sm font-bold uppercase tracking-[0.15em] text-muted-foreground">
                  {group.label}
                </h3>
                <div className="h-px flex-1 bg-border/40" />
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {group.modules.map(({ icon: Icon, iconClass, title, description, capabilities }) => (
                  <article
                    key={title}
                    className="group flex flex-col rounded-lg border border-border/40 bg-card/80 p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]"
                  >
                    <div
                      className={cn(
                        "mb-4 flex size-11 items-center justify-center rounded-lg border transition-transform group-hover:scale-105",
                        iconClass
                      )}
                    >
                      <Icon className="size-5" />
                    </div>

                    <h4 className="text-lg font-bold text-foreground">{title}</h4>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p>

                    <ul className="mt-5 space-y-2 border-t border-border/40 pt-5">
                      {capabilities.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;
