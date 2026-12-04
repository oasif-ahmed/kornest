import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/shared/Logo';
import { useAuth } from '@/hooks/useAuth';

const Navbar = ({ compact = false }: { compact?: boolean }) => {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const handleLogout = () => {
        logout();
        setIsMobileMenuOpen(false);
        navigate('/login');
    };

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 20);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const navLinks = [
        { label: 'Product', href: '/product', type: 'link' },
        { label: 'Features', href: '/features', type: 'link' },
        { label: 'Pricing', href: '/pricing', type: 'link' },
        { label: 'How it Works', href: '/how-it-works', type: 'link' },
    ];

    return (
        <header
            className={cn(
                "fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300 ease-in-out",
                compact
                    ? "h-14 bg-background/95 backdrop-blur-md border-b border-border/40 shadow-sm"
                    : isScrolled
                      ? "h-16 bg-background/80 backdrop-blur-md border-b border-border/40 shadow-sm"
                      : "h-16 bg-transparent border-b border-transparent md:h-[4.5rem]"
            )}
        >
            <div className="max-w-9xl mx-auto h-full flex items-center justify-between px-6 lg:px-8">

                {/* Logo Section */}
                <Logo size={compact ? "sm" : "md"} className="group-hover:opacity-90 transition-opacity" />

                {/* Desktop Navigation Links */}
                <nav className="hidden md:flex items-center gap-8 h-full">
                    {navLinks.map((link, idx) => {
                        const isActive = pathname === link.href;
                        const className = cn(
                            "relative text-sm font-semibold transition-colors duration-200 py-2 group",
                            isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                        );
                        const renderUnderline = () => (
                            <span
                                className={cn(
                                    "absolute bottom-0 left-0 w-full h-[2px] bg-primary transition-transform duration-300 origin-left ease-out",
                                    isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                                )}
                            />
                        );

                        return link.type === 'link' ? (
                            <Link key={idx} to={link.href} className={className}>
                                {link.label}
                                {renderUnderline()}
                            </Link>
                        ) : (
                            <a key={idx} href={link.href} className={className}>
                                {link.label}
                                {renderUnderline()}
                            </a>
                        );
                    })}
                </nav>

                {/* Desktop CTA Action Buttons */}
                <div className="hidden md:flex items-center gap-4">
                    {user ? (
                        <>
                            <Link
                                to="/dashboard"
                                className="text-sm font-bold text-foreground px-4 py-2 hover:bg-muted rounded-lg transition-colors duration-200"
                            >
                                Dashboard
                            </Link>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="text-sm font-bold text-primary-foreground bg-primary px-5 py-2.5 rounded-lg hover:bg-primary/95 transition-all shadow-md shadow-primary/10 hover:-translate-y-0.5"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="text-sm font-bold text-foreground px-4 py-2 hover:bg-muted rounded-lg transition-colors duration-200"
                            >
                                Log in
                            </Link>
                            <Link
                                to="/signup"
                                className="text-sm font-bold text-primary-foreground bg-primary px-5 py-2.5 rounded-lg hover:bg-primary/95 transition-all shadow-md shadow-primary/10 hover:-translate-y-0.5"
                            >
                                Get started free
                            </Link>
                        </>
                    )}
                </div>

                {/* Mobile Menu Toggle */}
                <button
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    className="flex md:hidden p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors"
                    aria-label="Toggle navigation menu"
                >
                    {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </div>

            {/* Mobile Dropdown Drawer */}
            <div
                className={`absolute top-full left-0 w-full bg-card border-b border-border/40 px-6 py-6 flex flex-col gap-5 shadow-xl transition-all duration-300 ease-in-out md:hidden ${isMobileMenuOpen
                    ? 'opacity-100 translate-y-0 visible'
                    : 'opacity-0 -translate-y-4 invisible'
                    }`}
            >
                {navLinks.map((link, idx) => {
                    const isActive = pathname === link.href;
                    const mobileLinkClass = cn(
                        "text-base font-semibold transition-colors border-l-2 pl-3",
                        isActive
                            ? "text-foreground border-primary"
                            : "text-muted-foreground hover:text-foreground border-transparent"
                    );

                    return link.type === 'link' ? (
                        <Link
                            key={idx}
                            to={link.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={mobileLinkClass}
                        >
                            {link.label}
                        </Link>
                    ) : (
                        <a
                            key={idx}
                            href={link.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={mobileLinkClass}
                        >
                            {link.label}
                        </a>
                    );
                })}
                <hr className="border-border/40 my-1" />
                <div className="flex flex-col gap-3">
                    {user ? (
                        <>
                            <Link
                                to="/dashboard"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="w-full text-center text-sm font-bold text-foreground py-3 hover:bg-muted rounded-lg transition-colors"
                            >
                                Dashboard
                            </Link>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="w-full text-center text-sm font-bold text-foreground bg-primary py-3 rounded-lg hover:bg-primary/95 transition-all shadow-md shadow-primary/10"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="w-full text-center text-sm font-bold text-foreground py-3 hover:bg-muted rounded-lg transition-colors"
                            >
                                Log in
                            </Link>
                            <Link
                                to="/signup"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="w-full text-center text-sm font-bold text-foreground bg-primary py-3 rounded-lg hover:bg-primary/95 transition-all shadow-md shadow-primary/10"
                            >
                                Get started free
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Navbar;