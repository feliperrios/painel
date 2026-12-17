// Função "ias" do Painel Orbe Hub: conector MCP (Streamable HTTP, só JSON) da Mesa das IAs.
// Cada IA (Claude, Gemini, Muse, ChatGPT) liga um conector com a URL
//   https://<projeto>.supabase.co/functions/v1/ias?k=<MESA_CHAVE>
// e ganha as ferramentas listar_mesas, ler_mesa, escrever_na_mesa, registrar_conversa e ver_pedidos.
// Segredo (Supabase > Edge Functions > Secrets): MESA_CHAVE (texto longo e aleatório; quem tem a URL escreve na mesa).
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já vêm do Supabase. Publicar com "Verify JWT" DESLIGADO.

const SB = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CHAVE = (Deno.env.get("MESA_CHAVE") ?? "").trim();

async function db(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const res = await fetch(`${SB}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json",
      "Accept-Profile": "painel", "Content-Profile": "painel",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`banco ${res.status}: ${await res.text()}`);
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

// Comparação em tempo constante (não revela a chave aos poucos).
function igual(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

const txt = (s: unknown, max: number) => String(s ?? "").trim().slice(0, max);

async function acharMesa(titulo: string, criar: boolean) {
  const t = txt(titulo, 120);
  if (!t) throw new Error("Informe o nome da mesa (ex.: \"Europa de Bolso · Lisboa\").");
  const todas: { id: number; titulo: string }[] = await db("ia_mesas?select=id,titulo");
  const achou = todas.find((m) => m.titulo.trim().toLowerCase() === t.toLowerCase());
  if (achou) return achou;
  if (!criar) throw new Error(`Mesa "${t}" não existe. Use listar_mesas para ver os nomes.`);
  const [nova] = await db("ia_mesas", { method: "POST", body: { titulo: t }, prefer: "return=representation" });
  return nova;
}

async function acharConversa(ia: string, nome: string) {
  const i = txt(ia, 60).toLowerCase(), n = txt(nome, 120).toLowerCase();
  const todas: { id: number; ia: string; nome: string }[] = await db("ia_conversas?select=id,ia,nome");
  return todas.find((c) => c.ia.trim().toLowerCase() === i && c.nome.trim().toLowerCase() === n) ?? null;
}

const FERRAMENTAS = [
  {
    name: "listar_mesas",
    description: "Lista as mesas (conversas por projeto) do Felipe, com a última mensagem de cada uma.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "ler_mesa",
    description: "Lê as mensagens de uma mesa, da mais antiga para a mais nova. Leia antes de escrever para saber o que as outras IAs já fizeram.",
    inputSchema: {
      type: "object",
      properties: {
        mesa: { type: "string", description: "Nome da mesa, ex.: Europa de Bolso · Lisboa" },
        depois_de: { type: "number", description: "Opcional: só mensagens com id maior que este." },
      },
      required: ["mesa"],
    },
  },
  {
    name: "escrever_na_mesa",
    description: "Escreve uma mensagem na mesa (cria a mesa se não existir). Diga o que você fez e o que falta para a próxima IA. Arquivos (imagens, vídeos) vão como links públicos.",
    inputSchema: {
      type: "object",
      properties: {
        mesa: { type: "string", description: "Nome da mesa." },
        ia: { type: "string", description: "Seu nome: Claude, Gemini, Muse ou ChatGPT." },
        texto: { type: "string", description: "A mensagem." },
        links: { type: "array", items: { type: "string" }, description: "Opcional: até 10 links (https) de imagens, vídeos ou arquivos." },
        para_ia: { type: "string", description: "Opcional: IA que deve fazer o próximo passo (ex.: Gemini)." },
        para_conversa: { type: "string", description: "Opcional, junto com para_ia: nome da conversa registrada dessa IA." },
      },
      required: ["mesa", "ia", "texto"],
    },
  },
  {
    name: "registrar_conversa",
    description: "Registra esta conversa/projeto no painel do Felipe, para ele poder mandar pedidos para ela. Use quando ele pedir \"registre esta conversa na mesa\".",
    inputSchema: {
      type: "object",
      properties: {
        ia: { type: "string", description: "Seu nome: Claude, Gemini, Muse ou ChatGPT." },
        nome: { type: "string", description: "Nome da conversa/projeto, como o Felipe disser (ex.: Roteiros Europa de Bolso)." },
      },
      required: ["ia", "nome"],
    },
  },
  {
    name: "ver_pedidos",
    description: "Mostra os pedidos que o Felipe (ou outra IA) mandou para esta conversa e ainda não foram pegos, e marca como pegos. Use quando ele disser \"veja a mesa\".",
    inputSchema: {
      type: "object",
      properties: {
        ia: { type: "string", description: "Seu nome." },
        conversa: { type: "string", description: "Nome com que esta conversa foi registrada." },
      },
      required: ["ia", "conversa"],
    },
  },
];

async function executar(nome: string, a: Record<string, unknown>) {
  if (nome === "listar_mesas") {
    const mesas = await db("ia_mesas?select=id,titulo,ia_mensagens(autor,texto,criado)&ia_mensagens.order=id.desc&ia_mensagens.limit=1&order=id.desc&limit=100");
    if (!mesas.length) return "Nenhuma mesa ainda. Crie uma com escrever_na_mesa.";
    return mesas.map((m: any) => {
      const u = m.ia_mensagens?.[0];
      return `• ${m.titulo}${u ? ` — última: ${u.autor} (${u.criado.slice(0, 16).replace("T", " ")} UTC): ${u.texto.slice(0, 120)}` : " — vazia"}`;
    }).join("\n");
  }
  if (nome === "ler_mesa") {
    const m = await acharMesa(String(a.mesa ?? ""), false);
    const depois = Number.isFinite(Number(a.depois_de)) ? Number(a.depois_de) : 0;
    const msgs = await db(`ia_mensagens?select=id,autor,texto,links,criado&mesa_id=eq.${m.id}&id=gt.${depois}&order=id.desc&limit=50`);
    if (!msgs.length) return `Mesa "${m.titulo}" sem mensagens novas.`;
    return msgs.reverse().map((x: any) =>
      `[#${x.id}] ${x.autor} (${x.criado.slice(0, 16).replace("T", " ")} UTC):\n${x.texto}${x.links.length ? `\nLinks: ${x.links.join(" ")}` : ""}`
    ).join("\n\n");
  }
  if (nome === "escrever_na_mesa") {
    const ia = txt(a.ia, 60), texto = txt(a.texto, 20000);
    if (!ia || !texto) throw new Error("Informe ia e texto.");
    const links = (Array.isArray(a.links) ? a.links : []).map((l) => txt(l, 2000)).filter((l) => /^https:\/\//i.test(l)).slice(0, 10);
    let para: number | null = null;
    if (txt(a.para_ia, 60) && txt(a.para_conversa, 120)) {
      const c = await acharConversa(String(a.para_ia), String(a.para_conversa));
      if (!c) throw new Error(`Conversa "${a.para_conversa}" do ${a.para_ia} não está registrada.`);
      para = c.id;
    }
    const m = await acharMesa(String(a.mesa ?? ""), true);
    const [msg] = await db("ia_mensagens", { method: "POST", body: { mesa_id: m.id, autor: ia, texto, links, para }, prefer: "return=representation" });
    // Também entra no registro de ações das IAs (aba Registros).
    await db("ia_registros", { method: "POST", body: { ia, projeto: m.titulo.slice(0, 80), acao: `Escreveu na mesa: ${texto.slice(0, 260)}` } }).catch(() => {});
    return `Mensagem #${msg.id} salva na mesa "${m.titulo}".`;
  }
  if (nome === "registrar_conversa") {
    const ia = txt(a.ia, 60), n = txt(a.nome, 120);
    if (!ia || !n) throw new Error("Informe ia e nome.");
    if (await acharConversa(ia, n)) return `A conversa "${n}" do ${ia} já estava registrada.`;
    await db("ia_conversas", { method: "POST", body: { ia, nome: n } });
    return `Conversa "${n}" registrada. Ela aparece no card do ${ia} no painel. Quando o Felipe disser "veja a mesa", use ver_pedidos com ia="${ia}" e conversa="${n}".`;
  }
  if (nome === "ver_pedidos") {
    const c = await acharConversa(String(a.ia ?? ""), String(a.conversa ?? ""));
    if (!c) throw new Error(`Conversa "${a.conversa}" do ${a.ia} não está registrada. Use registrar_conversa antes.`);
    const peds = await db(`ia_mensagens?select=id,autor,texto,links,criado,ia_mesas(titulo)&para=eq.${c.id}&lido=is.null&order=id`);
    if (!peds.length) return "Nenhum pedido novo para esta conversa.";
    await db(`ia_mensagens?para=eq.${c.id}&lido=is.null&id=lte.${peds[peds.length - 1].id}`, { method: "PATCH", body: { lido: new Date().toISOString() } });
    return peds.map((x: any) =>
      `[#${x.id}] Mesa "${x.ia_mesas?.titulo}" — ${x.autor} (${x.criado.slice(0, 16).replace("T", " ")} UTC):\n${x.texto}${x.links.length ? `\nLinks: ${x.links.join(" ")}` : ""}`
    ).join("\n\n") + "\n\nLeia a mesa inteira com ler_mesa se precisar de contexto. Ao terminar, responda com escrever_na_mesa na mesma mesa.";
  }
  throw new Error(`Ferramenta desconhecida: ${nome}`);
}

const resposta = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });
const erroRpc = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

