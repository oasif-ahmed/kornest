import { useState } from "react";
import { motion } from "framer-motion";
import { MainLayout } from "@/components/layout/MainLayout";
import { SupportHero } from "@/components/support/SupportHero";
import { SupportFaqSection } from "@/components/support/SupportFaqSection";
import { SupportTicketTable } from "@/components/support/SupportTicketTable";
import { SupportTicketDrawer } from "@/components/support/SupportTicketDrawer";
import { CreateTicketModal } from "@/components/support/CreateTicketModal";
import { SUPPORT_ARTICLES, SUPPORT_CATEGORIES } from "@/components/support/supportData";
import {
  useCreateSupportTicket,
  useSupportArticles,
  useSupportTickets,
} from "@/hooks/useSupport";
import type {
  CreateSupportTicketInput,
  SupportArticle,
  SupportCategoryId,
  SupportTicket,
} from "@shared/support";
import { useToast } from "@/hooks/use-toast";

export default function SupportCenter() {
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<SupportCategoryId | "all">("all");
  const [openArticleId, setOpenArticleId] = useState<string | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: articlesData } = useSupportArticles();
  const { data: tickets = [], isLoading: ticketsLoading } = useSupportTickets();
  const createTicket = useCreateSupportTicket();

  const articles =
    articlesData?.articles?.length ? articlesData.articles : SUPPORT_ARTICLES;
  const categories =
    articlesData?.categories?.length ? articlesData.categories : SUPPORT_CATEGORIES;

  const openCreate = () => setCreateOpen(true);

  const handleSelectArticle = (article: SupportArticle) => {
    setCategoryId(article.categoryId);
    setSearch("");
    setOpenArticleId(article.id);
    document.getElementById("support-faq")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handlePopularTopic = (topic: { categoryId: SupportCategoryId; query: string }) => {
    setCategoryId(topic.categoryId);
    setSearch(topic.query);
    setOpenArticleId(undefined);
  };

  const handleSelectTicket = (ticket: SupportTicket) => {
    setSelectedTicketId(ticket.id);
    setDrawerOpen(true);
  };

  const handleCreateTicket = async (input: CreateSupportTicketInput) => {
    try {
      const ticket = await createTicket.mutateAsync(input);
      toast({
        title: "Ticket submitted",
        description: `Request #${ticket.number} is open. We’ll follow up soon.`,
      });
      setCreateOpen(false);
      setSelectedTicketId(ticket.id);
      setDrawerOpen(true);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Couldn’t submit ticket",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    }
  };

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />

        <div className="ui-shell-inner flex flex-col gap-8 pb-10 md:gap-10 md:pb-12">
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <SupportHero
              search={search}
              onSearchChange={setSearch}
              onSelectArticle={handleSelectArticle}
              onPopularTopic={handlePopularTopic}
              articles={articles}
            />
          </motion.div>

          <motion.div
            id="support-faq"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.04 }}
          >
            <SupportFaqSection
              search={search}
              categoryId={categoryId}
              onCategoryChange={(id) => {
                setCategoryId(id);
                setOpenArticleId(undefined);
              }}
              openArticleId={openArticleId}
              onOpenArticleChange={setOpenArticleId}
              onCreateTicket={openCreate}
              articles={articles}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.08 }}
          >
            <SupportTicketTable
              tickets={tickets}
              isLoading={ticketsLoading}
              onSelectTicket={handleSelectTicket}
              onCreateTicket={openCreate}
            />
          </motion.div>
        </div>
      </div>

      <SupportTicketDrawer
        ticketId={selectedTicketId}
        open={drawerOpen}
        onOpenChange={(open) => {
          setDrawerOpen(open);
          if (!open) setSelectedTicketId(null);
        }}
      />

      <CreateTicketModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreateTicket}
        isSubmitting={createTicket.isPending}
        articles={articles}
        categories={categories}
      />
    </MainLayout>
  );
}
