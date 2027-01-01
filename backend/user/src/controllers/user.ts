import { randomInt } from "crypto";
import { publishToQueue } from "../config/rabbitmq.js";
import { redisClient } from "../config/redis.js";
import TryCatch from "../middlewares/TryCatch.js";

export const loginUser = TryCatch(async (req, res) => {
    const { email } = req.body;

    // 1. Validate email
    if (!email || typeof email !== "string") {
        res.status(400).json({
            success: false,
            message: "Email is required",
        });
        return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
        res.status(400).json({
            success: false,
            message: "Invalid email address",
        });
        return;
    }

    const rateLimitKey = `otp:ratelimit:${normalizedEmail}`;
    const otpKey = `otp:${normalizedEmail}`;

    try {
        // 2. Apply rate limiting (60 seconds)
        const rateLimit = await redisClient.set(
            rateLimitKey,
            "true",
            {
                EX: 60,
                NX: true,
            }
        );

        if (rateLimit !== "OK") {
            res.status(429).json({
                success: false,
                message: "Too many requests. Please try again later.",
            });
            return;
        }

        // 3. Generate cryptographically secure OTP
        const otp = randomInt(100000, 1000000).toString();

        // 4. Store OTP in Redis (5 minutes)
        await redisClient.set(otpKey, otp, {
            EX: 300,
        });

        // 5. Prepare email message
        const message = {
            to: normalizedEmail,
            subject: "Your OTP Verification Code",
            body: `Your OTP is ${otp}. It is valid for 5 minutes.`,
        };

        // 6. Publish message to RabbitMQ
        await publishToQueue("send-otp", message);

        // 7. Production debugging log (never log OTP)
        console.info(
            JSON.stringify({
                event: "OTP_REQUESTED",
                email: normalizedEmail.replace(
                    /^(.{2}).*(@.*)$/,
                    "$1***$2"
                ),
                timestamp: new Date().toISOString(),
                status: "success",
            })
        );

        res.status(200).json({
            success: true,
            message: "OTP sent to your email",
        });

    } catch (error) {
        // 8. Rollback Redis keys if processing fails
        try {
            await redisClient.del([otpKey, rateLimitKey]);
        } catch (cleanupError) {
            console.error("Redis cleanup failed:", cleanupError);
        }

        console.error(
            JSON.stringify({
                event: "OTP_REQUEST_FAILED",
                timestamp: new Date().toISOString(),
                error:
                    error instanceof Error
                        ? error.message
                        : "Unknown error",
            })
        );

        throw error;
    }
});
