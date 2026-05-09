/*
  HelpDesk Lite - SQL Server init script (idempotent)

  What it does:
  - Creates DB HelpDeskLite (if missing)
  - Creates tables (if missing)
  - Adds constraints and indexes (inside CREATE TABLE / CREATE INDEX guarded)
  - Seeds categories + demo users (UPSERT via MERGE)

  Run this script in SSMS.
*/

SET NOCOUNT ON;

/* 1) Create database if it does not exist */
IF DB_ID(N'HelpDeskLite') IS NULL
BEGIN
  PRINT 'Creating database HelpDeskLite...';
  CREATE DATABASE HelpDeskLite;
END
ELSE
BEGIN
  PRINT 'Database HelpDeskLite already exists.';
END
GO

/* 2) Switch to database */
USE HelpDeskLite;
GO

/* 3) Create tables (only if missing) */

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Users (
    Id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
    FullName      NVARCHAR(120) NOT NULL,
    Email         NVARCHAR(255) NOT NULL,
    PasswordHash  NVARCHAR(255) NOT NULL,
    Role          NVARCHAR(20) NOT NULL,
    IsActive      BIT NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
    CreatedAt     DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT UQ_Users_Email UNIQUE (Email),
    CONSTRAINT CK_Users_Role CHECK (Role IN ('employee','agent','manager'))
  );
END
GO

