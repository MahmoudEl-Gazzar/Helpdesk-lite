/*
  HelpDesk Lite - SQL Server schema
  Run this in SSMS against database: HelpDeskLite
*/

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF OBJECT_ID('dbo.Notifications', 'U') IS NOT NULL DROP TABLE dbo.Notifications;
IF OBJECT_ID('dbo.TicketEvents', 'U') IS NOT NULL DROP TABLE dbo.TicketEvents;
IF OBJECT_ID('dbo.Tickets', 'U') IS NOT NULL DROP TABLE dbo.Tickets;
IF OBJECT_ID('dbo.Categories', 'U') IS NOT NULL DROP TABLE dbo.Categories;
IF OBJECT_ID('dbo.Users', 'U') IS NOT NULL DROP TABLE dbo.Users;
GO

CREATE TABLE dbo.Users (
  Id            INT IDENTITY(1,1) PRIMARY KEY,
  FullName      NVARCHAR(120) NOT NULL,
  Email         NVARCHAR(255) NOT NULL UNIQUE,
  PasswordHash  NVARCHAR(255) NOT NULL,
  Role          NVARCHAR(20) NOT NULL,
  IsActive      BIT NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
  CreatedAt     DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSUTCDATETIME()),

  CONSTRAINT CK_Users_Role CHECK (Role IN ('employee','agent','manager'))
);
GO

CREATE TABLE dbo.Categories (
  Id        INT IDENTITY(1,1) PRIMARY KEY,
  Name      NVARCHAR(80) NOT NULL UNIQUE,
  CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Categories_CreatedAt DEFAULT (SYSUTCDATETIME())
);
GO

CREATE TABLE dbo.Tickets (
  Id            INT IDENTITY(1,1) PRIMARY KEY,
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

  CONSTRAINT FK_Tickets_Category FOREIGN KEY (CategoryId) REFERENCES dbo.Categories(Id),
  CONSTRAINT FK_Tickets_CreatedBy FOREIGN KEY (CreatedById) REFERENCES dbo.Users(Id),
  CONSTRAINT FK_Tickets_AssignedTo FOREIGN KEY (AssignedToId) REFERENCES dbo.Users(Id),
  CONSTRAINT CK_Tickets_Priority CHECK (Priority IN ('Low','Medium','High','Urgent')),
  CONSTRAINT CK_Tickets_Status CHECK (Status IN ('Open','In Progress','Resolved','Closed'))
);
GO

CREATE INDEX IX_Tickets_Status ON dbo.Tickets(Status);
CREATE INDEX IX_Tickets_CategoryId ON dbo.Tickets(CategoryId);
CREATE INDEX IX_Tickets_AssignedToId ON dbo.Tickets(AssignedToId);
CREATE INDEX IX_Tickets_CreatedById ON dbo.Tickets(CreatedById);
CREATE INDEX IX_Tickets_UpdatedAt ON dbo.Tickets(UpdatedAt);
GO

CREATE TABLE dbo.TicketEvents (
  Id        INT IDENTITY(1,1) PRIMARY KEY,
  TicketId  INT NOT NULL,
  ActorId   INT NOT NULL,
  EventType NVARCHAR(40) NOT NULL,
  FromValue NVARCHAR(200) NULL,
  ToValue   NVARCHAR(200) NULL,
  CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_TicketEvents_CreatedAt DEFAULT (SYSUTCDATETIME()),

  CONSTRAINT FK_TicketEvents_Ticket FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(Id) ON DELETE CASCADE,
  CONSTRAINT FK_TicketEvents_Actor FOREIGN KEY (ActorId) REFERENCES dbo.Users(Id),
  CONSTRAINT CK_TicketEvents_Type CHECK (EventType IN ('CREATED','ASSIGNED','STATUS_CHANGED','COMMENTED'))
);
GO

CREATE INDEX IX_TicketEvents_TicketId ON dbo.TicketEvents(TicketId);
GO

CREATE TABLE dbo.Notifications (
  Id        INT IDENTITY(1,1) PRIMARY KEY,
  UserId    INT NOT NULL,
  TicketId  INT NULL,
  Type      NVARCHAR(30) NOT NULL,
  Message   NVARCHAR(255) NOT NULL,
  IsRead    BIT NOT NULL CONSTRAINT DF_Notifications_IsRead DEFAULT (0),
  CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Notifications_CreatedAt DEFAULT (SYSUTCDATETIME()),

  CONSTRAINT FK_Notifications_User FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE,
  CONSTRAINT FK_Notifications_Ticket FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(Id) ON DELETE CASCADE,
  CONSTRAINT CK_Notifications_Type CHECK (Type IN ('ASSIGNMENT','STATUS_CHANGE'))
);
GO

CREATE INDEX IX_Notifications_User_Read ON dbo.Notifications(UserId, IsRead, CreatedAt);
GO

