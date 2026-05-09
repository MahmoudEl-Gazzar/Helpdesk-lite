const express = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { validateBody } = require('../middleware/validate');
const { all, get, run, transaction } = require('../config/db');
const { HttpError } = require('../utils/errors');
const { createNotification } = require('../services/notification.service');
const { checkSLABreach } = require("../services/sla.service");
const router = express.Router();

function buildWhereForList(user, filters) {
  const clauses = [];
  const params = [];

  if (user.role === 'employee') {
    clauses.push('t.CreatedById = ?');
    params.push(user.id);
  } else if (user.role === 'agent') {
    clauses.push('t.AssignedToId = ?');
    params.push(user.id);
  } else if (user.role === 'manager') {
    // all tickets
  }

  if (filters.status) {
    clauses.push('t.Status = ?');
    params.push(filters.status);
  }
  if (filters.categoryId) {
    clauses.push('t.CategoryId = ?');
    params.push(Number(filters.categoryId));
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return { where, params };
}

router.get('/meta/categories', requireAuth, async (_req, res, next) => {
  const ticket = await getTicketById(req.params.id);

  const updatedTicket = checkSLABreach(ticket);

  res.json(updatedTicket);
  try {
    const categories = all(`SELECT Id, Name FROM Categories ORDER BY Name ASC;`);
    res.json({ ok: true, categories });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : null;
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;

    const { where, params } = buildWhereForList(req.user, { status, categoryId });

    const tickets = all(
      `
      SELECT
        t.Id,
        t.Title,
        t.Priority,
        t.Status,
        t.CreatedAt,
        t.UpdatedAt,
        c.Name AS CategoryName,
        u1.FullName AS CreatedByName,
        u2.FullName AS AssignedToName
      FROM Tickets t
      INNER JOIN Categories c ON c.Id = t.CategoryId
      INNER JOIN Users u1 ON u1.Id = t.CreatedById
      LEFT JOIN Users u2 ON u2.Id = t.AssignedToId
      ${where}
      ORDER BY t.UpdatedAt DESC;
      `,
      params
    );

    res.json({ ok: true, tickets });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const ticket = get(
      `
      SELECT
        t.*,
        c.Name AS CategoryName,
        u1.FullName AS CreatedByName,
        u2.FullName AS AssignedToName
      FROM Tickets t
      INNER JOIN Categories c ON c.Id = t.CategoryId
      INNER JOIN Users u1 ON u1.Id = t.CreatedById
      LEFT JOIN Users u2 ON u2.Id = t.AssignedToId
      WHERE t.Id = ?;
      `,
      [id]
    );
    if (!ticket) throw new HttpError(404, 'Ticket not found');
    const updatedTicket = checkSLABreach(ticket);
    // RBAC visibility
    if (req.user.role === 'employee' && ticket.CreatedById !== req.user.id) throw new HttpError(403, 'Forbidden');
    if (req.user.role === 'agent' && ticket.AssignedToId !== req.user.id) throw new HttpError(403, 'Forbidden');

    const events = all(
      `
      SELECT e.Id, e.EventType, e.FromValue, e.ToValue, e.CreatedAt, u.FullName AS ActorName
      FROM TicketEvents e
      INNER JOIN Users u ON u.Id = e.ActorId
      WHERE e.TicketId = ?
      ORDER BY e.CreatedAt DESC;
      `,
      [id]
    );

    res.json({ ok: true, ticket, events });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireAuth,
  validateBody(
    z.object({
      title: z.string().min(3).max(200),
      description: z.string().min(5),
      categoryId: z.number().int().positive(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent'])
    })
  ),
  async (req, res, next) => {
    try {
      const { title, description, categoryId, priority } = req.body;

      const ticketId = transaction(() => {
        const ins = run(
          `
          INSERT INTO Tickets (Title, Description, CategoryId, Priority, Status, CreatedById, UpdatedAt)
          VALUES (?, ?, ?, ?, 'Open', ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'));
          `,
          [title, description, categoryId, priority, req.user.id]
        );
        const id = Number(ins.lastInsertRowid);
        run(
          `
          INSERT INTO TicketEvents (TicketId, ActorId, EventType, FromValue, ToValue)
          VALUES (?, ?, 'CREATED', NULL, NULL);
          `,
          [id, req.user.id]
        );
        return id;
      });

      res.status(201).json({ ok: true, id: ticketId });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id/assign',
  requireAuth,
  requireRole('manager'),
  validateBody(
    z.object({
      assignedToId: z.number().int().positive().nullable()
    })
  ),
  async (req, res, next) => {
    try {
      const ticketId = Number(req.params.id);
      const assignedToId = req.body.assignedToId;

      const ticket = get(
        `SELECT Id, Title, CreatedById, AssignedToId, Status FROM Tickets WHERE Id = ? LIMIT 1;`,
        [ticketId]
      );
      if (!ticket) throw new HttpError(404, 'Ticket not found');

      if (assignedToId != null) {
        const u = get(`SELECT Id, FullName, Role, IsActive FROM Users WHERE Id = ? LIMIT 1;`, [assignedToId]);
        if (!u || !u.IsActive || u.Role !== 'agent') throw new HttpError(400, 'assignedToId must be an active agent');
      }

      transaction(() => {
        run(
          `
          UPDATE Tickets
          SET AssignedToId = ?,
              UpdatedAt = strftime('%Y-%m-%dT%H:%M:%fZ','now')
          WHERE Id = ?;
          `,
          [assignedToId ?? null, ticketId]
        );
        run(
          `
          INSERT INTO TicketEvents (TicketId, ActorId, EventType, FromValue, ToValue)
          VALUES (?, ?, 'ASSIGNED', ?, ?);
          `,
          [
            ticketId,
            req.user.id,
            ticket.AssignedToId == null ? null : String(ticket.AssignedToId),
            assignedToId == null ? null : String(assignedToId)
          ]
        );
      });

      if (assignedToId != null) {
        await createNotification({
          userId: assignedToId,
          ticketId,
          type: 'ASSIGNMENT',
          message: `A ticket was assigned to you: "${ticket.Title}".`
        });
      }

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('agent', 'manager'),
  validateBody(
    z.object({
      status: z.enum(['Open', 'In Progress', 'Resolved', 'Closed'])
    })
  ),
  async (req, res, next) => {
    try {
      const ticketId = Number(req.params.id);
      const nextStatus = req.body.status;

      const ticket = get(
        `
        SELECT Id, Title, CreatedById, AssignedToId, Status
        FROM Tickets
        WHERE Id = ?
        LIMIT 1;
        `,
        [ticketId]
      );
      if (!ticket) throw new HttpError(404, 'Ticket not found');

      if (req.user.role === 'agent' && ticket.AssignedToId !== req.user.id) {
        throw new HttpError(403, 'Agents can only update their assigned tickets');
      }

      transaction(() => {
        run(
          `
          UPDATE Tickets
          SET Status = ?,
              UpdatedAt = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
              ResolvedAt = CASE WHEN ? = 'Resolved' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE ResolvedAt END,
              ClosedAt   = CASE WHEN ? = 'Closed' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE ClosedAt END
          WHERE Id = ?;
          `,
          [nextStatus, nextStatus, nextStatus, ticketId]
        );
        run(
          `
          INSERT INTO TicketEvents (TicketId, ActorId, EventType, FromValue, ToValue)
          VALUES (?, ?, 'STATUS_CHANGED', ?, ?);
          `,
          [ticketId, req.user.id, ticket.Status, nextStatus]
        );
      });

      // Notifications to creator and assignee (if exists)
      const notifyTargets = new Set([ticket.CreatedById, ticket.AssignedToId].filter((x) => x != null));
      for (const userId of notifyTargets) {
        await createNotification({
          userId,
          ticketId,
          type: 'STATUS_CHANGE',
          message: `Ticket "${ticket.Title}" status changed: ${ticket.Status} → ${nextStatus}.`
        });
      }

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

