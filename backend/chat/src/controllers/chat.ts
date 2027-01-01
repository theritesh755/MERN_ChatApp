import axios from "axios";
import { AuthenticatedRequest } from "../middlewares/isAuth.js";
import TryCatch from "../middlewares/TryCatch.js";
import { Chat } from "../models/chat.js";
import { Message } from "../models/Message.js";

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

export const getAllChats = TryCatch(
    async (req: AuthenticatedRequest, res) => {
        const userId = req.user?._id;

        if (!userId) {
            res.status(400).json({
                message: "UserId missing",
            });
            return;
        }

        const chats = await Chat.find({
            users: userId,
        }).sort({ updatedAt: -1 });

        const chatWithUserData = await Promise.all(
            chats.map(async (chat) => {
                const otherUserId = chat.users.find(
                    (id) => id.toString() !== userId.toString()
                );

                const unseenCount = await Message.countDocuments({
                    chatId: chat._id,
                    sender: { $ne: userId.toString() },
                    seen: false,
                });

                let userData = {
                    _id: otherUserId?.toString(),
                    name: "Unknown User",
                };

                if (otherUserId) {
                    try {
                        const { data } = await axios.get(
                            `${process.env.USER_SERVICE}/api/v1/user/${otherUserId}`
                        );

                        userData = data;
                    } catch (error) {
                        console.error("User service error:", error);
                    }
                }

                return {
                    user: userData,
                    chat: {
                        ...chat.toObject(),
                        latestMessage: chat.latestMessage || null,
                        unseenCount,
                    },
                };
            })
        );

        res.status(200).json({
            chats: chatWithUserData,
        });
    }
);