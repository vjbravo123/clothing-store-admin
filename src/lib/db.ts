import mongoose from "mongoose";

const g = global as any;
g._m ||= { p: null };

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._m.p) {
    g._m.p = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 5000 })
      .catch((e) => {
        g._m.p = null; // allow retry after a failed attempt
        throw e;
      });
  }
  return g._m.p;
}
