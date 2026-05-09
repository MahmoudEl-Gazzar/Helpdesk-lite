-- HelpDesk Lite - SQLite schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Users (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  FullName TEXT NOT NULL,
  Email TEXT NOT NULL UNIQUE,
  PasswordHash TEXT NOT NULL,
  Role TEXT NOT NULL CHECK (Role IN ('employee','agent','manager')),
  IsActive INTEGER NOT NULL DEFAULT 1,
  CreatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS Categories (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Name TEXT NOT NULL UNIQUE,
  CreatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS Tickets (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Title TEXT NOT NULL,
  Description TEXT NOT NULL,
  CategoryId INTEGER NOT NULL,
  Priority TEXT NOT NULL CHECK (Priority IN ('Low','Medium','High','Urgent')),
  Status TEXT NOT NULL DEFAULT 'Open' CHECK (Status IN ('Open','In Progress','Resolved','Closed')),
  CreatedById INTEGER NOT NULL,
  AssignedToId INTEGER NULL,
  CreatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UpdatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ResolvedAt TEXT NULL,
  ClosedAt TEXT NULL,
  FOREIGN KEY (CategoryId) REFERENCES Categories(Id),
  FOREIGN KEY (CreatedById) REFERENCES Users(Id),
  FOREIGN KEY (AssignedToId) REFERENCES Users(Id)
);

CREATE INDEX IF NOT EXISTS IX_Tickets_Status ON Tickets(Status);
CREATE INDEX IF NOT EXISTS IX_Tickets_CategoryId ON Tickets(CategoryId);
CREATE INDEX IF NOT EXISTS IX_Tickets_AssignedToId ON Tickets(AssignedToId);
CREATE INDEX IF NOT EXISTS IX_Tickets_CreatedById ON Tickets(CreatedById);
CREATE INDEX IF NOT EXISTS IX_Tickets_UpdatedAt ON Tickets(UpdatedAt);

CREATE TABLE IF NOT EXISTS TicketEvents (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  TicketId INTEGER NOT NULL,
  ActorId INTEGER NOT NULL,
  EventType TEXT NOT NULL CHECK (EventType IN ('CREATED','ASSIGNED','STATUS_CHANGED','COMMENTED')),
  FromValue TEXT NULL,
  ToValue TEXT NULL,
  CreatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (TicketId) REFERENCES Tickets(Id) ON DELETE CASCADE,
  FOREIGN KEY (ActorId) REFERENCES Users(Id)
);

CREATE INDEX IF NOT EXISTS IX_TicketEvents_TicketId ON TicketEvents(TicketId);

CREATE TABLE IF NOT EXISTS Notifications (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  UserId INTEGER NOT NULL,
  TicketId INTEGER NULL,
  Type TEXT NOT NULL CHECK (Type IN ('ASSIGNMENT','STATUS_CHANGE')),
  Message TEXT NOT NULL,
  IsRead INTEGER NOT NULL DEFAULT 0,
  CreatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE,
  FOREIGN KEY (TicketId) REFERENCES Tickets(Id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IX_Notifications_User_Read ON Notifications(UserId, IsRead, CreatedAt);

