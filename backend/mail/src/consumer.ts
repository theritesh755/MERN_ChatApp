import amqp from "amqplib";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

export const startSendOtpConsumer = async (): Promise<void> => {
  try {
    const connection = await amqp.connect({
      protocol: "amqp",
      hostname: process.env.Rabbitmq_Host || "localhost",
      port: 5672,
      username: process.env.Rabbitmq_Username || "guest",
      password: process.env.Rabbitmq_Password || "guest",
    });

    const channel = await connection.createChannel();

    const queueName = "send-otp";

    await channel.assertQueue(queueName, { durable: true });
    channel.prefetch(1);

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });

    console.log("Email service consumer started, listening for OTP emails");

    await channel.consume(queueName, async (msg) => {
      if (!msg) return;

      try {
        const { to, subject, body } = JSON.parse(msg.content.toString());

        if (!to || !subject || !body) {
          throw new Error("Invalid OTP email payload");
        }

        await transporter.sendMail({
          from: `"Chat App" <${process.env.EMAIL_USER}>`,
          to,
          subject,
          text: body,
        });

        console.log(`OTP email sent to ${to}`);

        channel.ack(msg);
      } catch (error) {
        console.error("Failed to process OTP email:", error);

        // Reject invalid or failed messages without requeueing.
        channel.nack(msg, false, false);
      }
    });
  } catch (error) {
    console.error("Failed to start RabbitMQ OTP consumer:", error);
    throw error;
  }
};