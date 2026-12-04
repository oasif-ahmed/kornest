import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { driver, type DriveStep, type Driver } from "driver.js";
import { addDays, format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import {
  useCreateTask,
  useCreateSprint,
  useMoveTasks,
  useStartSprint,
} from "@/hooks/useTasks";
import {
  useOnboarding,
  useUpdateOnboarding,
} from "@/hooks/useOnboarding";
import { useOnboardingWizard } from "@/contexts/OnboardingContext";
import { useToast } from "@/hooks/use-toast";
import {
  buildOnboardingStepOrder,
  OnboardingStep,
  SAMPLE_BACKLOG_TASKS,
} from "@shared/onboarding";

function waitForSelector(selector: string, timeoutMs = 6000): Promise<Element | null> {
  return new Promise((resolve) => {
    const found = document.querySelector(selector);
    if (found) {
      resolve(found);
      return;
    }

    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) {
        observer.disconnect();
        resolve(el);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    window.setTimeout(() => {
      observer.disconnect();
      resolve(document.querySelector(selector));
    }, timeoutMs);
  });
}

/** Let the router + layout settle after navigation before highlighting. */
async function waitForPaint(extraMs = 100) {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
  if (extraMs > 0) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, extraMs));
  }
}

/** Scroll a tour target into view (sidebar nav or main content). */
function scrollTourTargetIntoView(element: Element | null | undefined) {
  if (!element) return;
  if (element.closest("aside nav")) {
    element.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    return;
  }
  element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
}

let tourRefreshTimer: number | undefined;

function scheduleTourRefresh(d: Driver) {
  if (tourRefreshTimer !== undefined) {
    window.clearTimeout(tourRefreshTimer);
  }
  requestAnimationFrame(() => {
    d.refresh();
    tourRefreshTimer = window.setTimeout(() => {
      d.refresh();
      tourRefreshTimer = undefined;
    }, 120);
  });
}

async function prepareSidebarNavTarget(selector: string, timeoutMs = 6000) {
  const el = await waitForSelector(selector, timeoutMs);
  scrollTourTargetIntoView(el);
  await waitForPaint(80);
  return el;
}

type TourAdvanceOptions = {
  route?: string;
  waitFor?: string;
  sidebarSelector?: string;
  mark?: { step: OnboardingStep; complete?: OnboardingStep };
  markStepFn?: (step: OnboardingStep, complete?: OnboardingStep) => Promise<void>;
  navigateFn?: (path: string) => void;
};

async function advanceTourStep(d: Driver, opts: TourAdvanceOptions = {}) {
  if (opts.route && opts.navigateFn) {
    opts.navigateFn(opts.route);
  }
  if (opts.waitFor) {
    await waitForSelector(opts.waitFor);
    await waitForPaint();
  }
  if (opts.sidebarSelector) {
    await prepareSidebarNavTarget(opts.sidebarSelector);
  }
  d.moveNext();
  scheduleTourRefresh(d);
  if (opts.mark && opts.markStepFn) {
    void opts.markStepFn(opts.mark.step, opts.mark.complete);
  }
}

function makeSidebarNavStep(
  selector: string,
  popover: Omit<
    NonNullable<DriveStep["popover"]>,
    "side" | "align" | "popoverOffset" | "onHighlightStarted"
  >,
  options?: { align?: "start" | "center" | "end" }
): DriveStep {
  return {
    element: selector,
    waitForElement: 6000,
    popover: {
      side: "right",
      align: options?.align ?? "start",
      popoverOffset: 16,
      ...popover,
    },
  };
}

function makePageTourStep(
  selector: string,
  popover: NonNullable<DriveStep["popover"]>
): DriveStep {
  return {
    element: selector,
    waitForElement: 6000,
    popover: {
      side: "top",
      align: "start",
      ...popover,
    },
  };
}

