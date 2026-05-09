const { run } = require('../config/db');

async function createNotification({ userId, ticketId, type, message }) {
  run(
    `
    INSERT INTO Notifications (UserId, TicketId, Type, Message)
    VALUES (?, ?, ?, ?);
    `,
    [userId, ticketId ?? null, type, message]
  );
}

module.exports = { createNotification };
const { checkSLABreach } = require("../services/sla.service");
const updatedTicket = checkSLABreach(ticket);