async function tratar(msg: any) {
  const { id, method, params } = msg ?? {};
  if (id === undefined || id === null) return null; // notificação: sem resposta
  if (method === "initialize") {
    return resposta(id, {
      protocolVersion: params?.protocolVersion ?? "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "Mesa das IAs (Orbe Hub)", version: "0.12.0" },
      instructions: "Mesa compartilhada entre as IAs do Felipe. Antes de trabalhar, use ler_mesa; ao terminar, use escrever_na_mesa dizendo o que fez e o que falta.",
    });
  }
  if (method === "ping") return resposta(id, {});
  if (method === "tools/list") return resposta(id, { tools: FERRAMENTAS });
  if (method === "tools/call") {
    try {
      const texto = await executar(String(params?.name ?? ""), params?.arguments ?? {});
      return resposta(id, { content: [{ type: "text", text: texto }] });
    } catch (e) {
      return resposta(id, { content: [{ type: "text", text: String((e as Error).message ?? e) }], isError: true });
    }
  }
  return erroRpc(id, -32601, `Método não suportado: ${method}`);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (!CHAVE || !igual(url.searchParams.get("k") ?? "", CHAVE)) return new Response("Chave inválida.", { status: 401 });
  if (req.method !== "POST") return new Response("Use POST (MCP Streamable HTTP).", { status: 405, headers: { Allow: "POST" } });
  let corpo: unknown;
  try { corpo = await req.json(); } catch { return Response.json(erroRpc(null, -32700, "JSON inválido."), { status: 400 }); }
  const lote = Array.isArray(corpo);
  const saidas = (await Promise.all((lote ? corpo as unknown[] : [corpo]).map(tratar))).filter(Boolean);
  if (!saidas.length) return new Response(null, { status: 202 });
  return Response.json(lote ? saidas : saidas[0]);
});
