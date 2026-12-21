import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";

const startServer = async () => {
  if (!process.env.MONGODB_URI) {
    console.error("Server startup failed: MONGODB_URI is not configured");
    process.exit(1);
  }

  if (!process.env.JWT_SECRET) {
    console.error("Server startup failed: JWT_SECRET is not configured");
    process.exit(1);
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.JWT_SECRET.length < 32
  ) {
    console.error(
      "Server startup failed: JWT_SECRET must be at least 32 characters in production"
    );
    process.exit(1);
  }

  if (process.env.JWT_SECRET.length < 32) {
    console.warn(
      "Warning: JWT_SECRET is shorter than 32 characters. Use a stronger secret for production."
    );
  }

  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`DevTrack API running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
