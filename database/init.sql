IF DB_ID(N'GuitarHero') IS NULL
BEGIN
  CREATE DATABASE GuitarHero;
END;
GO

USE GuitarHero;
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Users (
    Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Users PRIMARY KEY DEFAULT NEWID(),
    Name NVARCHAR(120) NOT NULL,
    Email NVARCHAR(254) NOT NULL,
    PasswordHash NVARCHAR(255) NOT NULL,
    IsAdmin BIT NOT NULL CONSTRAINT DF_Users_IsAdmin DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Users_Email UNIQUE (Email)
  );
END;
GO

IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Products (
    Id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Products PRIMARY KEY DEFAULT NEWID(),
    Sku NVARCHAR(60) NOT NULL,
    Brand NVARCHAR(100) NOT NULL,
    Name NVARCHAR(160) NOT NULL,
    Category NVARCHAR(60) NOT NULL,
    Description NVARCHAR(2000) NOT NULL CONSTRAINT DF_Products_Description DEFAULT N'',
    Price DECIMAL(12,2) NOT NULL,
    Stock INT NOT NULL CONSTRAINT DF_Products_Stock DEFAULT 0,
    ImageUrl NVARCHAR(2048) NULL,
    ReserveEnabled BIT NOT NULL CONSTRAINT DF_Products_ReserveEnabled DEFAULT 0,
    IsActive BIT NOT NULL CONSTRAINT DF_Products_IsActive DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Products_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Products_Sku UNIQUE (Sku),
    CONSTRAINT CK_Products_Price CHECK (Price > 0),
    CONSTRAINT CK_Products_Stock CHECK (Stock >= 0)
  );
END;
GO

IF OBJECT_ID(N'dbo.CK_Products_Category', N'C') IS NOT NULL
BEGIN
  ALTER TABLE dbo.Products DROP CONSTRAINT CK_Products_Category;
END;
GO

ALTER TABLE dbo.Products WITH CHECK ADD CONSTRAINT CK_Products_Category CHECK (
  Category IN (N'Bajos', N'Cuerdas', N'Accesorios')
  OR Category = N'Guitarras / El' + NCHAR(233) + N'ctrica'
  OR Category = N'Guitarras / Ac' + NCHAR(250) + N'stica'
);
GO

IF OBJECT_ID(N'dbo.CartItems', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.CartItems (
    UserId UNIQUEIDENTIFIER NOT NULL,
    ProductId UNIQUEIDENTIFIER NOT NULL,
    Quantity INT NOT NULL,
    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_CartItems_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_CartItems PRIMARY KEY (UserId, ProductId),
    CONSTRAINT FK_CartItems_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE,
    CONSTRAINT FK_CartItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE,
    CONSTRAINT CK_CartItems_Quantity CHECK (Quantity > 0)
  );
END;
GO
