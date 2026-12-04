export type GlobalSearchResultType = "task" | "doc" | "user" | "project" | "notice";

export interface GlobalSearchTaskResult {
  id: string;
  title: string;
  status: string;
  type: string;
  href: string;
}

export interface GlobalSearchDocResult {
  id: string;
  title: string;
  icon?: string;
  href: string;
}

export interface GlobalSearchUserResult {
  id: string;
  name: string;
  email: string;
  title?: string;
  href: string;
}

export interface GlobalSearchProjectResult {
  id: string;
  title: string;
  description?: string;
  lifecycleStatus?: string;
  href: string;
}

export interface GlobalSearchNoticeResult {
  id: string;
  title: string;
  priority?: string;
  noticeType?: string;
  href: string;
}

export interface GlobalSearchResponse {
  query: string;
  tasks: GlobalSearchTaskResult[];
  docs: GlobalSearchDocResult[];
  users: GlobalSearchUserResult[];
  projects: GlobalSearchProjectResult[];
  notices: GlobalSearchNoticeResult[];
}
