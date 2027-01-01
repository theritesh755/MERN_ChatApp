import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { createClient } from "redis";
import userRoutes from "./routes/user.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";

dotenv.config();

const app = express();
app.use(express.json());
const port = Number(process.env.PORT) || 5000;

export const redisClient = createClient({
  url: process.env.REDIS_URL as string,
});

redisClient.on("error", (error) => {
  console.error("Redis connection error:", error);
});

app.use(express.json());

app.use("/api/v1", userRoutes);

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