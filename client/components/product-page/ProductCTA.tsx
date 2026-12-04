import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const ProductCTA = () => {
    return (
        <section className="bg-muted/20 py-12 md:py-16">
            <div className="mx-auto w-full max-w-9xl px-6 lg:px-8">
                <div className="flex flex-col items-center justify-between gap-8 rounded-lg border border-border/40 bg-card p-8 shadow-[0_1px_3px_rgba(15,23,42,0.03)] md:p-10 lg:flex-row">
                    <div className="text-center lg:text-left">
                        <h2 className="mb-2 text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
                            Ready to unify your workspace?
                        </h2>
                        <p className="max-w-md text-sm text-muted-foreground md:text-base">
                            Free starter tier. No credit card. Upgrade when your team needs sprints, HR, and video.
                        </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-3 sm:flex-row">
                        <Link
                            to="/pricing"
                            className="flex h-11 w-full items-center justify-center px-6 text-sm font-bold text-muted-foreground transition-colors hover:text-foreground sm:w-auto"
                        >
                            View pricing
                        </Link>
                        <Link
                            to="/signup"
                            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-7 text-sm font-bold text-primary-foreground shadow-md shadow-primary/15 transition-all hover:-translate-y-0.5 hover:bg-primary/95 sm:w-auto"
                        >
                            Get started free
                            <ArrowRight className="size-4" />
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ProductCTA;
