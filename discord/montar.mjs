// Monta as salas do Discord e posta as novidades. Pode rodar quantas vezes quiser: só cria o que falta e nunca apaga nada.
import fs from 'node:fs';
const API = process.env.DISCORD_API || 'https://discord.com/api/v10', BOT = process.env.DISCORD_BOT;
const P = { ver: 1n << 10n, falar: 1n << 11n, canais: 1n << 4n, cargos: 1n << 28n, servidor: 1n << 5n, reagir: 1n << 6n, link: 1n << 14n, anexo: 1n << 15n, historico: 1n << 16n, topico: 1n << 35n, topicoP: 1n << 36n, falarTopico: 1n << 38n };
const soma = (...l) => l.reduce((a, b) => a | b, 0n).toString();
const dorme = ms => new Promise(r => setTimeout(r, ms));
async function api(metodo, rota, corpo, vez = 0) {
  const r = await fetch(API + rota, { method: metodo, headers: { Authorization: `Bot ${BOT}`, 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo) });
  if (r.status === 429 && vez < 6) { const j = await r.json().catch(() => ({})); await dorme((j.retry_after || 2) * 1000 + 250); return api(metodo, rota, corpo, vez + 1); }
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
await tenta('Ícone e proteção', async () => {
  const g = await api('GET', `/guilds/${casa}`), m = {};
  if (!g.icon) m.icon = 'data:image/png;base64,' + fs.readFileSync(new URL('./icone.png', import.meta.url)).toString('base64');
  if (g.verification_level < 1) m.verification_level = 1;
  if (g.explicit_content_filter < 2) m.explicit_content_filter = 2;
  if (g.default_message_notifications === 0) m.default_message_notifications = 1;
  if (Object.keys(m).length) await api('PATCH', `/guilds/${casa}`, m);
});
await tenta('Cargos', async () => {
  const tem = await api('GET', `/guilds/${casa}/roles`);
  for (const c of plano.cargos || []) if (!tem.some(t => limpo(t.name) === limpo(c.nome))) await api('POST', `/guilds/${casa}/roles`, { name: c.nome, color: c.cor, hoist: !!c.separado, permissions: '0', mentionable: false });
});
let canais = await api('GET', `/guilds/${casa}/channels`);
const acha = (nome, tipo) => canais.find(c => c.type === tipo && limpo(c.name) === limpo(nome));
const minhas = async id => (await api('GET', `/channels/${id}/messages?limit=50`)).filter(m => m.author.id === eu.id);
const manda = (id, content) => api('POST', `/channels/${id}/messages`, { content, allowed_mentions: { parse: [] } });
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
    if (s.texto) {
      const [ja] = await minhas(c.id);
      if (!ja) await manda(c.id, s.texto);
      else if (ja.content !== s.texto) await api('PATCH', `/channels/${c.id}/messages/${ja.id}`, { content: s.texto, allowed_mentions: { parse: [] } });
    }
  }
}
console.log(`Salas e categorias criadas agora: ${feitos}`);
const nov = fs.readFileSync(new URL('../novidades.txt', import.meta.url), 'utf8').trim(), sala = acha(plano.salaDeNovidades, 0);
if (nov.length > 2000) erro('novidades.txt passou de 2000 letras, o limite do Discord.');
if ((await minhas(sala.id)).some(m => m.content.trim() === nov)) console.log('Esta novidade já estava na sala.');
else { await manda(sala.id, nov); console.log('Novidade postada.'); }
