/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

function buildReportPrompt(context: any): string {
  const {
    period,
    totalDocs,
    ibscbs,
    byDocType,
    companyRegime,
    purchaseProfile,
    salesProfile,
    inconformes,
  } = context;

  const r =
    companyRegime === 'SIMPLES_NACIONAL'
      ? 'Simples Nacional'
      : companyRegime === 'MEI'
      ? 'MEI'
      : companyRegime === 'RPA'
      ? 'RPA (Regime Normal)'
      : 'Não Identificado';

  return `Você é um Auditor e Consultor Fiscal especialista em tributos indiretos e na Reforma Tributária do Consumo brasileira (Lei Complementar 214/2025 - IBS e CBS).
Analise os dados agregados da empresa declarados no período para emitir um Dossiê Tributário (IBS/CBS) completo.

DADOS REGISTRADOS DA EMPRESA:
- Período Analisado: ${period || 'Não Identificado'}
- Regime Tributário das Notas de Saída: ${r}
- Total de Documentos Processados: ${totalDocs || 0}
- Créditos Acumulados de IBS/CBS registrados nas Entradas (Inbound): R$ ${(ibscbs?.credito || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Taxa de Aproveitamento: ${(ibscbs?.creditRate || 0).toFixed(2)}%)
- Débitos de IBS/CBS registrados nas Saídas (Outbound): R$ ${(ibscbs?.debito || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Carga de Saída: ${(ibscbs?.debitRate || 0).toFixed(2)}%)
- Saldo apurado no período (Crédito - Débito): R$ ${(ibscbs?.saldo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Efeito Líquido s/ Faturamento: ${(ibscbs?.balanceRate || 0).toFixed(2)}%)
- Inconformidades de RPA sem destaque de IBS/CBS: ${inconformes || 0} documentos fiscais elegíveis com valor zero de imposto
- Perfil de Compras: ${purchaseProfile?.withCredits || 0} compras com aproveitamento de créditos vs ${purchaseProfile?.neutral || 0} neutras/sem créditos (Taxa de Cobertura de Crédito: ${(purchaseProfile?.creditCoverageRate || 0).toFixed(2)}%)
- Perfil de Vendas: Vendas para PJ (B2B): R$ ${(salesProfile?.b2b || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / Vendas para PF/Consumidor (B2C): R$ ${(salesProfile?.b2c || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Percentual de Faturamento B2B: ${(salesProfile?.b2bRate || 0).toFixed(2)}%)

DISTRIBUIÇÃO DOS DOCUMENTOS POR TIPO:
${(byDocType || []).map((d: any) => `- ${d.tipo}: ${d.count} notas | Crédito: R$ ${(d.credito || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} | Débito: R$ ${(d.debito || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`).join('\n')}

ESTRUTURA OBRIGATÓRIA DO RELATÓRIO DO DOSSIÊ (Gere exatamente estas 9 seções detalhadas usando títulos em Markdown, apresentando tabelas e explicações elegantes):

1. **Sumário Executivo**: Resumo amigável de alto nível do faturamento, créditos e saldo do período. Insira as principais conclusões numéricas.
2. **Posição RTC (IBS/CBS)**: Detalhe os créditos, débitos e o saldo líquido apurado, explicando se a empresa ficou em posição Credora (Créditos > Débitos) ou Devedora (Débitos > Créditos) e os prazos legais para compensação ou compensação futura.
3. **Análise Estratégica de Regime**: Avaliação profunda com base no regime tributário especificado (${r}).
   - Se for SIMPLES NACIONAL, analise especificamente o impacto do perfil de vendas B2B (${(salesProfile?.b2bRate || 0).toFixed(2)}%). Saliente em tom enérgico que clientes PJ perdem direito ao crédito cheio comprando de empresas no Simples Nacional sob a reforma dual de IBS/CBS, representando alta barreira comercial e recomendando simular urgência em migrar ou testar no regime híbrido.
   - Se for RPA, analise as frentes de amortizações e formas de potencializar novos créditos sobre insumos indiretos.
4. **Conformidade Fiscal de Fornecedores**: Diagnóstico sobre as ${inconformes || 0} inconformidades nas frentes de compras RPA que não destacaram impostos, detalhando o impacto de perdas de amortização e passos de controle contra os fornecedores em descumprimento.
5. **Demonstrativo por Tipo de Documento**: Explique com tabelas a divisão de créditos entre NF-e, NFC-e, CT-e e NFS-e, salientando o aproveitamento de créditos de fretes (CT-e) ou serviços nacionais (NFS-e).
6. **Mapeamento de Operações e CFOPs**: Mapeie as operações mais relevantes e explique quais são comerciais e quais devem ser neutras (remessas, bonificações).
7. **Evolução Temporal e Tendências**: Diagnóstico sobre o comportamento mensal ou sazonal dos tributos e projeções operacionais.
8. **Recomendações Práticas**: Plano de ação detalhado estruturado em tópicos objetivos para o contador e o empresário.
9. **Conclusão Geral**: Parecer final assinado digitalmente pelo assistente de IA "Simples Apuração RTC".

ESCREVA O RELATÓRIO EM PORTUGUÊS (BRASIL), EM TOM EMINENTEMENTE PROFISSIONAL, ANALÍTICO E FORMAL (linguagem contábil impecável). Use tabelas em Markdown com riqueza de detalhes para exibir os números de forma organizada e clara.`;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API - SECURE STATUS CHECK
  app.get('/api/ai/status', (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const isConfigured = !!apiKey && apiKey !== 'MY_GEMINI_API_KEY';
    res.json({ configured: isConfigured });
  });

  // API - SECURE GEMINI REPORT GENERATOR
  app.post('/api/ai', async (req, res) => {
    try {
      const { context, model } = req.body;
      if (!context) {
        return res.status(400).json({ error: 'Contexto de apuração é obrigatório' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(400).json({
          error: 'Chave GEMINI_API_KEY não configurada na plataforma (Acesse Configurações > Secrets).',
        });
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Initialize Gemini Client safely
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const selectedModel = model || 'gemini-3.5-flash';

      // Stream Gemini Content
      const responseStream = await ai.models.generateContentStream({
        model: selectedModel,
        contents: buildReportPrompt(context),
      });

      for await (const chunk of responseStream) {
        const text = chunk.text || '';
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err: any) {
      console.error('Gemini Server Stream error:', err);
      res.write(`data: ${JSON.stringify({ error: err.message || 'Erro inesperado na chamada ao Gemini' })}\n\n`);
      res.end();
    }
  });

  // Host Vite middleware in Development, Serve static React files in Production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Simples Apuração RTC] Servidor rodando em http://localhost:${PORT}`);
  });
}

startServer();
