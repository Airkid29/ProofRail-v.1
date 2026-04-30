const express = require("express");
const cors    = require("cors");
const morgan  = require("morgan");
require("dotenv").config();

const { initDb }         = require("./db");
const tasksRouter        = require("./routes/tasks");
const reputationRouter   = require("./routes/reputation");
const authRouter         = require("./routes/auth");

const app  = express();
const PORT = process.env.PORT || 4000;
const ENV  = process.env.NODE_ENV || "development";

// Logging
const log = (msg, type = "log") => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${type}] ${msg}`);
};

log("Starting ProofRail API...");
log(`Environment: ${ENV}`);
log(`AI Provider: ${process.env.AI_PROVIDER || "gemini"}`);

// Middleware
app.use(cors({ 
  origin: ENV === "production" ? [] : "*",
  credentials: true 
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
app.use(morgan(ENV === "production" ? "combined" : "dev"));

// Health check
app.get("/health", (req, res) =>
  res.json({ 
    status: "ok", 
    service: "ProofRail API", 
    version: "1.0.0",
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  })
);

// API Routes
app.use("/api/auth",       authRouter);
app.use("/api/tasks",      tasksRouter);
app.use("/api/reputation", reputationRouter);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: "Endpoint not found",
    path: req.path
  });
});

// Error Handler
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  
  log(`[ERROR] ${err.stack || message}`, "error");
  
  res.status(status).json({ 
    success: false, 
    error: message,
    ...(ENV === "development" && { details: err.stack })
  });
});

let httpServer;

/**
 * Graceful shutdown
 */
function gracefulShutdown(signal) {
  log(`${signal} received, shutting down gracefully...`);
  if (!httpServer) {
    process.exit(0);
    return;
  }
  httpServer.close(() => {
    log("Server closed");
    process.exit(0);
  });
  setTimeout(() => {
    log("Forced shutdown", "warn");
    process.exit(1);
  }, 10000);
}

/**
 * Start server
 */
async function start() {
  try {
    log("Initializing database...");
    await initDb();
    log("Database initialized successfully", "log");

    httpServer = app.listen(PORT, () => {
      log(`🚀 ProofRail API running on http://localhost:${PORT}`, "log");
      log(`📚 Docs: http://localhost:${PORT}/health`, "log");
    });

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  } catch (error) {
    log(`Failed to start server: ${error.message}`, "error");
    process.exit(1);
  }
}

start();
module.exports = app;