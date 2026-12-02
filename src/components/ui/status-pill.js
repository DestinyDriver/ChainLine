const STYLES = {
  DRAFT: ["bg-idle-bg text-idle", "bg-idle", "Draft"],
  SUBMITTED: ["bg-inspection-bg text-inspection", "bg-inspection-seg", "Submitted"],
  SCHEDULED: ["bg-inspection-bg text-inspection", "bg-inspection-seg", "Scheduled"],
  INSPECTED: ["bg-inspection-bg text-inspection", "bg-inspection-seg", "Inspected"],
  APPROVED: ["bg-approved-bg text-approved", "bg-approved-seg", "Approved"],
  REJECTED: ["bg-rejected-bg text-rejected", "bg-rejected-seg", "Rejected"],
  PARTLY_APPROVED: ["bg-partly-bg text-partly", "bg-partly-seg", "Partly approved"],
};

export function StatusPill({ status, className = "" }) {
  const [cls, dot, label] = STYLES[status] ?? STYLES.DRAFT;
  return (
    <span className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11.5px] font-medium whitespace-nowrap ${cls} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
