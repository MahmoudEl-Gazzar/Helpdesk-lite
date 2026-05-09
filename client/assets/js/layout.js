import { requireMe, logout } from './auth.js';
import { api } from './api.js';

export async function mountTopbar(active) {
  const me = await requireMe();

  const topbar = document.getElementById('topbar');
  if (!topbar) return me;

  topbar.innerHTML = `
    <div class="topbar">
      <div class="container topbar-inner">
        <div class="brand">
          <a href="/dashboard.html">HelpDesk Lite</a>
          <span class="badge">${me.role}</span>
        </div>
        <div class="nav">
          <a class="btn ${active === 'dashboard' ? 'primary' : ''}" href="/dashboard.html">Dashboard</a>
          <a class="btn ${active === 'tickets' ? 'primary' : ''}" href="/tickets.html">Tickets</a>
          <a class="btn ${active === 'new' ? 'primary' : ''}" href="/ticket-new.html">New Ticket</a>
          <button class="btn" id="btnNotif">Notifications</button>
          <button class="btn danger" id="btnLogout">Logout</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btnLogout')?.addEventListener('click', logout);
  document.getElementById('btnNotif')?.addEventListener('click', async () => {
    const list = await api('/api/notifications?unreadOnly=true');
    const n = list.notifications || [];
    const msg = n.length
      ? n.slice(0, 6).map((x) => `• ${x.Message}`).join('\\n')
      : 'No unread notifications.';
    alert(msg);
  });

  return me;
}

