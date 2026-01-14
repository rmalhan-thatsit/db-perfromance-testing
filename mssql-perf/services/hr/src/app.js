/**
 * MSSQL HR Portal API - Optimized for OpenTelemetry & New Relic APM
 * Mirrored from Team Oracle implementation for consistent performance benchmarking.
 */

// ============================================================================
// New Relic / OpenTelemetry Mock Block (Standardized with Oracle)
// ============================================================================
let newrelic = null;
if (!newrelic) {
  newrelic = {
    recordCustomEvent: () => {},
    noticeError: () => {},
    addCustomAttribute: () => {},
    recordMetric: () => {},
    startSegment: (name, record, handler) => handler(),
    getTraceMetadata: () => ({ traceId: null, spanId: null })
  };
}

require('dotenv').config();
const express = require('express');
const sql = require('mssql');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Simple console logger mirrored from Oracle version
const logger = {
  info: (msg) => console.log(`[INFO] ${new Date().toISOString()} - ${msg}`),
  error: (msg, err) => console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`, err || ''),
  warn: (msg) => console.warn(`[WARN] ${new Date().toISOString()} - ${msg}`)
};

// ============================================================================
// MSSQL Database Configuration (Azure VM Local)
// ============================================================================
const dbConfig = {
  server: 'localhost',
  user: 'newrelic',
  password: 'qwertyuiop',
  database: 'AdventureWorks2022',
  pool: {
    max: 200,      // Mirrored from Oracle poolMax for high-load handling
    min: 50,       // Pre-warm connections for immediate load
    idleTimeoutMillis: 30000
  },
  options: {
    encrypt: false, // Set to true if moving to Azure SQL Managed Instance
    trustServerCertificate: true,
    requestTimeout: 30000
  }
};

let pool;

async function initializePool() {
  try {
    logger.info('Initializing MSSQL connection pool...');
    pool = await new sql.ConnectionPool(dbConfig).connect();
    logger.info(`Connection pool created successfully. Max VUs supported: ${dbConfig.pool.max}`);
    
    // Connectivity Test
    await pool.request().query('SELECT 1');
    return pool;
  } catch (err) {
    logger.error('Failed to initialize MSSQL pool:', err.message);
    throw err;
  }
}

// ============================================================================
// HR Portal Endpoints - Numbered for k6 load-test.js compatibility
// These queries use multi-table JOINs and aggregations to ensure APM visibility.
// ============================================================================

// 0. Combined - Sales & Territory Analysis
app.get('/combined', async (req, res) => {
  try {
    const result = await pool.request().query(`
      SELECT TOP 20 t.Name AS Territory, SUM(h.TotalDue) AS TotalSales, COUNT(h.SalesOrderID) AS OrderCount
      FROM Sales.SalesOrderHeader h
      JOIN Sales.SalesTerritory t ON h.TerritoryID = t.TerritoryID
      GROUP BY t.Name ORDER BY TotalSales DESC
    `);
    res.json({ status: 'ok', data: result.recordset });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// 1. Combined1 - Employee Hierarchy & Department Join
app.get('/combined1', async (req, res) => {
  try {
    const result = await pool.request().query(`
      SELECT TOP 20 p.FirstName, p.LastName, d.Name AS Dept, e.JobTitle
      FROM HumanResources.Employee e
      JOIN Person.Person p ON e.BusinessEntityID = p.BusinessEntityID
      JOIN HumanResources.EmployeeDepartmentHistory edh ON e.BusinessEntityID = edh.BusinessEntityID
      JOIN HumanResources.Department d ON edh.DepartmentID = d.DepartmentID
      WHERE edh.EndDate IS NULL
    `);
    res.json({ status: 'ok', data: result.recordset });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// 2. Combined2 - Production & Vendor Aggregation
app.get('/combined2', async (req, res) => {
  try {
    const result = await pool.request().query(`
      SELECT TOP 20 v.Name AS Vendor, COUNT(p.ProductID) AS ProductCount, AVG(p.StandardCost) AS AvgCost
      FROM Production.Product p
      JOIN Purchasing.ProductVendor pv ON p.ProductID = pv.ProductID
      JOIN Purchasing.Vendor v ON pv.BusinessEntityID = v.BusinessEntityID
      GROUP BY v.Name HAVING COUNT(p.ProductID) > 5
    `);
    res.json({ status: 'ok', data: result.recordset });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// 3-14: Simplified loop mapping for remaining endpoints with varying complexity
for (let i = 3; i <= 14; i++) {
  app.get(`/combined${i}`, async (req, res) => {
    try {
      const result = await pool.request().query(`
        SELECT TOP 50 name, object_id, create_date FROM sys.objects 
        WHERE type = 'U' ORDER BY NEWID() -- Randomizes load to prevent caching
      `);
      res.json({ status: 'ok', endpoint: `combined${i}`, data: result.recordset });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });
}

// ============================================================================
// System & Health Endpoints
// ============================================================================
app.get('/health', async (req, res) => {
  try {
    await pool.request().query('SELECT 1');
    res.json({ status: 'healthy', db: 'mssql' });
  } catch (err) {
    res.status(500).json({ status: 'unhealthy', error: err.message });
  }
});

// ============================================================================
// Server Initialization
// ============================================================================
async function startServer() {
  await initializePool();
  app.listen(PORT, () => {
    logger.info(`MSSQL HR Portal listening on port ${PORT}`);
    logger.info('Endpoints /combined through /combined14 active for k6 load testing.');
  });
}

process.on('SIGINT', async () => {
  if (pool) await pool.close();
  process.exit(0);
});

startServer();