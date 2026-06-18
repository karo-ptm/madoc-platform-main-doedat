/** Minimal subset of Madoc's CrowdsourcingTask type — only the fields the citizen-science UI reads. */
export type CrowdsourcingTask = {
  id: string;
  name?: string;
  status: number;
  subject?: string;
  subject_parent?: string;
  root_task?: string;
};
