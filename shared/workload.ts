/** Active-sprint workload by assignee (AGILE-P2-003). */

export type WorkloadTask = {
  assignees?: string[] | null;
  status?: string;
};

export type WorkloadRow = {
  assigneeId: string;
  taskCount: number;
  doneCount: number;
};

export function computeSprintWorkload(tasks: WorkloadTask[]): WorkloadRow[] {
  const map = new Map<string, WorkloadRow>();

  const bump = (assigneeId: string, done: boolean) => {
    const row = map.get(assigneeId) || {
      assigneeId,
      taskCount: 0,
      doneCount: 0,
    };
    row.taskCount += 1;
    if (done) row.doneCount += 1;
    map.set(assigneeId, row);
  };

  for (const task of tasks) {
    const done = task.status === "done";
    const assignees = task.assignees?.filter(Boolean) || [];
    if (assignees.length === 0) {
      bump("unassigned", done);
      continue;
    }
    for (const id of assignees) {
      bump(id, done);
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.taskCount - a.taskCount || a.assigneeId.localeCompare(b.assigneeId)
  );
}
