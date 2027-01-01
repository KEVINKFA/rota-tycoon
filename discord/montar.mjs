// Monta as salas do Discord, posta as novidades, conversa todo dia nas salas e entrega os cargos.
// Pode rodar quantas vezes quiser: só cria o que falta e nunca apaga nada.
// Com MODO=rotina faz só a conversa do dia e os cargos.
import fs from 'node:fs';
import { ranking } from './ranking.mjs';
import { responder } from './responder.mjs';
const API = process.env.DISCORD_API || 'https://discord.com/api/v10', BOT = process.env.DISCORD_BOT;
const P = { ver: 1n << 10n, falar: 1n << 11n, canais: 1n << 4n, cargos: 1n << 28n, servidor: 1n << 5n, reagir: 1n << 6n, link: 1n << 14n, anexo: 1n << 15n, historico: 1n << 16n, topico: 1n << 35n, topicoP: 1n << 36n, falarTopico: 1n << 38n };
const soma = (...l) => l.reduce((a, b) => a | b, 0n).toString();
const dorme = ms => new Promise(r => setTimeout(r, ms));
async function api(metodo, rota, corpo, vez = 0, fotos = []) {
  const headers = { Authorization: `Bot ${BOT}` };
  let body = corpo && JSON.stringify(corpo);
  if (fotos.length) {
    const fim = f => (/\.mp4$/.test(f.pathname) ? 'mp4' : 'jpg');
    body = new FormData();
    body.append('payload_json', JSON.stringify({ ...corpo, attachments: fotos.map((f, i) => ({ id: i, filename: `rota-tycoon-${i + 1}.${fim(f)}` })) }));
    fotos.forEach((f, i) => body.append(`files[${i}]`, new Blob([fs.readFileSync(f)], { type: fim(f) === 'mp4' ? 'video/mp4' : 'image/jpeg' }), `rota-tycoon-${i + 1}.${fim(f)}`));
  } else headers['Content-Type'] = 'application/json';
  const r = await fetch(API + rota, { method: metodo, headers, body });
  if (r.status === 429 && vez < 6) { const j = await r.json().catch(() => ({})); await dorme((j.retry_after || 2) * 1000 + 250); return api(metodo, rota, corpo, vez + 1, fotos); }
  if (!r.ok) throw new Error(`Discord respondeu ${r.status} em ${metodo} ${rota}: ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
}
const erro = t => { console.log(`::error::${t}`); process.exit(1); };
if (!BOT) { console.log('::warning::Falta o segredo DISCORD_BOT. Nada foi feito.'); process.exit(0); }
const eu = await api('GET', '/users/@me').catch(e => erro('O código do robô não funcionou. Confira o segredo DISCORD_BOT. ' + e.message));
const casas = await api('GET', '/users/@me/guilds');
if (!casas.length) {
  const app = await api('GET', '/applications/@me');
  console.log(`CONVITE https://discord.com/oauth2/authorize?client_id=${app.id}&scope=bot&permissions=${soma(...Object.values(P))}`);
  erro('O robô ainda não está no servidor. Abra o convite acima.');
}
if (casas.length > 1) erro('O robô está em mais de um servidor. Deixe só no do Rota Tycoon.');
const casa = casas[0].id, plano = JSON.parse(fs.readFileSync(new URL('./servidor.json', import.meta.url)));
const limpo = s => s.normalize('NFC').toLowerCase().trim();
// o que e so enfeite ou cuidado nao pode impedir o resto: se faltar permissao, avisa e segue
const tenta = async (nome, f) => { try { await f(); } catch (e) { console.log(`::warning::${nome}: ${e.message}`); } };
const SO_RANK = process.env.MODO === 'ranking';
if (!SO_RANK) await tenta('Ícone e proteção', async () => {
  const g = await api('GET', `/guilds/${casa}`), m = {};
  if (!g.icon) m.icon = 'data:image/png;base64,' + fs.readFileSync(new URL('./icone.png', import.meta.url)).toString('base64');
  if (g.verification_level < 1) m.verification_level = 1;
  if (g.explicit_content_filter < 2) m.explicit_content_filter = 2;
  if (g.default_message_notifications === 0) m.default_message_notifications = 1;
  if (Object.keys(m).length) await api('PATCH', `/guilds/${casa}`, m);
});
if (!SO_RANK) await tenta('Cargos', async () => {
  const tem = await api('GET', `/guilds/${casa}/roles`);
  for (const c of plano.cargos || []) if (!tem.some(t => limpo(t.name) === limpo(c.nome))) await api('POST', `/guilds/${casa}/roles`, { name: c.nome, color: c.cor, hoist: !!c.separado, permissions: '0', mentionable: false });
});
let canais = await api('GET', `/guilds/${casa}/channels`);
// convite que nunca vence: confere o que ja usamos e, se ele tiver prazo, cria um sem prazo
if (!SO_RANK) await tenta('Convite', async () => {
  const c = await api('GET', `/invites/${plano.convite}?with_expiration=true`).catch(() => null);
  if (c && !c.expires_at) return console.log(`CONVITE FIXO https://discord.gg/${plano.convite} sem prazo, abre em ${canais.find(x => x.id === c.channel?.id)?.name}`);
  const porta = canais.find(x => x.type === 0 && x.name === 'boas-vindas'), n = await api('POST', `/channels/${porta.id}/invites`, { max_age: 0, max_uses: 0, unique: false });
  console.log(`CONVITE FIXO https://discord.gg/${n.code} novo; o antigo ${c ? 'vence em ' + c.expires_at : 'nao existe mais'}`);
});
const acha = (nome, tipo) => canais.find(c => c.type === tipo && limpo(c.name) === limpo(nome));
// o Discord avisa quem entrou na primeira sala do servidor, que era a "geral". Ela vira "quem-chegou", e a sala de papo passa a ser a "geral"
if (!acha('quem-chegou', 0) && acha('geral', 0) && acha('conversa', 0)) {
  const chegada = acha('geral', 0), papo = acha('conversa', 0), info = acha('📌 INFORMAÇÕES', 4);
  const g = await api('GET', `/guilds/${casa}`);
  if (g.system_channel_id !== chegada.id) erro('A sala dos avisos de entrada mudou. Confira antes de trocar os nomes.');
  Object.assign(chegada, await api('PATCH', `/channels/${chegada.id}`, { name: 'quem-chegou', topic: 'Quem entra no servidor aparece aqui', parent_id: info.id, position: 40, permission_overwrites: [
    { id: eu.id, type: 1, allow: soma(P.ver, P.falar, P.link), deny: '0' },
    { id: casa, type: 0, allow: soma(P.ver, P.reagir, P.historico), deny: soma(P.falar, P.topico, P.topicoP, P.falarTopico) }] }));
  Object.assign(papo, await api('PATCH', `/channels/${papo.id}`, { name: 'geral' }));
  console.log('Salas trocadas: avisos de entrada em quem-chegou, papo em geral.');
}
const minhas = async id => (await api('GET', `/channels/${id}/messages?limit=100`)).filter(m => m.author.id === eu.id && !m.message_reference);
const manda = (id, content, fotos = [], todos = false) => api('POST', `/channels/${id}/messages`, { content, flags: 4, allowed_mentions: { parse: todos ? ['everyone'] : [] } }, 0, fotos);
// o texto fixo da sala e a primeira mensagem do robo, a mais antiga
const fixa = async id => (await api('GET', `/channels/${id}/messages?limit=50&after=0`)).filter(m => m.author.id === eu.id).sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))[0];
// de poucos em poucos minutos: so confere os codigos novos e arruma a lista
if (SO_RANK) { await ranking({ api, acha, manda, fixa, eu, dorme }); process.exit(0); }
const pasta = n => new URL(`./${n}/`, import.meta.url), fotosDe = (n, tipo = /\.jpg$/) => fs.existsSync(pasta(n)) ? fs.readdirSync(pasta(n)).filter(f => tipo.test(f)).sort().map(f => new URL(f, pasta(n))) : [];

