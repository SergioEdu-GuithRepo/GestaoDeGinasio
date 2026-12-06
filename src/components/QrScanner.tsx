import { useEffect, useId, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { CameraOff, ScanLine } from "lucide-react";

interface QrScannerProps {
  active: boolean;
  onScan: (codigoQr: string) => void;
}

export function QrScanner({ active, onScan }: QrScannerProps) {
  const readerId = `qr-reader-${useId().replace(/:/g, "")}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setCameraError(null);

    void import("html5-qrcode").then(({ Html5Qrcode: ScannerClass }) => {
      if (cancelled) return;
      const scanner = new ScannerClass(readerId);
      scannerRef.current = scanner;

      scanner
        .start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => {
            const clean = decodedText.trim();
            const now = Date.now();
            if (lastScanRef.current.code === clean && now - lastScanRef.current.at < 2500) {
              return;
            }
            lastScanRef.current = { code: clean, at: now };
            onScan(clean);
          },
          () => {
            // Ignora frames sem QR code detectado
          },
        )
        .catch((err) => {
          if (cancelled) return;
          const msg = err instanceof Error ? err.message : String(err);
          setCameraError(
            `Não foi possível abrir a câmera (${msg}). Verifique permissões e use HTTPS (Vercel ou localhost).`,
          );
        });
    });

    return () => {
      cancelled = true;
      const current = scannerRef.current;
      scannerRef.current = null;
      if (current && current.isScanning) {
        current
          .stop()
          .then(() => current.clear())
          .catch(() => undefined);
      }
    };
  }, [active, onScan, readerId]);

  if (!active) return null;

  return (
    <div className="status-toast relative overflow-hidden rounded-3xl border border-[#2d6a4f]/50 bg-[#0d2217] shadow-lg">
      {cameraError ? (
        <div className="flex flex-col items-center gap-2.5 p-6 text-center text-sm text-amber-200">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15">
            <CameraOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="max-w-xs leading-relaxed">{cameraError}</p>
        </div>
      ) : (
        <div className="relative">
          <div id={readerId} className="min-h-[240px] w-full" />

          {/* Botanical Viewfinder Overlay + Subtle Sweeping Beam */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-[11px] font-bold text-[#c8e6c9] backdrop-blur-sm">
              <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
              Aponte para o Cartão QR do aluno
            </span>

            <div className="relative h-48 w-48">
              <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-xl border-t-[3px] border-l-[3px] border-[#95d5b2]" />
              <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-xl border-t-[3px] border-r-[3px] border-[#95d5b2]" />
              <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#95d5b2]" />
              <span className="absolute right-0 bottom-0 h-6 w-6 rounded-br-xl border-r-[3px] border-b-[3px] border-[#95d5b2]" />
              <div className="scan-beam absolute inset-x-2 top-1 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#95d5b2] to-transparent shadow-[0_0_12px_#95d5b2]" />
            </div>

            <span className="text-[11px] font-medium text-white/70">Leitura automática ativa</span>
          </div>
        </div>
      )}
    </div>
  );
}