interface OptionalTourModule {
  navSelector: string;
  route: string;
  pageSelector: string;
  sidebarTitle: string;
  sidebarDescription: string;
  pageTitle: string;
  pageDescription: string;
  currentStep: OnboardingStep;
  nextStep: OnboardingStep;
}

function buildOptionalTourModules(hasModule: (module: string) => boolean): OptionalTourModule[] {
  const modules: OptionalTourModule[] = [];
  if (hasModule("chat")) {
    modules.push({
      navSelector: "#tour-nav-chat",
      route: "/chat",
      pageSelector: "[data-tour='chat-main']",
      sidebarTitle: "Team chat (optional)",
      sidebarDescription:
        "<p><strong>Click Chat</strong> in the sidebar to message your team — or press Next to open it.</p>",
      pageTitle: "Team chat",
      pageDescription:
        "<p>Channels and direct messages live here. Create a channel or DM a teammate anytime.</p>",
      currentStep: "optional_chat",
      nextStep: "optional_meeting",
    });
  }
  if (hasModule("rooms")) {
    modules.push({
      navSelector: "#tour-nav-meetings",
      route: "/meetings",
      pageSelector: "[data-tour='meetings-main']",
      sidebarTitle: "Meetings (optional)",
      sidebarDescription:
        "<p><strong>Click Meetings</strong> to schedule and join video calls — or press Next to open it.</p>",
      pageTitle: "Meetings",
      pageDescription:
        "<p>Schedule meetings, join live calls, and review session history from here.</p>",
      currentStep: "optional_meeting",
      nextStep: "optional_notice",
    });
  }
  if (hasModule("noticeboard")) {
    modules.push({
      navSelector: "#tour-nav-noticeboard",
      route: "/noticeboard",
      pageSelector: "[data-tour='noticeboard-main']",
      sidebarTitle: "Noticeboard (optional)",
      sidebarDescription:
        "<p><strong>Click Noticeboard</strong> to publish updates — or press Next to open it.</p>",
      pageTitle: "Company noticeboard",
      pageDescription:
        "<p>Post announcements for your whole org or specific teams.</p>",
      currentStep: "optional_notice",
      nextStep: "optional_leave",
    });
  }
  if (hasModule("leave")) {
    modules.push({
      navSelector: "#tour-nav-leave",
      route: "/leave",
      pageSelector: "[data-tour='leave-main']",
      sidebarTitle: "Leave management (optional)",
      sidebarDescription:
        "<p><strong>Click Leave Management</strong> for HR policies and approvals — or press Next to open it.</p>",
      pageTitle: "Leave management",
      pageDescription:
        "<p>Apply for leave, track balances, and manage approvals on Business plans.</p>",
      currentStep: "optional_leave",
      nextStep: "done",
    });
  }
  return modules;
}

function stepIndexForId(steps: readonly OnboardingStep[], id: OnboardingStep): number {
  const order = steps.filter((s) => s !== "done");
  if (id === "done") return order.length;
  const idx = order.indexOf(id);
  return Math.max(0, idx);
}

// The guided "here is what each section does" tour is kept in the codebase but
// no longer opens automatically for new owners. Flip this to true to re-enable.
const AUTO_OPEN_ONBOARDING_TOUR = false;

