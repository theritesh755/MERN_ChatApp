
import { NextFunction, Request, Response } from "express";
import { IUser, User } from "../model/User.js";
import jwt from "jsonwebtoken";

export interface AuthenticatedRequest extends Request {
    user?: IUser | null;
}

export const isAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            res.status(401).json({
                success: false,
                message: "Please login - No auth token provided",
            });
            return;
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            res.status(401).json({
                success: false,
                message: "Invalid authorization token",
            });
            return;
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET is missing");
        }

        const decodedValue = jwt.verify(token, secret);

        if (
            typeof decodedValue === "string" ||
            !("userId" in decodedValue) ||
            typeof decodedValue.userId !== "string"
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid token",
            });
            return;
        }

        const user = await User.findById(decodedValue.userId);

        if (!user) {
            res.status(401).json({
                success: false,
                message: "User not found",
            });
            return;
        }

        req.user = user;
        next();

    } catch (error) {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
};
