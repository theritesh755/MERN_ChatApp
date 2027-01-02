import axios from "axios";
import { AuthenticatedRequest, isAuth } from "../middlewares/isAuth.js";
import TryCatch from "../middlewares/TryCatch.js";
import { Chat } from "../models/chat.js";
import { Message } from "../models/Message.js";
import mongoose from "mongoose";


export const createNewChat = TryCatch(async (req: AuthenticatedRequest, res) => {
    const userId = req.user?._id;
    const { otherUserId } = req.body;

    if (!userId) {
        res.status(401).json({
            success: false,
            message: "Please login",
        });
        return;
    }

    if (!otherUserId) {
        res.status(400).json({
            success: false,
            message: "Other userId is required",
        });
        return;
    }

    if (!mongoose.Types.ObjectId.isValid(otherUserId)) {
        res.status(400).json({
            success: false,
            message: "Invalid user ID",
        });
        return;
    }

    if (userId.toString() === otherUserId.toString()) {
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


export const sendMessage = TryCatch(async (req: AuthenticatedRequest, res) => {
    const senderId = req.user?._id;
    const { chatId, text } = req.body;
    const imageFile = req.file;

    if (!senderId) {
        res.status(401).json({ message: "Unauthorized" });
        return;
    }

    if (!chatId) {
        res.status(400).json({ message: "Chat ID is required" });
        return;
    }

    if (!text?.trim() && !imageFile) {
        res.status(400).json({
            message: "Either text or image is required",
        });
        return;
    }

    const chat = await Chat.findById(chatId);

    if (!chat) {
        res.status(404).json({ message: "Chat not found" });
        return;
    }

    const isUserInChat = chat.users.some(
        (userId) => userId.toString() === senderId.toString()
    );

    if (!isUserInChat) {
        res.status(403).json({
            message: "You are not a participant of this chat",
        });
        return;
    }

    const otherUserId = chat.users.find(
        (userId) => userId.toString() !== senderId.toString()
    );

    if (!otherUserId) {
        res.status(400).json({ message: "No other user found" });
        return;
    }

    const messageData: any = {
        chatId,
        sender: senderId,
        seen: false,
    };

    if (imageFile) {
        messageData.image = {
            url: imageFile.path,
            publicId: imageFile.filename,
        };

        messageData.messageType = "image";
        messageData.text = text?.trim() || "";
    } else {
        messageData.text = text.trim();
        messageData.messageType = "text";
    }

    const savedMessage = await Message.create(messageData);

    const latestMessageText = imageFile ? "Image" : text.trim();

    await Chat.findByIdAndUpdate(chatId, {
        latestMessage: {
            text: latestMessageText,
            sender: senderId,
        },
        updatedAt: new Date(),
    });

    // TODO: Emit Socket.IO event here

    res.status(201).json({
        success: true,
        message: savedMessage,
    });
});

export const getMessagesByChat = TryCatch(async (req: AuthenticatedRequest, res) => {
    const userId = req.user?._id;
    const { chatId } = req.params;

    if (!userId) {
        res.status(401).json({
            message: "Unauthorized",
        });
        return;
    }

    if (!chatId) {
        res.status(400).json({
            message: "ChatId Required",
        });
        return;
    }

    const chat = await Chat.findById(chatId);

    if (!chat) {
        res.status(404).json({
            message: "Chat Not Found",
        });
        return;
    }

    const isUserInChat = chat.users.some(
        (id) => id.toString() === userId.toString()
    );

    if (!isUserInChat) {
        res.status(403).json({
            message: "You are not a participant of this chat",
        });
        return;
    }

    // Find unread messages sent by the other user
    const messagesToMarkSeen = await Message.find({
        chatId,
        sender: { $ne: userId },
        seen: false,
    });

    // Mark messages as seen
    await Message.updateMany(
        {
            chatId,
            sender: { $ne: userId },
            seen: false,
        },
        {
            seen: true,
            seenAt: new Date(),
        }
    );

    // Get all messages
    const messages = await Message.find({ chatId }).sort({
        createdAt: 1,
    });

    const otherUserId = chat.users.find(
        (id) => id.toString() !== userId.toString()
    );

    if (!otherUserId) {
        res.status(400).json({
            message: "No other user found",
        });
        return;
    }

    try {
        const { data } = await axios.get(
            `${process.env.USER_SERVICE}/api/v1/user/${otherUserId}`
        );

        // Socket.IO work goes here

        res.json({
            success: true,
            messages,
            user: data,
        });
    } catch (error) {
        console.log(error);

        res.json({
            success: true,
            messages,
            user: {
                _id: otherUserId,
                name: "Unknown User",
            },
        });
    }
});