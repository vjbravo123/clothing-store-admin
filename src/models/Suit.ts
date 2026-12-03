import { Schema, models, model } from "mongoose";

const SuitSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, default: "Salwar Suit" }, // Anarkali, Patiala, Straight, Sharara...
    fabric: String,
    description: String,
    image: String, // cover image (kept in sync with images[0]) – used by the public site
    images: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    mrp: Number,
    price: { type: Number, required: true },
    discountPrice: Number,
    inStock: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default models.Suit || model("Suit", SuitSchema);
