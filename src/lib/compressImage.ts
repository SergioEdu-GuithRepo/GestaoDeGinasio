import imageCompression from "browser-image-compression";

/**
 * Comprime a foto capturada na câmera para ~60KB antes do upload.
 * Essencial para 3G/4G da Unitel/Africell e para manter o Storage gratuito.
 */
export async function comprimirFotoAluno(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.08,
    maxWidthOrHeight: 480,
    useWebWorker: true,
    fileType: "image/webp",
    initialQuality: 0.78,
  });

  return new File([compressed], `${Date.now()}.webp`, { type: "image/webp" });
}
