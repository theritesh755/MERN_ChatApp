import { createClient } from "redis";
import "dotenv/config";

export const redisClient = createClient({
    url: process.env.REDIS_URL as string,
});

redisClient.on("error", (error) => {
    console.error("Redis connection error:", error);
});