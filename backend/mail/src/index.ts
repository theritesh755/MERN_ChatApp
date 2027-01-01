import express from "express";
import dotenv from "dotenv";
import { startSendOtpConsumer } from "./consumer.js";

dotenv.config();

const port = Number(process.env.PORT) || 5001;
const app = express();
app.use(express.json());

startSendOtpConsumer();

app.listen(port, () => {
  console.log(`Email service running on port ${port}`);
});