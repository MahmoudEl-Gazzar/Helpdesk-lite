const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { all, get } = require('../config/db');

const router = express.Router();

router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    // Employees only see their own ticket stats; agents see assigned; managers see all.
    let scopeWhere = '';
    const params = [];
    if (req.user.role === 'employee') {
      scopeWhere = 'WHERE CreatedById = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'agent') {
      scopeWhere = 'WHERE AssignedToId = ?';
      params.push(req.user.id);
    }

    const byStatus = all(
      `
      SELECT Status, COUNT(*) AS Count
      FROM Tickets
      ${scopeWhere}
      GROUP BY Status
      ORDER BY Status;
      `,
      params
    );

    const byCategory = all(
      `
      SELECT c.Name AS Category, COUNT(*) AS Count
      FROM Tickets t
      INNER JOIN Categories c ON c.Id = t.CategoryId
      ${scopeWhere.replace('CreatedById', 't.CreatedById').replace('AssignedToId', 't.AssignedToId')}
      GROUP BY c.Name
      ORDER BY Count DESC;
      `,
      params
    );

    const workload =
      req.user.role === 'manager'
        ? all(
            `
            SELECT
              u.Id,
              u.FullName,
              COUNT(t.Id) AS AssignedOpen
            FROM Users u
            LEFT JOIN Tickets t
              ON t.AssignedToId = u.Id
              AND t.Status IN ('Open', 'In Progress')
            WHERE u.Role = 'agent' AND u.IsActive = 1
            GROUP BY u.Id, u.FullName
            ORDER BY AssignedOpen DESC, u.FullName ASC
            LIMIT 10;
            `
          )
        : [];

    res.json({
      ok: true,
      byStatus,
      byCategory,
      workload
    });
  } catch (err) {
    next(err);
  }
});

router.get('/all', requireAuth, requireRole('manager'), async (_req, res, next) => {
  try {
    const totals = get(
      `
      SELECT
        (SELECT COUNT(*) FROM Tickets) AS TotalTickets,
        (SELECT COUNT(*) FROM Tickets WHERE Status = 'Open') AS OpenTickets,
        (SELECT COUNT(*) FROM Tickets WHERE Status = 'In Progress') AS InProgressTickets,
        (SELECT COUNT(*) FROM Tickets WHERE Status = 'Resolved') AS ResolvedTickets,
        (SELECT COUNT(*) FROM Tickets WHERE Status = 'Closed') AS ClosedTickets;
      `
    );
    res.json({ ok: true, totals });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

