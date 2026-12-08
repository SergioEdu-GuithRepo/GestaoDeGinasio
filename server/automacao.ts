import {
  adicionarDiasIso,
  formatarDataPt,
  hojeLuandaIso,
  normalizarWhatsappAngola,
} from "../src/lib/angola.js";
import { getSql, normalizarDataIso } from "./db.js";
import { enviarTextoEvolution, isPlaceholderWhatsapp } from "./whatsapp.js";

export type AcaoAutomacao = "cobrancas" | "resgate_sumidos" | "fecho_noturno" | "controle_saas";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function randomDelayMs(): number {
  return 12_000 + Math.floor(Math.random() * 10_000);
}

export async function executarAutomacaoDiaria(acao: AcaoAutomacao, skipDelay = false) {
  const evolutionUrl = process.env.EVOLUTION_URL?.trim().replace(/\/$/, "");
  const evolutionApiKey = process.env.EVOLUTION_API_KEY?.trim();
  const defaultInstance = process.env.EVOLUTION_DEFAULT_INSTANCE?.trim() || "";
  const saasDadosPagamento = process.env.SAAS_DADOS_PAGAMENTO?.trim() || "Contacte o suporte AcessoGym";

  if (!evolutionUrl || !evolutionApiKey) {
    throw new Error("EVOLUTION_URL ou EVOLUTION_API_KEY não configurados.");
  }

  const sql = getSql();
  const hoje = hojeLuandaIso();
  const resumo = { ok: true, acao, hoje, enviados: 0, erros: 0, bloqueados: 0 };

  if (acao === "cobrancas") {
    const dataD3 = adicionarDiasIso(hoje, 3);
    const dataD1 = adicionarDiasIso(hoje, -1);

    const ginasios = await sql`
      select id, nome, dados_pagamento, evolution_instance
      from public.ginasios
      where status_saas = 'ativo'
    `;

    for (const gym of ginasios) {
      const instance = String(gym.evolution_instance ?? "").trim() || defaultInstance;
      if (!instance) continue;

      const alunos = await sql`
        select a.id, a.nome, a.whatsapp, a.data_vencimento, p.valor_kz as plano_valor_kz
        from public.alunos a
        left join public.planos p on p.id = a.plano_id
        where a.ginasio_id = ${gym.id}
          and a.ativo = true
          and a.data_vencimento in (${dataD3}::date, ${dataD1}::date)
      `;

      for (const aluno of alunos) {
        const vencIso = normalizarDataIso(aluno.data_vencimento);
        const tipo = vencIso === dataD3 ? "cobranca_d3" : "cobranca_d1";
        const numero = normalizarWhatsappAngola(String(aluno.whatsapp));
        if (!numero) continue;

        const jaEnviado = await sql`
          select id from public.notificacoes_log
          where ginasio_id = ${gym.id}
            and aluno_id = ${aluno.id}
            and tipo = ${tipo}
            and data_referencia = ${hoje}::date
            and status = 'enviado'
          limit 1
        `;
        if (jaEnviado.length > 0) continue;

        const valorKz = aluno.plano_valor_kz
          ? `${Number(aluno.plano_valor_kz).toLocaleString("pt-PT")} Kz`
          : "a sua mensalidade";

        const texto =
          tipo === "cobranca_d3"
            ? `Olá *${aluno.nome}*! 👋\nA sua mensalidade no *${gym.nome}* (${valorKz}) vence em *3 dias* (${formatarDataPt(vencIso)}).\n${gym.dados_pagamento ? `\n💳 Pagamento:\n${gym.dados_pagamento}\n` : ""}Renove na recepção ou envie o comprovativo aqui para manter o seu QR Code ativo!`
            : `Olá *${aluno.nome}*! ⚠️\nA sua mensalidade no *${gym.nome}* (${valorKz}) venceu ontem (${formatarDataPt(vencIso)}).\n${gym.dados_pagamento ? `\n💳 Pagamento:\n${gym.dados_pagamento}\n` : ""}Regularize na recepção ou envie o comprovativo para reativar a sua entrada.`;

        const envio = await enviarTextoEvolution(evolutionUrl, evolutionApiKey, instance, numero, texto);
        await sql`
          insert into public.notificacoes_log (ginasio_id, aluno_id, tipo, data_referencia, status, detalhe)
          values (${gym.id}, ${aluno.id}, ${tipo}, ${hoje}::date, ${envio.ok ? "enviado" : "erro"}, ${envio.detalhe ?? null})
        `;

        if (envio.ok) resumo.enviados++;
        else resumo.erros++;

        if (!skipDelay) await sleep(randomDelayMs());
      }
    }
  }

  if (acao === "resgate_sumidos") {
    const limite = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    const ginasios = await sql`
      select id, nome, evolution_instance
      from public.ginasios
      where status_saas = 'ativo'
    `;

    for (const gym of ginasios) {
      const instance = String(gym.evolution_instance ?? "").trim() || defaultInstance;
      if (!instance) continue;

      const sumidos = await sql`
        select id, nome, whatsapp
        from public.alunos
        where ginasio_id = ${gym.id}
          and ativo = true
          and data_vencimento >= ${hoje}::date
          and ultimo_checkin < ${limite}::timestamptz
      `;

      for (const aluno of sumidos) {
        const numero = normalizarWhatsappAngola(String(aluno.whatsapp));
        if (!numero) continue;

        const texto = `Olá *${aluno.nome}*! 💪\nSentimos a sua falta esta semana no *${gym.nome}*! Está tudo bem? O seu plano está ativo — volte hoje para não perder o ritmo!`;
        const envio = await enviarTextoEvolution(evolutionUrl, evolutionApiKey, instance, numero, texto);
        await sql`
          insert into public.notificacoes_log (ginasio_id, aluno_id, tipo, data_referencia, status, detalhe)
          values (${gym.id}, ${aluno.id}, 'resgate_sumido', ${hoje}::date, ${envio.ok ? "enviado" : "erro"}, ${envio.detalhe ?? null})
        `;

        if (envio.ok) resumo.enviados++;
        else resumo.erros++;

        if (!skipDelay) await sleep(randomDelayMs());
      }
    }
  }

  if (acao === "fecho_noturno") {
    const inicioDia = `${hoje}T00:00:00+01:00`;
    const fimDia = `${hoje}T23:59:59+01:00`;

    const ginasios = await sql`
      select id, nome, whatsapp_dono, evolution_instance
      from public.ginasios
      where status_saas = 'ativo'
    `;

    for (const gym of ginasios) {
      const instance = String(gym.evolution_instance ?? "").trim() || defaultInstance;
      const numeroDono = normalizarWhatsappAngola(String(gym.whatsapp_dono));
      if (!instance || !numeroDono || isPlaceholderWhatsapp(numeroDono)) continue;

      const [checkinsHoje, pagamentosHoje] = await Promise.all([
        sql`
          select resultado from public.checkins
          where ginasio_id = ${gym.id}
            and created_at >= ${inicioDia}::timestamptz
            and created_at <= ${fimDia}::timestamptz
        `,
        sql`
          select valor_kz, metodo from public.pagamentos
          where ginasio_id = ${gym.id}
            and created_at >= ${inicioDia}::timestamptz
            and created_at <= ${fimDia}::timestamptz
        `,
      ]);

      const totalLiberados = checkinsHoje.filter((c) => c.resultado === "liberado").length;
      const totalBloqueados = checkinsHoje.filter((c) => c.resultado === "bloqueado_vencido").length;
      const totalExcecoes = checkinsHoje.filter((c) => c.resultado === "liberado_excecao").length;

      let totalDinheiro = 0;
      let totalDigital = 0;
      for (const p of pagamentosHoje) {
        if (p.metodo === "dinheiro") totalDinheiro += Number(p.valor_kz);
        else totalDigital += Number(p.valor_kz);
      }

      const texto = [
        `📊 *Fecho Diário — ${gym.nome}*`,
        `📅 ${formatarDataPt(hoje)}`,
        ``,
        `💰 *Caixa de hoje:* ${(totalDinheiro + totalDigital).toLocaleString("pt-PT")} Kz`,
        `   • Dinheiro: ${totalDinheiro.toLocaleString("pt-PT")} Kz`,
        `   • TPA / Transf / Express: ${totalDigital.toLocaleString("pt-PT")} Kz`,
        ``,
        `🚪 *Portaria:*`,
        `   • Entradas liberadas: ${totalLiberados}`,
        `   • Bloqueados (vencidos): ${totalBloqueados}`,
        `   • ⚠️ Liberações manuais com atraso: ${totalExcecoes}`,
      ].join("\n");

      const envio = await enviarTextoEvolution(evolutionUrl, evolutionApiKey, instance, numeroDono, texto);
      await sql`
        insert into public.notificacoes_log (ginasio_id, aluno_id, tipo, data_referencia, status, detalhe)
        values (${gym.id}, null, 'fecho_noturno', ${hoje}::date, ${envio.ok ? "enviado" : "erro"}, ${envio.detalhe ?? null})
      `;

      if (envio.ok) resumo.enviados++;
      else resumo.erros++;
    }
  }

  if (acao === "controle_saas") {
    const dataD3 = adicionarDiasIso(hoje, 3);
    const limiteBloqueio = adicionarDiasIso(hoje, -5);

    const ginasios = await sql`
      select id, nome, whatsapp_dono, valor_saas_kz, vencimento_saas, status_saas
      from public.ginasios
      where status_saas = 'ativo'
    `;

    for (const gym of ginasios) {
      const numeroDonoRaw = normalizarWhatsappAngola(String(gym.whatsapp_dono));
      const numeroDono = numeroDonoRaw && !isPlaceholderWhatsapp(numeroDonoRaw) ? numeroDonoRaw : null;
      const vencIso = normalizarDataIso(gym.vencimento_saas);

      if (vencIso <= limiteBloqueio) {
        await sql`update public.ginasios set status_saas = 'bloqueado' where id = ${gym.id}`;
        resumo.bloqueados++;

        if (defaultInstance && numeroDono) {
          await enviarTextoEvolution(
            evolutionUrl,
            evolutionApiKey,
            defaultInstance,
            numeroDono,
            `🔒 *AcessoGym — Acesso Pausado*\n\nOlá! A assinatura do *${gym.nome}* venceu em ${formatarDataPt(vencIso)}.\nPara reativar imediatamente, efetue o pagamento (${Number(gym.valor_saas_kz).toLocaleString("pt-PT")} Kz) e responda com o comprovativo:\n${saasDadosPagamento}`,
          );
          resumo.enviados++;
        }
        continue;
      }

      if (vencIso === dataD3 || vencIso === hoje) {
        if (defaultInstance && numeroDono) {
          const quando = vencIso === hoje ? "vence *hoje*" : `vence em *3 dias* (${formatarDataPt(vencIso)})`;
          const envio = await enviarTextoEvolution(
            evolutionUrl,
            evolutionApiKey,
            defaultInstance,
            numeroDono,
            `💳 *AcessoGym — Renovação*\n\nOlá! A assinatura mensal do *${gym.nome}* (${Number(gym.valor_saas_kz).toLocaleString("pt-PT")} Kz) ${quando}.\n\nDados de pagamento:\n${saasDadosPagamento}\n\nEnvie o comprovativo aqui para renovarmos +30 dias na hora.`,
          );
          if (envio.ok) resumo.enviados++;
          else resumo.erros++;
        }
      }
    }
  }

  return resumo;
}
