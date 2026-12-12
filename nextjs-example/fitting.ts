export const looks = [
  { name: "Track jacket", colour: "Racing red", hex: "#d41d27", sleeve: "hd" },
  { name: "Crew tee", colour: "Optic white", hex: "#fafafa", sleeve: "dc" },
  { name: "Oxford shirt", colour: "Cobalt blue", hex: "#1d45a2", sleeve: "hd" },
];

export const api = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:7860";
export const sheet = "/collection.png";

// The six square cells are shared by the lookbook, thumbnails and sample uploads.
export async function sample(col: number, row: number): Promise<Blob> {
  const photo = new Image();
  photo.src = sheet;
  await photo.decode();
  const size = photo.naturalWidth / 3;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas
    .getContext("2d")!
    .drawImage(photo, col * size, row * size, size, size, 0, 0, size, size);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) =>
      blob ? resolve(blob) : reject(new Error("Could not load the sample.")),
    ),
  );
}

export async function tryOn(data: FormData, signal: AbortSignal) {
  const response = await fetch(api + "/api/tryon", {
    method: "POST",
    body: data,
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      typeof error?.detail === "string"
        ? error.detail
        : "Try-on failed. Check your photos and settings.",
    );
  }
  if (!response.headers.get("content-type")?.startsWith("image/")) {
    throw new Error(
      "Expected an image. Check that the DiffuseFit API is running.",
    );
  }
  return response.blob();
}