export function OnboardingWizardHost() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated } = useAuth();
  const { isReadOnly, isLoading: planLoading, hasModule, status, plan, trialEndsAt } =
    usePlanFeatures();
  const { data: onboarding, isLoading: onboardingLoading } = useOnboarding();
  const updateOnboarding = useUpdateOnboarding();
  const { isWizardOpen, setWizardOpen } = useOnboardingWizard();

  const createTask = useCreateTask();
  const createSprint = useCreateSprint();
  const moveTasks = useMoveTasks();
  const startSprint = useStartSprint();

  const driverRef = useRef<Driver | null>(null);
  const taskIdsRef = useRef<string[]>([]);
  const runningRef = useRef(false);

  const shouldAutoOpen =
    AUTO_OPEN_ONBOARDING_TOUR &&
    isAuthenticated &&
    user?.role === "owner" &&
    user?.emailVerified !== false &&
    !planLoading &&
    !onboardingLoading &&
    onboarding &&
    !onboarding.completed &&
    !isReadOnly &&
    !onboarding.progress.dismissedAt &&
    !["/verify-email-pending", "/signup", "/login", "/accept-invite", "/forgot-password"].includes(
      location.pathname
    );

  const tourOpen = isWizardOpen || shouldAutoOpen;

  const markStep = useCallback(
    async (step: OnboardingStep, complete?: OnboardingStep) => {
      await updateOnboarding.mutateAsync({
        currentStep: step,
        ...(complete ? { completeStep: complete } : {}),
      });
    },
    [updateOnboarding]
  );

  const seedSampleTasks = useCallback(async () => {
    if (taskIdsRef.current.length > 0) return taskIdsRef.current;
    const ids: string[] = [];
    for (const sample of SAMPLE_BACKLOG_TASKS) {
      const task = await createTask.mutateAsync(sample);
      ids.push(task.id);
    }
    taskIdsRef.current = ids;
    await updateOnboarding.mutateAsync({
      createdTaskIds: ids,
      sampleTasksUsed: true,
    });
    return ids;
  }, [createTask, updateOnboarding]);

  const setupSprint = useCallback(async () => {
    let ids = taskIdsRef.current;
    if (ids.length === 0 && onboarding?.progress.createdTaskIds?.length) {
      ids = onboarding.progress.createdTaskIds;
      taskIdsRef.current = ids;
    }
    if (ids.length === 0) {
      ids = await seedSampleTasks();
    }

    const start = new Date();
    const end = addDays(start, 13);
    const sprint = await createSprint.mutateAsync({
      name: "Sprint 1",
      goal: "First sprint",
      startDate: format(start, "yyyy-MM-dd"),
      endDate: format(end, "yyyy-MM-dd"),
      status: "PLANNED",
    });
    await moveTasks.mutateAsync({ ids, sprintId: sprint.id });
    await startSprint.mutateAsync(sprint.id);
    await updateOnboarding.mutateAsync({ createdSprintId: sprint.id });
    return sprint;
  }, [
    createSprint,
    moveTasks,
    onboarding?.progress.createdTaskIds,
    seedSampleTasks,
    startSprint,
    updateOnboarding,
  ]);

  const destroyTour = useCallback(() => {
    driverRef.current?.destroy();
    driverRef.current = null;
    runningRef.current = false;
  }, []);

  const startTour = useCallback(async () => {
    if (runningRef.current || !onboarding) return;

    const logicalSteps = buildOnboardingStepOrder(hasModule);
    const optionalModules = buildOptionalTourModules(hasModule);
    taskIdsRef.current = onboarding.progress.createdTaskIds ?? [];

    const trialNote =
      status === "trialing" && plan === "business"
        ? `<p class="mt-2 text-xs text-primary">Business trial — all modules unlocked${
            trialEndsAt ? ` · ends ${format(new Date(trialEndsAt), "MMM d")}` : ""
          }</p>`
        : "";

    const steps: DriveStep[] = [
      {
        element: "[data-tour='sidebar-planning']",
        popover: {
          title: "Welcome to Kornest",
          description: `<p>Work flows: <strong>Backlog</strong> → <strong>Sprint</strong> → <strong>Task board</strong>.</p>${trialNote}<p class="mt-2 text-xs text-muted-foreground">We'll point at each place to click — nothing blocking the screen.</p>`,
          side: "right",
          align: "start",
        },
      },
      makeSidebarNavStep("#tour-nav-backlog", {
        title: "Open Backlog",
        description:
          "<p><strong>Click Backlog</strong> in the sidebar — or press Next and we'll open it for you.</p><p class='mt-2 text-xs opacity-80'>👆 Tasks without a sprint live here first.</p>",
        onNextClick: async (_el, _step, { driver: d }) => {
          await advanceTourStep(d, {
            route: "/backlog",
            waitFor: "[data-tour='backlog-tasks']",
            mark: { step: "backlog", complete: "welcome" },
            markStepFn: markStep,
            navigateFn: navigate,
          });
        },
      }),
      {
        element: "[data-tour='backlog-tasks']",
        popover: {
          title: "This is your backlog",
          description:
            "<p>The highlighted card is your <strong>Backlog</strong> — work that is not in a sprint yet.</p><p class='mt-2'>Click <strong>Next</strong> and we'll add <strong>3 sample tasks</strong> inside it.</p>",
          side: "top",
          align: "start",
          onNextClick: async (_el, _step, { driver: d }) => {
            try {
              await seedSampleTasks();
              toast({ title: "Sample tasks added", description: "3 items are in your backlog." });
              await waitForPaint(80);
              d.moveNext();
              scheduleTourRefresh(d);
              void markStep("sprint", "backlog");
            } catch (err) {
              toast({
                variant: "destructive",
                title: "Could not add tasks",
                description: err instanceof Error ? err.message : "Try again",
              });
            }
          },
        },
      },
      {
        element: "[data-tour='create-sprint']",
        popover: {
          title: "Start your first sprint",
          description:
            "<p>Use the highlighted <strong>Create Sprint</strong> button on the right — or press <strong>Next</strong> to create & start Sprint 1 automatically.</p>",
          side: "bottom",
          align: "end",
          popoverOffset: 12,
          onNextClick: async (_el, _step, { driver: d }) => {
            try {
              await setupSprint();
              toast({ title: "Sprint started", description: "Sprint 1 is now active." });
              await waitForPaint(80);
              void markStep("board", "sprint");

              const alreadyOnTasks = window.location.pathname === "/tasks";
              if (alreadyOnTasks) {
                await waitForSelector("[data-tour='task-board']");
                d.moveTo((d.getActiveIndex() ?? 3) + 2);
              } else {
                await prepareSidebarNavTarget("#tour-nav-tasks");
                d.moveNext();
              }
              scheduleTourRefresh(d);
            } catch (err) {
              toast({
                variant: "destructive",
                title: "Could not start sprint",
                description: err instanceof Error ? err.message : "Try again",
              });
            }
          },
        },
      },
      makeSidebarNavStep("#tour-nav-tasks", {
        title: "Open the task board",
        description:
          "<p><strong>Click Board</strong> to see your kanban — only the <em>active sprint</em> shows here.</p><p class='mt-2 text-xs opacity-80'>👆 Click the highlighted item in the sidebar.</p>",
        onNextClick: async (_el, _step, { driver: d }) => {
          await advanceTourStep(d, {
            route: "/tasks",
            waitFor: "[data-tour='task-board']",
            sidebarSelector: "#tour-nav-tasks",
            mark: { step: "board", complete: "sprint" },
            markStepFn: markStep,
            navigateFn: navigate,
          });
        },
      }),
      {
        element: "[data-tour='task-board']",
        popover: {
          title: "Your sprint board",
          description:
            "<p>This is your live kanban — drag cards across columns as work progresses.</p><p class='mt-2 text-xs opacity-80'>Your sample tasks should appear here.</p>",
          side: "top",
          align: "center",
          onNextClick: async (_el, _step, { driver: d }) => {
            void markStep("invite", "board");
            const teamsNav = await waitForSelector("#tour-nav-teams", 2000);
            if (!teamsNav) {
              navigate("/teams");
              await waitForSelector("[data-tour='invite-member']");
              await waitForPaint();
              d.moveTo((d.getActiveIndex() ?? 0) + 2);
              scheduleTourRefresh(d);
              void markStep("invite", "board");
              return;
            }
            scrollTourTargetIntoView(teamsNav);
            await waitForPaint(60);
            d.moveNext();
            scheduleTourRefresh(d);
          },
        },
      },
      makeSidebarNavStep("#tour-nav-teams", {
        title: "Invite a teammate (optional)",
        description:
          "<p>Open <strong>Teams</strong> to add members — or press Next to continue without inviting anyone.</p>",
        onNextClick: async (_el, _step, { driver: d }) => {
          await advanceTourStep(d, {
            route: "/teams",
            waitFor: "[data-tour='invite-member']",
            sidebarSelector: "#tour-nav-teams",
            mark: { step: "invite", complete: "board" },
            markStepFn: markStep,
            navigateFn: navigate,
          });
        },
      }),
      {
        element: "[data-tour='invite-member']",
        popover: {
          title: "Invite when you're ready",
          description:
            "<p>Click <strong>Invite Member</strong> to email a colleague now — or press <strong>Next</strong> to skip and continue setup.</p>",
          side: "bottom",
          align: "end",
          onNextClick: async (_el, _step, { driver: d }) => {
            d.moveNext();
            scheduleTourRefresh(d);
            void markStep(
              optionalModules.length > 0 ? optionalModules[0].currentStep : "done",
              "invite"
            );
          },
        },
      },
    ];

    for (let i = 0; i < optionalModules.length; i++) {
      const mod = optionalModules[i];
      const isLast = i === optionalModules.length - 1;

      steps.push(
        makeSidebarNavStep(mod.navSelector, {
          title: mod.sidebarTitle,
          description: mod.sidebarDescription,
          onNextClick: async (_el, _step, { driver: d }) => {
            await advanceTourStep(d, {
              route: mod.route,
              waitFor: mod.pageSelector,
              mark: { step: isLast ? "done" : mod.nextStep, complete: mod.currentStep },
              markStepFn: markStep,
              navigateFn: navigate,
            });
          },
        }),
        makePageTourStep(mod.pageSelector, {
          title: mod.pageTitle,
          description: mod.pageDescription,
          onNextClick: async (_el, _step, { driver: d }) => {
            d.moveNext();
            scheduleTourRefresh(d);
            if (isLast) {
              void markStep("done", mod.currentStep);
            }
          },
        })
      );
    }

    steps.push({
      popover: {
        title: "You're all set!",
        description:
          "<p>Your backlog, sprint, and board are ready. Explore the rest anytime from the sidebar.</p>",
        onNextClick: async (_el, _step, { driver: d }) => {
          await updateOnboarding.mutateAsync({ markCompleted: true });
          d.destroy();
          setWizardOpen(false);
          toast({ title: "Setup complete", description: "Welcome to Kornest!" });
        },
      },
    });

    destroyTour();
    runningRef.current = true;

    const driverObj = driver({
      showProgress: true,
      animate: true,
      duration: 280,
      smoothScroll: false,
      allowClose: true,
      overlayOpacity: 0.55,
      stagePadding: 10,
      stageRadius: 10,
      popoverClass: "kornest-onboarding-popover",
      popoverOffset: 16,
      waitForElement: 6000,
      progressText: "{{current}} / {{total}}",
      nextBtnText: "Next →",
      prevBtnText: "← Back",
      doneBtnText: "Finish",
      steps,
      onHighlightStarted: (element) => {
        scrollTourTargetIntoView(element);
        void waitForPaint(80).then(() => {
          if (driverRef.current) scheduleTourRefresh(driverRef.current);
        });
      },
      onHighlighted: () => {
        if (driverRef.current) scheduleTourRefresh(driverRef.current);
      },
      onCloseClick: () => {
        void updateOnboarding.mutateAsync({ dismissed: true }).then(() => {
          destroyTour();
          setWizardOpen(false);
        });
      },
      onDestroyed: () => {
        runningRef.current = false;
        driverRef.current = null;
        if (tourRefreshTimer !== undefined) {
          window.clearTimeout(tourRefreshTimer);
          tourRefreshTimer = undefined;
        }
      },
    });

    driverRef.current = driverObj;

    const resumeStep = onboarding.progress.currentStep;
    let startIndex = Math.min(
      steps.length - 1,
      resumeStep === "welcome"
        ? 0
        : resumeStep === "backlog"
          ? 1
          : resumeStep === "sprint"
            ? 3
            : resumeStep === "board"
              ? 5
              : resumeStep === "invite"
                ? 6
                : resumeStep === "done"
                  ? steps.length - 1
                  : stepIndexForId(logicalSteps, resumeStep) + 1
    );

    if (resumeStep === "board" || resumeStep === "sprint") {
      navigate(resumeStep === "board" ? "/tasks" : "/backlog");
      await waitForSelector(
        resumeStep === "board" ? "[data-tour='task-board']" : "[data-tour='create-sprint']"
      );
      await waitForPaint();
      if (resumeStep === "board") {
        startIndex = Math.min(steps.length - 1, 5);
      } else if (resumeStep === "sprint") {
        await prepareSidebarNavTarget("#tour-nav-tasks");
      }
    }
    if (resumeStep === "invite") {
      const teamsNav = await waitForSelector("#tour-nav-teams", 2000);
      if (teamsNav) {
        scrollTourTargetIntoView(teamsNav);
      } else {
        navigate("/teams");
        await waitForSelector("[data-tour='invite-member']");
        startIndex = Math.min(steps.length - 1, startIndex + 1);
      }
    }

    const optionalResumeRoutes: Partial<
      Record<OnboardingStep, { route: string; pageSelector: string; sidebarSelector: string }>
    > = {
      optional_chat: { route: "/chat", pageSelector: "[data-tour='chat-main']", sidebarSelector: "#tour-nav-chat" },
      optional_meeting: {
        route: "/meetings",
        pageSelector: "[data-tour='meetings-main']",
        sidebarSelector: "#tour-nav-meetings",
      },
      optional_notice: {
        route: "/noticeboard",
        pageSelector: "[data-tour='noticeboard-main']",
        sidebarSelector: "#tour-nav-noticeboard",
      },
      optional_leave: { route: "/leave", pageSelector: "[data-tour='leave-main']", sidebarSelector: "#tour-nav-leave" },
    };
    const resumeOptional = optionalResumeRoutes[resumeStep];
    if (resumeOptional) {
      const onPage =
        onboarding.progress.completedSteps?.includes(resumeStep) ?? false;
      navigate(resumeOptional.route);
      await waitForSelector(resumeOptional.pageSelector);
      await waitForPaint();
      if (!onPage) {
        await prepareSidebarNavTarget(resumeOptional.sidebarSelector);
      } else {
        startIndex = Math.min(steps.length - 1, startIndex + 1);
      }
    }

    if (startIndex === 4 && window.location.pathname === "/tasks") {
      await waitForSelector("[data-tour='task-board']");
      startIndex = 5;
    }

    driverObj.drive(startIndex);
    scheduleTourRefresh(driverObj);
  }, [
    destroyTour,
    hasModule,
    markStep,
    navigate,
    onboarding,
    plan,
    seedSampleTasks,
    setWizardOpen,
    setupSprint,
    status,
    toast,
    trialEndsAt,
    updateOnboarding,
  ]);

  useEffect(() => {
    if (tourOpen && onboarding && !runningRef.current) {
      void startTour();
    }
    if (!tourOpen && runningRef.current) {
      destroyTour();
    }
  }, [tourOpen, onboarding, startTour, destroyTour]);

  useEffect(() => () => destroyTour(), [destroyTour]);

  return null;
}

/** @deprecated Use OnboardingWizardHost — tour-based onboarding (no modal). */
export function OnboardingWizard(props: { open?: boolean; onOpenChange?: (o: boolean) => void }) {
  void props;
  return null;
}
