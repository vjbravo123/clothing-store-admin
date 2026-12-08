import { Schema, models, model } from "mongoose";

/**
 * Same collection the customer website writes to. Keep this schema in sync with
 * the PurchaseRequest model in the main site.
 */
const PurchaseRequestSchema = new Schema(
  {
    // --- Written by the customer site -------------------------------------
    suit: { type: Schema.Types.ObjectId, ref: "Suit", required: true, index: true },
    suitName: { type: String, required: true },
    suitCategory: String,
    suitImage: String,
    option: String,
    listedPrice: { type: Number, required: true },

    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    customerNote: String,

    // --- Managed by the admin site ----------------------------------------
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    finalPrice: Number,
    paymentStatus: {
      type: String,
      enum: ["pending", "partial", "paid"],
      default: "pending",
    },
    amountPaid: { type: Number, default: 0 },
    adminNote: String,
    adminSeen: { type: Boolean, default: false },
    reviewedAt: Date,

    // WhatsApp "we received your request" message sent by the customer website.
    // sent = accepted by Meta; delivered/read/failed are filled in by the admin webhook.
    ackStatus: { type: String, enum: ["none", "sent", "delivered", "read", "failed"], default: "none" },
    ackMessageId: String,
    ackError: String,
    ackErrorCode: Number,
    ackSentAt: Date,
    ackDeliveredAt: Date,

    // WhatsApp message sent to the customer when the request is approved
    whatsappStatus: { type: String, enum: ["none", "sent", "failed"], default: "none" },
    whatsappMessageId: String,
    whatsappError: String,
    whatsappSentAt: Date,
  },
  { timestamps: true }
);

PurchaseRequestSchema.index({ status: 1, createdAt: -1 });

export default models.PurchaseRequest ||
  model("PurchaseRequest", PurchaseRequestSchema);
