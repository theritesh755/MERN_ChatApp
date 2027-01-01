import express from 'express';
import dotenv from "dotenv";
import helmet from 'helmet';
import cors from "cors";
import errorMiddleware from './middlewares/errorMiddleware.js';
import connectDB from './config/db.js';
import chatRoutes from "./routes/chat.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/api/v1", chatRoutes);


// Error handling middleware must be last
app.use(errorMiddleware);

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    console.log("MongoDB connected successfully");

    app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();