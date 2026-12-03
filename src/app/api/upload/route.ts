import { NextResponse } from "next/server";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_BYTES = 4 * 1024 * 1024;
const FOLDER = "silai-studio/suits";

// The cloudinary SDK reads the CLOUDINARY_URL env var automatically
// (format: cloudinary://API_KEY:API_SECRET@CLOUD_NAME).
cloudinary.config({ secure: true });

export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!process.env.CLOUDINARY_URL) {
    return NextResponse.json({ error: "CLOUDINARY_URL is not set in .env.local" }, { status: 500 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "Use a JPG, PNG, WebP or AVIF image" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Image must be under 4 MB" }, { status: 400 });

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: FOLDER, resource_type: "image" }, (err, res) => {
          if (err || !res) reject(err ?? new Error("Upload failed"));
          else resolve(res);
        })
        .end(buffer);
    });

    // Serve an optimised version (auto format + quality) on the website.
    const url = result.secure_url.replace("/upload/", "/upload/f_auto,q_auto/");
    return NextResponse.json({ url, publicId: result.public_id });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Cloudinary upload failed" }, { status: 502 });
  }
}