// --- cargos: quem toca no emoji ganha o cargo ---
async function entregaCargos() {
  const c = acha('cargos', 0), msg = c && await fixa(c.id);
  if (!msg) return;
  const papeis = await api('GET', `/guilds/${casa}/roles`), novo = !(msg.reactions || []).length;
  let dados = 0;
  for (const q of plano.cargos.filter(q => q.emoji)) {
    const papel = papeis.find(p => limpo(p.name) === limpo(q.nome)), e = encodeURIComponent(q.emoji);
    if (!papel) continue;
    if (novo || !msg.reactions.some(r => r.emoji.name === q.emoji)) { await api('PUT', `/channels/${c.id}/messages/${msg.id}/reactions/${e}/@me`); await dorme(350); }
    for (let depois = '0'; ;) {
      const gente = await api('GET', `/channels/${c.id}/messages/${msg.id}/reactions/${e}?limit=100&after=${depois}`);
      for (const g of gente) if (!g.bot) {
        const m = await api('GET', `/guilds/${casa}/members/${g.id}`).catch(() => null); // saiu do servidor
        if (m && !m.roles.includes(papel.id)) { await api('PUT', `/guilds/${casa}/members/${g.id}/roles/${papel.id}`); dados++; }
      }
      if (gente.length < 100) break;
      depois = gente.at(-1).id;
    }
  }
  console.log(`Cargos entregues agora: ${dados}`);
}

