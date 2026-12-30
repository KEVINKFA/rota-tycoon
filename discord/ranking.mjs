// Ranking dos mais ricos: lê os códigos que os jogadores colam na sala, confere cada um e arruma a lista.
// Quem apaga a própria mensagem sai da lista. O nome de usuário do Discord nunca aparece.
const K = [0x5bd1e995, 0x2545f491, 0x9e3779b1];
export function h(t, z = 0) {
  let a = 0xdeadbeef ^ z, b = 0x41c6ce57 ^ K[1];
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ a >>> 16, K[0]) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, K[2]);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const soma = b => h('ricos' + b, 91).padStart(11, '0').slice(-6);
// palavras que nao podem virar nome; "dentro" vale em qualquer pedaco, "inteira" so como palavra sozinha
const DENTRO = 'caralho,karalho,buceta,boceta,xoxota,piroca,punheta,foder,fodase,fodido,porra,putaria,putinha,arrombad,viado,boquete,cuzao,cuzinho,estupr,pedofil,nazis,nazista,hitler,macaco preto,traveco,sapatao,retardad,vagabund,merda,bosta,fuck,nigger,nigga,faggot,bitch,cunt,pussy,whore,porno,mierda,pendejo,maricon,culero'.split(',');
const INTEIRA = 'cu,puta,puto,pau,rola,pica,foda,xota,bicha,gay,sexo,sex,dick,cock,shit,ass,kkk,coño,cono,verga,rape,corno'.split(',');
export function feio(t) {
  const s = String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[@4]/g, 'a').replace(/[3]/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's').replace(/7/g, 't');
  const p = s.split(/[^a-z]+/).filter(Boolean), j = p.join(''), c = j.replace(/(.)\1+/g, '$1');
  return p.some(x => INTEIRA.includes(x) || INTEIRA.includes(x.replace(/(.)\1+/g, '$1'))) || DENTRO.some(d => { d = d.replace(/ /g, ''); return j.includes(d) || c.includes(d.replace(/(.)\1+/g, '$1')); }) || INTEIRA.includes(j);
}
export const nomeBom = t => /^[\p{L}\p{N}][\p{L}\p{N} .&'-]{1,17}$/u.test(t) && !feio(t);
// o maior valor que uma empresa honesta alcanca com aquele numero de entregas e nivel, com folga
export const teto = x => 2e5 + x.e * 3.6e4 * Math.max(1, x.n / 6) + x.n * 2.4e5;
export function le(txt) {
  const m = /RICO-([\w-]{20,400})/.exec(String(txt || '').slice(0, 1500));
  if (!m) return { erro: 'sem código' };
  const b = m[1].slice(0, -6);
  if (soma(b) !== m[1].slice(-6)) return { erro: 'código incompleto ou alterado' };
  try {
    const q = JSON.parse(Buffer.from(b.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    const x = { p: String(q[1]).trim(), m: String(q[2]).trim(), v: q[3], n: q[4], c: q[5], e: q[6], k: q[7], d: q[8] }, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
    if (q[0] !== 1 || !int(x.v, 0, 1e13) || !int(x.n, 1, 200) || !int(x.c, 1, 2000) || !int(x.e, 0, 1e7) || !/^#[0-9a-f]{6}$/i.test(x.k) || !int(x.d, 20000, 40000)) return { erro: 'números fora do jogo' };
    if (x.v > teto(x)) return { erro: 'valor alto demais para as entregas' };
    if (!nomeBom(x.p) || !nomeBom(x.m)) return { erro: 'nome não permitido' };
    return x;
  } catch { return { erro: 'código estragado' }; }
}
export const reais = v => { const f = (n, s) => 'R$ ' + (n >= 100 ? Math.round(n).toString() : n.toFixed(n >= 10 ? 1 : 2).replace('.', ',')) + s; return v >= 1e9 ? f(v / 1e9, ' bi') : v >= 1e6 ? f(v / 1e6, ' mi') : 'R$ ' + Math.round(v).toLocaleString('pt-BR'); };
// de cada pessoa vale a mensagem certa mais nova; dois iguais de pessoas diferentes: fica o primeiro
export function lista(msgs, robo) {
  const de = new Map(), marca = [];
  for (const m of [...msgs].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))) {
    if (m.author.id === robo || m.author.bot || ![0, 19].includes(m.type ?? 0)) continue;
    const x = le(m.content); marca.push([m, !x.erro, x.erro]);
    if (!x.erro) de.set(m.author.id, { ...x, id: m.id });
  }
  const us = new Set(), l = [];
  for (const x of [...de.values()].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))) { const k = (x.p + '|' + x.m).toLowerCase(); if (!us.has(k)) { us.add(k); l.push(x); } }
  return { l: l.sort((a, b) => b.v - a.v || b.e - a.e).map(({ id, ...x }) => x), marca };
}
const pl = (n, a, b) => `${n.toLocaleString('pt-BR')} ${n === 1 ? a : b}`;
export function texto(l) {
  const topo = '🏆 **OS MAIS RICOS DO ROTA TYCOON** 🏆\n\n', fim = '\n\n**Quer entrar?** Jogue em https://rota-tycoon.web.app e você entra sozinho. A lista se atualiza a cada 5 minutos.';
  if (!l.length) return topo + 'Ainda não tem ninguém. **O primeiro lugar está vago!**' + fim;
  let t = '';
  for (const [i, x] of l.slice(0, 25).entries()) {
    const n = `${['🥇', '🥈', '🥉'][i] || `**${i + 1}º**`} **${x.p}**, da ${x.m}: **${reais(x.v)}**\n     nível ${x.n}, ${pl(x.c, 'caminhão', 'caminhões')}, ${pl(x.e, 'entrega', 'entregas')}\n`;
    if ((topo + t + n + fim).length > 1900) break;
    t += n;
  }
  return topo + t.trimEnd() + (l.length > 1 ? `\n\n👥 ${l.length} transportadoras no ranking` : '') + fim;
}
// quem joga no endereco novo entra sozinho: a lista vem do banco do jogo, so leitura e no maximo 50 linhas
const BANCO = 'https://firestore.googleapis.com/v1/projects/rota-tycoon/databases/(default)/documents:runQuery';
export async function doBanco() {
  try {
    const r = await fetch(BANCO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'ranking' }], orderBy: [{ field: { fieldPath: 'v' }, direction: 'DESCENDING' }], limit: 50 } }) });
    if (!r.ok) { console.log('Ranking: banco respondeu ' + r.status); return []; }
    return (await r.json()).map(o => o.document?.fields).filter(Boolean).map(f => { const g = k => f[k]?.stringValue ?? Number(f[k]?.integerValue || 0); return { p: String(g('p')).trim(), m: String(g('m')).trim(), v: g('v'), n: g('n'), c: g('c'), e: g('e'), k: g('k') }; }).filter(x => nomeBom(x.p) && nomeBom(x.m) && x.v >= 0 && x.v <= teto(x));
  } catch (e) { console.log('Ranking: sem acesso ao banco agora'); return []; }
}
// o mesmo jogador nos dois lugares aparece uma vez so, com o valor do banco, que e o mais novo
export function junta(banco, cod) { const us = new Set(), l = []; for (const x of [...banco, ...cod]) { const k = (x.p + '|' + x.m).toLowerCase(); if (!us.has(k)) { us.add(k); l.push(x); } } return l.sort((a, b) => b.v - a.v || b.e - a.e); }
export async function ranking({ api, acha, manda, fixa, eu, dorme }) {
  const ent = acha('entrar-no-ranking', 0), sai = acha('ranking-dos-mais-ricos', 0);
  if (!ent || !sai) return console.log('Ranking: as salas ainda não existem.');
  const todas = [];
  for (let antes = ''; todas.length < 2000;) { const p = await api('GET', `/channels/${ent.id}/messages?limit=100${antes && '&before=' + antes}`); todas.push(...p); if (p.length < 100) break; antes = p.at(-1).id; }
  const { l: cod, marca } = lista(todas, eu.id), bd = await doBanco(), l = junta(bd, cod);
  for (const [m, ok] of marca) { const e = ok ? '✅' : '⚠️'; if ((m.reactions || []).some(r => r.me)) continue; await api('PUT', `/channels/${ent.id}/messages/${m.id}/reactions/${encodeURIComponent(e)}/@me`).catch(() => {}); await dorme(350); }
  const t = texto(l), f = await fixa(sai.id);
  if (!f) await manda(sai.id, t); else if (f.content !== t) await api('PATCH', `/channels/${sai.id}/messages/${f.id}`, { content: t, allowed_mentions: { parse: [] } });
  console.log(`Ranking: ${l.length} na lista (${bd.length} automáticos), ${marca.filter(x => !x[1]).length} códigos recusados (${[...new Set(marca.filter(x => !x[1]).map(x => x[2]))].join('; ')})`);
  console.log('RICOS ' + JSON.stringify(l.slice(0, 50)));
}
