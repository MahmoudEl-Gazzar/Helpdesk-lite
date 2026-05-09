function checkSLABreach(ticket) {
    const createdAt = new Date(ticket.createdAt);
    const now = new Date();

    const hoursPassed = (now - createdAt) / (1000 * 60 * 60);

    if (hoursPassed >= 24 && ticket.status === "Open") {
        ticket.priority = "High";
        ticket.escalated = true;

        console.log(`Ticket ${ticket.id} escalated due to SLA breach`);
    }

    return ticket;
}

module.exports = {
    checkSLABreach,
};