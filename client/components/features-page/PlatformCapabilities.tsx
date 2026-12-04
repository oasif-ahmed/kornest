import { Layers, Lock, Moon, RefreshCw, Shield, Video } from "lucide-react";

const capabilities = [
    {
        icon: RefreshCw,
        title: "Live updates",
        description:
            "Chat messages, online status, and board changes refresh automatically — no need to reload the page.",
    },
    {
        icon: Layers,
        title: "One shared workspace",
        description:
            "Your tasks, messages, documents, and announcements all live in the same company workspace.",
    },
    {
        icon: Lock,
        title: "Clear permissions",
        description:
            "Owners manage billing and settings. Admins help run the org. Members focus on their daily work.",
    },
    {
        icon: Moon,
        title: "Light & dark mode",
        description:
            "Switch themes across the entire app — boards, chat, docs, and settings all follow your preference.",
    },
    {
        icon: Shield,
        title: "Plans that scale",
        description:
            "Start free with tasks and sprints. Upgrade to add chat, video, docs, and HR when your team grows.",
    },
    {
        icon: Video,
        title: "Built-in video",
        description:
            "Host meetings and persistent rooms with screen sharing, captions, and guest links — no Zoom tab required.",
    },
];

const PlatformCapabilities = () => {
    return (
        <section className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
            <div className="pointer-events-none absolute left-1/4 top-1/4 size-96 rounded-lg bg-primary/5 blur-3xl" />
            <div className="pointer-events-none absolute bottom-1/4 right-1/4 size-96 rounded-lg bg-blue-500/5 blur-3xl" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="mb-10 max-w-2xl">
                    <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-widest text-primary">
                        <Shield className="size-3.5" />
                        Why teams choose Kornest
                    </div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                        Built as one product, not a patchwork
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                        Sign in once and your whole team shares the same tools, permissions, and workspace — from sprint planning to time off.
                    </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {capabilities.map((cap) => (
                        <div
                            key={cap.title}
                            className="group rounded-lg border border-border/40 bg-card/80 p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]"
                        >
                            <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-primary/10 transition-transform group-hover:scale-105">
                                <cap.icon className="size-5 text-primary" />
                            </div>
                            <h3 className="mb-2 text-base font-bold text-foreground">{cap.title}</h3>
                            <p className="text-sm leading-relaxed text-muted-foreground">{cap.description}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default PlatformCapabilities;
