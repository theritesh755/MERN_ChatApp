import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

interface IUser {
    _id: string;
}

export interface AuthenticatedRequest extends Request {
    user?: IUser;
}

export const isAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): void => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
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
            typeof decodedValue.userId !== "string"
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid token",
            });
            return;
        }

        req.user = {
            _id: decodedValue.userId,
        };

        next();

    } catch (error) {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
};