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
