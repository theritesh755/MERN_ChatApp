import express from "express";
import dotenv from "dotenv";

dotenv.config();

const port = Number(process.env.PORT) || 5001;
const app = express();

app.listen(port, () => {
  console.log(`Email service running on port ${port}`);
});