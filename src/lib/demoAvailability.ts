export interface DemoAvailabilityInput {
  backendConfigured: boolean;
  enableDemoFlag?: string;
  hostname?: string;
}

export function isLocalHost(hostname: string | undefined): boolean {
  if (!hostname) return false;
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]" ||
    host.startsWith("192.168.") ||
    host.startsWith("10.")
  );
}

export function isDemoModeAvailable({
  backendConfigured,
  enableDemoFlag,
  hostname,
}: DemoAvailabilityInput): boolean {
  if (enableDemoFlag === "true") return true;
  if (backendConfigured) return false;
  return isLocalHost(hostname);
}
