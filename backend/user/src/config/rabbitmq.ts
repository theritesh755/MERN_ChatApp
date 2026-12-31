import amqp from "amqplib";

let channel: amqp.Channel;

export const connectRabbitMQ = async (): Promise<void> => {
  try {
    const connection = await amqp.connect({
      protocol: "amqp",
      hostname: process.env.Rabbitmq_Host || "localhost",
      port: 5672,
      username: process.env.Rabbitmq_Username || "guest",
      password: process.env.Rabbitmq_Password || "guest",
    });

    channel = await connection.createChannel();

    console.log("Connected to RabbitMQ successfully");
  } catch (error) {
    console.error("Failed to connect to RabbitMQ:", error);
    throw error;
  }
};

export const getChannel = (): amqp.Channel => {
  if (!channel) {
    throw new Error("RabbitMQ channel is not initialized");
  }

  return channel;
};

export const publishToQueue = async (
  queueName: string,
  message: unknown
): Promise<void> => {
  if (!channel) {
    throw new Error("RabbitMQ channel is not initialized");
  }

  await channel.assertQueue(queueName, { durable: true });

  const messageBuffer = Buffer.from(JSON.stringify(message));

  const published = channel.sendToQueue(queueName, messageBuffer, {
    persistent: true,
  });

  if (!published) {
    console.warn(`RabbitMQ write buffer is full for queue: ${queueName}`);
  }
};