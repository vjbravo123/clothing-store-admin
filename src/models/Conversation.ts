import { Schema, models, model } from "mongoose";

/** One chat per WhatsApp customer – gives the AI memory of earlier messages. */
const ConversationSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true }, // e.g. 919876543210
    profileName: String,
    messages: {
      type: [
        {
          role: { type: String, enum: ["user", "model"], required: true },
          text: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
          _id: false,
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export default models.Conversation || model("Conversation", ConversationSchema);
