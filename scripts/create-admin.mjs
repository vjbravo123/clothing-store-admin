// Usage: node --env-file=.env.local scripts/create-admin.mjs "Name" email@example.com "password"
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password || password.length < 8) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs "Name" email "password(8+ chars)"');
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
const Admin = mongoose.model(
  "Admin",
  new mongoose.Schema(
    { name: String, email: { type: String, unique: true, lowercase: true, trim: true }, passwordHash: String },
    { timestamps: true }
  )
);
const passwordHash = await bcrypt.hash(password, 12);
await Admin.findOneAndUpdate({ email }, { name, email, passwordHash }, { upsert: true });
console.log(`Admin ready: ${email}`);
await mongoose.disconnect();
