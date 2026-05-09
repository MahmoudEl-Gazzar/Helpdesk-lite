let toastTimer;

export function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

export function pillForStatus(status) {
  const s = String(status || '');
  if (s === 'Resolved' || s === 'Closed') return 'pill ok';
  if (s === 'In Progress') return 'pill warn';
  if (s === 'Open') return 'pill';
  return 'pill';
}

export function pillForPriority(priority) {
  const p = String(priority || '');
  if (p === 'Urgent' || p === 'High') return 'pill bad';
  if (p === 'Medium') return 'pill warn';
  return 'pill';
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString();
}

