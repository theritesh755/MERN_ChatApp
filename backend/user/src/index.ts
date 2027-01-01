import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { createClient } from "redis";
import userRoutes from "./routes/user.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";
import { redisClient } from "./config/redis.js";
import cors from "cors";
import helmet from "helmet";
import errorMiddleware from "./middlewares/errorMiddleware.js"


dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/api/v1", userRoutes);

// Error handling middleware must be last
app.use(errorMiddleware);

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    console.log("MongoDB connected successfully");

    await redisClient.connect();
    console.log("Redis connected successfully");

    await connectRabbitMQ();
    console.log("RabbitMQ connected successfully");

    app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();