IF OBJECT_ID(N'dbo.Categories', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Categories (
    Id        INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Categories PRIMARY KEY,
    Name      NVARCHAR(80) NOT NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Categories_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT UQ_Categories_Name UNIQUE (Name)
  );
END
GO

IF OBJECT_ID(N'dbo.Tickets', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Tickets (
    Id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Tickets PRIMARY KEY,
    Title         NVARCHAR(200) NOT NULL,
    Description   NVARCHAR(MAX) NOT NULL,
    CategoryId    INT NOT NULL,
    Priority      NVARCHAR(10) NOT NULL,
    Status        NVARCHAR(20) NOT NULL CONSTRAINT DF_Tickets_Status DEFAULT ('Open'),
    CreatedById   INT NOT NULL,
    AssignedToId  INT NULL,

    CreatedAt     DATETIME2 NOT NULL CONSTRAINT DF_Tickets_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt     DATETIME2 NOT NULL CONSTRAINT DF_Tickets_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    ResolvedAt    DATETIME2 NULL,
    ClosedAt      DATETIME2 NULL,

    CONSTRAINT CK_Tickets_Priority CHECK (Priority IN ('Low','Medium','High','Urgent')),
    CONSTRAINT CK_Tickets_Status CHECK (Status IN ('Open','In Progress','Resolved','Closed')),
    CONSTRAINT FK_Tickets_Category FOREIGN KEY (CategoryId) REFERENCES dbo.Categories(Id),
    CONSTRAINT FK_Tickets_CreatedBy FOREIGN KEY (CreatedById) REFERENCES dbo.Users(Id),
    CONSTRAINT FK_Tickets_AssignedTo FOREIGN KEY (AssignedToId) REFERENCES dbo.Users(Id)
  );
END
GO

IF OBJECT_ID(N'dbo.TicketEvents', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TicketEvents (
    Id        INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TicketEvents PRIMARY KEY,
    TicketId  INT NOT NULL,
    ActorId   INT NOT NULL,
    EventType NVARCHAR(40) NOT NULL,
    FromValue NVARCHAR(200) NULL,
    ToValue   NVARCHAR(200) NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_TicketEvents_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT CK_TicketEvents_Type CHECK (EventType IN ('CREATED','ASSIGNED','STATUS_CHANGED','COMMENTED')),
    CONSTRAINT FK_TicketEvents_Ticket FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(Id) ON DELETE CASCADE,
    CONSTRAINT FK_TicketEvents_Actor FOREIGN KEY (ActorId) REFERENCES dbo.Users(Id)
  );
END
GO

IF OBJECT_ID(N'dbo.Notifications', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Notifications (
    Id        INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Notifications PRIMARY KEY,
    UserId    INT NOT NULL,
    TicketId  INT NULL,
    Type      NVARCHAR(30) NOT NULL,
    Message   NVARCHAR(255) NOT NULL,
    IsRead    BIT NOT NULL CONSTRAINT DF_Notifications_IsRead DEFAULT (0),
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Notifications_CreatedAt DEFAULT (SYSUTCDATETIME()),

    CONSTRAINT CK_Notifications_Type CHECK (Type IN ('ASSIGNMENT','STATUS_CHANGE')),
    CONSTRAINT FK_Notifications_User FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Notifications_Ticket FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(Id) ON DELETE CASCADE
  );
END
GO

/* 4) Indexes (guarded) */

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tickets_Status' AND object_id = OBJECT_ID('dbo.Tickets'))
  CREATE INDEX IX_Tickets_Status ON dbo.Tickets(Status);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tickets_CategoryId' AND object_id = OBJECT_ID('dbo.Tickets'))
  CREATE INDEX IX_Tickets_CategoryId ON dbo.Tickets(CategoryId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tickets_AssignedToId' AND object_id = OBJECT_ID('dbo.Tickets'))
  CREATE INDEX IX_Tickets_AssignedToId ON dbo.Tickets(AssignedToId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tickets_CreatedById' AND object_id = OBJECT_ID('dbo.Tickets'))
  CREATE INDEX IX_Tickets_CreatedById ON dbo.Tickets(CreatedById);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tickets_UpdatedAt' AND object_id = OBJECT_ID('dbo.Tickets'))
  CREATE INDEX IX_Tickets_UpdatedAt ON dbo.Tickets(UpdatedAt);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_TicketEvents_TicketId' AND object_id = OBJECT_ID('dbo.TicketEvents'))
  CREATE INDEX IX_TicketEvents_TicketId ON dbo.TicketEvents(TicketId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Notifications_User_Read' AND object_id = OBJECT_ID('dbo.Notifications'))
  CREATE INDEX IX_Notifications_User_Read ON dbo.Notifications(UserId, IsRead, CreatedAt);
GO

/* 5) Seed categories (idempotent) */
MERGE dbo.Categories AS target
USING (VALUES
  (N'IT'),
  (N'HR'),
  (N'Facilities'),
  (N'Finance'),
  (N'Other')
) AS src(Name)
ON target.Name = src.Name
WHEN NOT MATCHED BY TARGET THEN
  INSERT (Name) VALUES (src.Name);
GO

/* 6) Seed demo users (idempotent)
   Password hashes are bcrypt(12) values compatible with bcryptjs.
*/
MERGE dbo.Users AS target
USING (VALUES
  (N'Demo Employee', N'employee@company.com', N'$2a$12$u16U7p3pqEbFf41qwTl9dupCX5SRiPLvv0bFWmGib.h/15m5edalq', N'employee'),
  (N'Demo Agent',    N'agent@company.com',    N'$2a$12$NjN9ekceruvshGs8M.vn/.EjuMpHcANCNheLJZ1yZPT1TPgMkBdTG', N'agent'),
  (N'Demo Manager',  N'manager@company.com',  N'$2a$12$5obQY1KW.2DN7SUpyp8p9ONL8uzWSrokJxLz1h4Q7OBbZLJjg7Z0.', N'manager')
) AS src(FullName, Email, PasswordHash, Role)
ON target.Email = src.Email
WHEN MATCHED THEN
  UPDATE SET
    target.FullName = src.FullName,
    target.PasswordHash = src.PasswordHash,
    target.Role = src.Role,
    target.IsActive = 1
WHEN NOT MATCHED BY TARGET THEN
  INSERT (FullName, Email, PasswordHash, Role, IsActive)
  VALUES (src.FullName, src.Email, src.PasswordHash, src.Role, 1);
GO

PRINT 'HelpDeskLite init complete.';
GO

