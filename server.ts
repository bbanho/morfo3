import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';
const FAST_MODEL_NAME = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING: Configure GEMINI_API_KEY no painel Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sendGeminiError(res: Response, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY_MISSING')) {
    res.status(400).json({
      error: 'Chave da API Gemini não configurada. Verifique Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return;
  }
  const status =
    msg.includes('403') || msg.includes('PERMISSION_DENIED')
      ? 403
      : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
        ? 429
        : msg.includes('400') || msg.includes('INVALID')
          ? 400
          : 500;
  res.status(status).json({
    error: `Falha no motor IA (${status}): ${msg}`,
    code: 'GEMINI_ERROR',
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  // 1a. Stage 2: Enrich user input -> explore & branch NEXUS signals, attributes, and manifold hints
  app.post('/api/ai/enrich-input', async (req: Request, res: Response) => {
    try {
      const { userInput, currentXml, currentSignals } = req.body as {
        userInput?: string;
        currentXml?: string;
        currentSignals?: unknown[];
      };
      if (!userInput || typeof userInput !== 'string') {
        res.status(400).json({ error: 'Input do usuário é obrigatório para enriquecimento.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Você é o motor analítico de percepção de contexto do NEXUS acoplado a uma calculadora diferencial 3D.',
        `Input do usuário: "${userInput}"`,
        currentSignals ? `Sinais atuais no contexto: ${JSON.stringify(currentSignals).slice(0, 1400)}` : '',
        currentXml ? `Estado XML atual:\n${currentXml.slice(0, 1400)}` : '',
        '',
        'Tarefa:',
        '1) Enriquecer a intenção do usuário identificando o estado dominante do NEXUS (`activeStateLabel`, `contextTitle`, `contextSummary`, `enrichedIntent`).',
        '2) Explorar e RAMIFICAR 5 a 8 nós (`signals`) em árvore hierárquica a partir de p₀: sinais primários (`kind="signal"` sem parentId) e atributos/estados ramificados (`kind="attribute"` ou `"state"` com `parentId` apontando para o id de um sinal pai).',
        '3) Cada ramo precisa de `azimuthDeg` (0..360), `weight` (-0.85..0.85), `radius` (0.35..1.25), `status` ("ativo"|"ramificando"|"latente"|"critico") e `attributeNote` conciso em pt-BR.',
        '4) Sugira também parâmetros matemáticos coerentes (`homotopyT`, `nonlinearity`, `hyperplaneAngle`, `hyperplaneTilt`, `hamiltonianCoupling`, `hamiltonianBarrier`, `seriesOrder`). Use `pairId: "nexus_state_field"` salvo se o usuário pedir explicitamente outro cenário.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: 'Responda apenas JSON estrito em Português (pt-BR).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contextTitle: { type: Type.STRING },
              contextSummary: { type: Type.STRING },
              activeStateLabel: { type: Type.STRING },
              enrichedIntent: { type: Type.STRING },
              signals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    kind: { type: Type.STRING },
                    parentId: { type: Type.STRING },
                    azimuthDeg: { type: Type.NUMBER },
                    weight: { type: Type.NUMBER },
                    radius: { type: Type.NUMBER },
                    status: { type: Type.STRING },
                    attributeNote: { type: Type.STRING },
                  },
                  required: ['id', 'label', 'kind', 'azimuthDeg', 'weight', 'radius', 'status', 'attributeNote'],
                },
              },
              suggestedParams: {
                type: Type.OBJECT,
                properties: {
                  pairId: { type: Type.STRING },
                  homotopyT: { type: Type.NUMBER },
                  nonlinearity: { type: Type.NUMBER },
                  hyperplaneAngle: { type: Type.NUMBER },
                  hyperplaneTilt: { type: Type.NUMBER },
                  hamiltonianCoupling: { type: Type.NUMBER },
                  hamiltonianBarrier: { type: Type.NUMBER },
                  seriesOrder: { type: Type.INTEGER },
                },
              },
            },
            required: [
              'contextTitle',
              'contextSummary',
              'activeStateLabel',
              'enrichedIntent',
              'signals',
              'suggestedParams',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 1b. Stage 4: Enrich anchored XML directly (refines <nexus_context>, branches, hyperplane, sparse samples, acts)
  app.post('/api/ai/enrich-xml', async (req: Request, res: Response) => {
    try {
      const { xml, enrichedIntent } = req.body as {
        xml?: string;
        enrichedIntent?: string;
      };
      if (!xml || typeof xml !== 'string') {
        res.status(400).json({ error: 'XML de cena ancorado é obrigatório para enriquecimento.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Você é um especialista em geometria diferencial, grafos de estado NEXUS e esquema XML <simulation_scene>.',
        `Intenção contextual: ${enrichedIntent || 'Aprofundar coerência entre sinais ramificados, hiperplano ∂H e órbita hamiltoniana.'}`,
        '',
        'XML atual:',
        xml,
        '',
        'Regras obrigatórias:',
        '1) Retorne `enrichedXml` começando exatamente com `<simulation_scene version="1.1">` e fechando com `</simulation_scene>`.',
        '2) Mantenha todas as tags válidas: `<nexus_context>` com filhos `<signal id="..." kind="..." parent="..." status="..." azimuth_deg="..." weight="..." radius="..." note="...">Label</signal>`, `<manifold>`, `<origin>`, `<hyperplane>`, `<sparse_corpus>`, `<hamiltonian>`, `<director>` com `<layers>` e os 5 `<act id="...">`.',
        '3) Enriqueça os atributos dos sinais (acrescente ou refine sub-ramos `kind="attribute"` ou `"state"` coerentes com o contexto), sincronize `samples="..."` em `<sparse_corpus>` com os pesos dos sinais e refine as legendas `<act>` para o contexto.',
        '4) Liste 2 a 4 melhorias objetivas em `enrichmentNotes` (pt-BR).',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: 'Retorne apenas JSON válido com XML bem-formado e fechado corretamente.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              enrichedXml: { type: Type.STRING },
              enrichmentNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['enrichedXml', 'enrichmentNotes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 1c. Stage 5: Generate anchored Manim Community script + 5-act Roteiro + Curiosity Balloons
  app.post('/api/ai/manim-script', async (req: Request, res: Response) => {
    try {
      const { xml, userGoal, tone } = req.body as {
        xml?: string;
        userGoal?: string;
        tone?: string;
      };
      if (!xml || typeof xml !== 'string') {
        res.status(400).json({ error: 'XML de cena ancorado é obrigatório.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Você é um engenheiro matemático e diretor cinematográfico de Manim Community (Python).',
        'A cena abaixo está ancorada em XML com o contexto do NEXUS (<nexus_context> com sinais e ramificações), variedades, hiperplano característico, corpus esparso e Hamiltoniana:',
        '',
        xml,
        '',
        `Objetivo / pedido do usuário: ${userGoal || 'Gerar roteiro intuitivo e script Manim fiel aos estados do NEXUS e parâmetros do XML.'}`,
        `Tom cinematográfico desejado: ${tone || 'contemplativo'}.`,
        '',
        'Regras obrigatórias:',
        '1) Use EXATAMENTE os valores numéricos e sinais do XML no código Python do Manim (`ThreeDScene`, `Surface` para M₀/M₁/H(t), `Arrow3D` para n_c e ramos de sinais do `<nexus_context>`, `ValueTracker` para t; inclua `Cylinder` apenas se `<wooden_canoe>` estiver presente no XML).',
        '2) Gere 5 atos usando exatamente os IDs: "homotopy", "inverse_tensor", "product_to_sum", "hyperplane_sparse", "hamiltonian".',
        '3) Crie curiosidades claras e intuitivas explicando cada sinal/variável do XML ("balões de curiosidades").',
        '4) Responda em Português (pt-BR) nos textos e comentários.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Retorne apenas JSON válido conforme o schema. O script Python deve ser executável com `manim -pqh` usando Manim Community Edition (`from manim import *`).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              acts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    caption: { type: Type.STRING },
                    durationSec: { type: Type.NUMBER },
                    targetHomotopyT: { type: Type.NUMBER },
                  },
                  required: ['id', 'title', 'subtitle', 'caption', 'durationSec', 'targetHomotopyT'],
                },
              },
              pythonScript: { type: Type.STRING },
              curiosities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    variableTag: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'body', 'variableTag'],
                },
              },
            },
            required: ['summary', 'acts', 'pythonScript', 'curiosities'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 1d. Stage 6: Enrich generated Roteiro + Manim Python script + Curiosity Balloons
  app.post('/api/ai/enrich-script', async (req: Request, res: Response) => {
    try {
      const { xml, acts, pythonScript, curiosities, tone } = req.body as {
        xml?: string;
        acts?: unknown[];
        pythonScript?: string;
        curiosities?: unknown[];
        tone?: string;
      };
      if (!xml || !pythonScript) {
        res.status(400).json({ error: 'XML e script inicial são obrigatórios para enriquecer o roteiro.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Você está na Etapa 6 (Enriquecer Roteiro) de um pipeline Manim + NEXUS.',
        `Tom desejado: ${tone || 'contemplativo'}.`,
        'XML ancorado:',
        xml.slice(0, 2200),
        '',
        'Atos atuais:',
        JSON.stringify(acts ?? []).slice(0, 1800),
        '',
        'Curiosidades atuais:',
        JSON.stringify(curiosities ?? []).slice(0, 1200),
        '',
        'Script Python atual:',
        pythonScript.slice(0, 3200),
        '',
        'Enriqueça o conjunto mantendo exatamente os 5 IDs ("homotopy", "inverse_tensor", "product_to_sum", "hyperplane_sparse", "hamiltonian"):',
        '- Torne as legendas dos 5 atos mais didáticas, precisas e conectadas às ramificações de sinais do NEXUS.',
        '- Aprimore o `pythonScript` adicionando transições suaves (`LaggedStart`, `Transform`, rótulos `MathTex` no HUD 3D e cores consistentes por entidade).',
        '- Enriqueça os balões de curiosidade ligando variáveis reais do XML aos sinais percebidos.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: 'Retorne JSON válido em Português (pt-BR).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              acts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    caption: { type: Type.STRING },
                    durationSec: { type: Type.NUMBER },
                    targetHomotopyT: { type: Type.NUMBER },
                  },
                  required: ['id', 'title', 'subtitle', 'caption', 'durationSec', 'targetHomotopyT'],
                },
              },
              pythonScript: { type: Type.STRING },
              curiosities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    variableTag: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'body', 'variableTag'],
                },
              },
            },
            required: ['summary', 'acts', 'pythonScript', 'curiosities'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 2. Fast Tab-complete suggestions for XML variables & equations
  app.post('/api/ai/autocomplete', async (req: Request, res: Response) => {
    try {
      const { xmlSnippet, cursorContext } = req.body as {
        xmlSnippet?: string;
        cursorContext?: string;
      };
      if (!xmlSnippet || typeof xmlSnippet !== 'string') {
        res.status(400).json({ error: 'Trecho XML obrigatório.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: FAST_MODEL_NAME,
        contents: `Complete este XML matemático <simulation_scene> com até 3 sugestões curtas de atributos, sinais <signal> ou equações válidas perto de "${cursorContext ?? ''}":\n${xmlSnippet.slice(0, 1500)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction:
            'Retorne sugestões concisas em Português compatíveis com <nexus_context>, <signal>, <manifold>, <hyperplane>, <sparse_corpus>, <hamiltonian>.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    insertText: { type: Type.STRING },
                    label: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['insertText', 'label', 'detail'],
                },
              },
            },
            required: ['suggestions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"suggestions":[]}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 3. Interactive Q&A + live numerical example parameters to try immediately on canvas
  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    try {
      const { xml, question } = req.body as {
        xml?: string;
        question?: string;
      };
      if (!question || typeof question !== 'string') {
        res.status(400).json({ error: 'Pergunta obrigatória.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: FAST_MODEL_NAME,
        contents: [
          'Cena XML atual:',
          xml ?? '<simulation_scene />',
          '',
          `Pergunta do usuário: ${question}`,
          'Explique de forma clara e rigorosa (conectando sinais do contexto, Jacobiano inverso J⁻¹, série logarítmica Produto→Soma e plano de corte ∂H) e forneça um exemplo numérico concreto em `suggestedParams` para testar ao vivo.',
        ].join('\n'),
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: 'Responda em Português (pt-BR) com JSON estrito.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              curiosityTitle: { type: Type.STRING },
              variableFocus: { type: Type.STRING },
              exampleLabel: { type: Type.STRING },
              suggestedParams: {
                type: Type.OBJECT,
                properties: {
                  homotopyT: { type: Type.NUMBER },
                  nonlinearity: { type: Type.NUMBER },
                  hyperplaneAngle: { type: Type.NUMBER },
                  hyperplaneTilt: { type: Type.NUMBER },
                  seriesOrder: { type: Type.INTEGER },
                  hamiltonianCoupling: { type: Type.NUMBER },
                  hamiltonianQuartic: { type: Type.NUMBER },
                  hamiltonianBarrier: { type: Type.NUMBER },
                },
              },
            },
            required: ['answer', 'curiosityTitle', 'variableFocus', 'exampleLabel', 'suggestedParams'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 4. Consolidated single-shot accelerated NEXUS pipeline (replaces 4 sequential round-trips)
  app.post('/api/ai/nexus-fast', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const { userInput, currentXml, currentSignals, tone, salt } = req.body as {
        userInput?: string;
        currentXml?: string;
        currentSignals?: unknown[];
        tone?: string;
        salt?: string;
      };
      if (!userInput || typeof userInput !== 'string') {
        res.status(400).json({ error: 'Input do usuário é obrigatório para o pipeline NEXUS.' });
        return;
      }

      const ai = getGeminiClient();
      const saltLine = salt
        ? `Salt arbitrário desta tentativa ("Tentar Novamente"): "${salt}". Gere uma variação alternativa genuína nos parâmetros, pesos dos sinais, ângulos e abordagem didática em relação a tentativas anteriores.`
        : '';
      const prompt = [
        'Você é o motor analítico de geometria diferencial e física computacional do NEXUS.',
        `Input em linguagem natural (pode conter oralidade e termos imprecisos de um sistema físico): "${userInput}"`,
        `Tom cinematográfico: ${tone || 'didatico'}.`,
        saltLine,
        currentSignals ? `Sinais atuais: ${JSON.stringify(currentSignals).slice(0, 1200)}` : '',
        currentXml ? `XML base:\n${currentXml.slice(0, 1600)}` : '',
        '',
        'Execute em uma única passagem objetiva (pt-BR):',
        '1) Traduzir a oralidade/termos imprecisos do sistema físico em intenção rigorosa (`contextTitle`, `contextSummary`, `activeStateLabel`, `enrichedIntent`). Se houver termos fora de escopo sem solver implementado (ex: CFD Navier-Stokes), explique a aproximação hamiltoniana/variedade adotada sem inventar equações não resolvidas.',
        '2) Gerar 5 a 7 nós (`signals`) ancorados em p₀ (kind="signal"|"attribute"|"state", parentId opcional, azimuthDeg 0..360, weight -0.85..0.85, radius 0.35..1.25, status="ativo"|"ramificando"|"latente"|"critico", attributeNote curto).',
        '3) Sugerir e ajustar `suggestedParams` coerentes (`pairId`, `homotopyT`, `nonlinearity`, `hyperplaneAngle`, `hyperplaneTilt`, `hamiltonianCoupling`, `hamiltonianBarrier`, `hamiltonianStep` entre 0.01 e 0.09, `simulationDurationSec` entre 6.33 e 26.0, `seriesOrder`).',
        '4) Atualizar os 5 atos exatamente com IDs: "homotopy", "inverse_tensor", "product_to_sum", "hyperplane_sparse", "hamiltonian" (títulos e legendas rigorosos, sem jargão especulativo).',
        '5) Gerar um `pythonScript` Manim Community (`ThreeDScene`, `from manim import *`) conciso e executável, mais 3 `curiosities` e 2 `enrichmentNotes` detalhando os ajustes realizados.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: FAST_MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          temperature: salt ? 0.95 : 0.45,
          systemInstruction: 'Responda apenas JSON estrito em Português (pt-BR), conciso e matematicamente rigoroso.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contextTitle: { type: Type.STRING },
              contextSummary: { type: Type.STRING },
              activeStateLabel: { type: Type.STRING },
              enrichedIntent: { type: Type.STRING },
              signals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    kind: { type: Type.STRING },
                    parentId: { type: Type.STRING },
                    azimuthDeg: { type: Type.NUMBER },
                    weight: { type: Type.NUMBER },
                    radius: { type: Type.NUMBER },
                    status: { type: Type.STRING },
                    attributeNote: { type: Type.STRING },
                  },
                  required: ['id', 'label', 'kind', 'azimuthDeg', 'weight', 'radius', 'status', 'attributeNote'],
                },
              },
              suggestedParams: {
                type: Type.OBJECT,
                properties: {
                  pairId: { type: Type.STRING },
                  homotopyT: { type: Type.NUMBER },
                  nonlinearity: { type: Type.NUMBER },
                  hyperplaneAngle: { type: Type.NUMBER },
                  hyperplaneTilt: { type: Type.NUMBER },
                  hamiltonianCoupling: { type: Type.NUMBER },
                  hamiltonianBarrier: { type: Type.NUMBER },
                  hamiltonianStep: { type: Type.NUMBER },
                  simulationDurationSec: { type: Type.NUMBER },
                  seriesOrder: { type: Type.INTEGER },
                },
              },
              enrichmentNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              summary: { type: Type.STRING },
              acts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    caption: { type: Type.STRING },
                    durationSec: { type: Type.NUMBER },
                    targetHomotopyT: { type: Type.NUMBER },
                  },
                  required: ['id', 'title', 'subtitle', 'caption', 'durationSec', 'targetHomotopyT'],
                },
              },
              pythonScript: { type: Type.STRING },
              curiosities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    variableTag: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'body', 'variableTag'],
                },
              },
            },
            required: [
              'contextTitle',
              'contextSummary',
              'activeStateLabel',
              'enrichedIntent',
              'signals',
              'suggestedParams',
              'enrichmentNotes',
              'summary',
              'acts',
              'pythonScript',
              'curiosities',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        ...parsed,
        latencyMs: Date.now() - startedAt,
        engine: `Gemini API (${FAST_MODEL_NAME}) · sem conexão MCP ativa`,
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 5. Estimate open-algebra model, equations & initial conditions from natural-language prompt
  app.post('/api/ai/estimate-model', async (req: Request, res: Response) => {
    try {
      const { prompt: userPrompt, currentModel } = req.body as {
        prompt?: string;
        currentModel?: Record<string, unknown>;
      };
      if (!userPrompt || typeof userPrompt !== 'string') {
        res.status(400).json({ error: 'Descrição do fenômeno ou equação é obrigatória.' });
        return;
      }

      const ai = getGeminiClient();
      const contents = [
        'Você é um especialista em física matemática, sistemas hamiltonianos, equações diferenciais e integradores simpléticos (Euler-Cromer e Störmer-Verlet).',
        `Pedido / fenômeno observado: "${userPrompt}"`,
        currentModel ? `Modelo atual: ${JSON.stringify(currentModel).slice(0, 900)}` : '',
        '',
        'Regras estritas para expressões algébricas:',
        '1) Use apenas variáveis suportadas: `q`, `p`, `t`, `k`, `lambda`, `barrier`, `u`, `v`, `pi`, `e`, operadores `+ - * / ^` e funções `sin, cos, tan, tanh, exp, log, sqrt, abs, min, max, pow`.',
        '2) `hamiltonianExpr` em `(q, p, k, lambda, barrier)`; `qDotExpr` e `pDotExpr` formando o sistema diferencial `dq/dt`, `dp/dt` coerente com `H(q, p)`; `surfaceExpr` em `(u, v, lambda)` representando o mergulho canônico 3D.',
        '3) Escolha valores numéricos estáveis: `q0` (-1.8..1.8), `p0` (-1.8..1.8), `k` (0.2..3.0), `lambda` (-1.0..1.5), `barrier` (0..1.2), `dt` (0.01..0.06), `totalTimeSec` (8..32).',
        '4) Formule `hypothesisLabel` testável em tempo real e `validationNote` citando o invariante ou benchmark aplicável (pt-BR).',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: 'Responda apenas JSON válido em Português (pt-BR).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              hamiltonianExpr: { type: Type.STRING },
              qDotExpr: { type: Type.STRING },
              pDotExpr: { type: Type.STRING },
              surfaceExpr: { type: Type.STRING },
              q0: { type: Type.NUMBER },
              p0: { type: Type.NUMBER },
              k: { type: Type.NUMBER },
              lambda: { type: Type.NUMBER },
              barrier: { type: Type.NUMBER },
              dt: { type: Type.NUMBER },
              totalTimeSec: { type: Type.NUMBER },
              hypothesisLabel: { type: Type.STRING },
              validationNote: { type: Type.STRING },
            },
            required: [
              'title',
              'hamiltonianExpr',
              'qDotExpr',
              'pDotExpr',
              'surfaceExpr',
              'q0',
              'p0',
              'k',
              'lambda',
              'barrier',
              'dt',
              'totalTimeSec',
              'hypothesisLabel',
              'validationNote',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // 6. Background Hypothesis Agents: analyze FSM blockers & algebraic drift to propose testable fixes
  app.post('/api/ai/hypotheses', async (req: Request, res: Response) => {
    try {
      const { fsmSummary, algebraSummary, activePage } = req.body as {
        fsmSummary?: Record<string, unknown>;
        algebraSummary?: Record<string, unknown>;
        activePage?: string;
      };

      const ai = getGeminiClient();
      const contents = [
        'Você opera agentes silenciosos em background para um simulador FSM paralelo e laboratório algébrico GeoGebra-style.',
        `Página ativa: ${activePage || 'fsm'}`,
        fsmSummary ? `Estado FSM: ${JSON.stringify(fsmSummary).slice(0, 1200)}` : '',
        algebraSummary ? `Estado Álgebra: ${JSON.stringify(algebraSummary).slice(0, 1000)}` : '',
        '',
        'Gere 2 a 3 hipóteses objetivas e testáveis com 1 clique (`hypotheses`) em pt-BR.',
        'Cada hipótese deve ter `id`, `title` (curto), `rationale` (1 frase), `targetPage` ("fsm" ou "algebra"), e opcionalmente `fsmScenarioId` ou `algebraPatch` (`k`, `lambda`, `dt`, `qDotExpr`, `pDotExpr`, `hamiltonianExpr`).',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: FAST_MODEL_NAME,
        contents,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction: 'Responda apenas JSON estrito em Português (pt-BR).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hypotheses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    targetPage: { type: Type.STRING },
                    fsmScenarioId: { type: Type.STRING },
                    algebraPatch: {
                      type: Type.OBJECT,
                      properties: {
                        qDotExpr: { type: Type.STRING },
                        pDotExpr: { type: Type.STRING },
                        hamiltonianExpr: { type: Type.STRING },
                        k: { type: Type.NUMBER },
                        lambda: { type: Type.NUMBER },
                        dt: { type: Type.NUMBER },
                      },
                    },
                  },
                  required: ['id', 'title', 'rationale', 'targetPage'],
                },
              },
            },
            required: ['hypotheses'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"hypotheses":[]}').trim());
      res.json(parsed);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // Mount Vite middleware in development or static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist/index.html not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
