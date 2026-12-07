import { Schema, models, model } from "mongoose";

/** Messages customers send to the WhatsApp business number (via the webhook). */
const InboundMessageSchema = new Schema(
  {
    waMessageId: { type: String, required: true, unique: true }, // Meta retries webhooks; this de-duplicates
    from: { type: String, required: true, index: true }, // e.g. 919876543210
    profileName: String,
    type: String, // text, image, audio, ...
    text: String,
    autoReplied: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default models.InboundMessage || model("InboundMessage", InboundMessageSchema);
