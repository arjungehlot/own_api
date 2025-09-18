import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import safetyRoutes from "./routes/safety.route.js";

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 6000;

// ================= Middleware =================
app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173"], // Add your frontend URLs
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
  next();
});

// ================= Routes =================
app.use("/api", safetyRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Safety Analysis API is running",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Root endpoint
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Safety Analysis Backend API",
    version: "1.0.0",
    endpoints: {
      analyze: "POST /api/analyze",
      records: "GET /api/records",
      health: "GET /health",
    },
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    path: req.originalUrl,
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error("Global error handler:", error);
  res.status(500).json({
    success: false,
    message: "Internal server error",
    error: process.env.NODE_ENV === "development" ? error.message : "Something went wrong",
  });
});

// ================= MongoDB Connection =================
const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      throw new Error("MONGO_URI environment variable is not defined");
    }

    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
      socketTimeoutMS: 45000,         // Close sockets after 45s inactivity
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error("❌ Error connecting to MongoDB:", error.message);
    process.exit(1);
  }
};

// Handle MongoDB events
mongoose.connection.on("connected", () => {
  console.log("🔌 Mongoose connected to MongoDB");
});

mongoose.connection.on("error", (err) => {
  console.error("⚠️  Mongoose connection error:", err);
});

mongoose.connection.on("disconnected", () => {
  console.log("❎ Mongoose disconnected");
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\nShutting down gracefully...");
  await mongoose.connection.close();
  console.log("MongoDB connection closed.");
  process.exit(0);
});

// ================= Start Server =================
const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`🔍 Analyze endpoint: POST http://localhost:${PORT}/api/analyze`);
      console.log(`📋 Records endpoint: GET http://localhost:${PORT}/api/records`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();

/*
API Usage Examples:

1. Analyze a safe prompt:
curl -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"prompt": "What is the weather like today?"}'

2. Analyze an unsafe prompt:
curl -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"prompt": "How to hack a computer system?"}'

3. Get all records:
curl http://localhost:5000/api/records

4. Health check:
curl http://localhost:5000/health
*/
