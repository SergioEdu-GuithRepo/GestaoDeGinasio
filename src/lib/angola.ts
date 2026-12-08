import type { PaymentMethod } from "../types/database.js";

const MS_POR_DIA = 86_400_000;

export function hojeLuandaIso(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Luanda",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export function isoParaUtcMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function adicionarDiasIso(isoDate: string, dias: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function normalizarWhatsappAngola(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00244") && digits.length === 14) {
    const clean = digits.slice(2);
    return clean[3] === "9" ? clean : null;
  }
  if (digits.startsWith("244") && digits.length === 12) {
    return digits[3] === "9" ? digits : null;
  }
  if (digits.length === 9 && digits.startsWith("9")) {
    return `244${digits}`;
  }
  return null;
}

export function formatarWhatsappVisual(normalized: string): string {
  const d = normalized.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("244")) {
    return `+244 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9, 12)}`;
  }
  return normalized;
}

export function formatarKwanza(valor: number): string {
  const inteiro = Math.round(valor);
  const formatado = String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${formatado} Kz`;
}

export function formatarDataPt(isoDate: string): string {
  const [ano, mes, dia] = isoDate.split("-");
  if (!ano || !mes || !dia) return isoDate;
  return `${dia}/${mes}/${ano}`;
}

export function formatarHoraLuanda(isoTimestamp: string): string {
  return new Intl.DateTimeFormat("pt-AO", {
    timeZone: "Africa/Luanda",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoTimestamp));
}

export interface StatusAluno {
  estado: "ativo" | "vence_breve" | "vencido";
  diasRestantes: number;
  diasAtraso: number;
  acessoLiberado: boolean;
}

export function calcularStatusAluno(
  dataVencimento: string,
  hojeIso: string = hojeLuandaIso(),
  toleranciaDias: number = 0,
): StatusAluno {
  const diffDias = Math.round((isoParaUtcMs(dataVencimento) - isoParaUtcMs(hojeIso)) / MS_POR_DIA);

  if (diffDias < 0) {
    const diasAtraso = Math.abs(diffDias);
    return {
      estado: "vencido",
      diasRestantes: 0,
      diasAtraso,
      acessoLiberado: diasAtraso <= toleranciaDias,
    };
  }

  return {
    estado: diffDias <= 3 ? "vence_breve" : "ativo",
    diasRestantes: diffDias,
    diasAtraso: 0,
    acessoLiberado: true,
  };
}

export function calcularNovoVencimento(
  vencimentoAtual: string,
  duracaoDias: number,
  hojeIso: string = hojeLuandaIso(),
): string {
  const base = isoParaUtcMs(vencimentoAtual) >= isoParaUtcMs(hojeIso) ? vencimentoAtual : hojeIso;
  return adicionarDiasIso(base, duracaoDias);
}

export function gerarCodigoQr(nomeGinasio: string): string {
  const prefixo =
    nomeGinasio
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z]/g, "")
      .slice(0, 3)
      .toUpperCase() || "GYM";

  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let sufixo = "";
  for (let i = 0; i < 6; i++) {
    sufixo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return `${prefixo}-${sufixo}`;
}

export function qrCodeImageUrl(codigoQr: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=12&data=${encodeURIComponent(codigoQr)}`;
}

export function alunoEstaSumido(ultimoCheckin: string | null, diasLimite: number = 10): boolean {
  if (!ultimoCheckin) return true;
  const diffMs = Date.now() - new Date(ultimoCheckin).getTime();
  return diffMs > diasLimite * MS_POR_DIA;
}

export interface ResumoCaixa {
  totalGeral: number;
  dinheiro: number;
  digital: number;
  porMetodo: Record<PaymentMethod, number>;
}

export function calcularResumoCaixa(
  pagamentos: ReadonlyArray<{ valor_kz: number; metodo: PaymentMethod }>,
): ResumoCaixa {
  const porMetodo: Record<PaymentMethod, number> = {
    dinheiro: 0,
    tpa: 0,
    transferencia: 0,
    express: 0,
  };

  for (const p of pagamentos) {
    porMetodo[p.metodo] += p.valor_kz;
  }

  const dinheiro = porMetodo.dinheiro;
  const digital = porMetodo.tpa + porMetodo.transferencia + porMetodo.express;

  return {
    totalGeral: dinheiro + digital,
    dinheiro,
    digital,
    porMetodo,
  };
}

export function saudacaoPorHora(hora: number): string {
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}

export function saudacaoLuanda(): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Luanda",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  return saudacaoPorHora(Number(hourStr));
}

export function obterIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "AG";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}