// --- conversa do dia: cada sala tem um ou mais horarios, e em cada horario sai uma mensagem diferente ---
const local = t => new Date(t - 3 * 36e5), agora = local(Date.now()), dia = Math.floor(agora / 864e5);
const INSCRICAO = 'https://forms.gle/F6wuCbXaop8RBLYh7', WEB = /(https:\/\/)?(is\.gd\/rotatycoon|rota-tycoon\.web\.app)/g;
function semLinkWeb(t) {
  if (t.search(WEB) < 0) return t;
  t = t.replace('Jogue agora, de graça: is.gd/rotatycoon 🚛 Quer testar pela Play Store? Inscrição:', 'Rota Tycoon, jogo brasileiro de caminhão, de graça 🚛 Faça a inscrição para o teste:');
  const tem = t.includes(INSCRICAO);
  return t.split('\n').flatMap(l => l.search(WEB) < 0 ? [l]
    : /^(🎮|https?:\/\/\S+$)|[Jj]og(ue|ar|a) /.test(l.trim()) ? (tem ? [] : [`📲 Para jogar no Android, faça a inscrição: ${INSCRICAO}`])
    : [l.replace(WEB, INSCRICAO)]).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const agenda = JSON.parse(fs.readFileSync(new URL('./agenda.json', import.meta.url))).map(a => ({ ...a, texto: semLinkWeb(a.texto) })), daAgenda = new Set(agenda.map(a => a.texto.trim()));
async function conversaDoDia() {
  const falas = JSON.parse(fs.readFileSync(new URL('./diario.json', import.meta.url)));
  const semana = (agora.getUTCDay() + 6) % 7, album = fotosDe('img');
  let postadas = 0;
  for (const [sala, quando] of Object.entries(plano.diario)) await tenta(`Conversa em ${sala}`, async () => {
    const c = acha(sala, 0), horas = [quando].flat(), devidas = horas.filter(h => agora.getUTCHours() >= h).length;
    if (!c || !devidas) return;
    const meus = (await minhas(c.id)).filter(m => !daAgenda.has(m.content.trim())), feitas = meus.filter(m => Math.floor(local(Date.parse(m.timestamp)) / 864e5) === dia).length;
    if (feitas >= devidas) return;
    let l = falas[sala], n = dia * horas.length + feitas, f;
    if (sala === 'desafio-da-semana') {
      const jaTem = meus.some(m => m.content.includes('Desafio da semana:') && dia - Math.floor(local(Date.parse(m.timestamp)) / 864e5) <= semana);
      if (jaTem && semana) { l = falas['desafio-lembrete']; n = semana - 1; } else n = Math.floor((dia + 3) / 7);
    }
    f = l[n % l.length];
    const foto = sala === 'prints-e-vídeos' ? [album[dia % album.length]] : f.img ? album.filter(a => a.pathname.endsWith(`/${f.img}.jpg`)) : [];
    await manda(c.id, f.t || f, foto);
    postadas++;
  });
  console.log(`Mensagens do dia postadas agora: ${postadas}`);
}
// --- agenda: posts com data marcada, com foto ou video. Sai uma vez so, ate dois dias depois do horario ---
async function postsMarcados() {
  let n = 0;
  const faltam = [...new Set(agenda.map(a => a.sala))].filter(x => !acha(x, 0));
  if (faltam.length) console.log(`::warning::Sala da agenda nao encontrada: ${faltam.join(', ')}. Salas: ${canais.map(c => c.name + ':' + c.type).join(' ')}`);
  for (const a of agenda) await tenta(`Agenda ${a.em}`, async () => {
    const falta = Date.parse(a.em + ':00Z') - agora, c = acha(a.sala, 0);
    if (!c || falta > 0 || falta < -48 * 36e5 || (await minhas(c.id)).some(m => m.content.trim() === a.texto.trim())) return;
    // aviso que ficou velho: troca o texto no lugar, sem postar outro
    const velho = (await minhas(c.id)).filter(m => (a.troca || []).some(t => m.content.startsWith(t)));
    if (velho.length) { for (const v of velho) await api('PATCH', `/channels/${c.id}/messages/${v.id}`, { content: a.texto, allowed_mentions: { parse: [] } }); console.log(`Avisos velhos trocados: ${velho.length}`); return; }
    const m = await manda(c.id, a.texto, (a.arquivos || []).map(f => new URL(`./${f}`, import.meta.url)));
    if (a.fixar) await api('PUT', `/channels/${c.id}/messages/pins/${m.id}`).catch(e => console.log('Sem permissão para fixar: ' + e.message));
    n++;
  });
  console.log(`Posts marcados que sairam agora: ${n}`);
}
// quantas pessoas estao no servidor, para acompanhar o crescimento
await tenta('Contagem', async () => { const g = await api('GET', `/guilds/${casa}?with_counts=true`); console.log(`MEMBROS ${g.approximate_member_count} (com o robô), online ${g.approximate_presence_count}`); });
console.log(`ROBO ${eu.id}`);
await tenta('Avisos de entrada', async () => { const g = await api('GET', `/guilds/${casa}`); console.log(`AVISOS DE ENTRADA em ${canais.find(c => c.id === g.system_channel_id)?.name}`); });
const fazRanking = () => tenta('Ranking', () => ranking({ api, acha, manda, fixa, eu, dorme }));
const respondeTodos = () => tenta('Respostas', async () => { const f = (await api('GET', '/applications/@me')).flags || 0; console.log(`LE O TEXTO DAS MENSAGENS: ${!!(f & (3 << 18))}`); await responder({ api, acha, eu, dorme, dono: (await api('GET', `/guilds/${casa}`)).owner_id }); });
if (process.env.MODO === 'rotina') { await fazRanking(); await respondeTodos(); await tenta('Entrega de cargos', entregaCargos); await postsMarcados(); await conversaDoDia(); process.exit(0); }
let feitos = 0;
for (const cat of plano.categorias) {
  let pai = acha(cat.nome, 4);
  if (!pai) { pai = await api('POST', `/guilds/${casa}/channels`, { name: cat.nome, type: 4 }); canais.push(pai); feitos++; }
  for (const s of cat.salas) {
    let c = acha(s.nome, s.voz ? 2 : 0);
    if (!c) {
      const trava = s.soLeitura ? [
        { id: eu.id, type: 1, allow: soma(P.ver, P.falar, P.link), deny: '0' },
        { id: casa, type: 0, allow: soma(P.ver, P.reagir, P.historico), deny: soma(P.falar, P.topico, P.topicoP, P.falarTopico) }] : undefined;
      c = await api('POST', `/guilds/${casa}/channels`, { name: s.nome, type: s.voz ? 2 : 0, parent_id: pai.id, topic: s.voz ? undefined : s.assunto, permission_overwrites: trava });
      canais.push(c); feitos++;
    }
    else if (!s.voz && s.assunto && c.topic !== s.assunto) await tenta(`Assunto de ${s.nome}`, () => api('PATCH', `/channels/${c.id}`, { topic: s.assunto }));
    if (s.texto) {
      const ja = await fixa(c.id);
      if (!ja) await manda(c.id, s.texto, s.imagem ? [new URL(`./fixas/${s.imagem}.jpg`, import.meta.url)] : []);
      else if (ja.content !== s.texto) await api('PATCH', `/channels/${c.id}/messages/${ja.id}`, { content: s.texto, allowed_mentions: { parse: [] } });
    }
  }
}
console.log(`Salas e categorias criadas agora: ${feitos}`);
await fazRanking();
const nov = fs.readFileSync(new URL('../novidades.txt', import.meta.url), 'utf8').trim(), sala = acha(plano.salaDeNovidades, 0);
if (nov.length > 2000) erro('novidades.txt passou de 2000 letras, o limite do Discord.');
const antigas = await minhas(sala.id);
// a divulgacao leva so para a inscricao e o Discord: tira o link de jogar no navegador das mensagens antigas
await tenta('Link do navegador', async () => {
  let n = 0;
  for (const c of canais.filter(c => c.type === 0)) for (const v of await minhas(c.id).catch(() => [])) {
    const t = semLinkWeb(v.content);
    if (t === v.content || t.length > 2000) continue;
    await api('PATCH', `/channels/${c.id}/messages/${v.id}`, { content: t, allowed_mentions: { parse: [] } }); v.content = t; n++; await dorme(300);
  }
  console.log(`Mensagens sem o link do navegador agora: ${n}`);
});
// o cartao automatico do link mostra um nome que nao e o do jogo: tira de todas as mensagens
await tenta('Cartões de link', async () => {
  let n = 0;
  for (const c of canais.filter(c => c.type === 0)) for (const m of await minhas(c.id).catch(() => [])) if (m.embeds.length && !(m.flags & 4)) { await api('PATCH', `/channels/${c.id}/messages/${m.id}`, { flags: (m.flags || 0) | 4 }); n++; await dorme(300); }
  console.log(`Cartões de link tirados: ${n}`);
});
// toda novidade chama todo mundo e leva os prints da pasta discord/novidades
const chamada = `@everyone\n\n${nov}`;
if (chamada.length > 2000) erro('novidades.txt passou do limite do Discord com a chamada.');
if (antigas.some(m => [nov, chamada].includes(m.content.trim()))) console.log('Esta novidade já estava na sala.');
else if (antigas.some(m => m.content.includes(nov.split('\n')[0]))) { // mesmo titulo: corrige o aviso no lugar, sem chamar todo mundo de novo
  const v = antigas.find(m => m.content.includes(nov.split('\n')[0]));
  await api('PATCH', `/channels/${sala.id}/messages/${v.id}`, { content: chamada, allowed_mentions: { parse: [] } });
  console.log('Novidade corrigida no lugar.');
}
else {
  const prints = fotosDe('novidades', /\.(jpg|mp4)$/).slice(0, 10);
  if (!prints.length) erro('Falta o print da novidade em discord/novidades.');
  const r = await manda(sala.id, chamada, prints, true);
  console.log(`Novidade postada com ${prints.length} imagens. Chamou todos: ${r.mention_everyone}`);
}
await tenta('Entrega de cargos', entregaCargos);
await postsMarcados();
await conversaDoDia();
await respondeTodos();
