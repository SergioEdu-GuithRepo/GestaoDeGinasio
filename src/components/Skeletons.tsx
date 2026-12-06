import { QrCode } from "lucide-react";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = "" }: SkeletonProps) {
  return <div aria-hidden="true" className={`skeleton-box ${className}`} />;
}

export function AppShellSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="A carregar AcessoGym"
      className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-4 pb-24"
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-3 pb-4">
        <div className="space-y-2">
          <Skeleton className="h-5 w-28 rounded-lg" />
          <Skeleton className="h-3 w-44 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-10 w-10 rounded-full" />
        </div>
      </div>

      {/* Hero verde floresta skeleton */}
      <div className="surface-hero rounded-[26px] p-5 opacity-90">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-8 rounded-full opacity-35" />
            <Skeleton className="h-3.5 w-32 rounded-md opacity-35" />
          </div>
          <Skeleton className="h-5 w-6 rounded-md opacity-30" />
        </div>
        <div className="mt-5 flex items-end justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-36 rounded-xl opacity-40" />
            <Skeleton className="h-3 w-44 rounded-md opacity-30" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full opacity-35" />
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="mt-5">
        <Skeleton className="h-11 w-full rounded-2xl" />
      </div>

      {/* Campo de pesquisa */}
      <div className="mt-4">
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>

      {/* Lista de registos */}
      <div className="mt-5 divide-y divide-[var(--border-color)]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32 rounded-md" />
                <Skeleton className="h-3 w-20 rounded-md" />
              </div>
            </div>
            <Skeleton className="h-6 w-14 rounded-full" />
          </div>
        ))}
      </div>

      {/* Barra inferior */}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t border-[var(--border-color)] bg-[var(--bg-card)]/95 px-6 py-3 backdrop-blur-md">
        <div className="grid grid-cols-5 items-center">
          <Skeleton className="mx-auto h-6 w-10 rounded-lg" />
          <Skeleton className="mx-auto h-6 w-10 rounded-lg" />
          <Skeleton className="mx-auto -mt-5 h-14 w-14 rounded-full" />
          <Skeleton className="mx-auto h-6 w-10 rounded-lg" />
          <Skeleton className="mx-auto h-6 w-10 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function PageTabSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="A carregar secção" className="space-y-5">
      <div className="surface-hero rounded-[26px] p-5 opacity-85">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-8 w-8 rounded-full opacity-35" />
          <Skeleton className="h-3.5 w-36 rounded-md opacity-35" />
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-8 w-40 rounded-xl opacity-40" />
          <Skeleton className="h-3 w-48 rounded-md opacity-30" />
        </div>
      </div>

      <Skeleton className="h-11 w-full rounded-2xl" />

      <div className="divide-y divide-[var(--border-color)]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-36 rounded-md" />
                <Skeleton className="h-3 w-24 rounded-md" />
              </div>
            </div>
            <Skeleton className="h-7 w-16 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function QrScannerSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="A iniciar leitor QR"
      className="relative flex h-64 flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-[#2d6a4f]/40 bg-[#0d2217]"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#95d5b2]">
        <QrCode className="h-6 w-6 animate-pulse" aria-hidden="true" />
      </div>
      <div className="space-y-1.5 text-center">
        <Skeleton className="mx-auto h-3.5 w-36 rounded-md opacity-30" />
        <Skeleton className="mx-auto h-2.5 w-24 rounded-md opacity-20" />
      </div>
    </div>
  );
}

export function GymListSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="A carregar ginásios"
      className="divide-y divide-[var(--border-color)]"
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-4 w-40 rounded-md" />
              <Skeleton className="h-3 w-48 rounded-md" />
              <Skeleton className="h-3 w-36 rounded-md" />
            </div>
            <div className="space-y-1.5 text-right">
              <Skeleton className="ml-auto h-4 w-20 rounded-md" />
              <Skeleton className="ml-auto h-3 w-24 rounded-md" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20 rounded-xl" />
            <Skeleton className="h-8 w-20 rounded-xl" />
            <Skeleton className="h-8 w-16 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function UsersListSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="A carregar equipa"
      className="divide-y divide-[var(--border-color)]"
    >
      {[0, 1].map((i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-3">
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-32 rounded-md" />
            <Skeleton className="h-3 w-44 rounded-md" />
          </div>
          <Skeleton className="h-7 w-20 rounded-xl" />
        </div>
      ))}
    </div>
  );
}
