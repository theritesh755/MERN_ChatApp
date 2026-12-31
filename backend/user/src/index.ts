import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { createClient } from "redis";

dotenv.config();

const app = express();

const port = process.env.PORT || 5000;

export const redisClient = createClient({
    url: process.env.REDIS_URL as string,
});

redisClient.connect().then(()=>console.log("connected to redis")).catch(console.error);

const startServer = async () => {
  try {
    await connectDB();

 

    app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();