import { AuthenticatedRequest } from "../middlewares/isAuth.js";
import TryCatch from "../middlewares/TryCatch.js";
import { Chat } from "../models/chat.js";

export const createNewChat = TryCatch(async (req: AuthenticatedRequest, res) => {
    const userId = req.user?._id;
    const { otherUserId } = req.body;

    if (!otherUserId) {
        res.status(400).json({
            success: false,
            message: "Other userId is required",
        });
        return;
    }

    if (userId === otherUserId) {
        res.status(400).json({
            success: false,
            message: "You cannot create a chat with yourself",
        });
        return;
    }

    const existingChat = await Chat.findOne({
        users: { $all: [userId, otherUserId], $size: 2 },
    });

    if (existingChat) {
        res.status(200).json({
            success: true,
            message: "Chat already exists",
            chatId: existingChat._id,
        });
        return;
    }

    const newChat = await Chat.create({
        users: [userId, otherUserId],
    });

    res.status(201).json({
        success: true,
        message: "New chat created",
        chatId: newChat._id,
    });
});