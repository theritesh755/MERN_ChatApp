
import { randomInt } from "crypto";
import { publishToQueue } from "../config/rabbitmq.js";
import { redisClient } from "../config/redis.js";
import TryCatch from "../middlewares/TryCatch.js";
import { User } from "../model/User.js";
import { generateToken } from "../config/generateToken.js";
import { AuthenticatedRequest } from "../middlewares/isAuth.js";

export const loginUser = TryCatch(async (req, res) => {
    const { email } = req.body;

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
        // Rate limit: 1 OTP request per 60 seconds
        const rateLimit = await redisClient.set(
            rateLimitKey,
            "true",
            { EX: 60, NX: true }
        );

        if (rateLimit !== "OK") {
            res.status(429).json({
                success: false,
                message: "Too many requests. Please try again later.",
            });
            return;
        }

        // Generate secure 6-digit OTP
        const otp = randomInt(100000, 1000000).toString();

        // Store OTP for 5 minutes
        await redisClient.set(otpKey, otp, { EX: 300 });

        const message = {
            to: normalizedEmail,
            subject: "Your OTP Verification Code",
            body: `Your OTP is ${otp}. It is valid for 5 minutes.`,
        };

        // Publish OTP email job
        await publishToQueue("send-otp", message);

        console.info({
            event: "OTP_REQUESTED",
            email: normalizedEmail.replace(
                /^(.{2}).*(@.*)$/,
                "$1***$2"
            ),
            timestamp: new Date().toISOString(),
            status: "success",
        });

        res.status(200).json({
            success: true,
            message: "OTP sent to your email",
        });

    } catch (error) {
        try {
            await redisClient.del([otpKey, rateLimitKey]);
        } catch (cleanupError) {
            console.error("Redis cleanup failed:", cleanupError);
        }

        console.error("OTP request failed:", error);
        throw error;
    }
});


export const verifyUser = TryCatch(async (req, res) => {
    const { email, otp } = req.body;

    if (
        !email ||
        typeof email !== "string" ||
        !otp ||
        typeof otp !== "string"
    ) {
        res.status(400).json({
            success: false,
            message: "Email and OTP are required",
        });
        return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^\d{6}$/.test(otp)) {
        res.status(400).json({
            success: false,
            message: "Invalid OTP format",
        });
        return;
    }

    const otpKey = `otp:${normalizedEmail}`;

    const storedOtp = await redisClient.get(otpKey);

    if (!storedOtp || storedOtp !== otp) {
        res.status(400).json({
            success: false,
            message: "Invalid or expired OTP",
        });
        return;
    }

    // Consume OTP after successful verification
    await redisClient.del(otpKey);

    // Find existing user or create a new one
    const user = await User.findOneAndUpdate(
        { email: normalizedEmail },
        {
            $setOnInsert: {
                name: normalizedEmail.split("@")[0],
                email: normalizedEmail,
            },
        },
        {
            returnDocument: "after",
            upsert: true,
            runValidators: true,
        }
    );

    const token = generateToken(user._id.toString());

    res.status(200).json({
        success: true,
        message: "User verified successfully",
        user,
        token,
    });
});


export const myProfile = TryCatch(async (req: AuthenticatedRequest, res) => {
    res.status(200).json({
        success: true,
        user: req.user,
    });
});

export const updateName = TryCatch(async (req: AuthenticatedRequest, res) => {
    const name = typeof req.body.name === "string"
        ? req.body.name.trim()
        : "";

    if (!name) {
        res.status(400).json({
            success: false,
            message: "Name is required",
        });
        return;
    }

    const user = await User.findById(req.user?._id);

    if (!user) {
        res.status(404).json({
            success: false,
            message: "User not found. Please login again.",
        });
        return;
    }

    user.name = name;
    await user.save();

    const token = generateToken(user._id.toString());

    res.status(200).json({
        success: true,
        message: "Name updated successfully",
        user,
        token,
    });
});


export const getAllUser = TryCatch(async (req: AuthenticatedRequest, res) => {
    const users = await User.find().select("-password");

    res.status(200).json({
        success: true,
        users,
    });
});

export const getAUser = TryCatch(async (req, res) => {
    const user = await User.findById(req.params.id).select("-password");

    if (!user) {
        res.status(404).json({
            success: false,
            message: "User not found",
        });
        return;
    }

    res.status(200).json({
        success: true,
        user,
    });
});