import { RequestHandler } from "express";

import { Notice, Project, Task, User } from "../models";

import { Document } from "../models/Document";

import { requireOrgContext } from "../lib/featureGate";

import { hasModule } from "../lib/subscriptionAccess";

import { buildAudienceVisibilityFilter, getUserTeamIds } from "../lib/noticeAudience";

import type { GlobalSearchResponse } from "@shared/search";



const RESULT_LIMIT = 5;



function escapeRegex(value: string): string {

  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

}



const emptyResponse = (query: string): GlobalSearchResponse => ({

  query,

  tasks: [],

  docs: [],

  users: [],

  projects: [],

  notices: [],

});



export const globalSearch: RequestHandler = async (req, res) => {

  try {

    const ctx = await requireOrgContext(req, res);

    if (!ctx) return;



    const raw = ((req.query.q as string) || "").trim();

    if (raw.length < 2) {

      return res.json(emptyResponse(raw));

    }



    const organizationId = ctx.org._id;

    const userId = ctx.user._id.toString();

    const userRole = ctx.user.role || "member";

    const regex = new RegExp(escapeRegex(raw), "i");



    const noticeSearchPromise = hasModule(ctx.org, "noticeboard")

      ? (async () => {

          const teamIds = await getUserTeamIds(userId, organizationId.toString());

          const visibility = buildAudienceVisibilityFilter({ userId, teamIds, userRole });

          const noticeQuery: any = {
            organizationId,
            status: "published",
            $and: [
              {
                $or: [
                  { expiresAt: { $exists: false } },
                  { expiresAt: null },
                  { expiresAt: { $gt: new Date() } },
                ],
              },
              { $or: [{ title: regex }, { content: regex }, { tags: regex }] },
            ],
          };
          if (visibility) {
            noticeQuery.$and.push(visibility);
          }
          return Notice.find(noticeQuery)

            .sort({ publishedAt: -1 })

            .limit(RESULT_LIMIT)

            .select("title priority noticeType")

            .lean();

        })()

      : Promise.resolve([]);



    const [tasks, docs, users, projects, notices] = await Promise.all([

      (Task as any)

        .find({

          organizationId,

          $or: [{ title: regex }, { description: regex }],

        })

        .sort({ updatedAt: -1 })

        .limit(RESULT_LIMIT)

        .select("title status type")

        .lean(),

      (Document as any)

        .find({

          organizationId,

          isPrivate: { $ne: true },

          $or: [{ title: regex }, { tags: regex }, { contentText: regex }],

        })

        .sort({ updatedAt: -1 })

        .limit(RESULT_LIMIT)

        .select("title icon isCollection")

        .lean(),

      (User as any)

        .find({

          organizationId,

          $or: [{ firstName: regex }, { lastName: regex }, { email: regex }, { title: regex }],

        })

        .sort({ firstName: 1, lastName: 1 })

        .limit(RESULT_LIMIT)

        .select("firstName lastName email title")

        .lean(),

      (Project as any)

        .find({

          organizationId,

          $or: [{ title: regex }, { description: regex }],

        })

        .sort({ updatedAt: -1 })

        .limit(RESULT_LIMIT)

        .select("title description lifecycleStatus")

        .lean(),

      noticeSearchPromise,

    ]);



    const response: GlobalSearchResponse = {

      query: raw,

      tasks: tasks.map((t: any) => ({

        id: t._id.toString(),

        title: t.title || "Untitled task",

        status: t.status || "todo",

        type: t.type || "task",

        href: `/tasks?task=${t._id.toString()}`,

      })),

      docs: docs.map((d: any) => ({

        id: d._id.toString(),

        title: d.title || "Untitled",

        icon: d.icon || (d.isCollection ? "📁" : "📄"),

        href: `/docs/${d._id.toString()}`,

      })),

      users: users.map((u: any) => {

        const name = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email;

        return {

          id: u._id.toString(),

          name,

          email: u.email,

          title: u.title || undefined,

          href: `/chat?dm=${u._id.toString()}`,

        };

      }),

      projects: projects.map((p: any) => ({

        id: p._id.toString(),

        title: p.title || "Untitled project",

        description: p.description || undefined,

        lifecycleStatus: p.lifecycleStatus || undefined,

        href: `/projects/${p._id.toString()}`,

      })),

      notices: notices.map((n: any) => ({

        id: n._id.toString(),

        title: n.title || "Untitled notice",

        priority: n.priority || "normal",

        noticeType: n.noticeType || "general",

        href: `/noticeboard/${n._id.toString()}`,

      })),

    };



    res.json(response);

  } catch (error) {

    console.error("[search] globalSearch error:", error);

    res.status(500).json({ error: "Search failed" });

  }

};

