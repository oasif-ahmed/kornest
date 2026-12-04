import { Twitter, Linkedin, Github } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/shared/Logo'
import { BRAND_EMAIL } from '@shared/brand'

const Footer = () => {
    return (
        <footer className="border-t border-border/40 bg-background py-12 text-muted-foreground md:py-14">
            <div className="mx-auto grid w-full max-w-9xl grid-cols-1 gap-10 border-b border-border/40 px-6 pb-10 mb-6 md:grid-cols-5 lg:px-8">
                <div className="md:col-span-2">
                    <div className="mb-4">
                        <Logo size="md" />
                    </div>
                    <p className="text-sm leading-relaxed max-w-sm">The high-stability work OS for teams that want to move fast. Sprints, documents, meetings, HR policies, and real-time chat — fully unified.</p>
                </div>
                <div>
                    <h4 className="text-foreground font-semibold mb-4 tracking-wide text-sm uppercase">Product</h4>
                    <ul className="space-y-2 text-sm">
                        <li><Link to="/product" className="hover:text-foreground transition-colors">Product</Link></li>
                        <li><Link to="/features" className="hover:text-foreground transition-colors">Features</Link></li>
                        <li><Link to="/pricing" className="hover:text-foreground transition-colors">Pricing</Link></li>
                        <li><Link to="/changelog" className="hover:text-foreground transition-colors">Changelog</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-foreground font-semibold mb-4 tracking-wide text-sm uppercase">Company</h4>
                    <ul className="space-y-2 text-sm">
                        <li><Link to="/about" className="hover:text-foreground transition-colors">About</Link></li>
                        <li><Link to="/blog" className="hover:text-foreground transition-colors">Blog</Link></li>
                        <li><Link to="/careers" className="hover:text-foreground transition-colors">Careers</Link></li>
                        <li><a href={`mailto:${BRAND_EMAIL.support}`} className="hover:text-foreground transition-colors">Contact support</a></li>
                        <li><a href={`mailto:${BRAND_EMAIL.sales}`} className="hover:text-foreground transition-colors">Sales</a></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-foreground font-semibold mb-4 tracking-wide text-sm uppercase">Legal</h4>
                    <ul className="space-y-2 text-sm">
                        <li><Link to="/privacy" className="hover:text-foreground transition-colors">Privacy</Link></li>
                        <li><Link to="/terms" className="hover:text-foreground transition-colors">Terms</Link></li>
                        <li><Link to="/security" className="hover:text-foreground transition-colors">Security</Link></li>
                    </ul>
                </div>
            </div>
            <div className="mx-auto flex w-full max-w-9xl flex-col items-center justify-between gap-4 px-6 text-sm sm:flex-row lg:px-8">
                <p>© 2026 Kornest. All rights reserved.</p>
                <div className="flex items-center gap-4">
                    <Twitter className="w-4 h-4 hover:text-foreground cursor-pointer transition-colors" />
                    <Linkedin className="w-4 h-4 hover:text-foreground cursor-pointer transition-colors" />
                    <Github className="w-4 h-4 hover:text-foreground cursor-pointer transition-colors" />
                </div>
            </div>
        </footer>
    )
}

export default Footer