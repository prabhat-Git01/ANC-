const STATUS_LABELS = {
  ready: 'Ready',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
};

export function StatusBadge({ status = 'ready' }) {
  const normalized = STATUS_LABELS[status] ? status : 'ready';
  return (
    <span className={`status-badge status-${normalized}`}>
      <span className="status-dot" aria-hidden="true" />
      {STATUS_LABELS[normalized]}
    </span>
  );
}
