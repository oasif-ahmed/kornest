import { ArrowRight, CheckCircle, Zap } from "lucide-react";
import { Link } from "react-router-dom";

const highlights = [
    "Sprints & backlog in one view",
    "Built-in video meetings",
    "HR & leave alongside delivery",
];

const ProductHero = () => {
    return (
        <section className="relative overflow-hidden bg-background pt-24 pb-12 md:pt-28 md:pb-16">
            <div className="pointer-events-none absolute right-0 top-0 h-full w-[55%] bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/8 via-transparent to-transparent" />
            <div className="pointer-events-none absolute bottom-0 left-0 size-[400px] rounded-lg bg-blue-500/5 blur-[120px]" />

            <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
                    <div className="text-left">
                        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-extrabold uppercase tracking-widest text-primary">
                            <Zap className="size-3.5" fill="currentColor" />
                            The Kornest platform
                        </div>

                        <h1 className="mb-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground md:text-5xl lg:text-6xl">
                            One canvas for{" "}
                            <span className="bg-gradient-to-r from-primary to-primary bg-clip-text text-transparent">
                                your entire org
                            </span>
                        </h1>

                        <p className="mb-8 max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
                            Kornest replaces the patchwork of Jira, Slack, Notion, Zoom, and HR tools with a single, precision-engineered workspace built for fast-shipping engineering teams.
                        </p>

                        <ul className="mb-8 space-y-3">
                            {highlights.map((item) => (
                                <li key={item} className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                                    <CheckCircle className="size-4 shrink-0 text-success" />
                                    {item}
                                </li>
                            ))}
                        </ul>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <Link
                                to="/signup"
                                className="flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-7 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/95"
                            >
                                Start for free
                                <ArrowRight className="size-4" />
                            </Link>
                            <Link
                                to="/features"
                                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-border/60 text-sm font-bold text-foreground transition-all hover:bg-muted"
                            >
                                Browse all features
                            </Link>
                        </div>
                    </div>

                    <div className="relative hidden lg:block">
                        <div className="pointer-events-none absolute -inset-4 rounded-lg bg-gradient-to-br from-primary/10 to-transparent blur-2xl" />
                        <div className="relative rounded-lg border border-border/40 bg-gradient-to-b from-border/40 via-border/10 to-transparent p-1.5 shadow-[0_24px_60px_rgba(15,23,42,0.12)]">
                            <div className="overflow-hidden rounded-lg border border-border/40 bg-card">
                                <div className="flex items-center gap-1.5 border-b border-border/30 bg-muted/40 px-4 py-2.5">
                                    <div className="size-2.5 rounded-full bg-rose-500/40" />
                                    <div className="size-2.5 rounded-full bg-amber-500/40" />
                                    <div className="size-2.5 rounded-full bg-emerald-500/40" />
                                    <span className="ml-2 font-mono text-sm text-muted-foreground">kornest.com/workspace</span>
                                </div>
                                <img
                                    src="/dashboard-preview.png"
                                    alt="Kornest workspace"
                                    className="block w-full object-cover opacity-95"
                                />
                            </div>
                        </div>
                        <div className="absolute -left-6 top-1/4 rounded-lg border border-border/40 bg-card/90 px-4 py-3 shadow-lg backdrop-blur-md">
                            <div className="text-2xl font-extrabold text-primary">8+</div>
                            <div className="text-sm font-semibold text-muted-foreground">Unified modules</div>
                        </div>
                        <div className="absolute -right-4 bottom-1/4 rounded-lg border border-border/40 bg-card/90 px-4 py-3 shadow-lg backdrop-blur-md">
                            <div className="text-2xl font-extrabold text-emerald-500">0</div>
                            <div className="text-sm font-semibold text-muted-foreground">Context switches</div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ProductHero;
