/** Active-sprint workload by assignee (AGILE-P2-003). */

export type WorkloadTask = {
  assignees?: string[] | null;
  storyPoints?: number | null;
  status?: string;
};

export type WorkloadRow = {
  assigneeId: string;
  taskCount: number;
  points: number;
  donePoints: number;
};

export function computeSprintWorkload(tasks: WorkloadTask[]): WorkloadRow[] {
  const map = new Map<string, WorkloadRow>();

  const bump = (assigneeId: string, pts: number, done: boolean) => {
    const row = map.get(assigneeId) || {
      assigneeId,
      taskCount: 0,
      points: 0,
      donePoints: 0,
    };
    row.taskCount += 1;
    row.points += pts;
    if (done) row.donePoints += pts;
    map.set(assigneeId, row);
  };

  for (const task of tasks) {
    const pts = Number(task.storyPoints) || 0;
    const done = task.status === "done";
    const assignees = task.assignees?.filter(Boolean) || [];
    if (assignees.length === 0) {
      bump("unassigned", pts, done);
      continue;
    }
    // Split points evenly across assignees for load view
    const share = pts / assignees.length;
    for (const id of assignees) {
      bump(id, share, done);
    }
  }

  return Array.from(map.values())
    .map((r) => ({
      ...r,
      points: Math.round(r.points * 10) / 10,
      donePoints: Math.round(r.donePoints * 10) / 10,
    }))
    .sort((a, b) => b.points - a.points);
}
