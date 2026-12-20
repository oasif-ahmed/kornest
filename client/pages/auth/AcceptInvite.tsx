import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getPostLoginPath } from "@/lib/authRouting";
import type { User } from "@/contexts/AuthContext";
import { 
  User as UserIcon, 
  Lock, 
  Eye, 
  EyeOff, 
  Loader2, 
  Building2, 
  Users,
  CheckCircle,
  XCircle,
  ArrowRight
} from "lucide-react";
import { Logo } from "@/components/shared/Logo";

export default function AcceptInvite() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { login: authLogin } = useAuth();
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [inviteData, setInviteData] = useState<{
    email: string;
    organizationName: string;
    role: string;
    expiresAt: string;
    hasAccount?: boolean;
    alreadyMember?: boolean;
    inOtherOrganization?: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ title: string; message: string } | null>(null);

  const isExistingAccount = Boolean(
    inviteData?.hasAccount && !inviteData.alreadyMember && !inviteData.inOtherOrganization
  );
  
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    password: "",
    confirmPassword: "",
  });

  const token = searchParams.get("token");

  useEffect(() => {
    if (token) {
      fetchInviteDetails();
    } else {
      setError("Invalid invite link");
      setIsLoading(false);
    }
  }, [token]);

  const fetchInviteDetails = async () => {
    try {
      const response = await fetch(`/api/auth/invite?token=${token}`);
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Invalid invite");
      }

      const data = await response.json();
      setInviteData(data);

      if (data.alreadyMember) {
        setBlocked({
          title: "Already a member",
          message: `This email is already part of ${data.organizationName}. Please log in to continue.`,
        });
      } else if (data.inOtherOrganization) {
        setBlocked({
          title: "Email already in use",
          message: `This email already belongs to another organization. Ask an admin to remove it from that organization before accepting this invite.`,
        });
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Invalid or expired invite");
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isExistingAccount) {
      const hasUppercase = /[A-Z]/.test(formData.password);
      const hasLowercase = /[a-z]/.test(formData.password);
      if (formData.password.length < 6 || !hasUppercase || !hasLowercase) {
        toast({
          variant: "destructive",
          title: "Weak password",
          description: "Password must be at least 6 characters and include both uppercase and lowercase letters (e.g. Oasif123).",
        });
        return;
      }
    }

    if (!isExistingAccount && formData.password !== formData.confirmPassword) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Passwords do not match",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isExistingAccount
            ? { token, password: formData.password }
            : {
                token,
                firstName: formData.firstName,
                lastName: formData.lastName,
                password: formData.password,
              }
        ),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to accept invite");
      }

      const data = await response.json();
      const joinedUser = data.user as User;
      authLogin(joinedUser, data.token);

      toast({
        title: "Welcome to the team! 🎉",
        description: `You've joined ${inviteData?.organizationName}`,
      });

      navigate(getPostLoginPath(joinedUser));
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to accept invite",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-muted to-muted dark:from-background dark:to-card">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground dark:text-muted-foreground">Loading invite details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-muted to-muted dark:from-background dark:to-card p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md bg-card rounded-lg shadow-2xl p-8 text-center"
        >
          <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center mx-auto mb-6">
            <XCircle className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Invalid Invite
          </h1>
          <p className="text-muted-foreground dark:text-muted-foreground mb-6">{error}</p>
          <Link to="/login">
            <Button className="bg-gradient-to-r from-primary to-primary hover:bg-primary/90">
              Go to Login
            </Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-muted to-muted dark:from-background dark:to-card p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md bg-card rounded-lg shadow-2xl p-8 text-center"
        >
          <div className="w-20 h-20 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center mx-auto mb-6">
            <XCircle className="w-10 h-10 text-amber-500" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">{blocked.title}</h1>
          <p className="text-muted-foreground dark:text-muted-foreground mb-6">{blocked.message}</p>
          <Link to="/login">
            <Button className="bg-gradient-to-r from-primary to-primary hover:bg-primary/90">
              Go to Login
            </Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <motion.div
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#021523] via-[#032a45] to-[#021523] relative overflow-hidden"
      >
        {/* Animated Background */}
        <div className="absolute inset-0">
          <div className="absolute top-20 left-20 w-72 h-72 bg-[#0195FF]/15 rounded-lg blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-[#0195FF]/10 rounded-lg blur-3xl animate-pulse delay-1000" />
        </div>

        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mb-8"
          >
            <Logo size="lg" href="/" invert />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-4xl xl:text-5xl font-bold text-white leading-tight mb-6"
          >
            You're Invited to
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0195FF] to-sky-300">
              {inviteData?.organizationName}
            </span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="space-y-4 mt-8"
          >
            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-border/40">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-white font-semibold">Organization</h3>
                <p className="text-white/60 text-sm">{inviteData?.organizationName}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-border/40">
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-white font-semibold">Your Role</h3>
                <p className="text-white/60 text-sm capitalize">{inviteData?.role}</p>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* Right Panel - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-muted dark:bg-background">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          {/* Mobile Info */}
          <div className="lg:hidden text-center mb-8">
            <div className="mb-4 flex justify-center">
              <Logo size="lg" href="/" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">
              Join {inviteData?.organizationName}
            </h2>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground">
              You've been invited as a <span className="font-medium capitalize">{inviteData?.role}</span>
            </p>
          </div>

          <div className="text-center lg:text-left mb-8">
            <h2 className="text-3xl font-bold text-foreground mb-2">
              {isExistingAccount ? "You already have an account" : "Create Your Account"}
            </h2>
            <p className="text-muted-foreground dark:text-muted-foreground">
              {isExistingAccount
                ? "Enter your current password to join this organization"
                : "Fill in your details to join the team"}
            </p>
          </div>

          {/* Email Display */}
          <div className="bg-muted dark:bg-card rounded-lg px-4 py-3 mb-6 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-500" />
            <div>
              <p className="text-sm text-muted-foreground dark:text-muted-foreground">Email</p>
              <p className="font-medium text-foreground">{inviteData?.email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isExistingAccount && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName" className="text-foreground dark:text-muted-foreground font-medium">
                  First Name
                </Label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="firstName"
                    name="firstName"
                    placeholder="John"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                    disabled={isSubmitting}
                    className="h-12 pl-11 bg-card border-border dark:border-border"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" className="text-foreground dark:text-muted-foreground font-medium">
                  Last Name
                </Label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="lastName"
                    name="lastName"
                    placeholder="Doe"
                    value={formData.lastName}
                    onChange={handleChange}
                    required
                    disabled={isSubmitting}
                    className="h-12 pl-11 bg-card border-border dark:border-border"
                  />
                </div>
              </div>
            </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-foreground dark:text-muted-foreground font-medium">
                  Password
                </Label>
                {isExistingAccount && (
                  <Link
                    to="/forgot-password"
                    className="text-sm text-primary hover:underline font-medium"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={isExistingAccount ? "Your current password" : "e.g. Oasif123"}
                  value={formData.password}
                  onChange={handleChange}
                  required
                  minLength={6}
                  pattern={isExistingAccount ? undefined : "(?=.*[a-z])(?=.*[A-Z]).{6,}"}
                  title={isExistingAccount ? undefined : "Must be at least 6 characters and include both uppercase and lowercase letters"}
                  disabled={isSubmitting}
                  className="h-12 pl-11 pr-11 bg-card border-border dark:border-border"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {!isExistingAccount && (
                <p className="text-xs text-muted-foreground">Must include uppercase + lowercase letters (e.g. Oasif123).</p>
              )}
            </div>

            {!isExistingAccount && (
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-foreground dark:text-muted-foreground font-medium">
                Confirm Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={isSubmitting}
                  className="h-12 pl-11 bg-card border-border dark:border-border"
                />
              </div>
            </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 bg-gradient-to-r from-primary to-primary hover:bg-primary/90 text-white font-semibold shadow-lg shadow-primary/30"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Joining...
                </>
              ) : (
                <>
                  {isExistingAccount ? "Join Organization" : "Join Team"}
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </form>

          {!isExistingAccount && (
          <p className="text-center text-muted-foreground dark:text-muted-foreground mt-8">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-primary hover:text-primary dark:text-primary font-semibold"
            >
              Sign in
            </Link>
          </p>
          )}
        </motion.div>
      </div>
    </div>
  );
}
