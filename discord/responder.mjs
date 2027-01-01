// Responde todo mundo nas salas de conversa: uma resposta por pessoa em cada sala a cada 6 horas, e um coração no resto.
// Os registros desta tarefa são públicos: aqui só saem números, nunca nome nem texto de ninguém.
export async function responder({ api, acha, eu, dono, dorme, agora = Date.now() }) {
  const SALAS = ['geral', 'apresente-se', 'dúvidas', 'ideias', 'erros', 'meu-caminhão', 'prints-e-vídeos', 'quero-testar', 'relatos-do-teste'];
  const H = 36e5, sem = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ENTRAR = 'Para jogar no Android 🚛\n1. Faça a inscrição: https://forms.gle/F6wuCbXaop8RBLYh7\n2. Abra o convite no celular, com o mesmo Gmail: https://play.google.com/apps/testing/com.rotatycoon.app\n3. Instale pela Play Store. É de graça e sem vírus.';
  const fala = (sala, m) => {
    const t = sem(m.content), foto = m.attachments?.length > 0;
    if (/\b(iphone|ios|apple)\b/.test(t)) return 'Valeu! 🚛 Por enquanto é só Android, mas queremos levar para iPhone também!';
    if (sala === 'erros' || /\b(bug|bugou|bugado|erro|trav(a|ou|ando)|crash|nao (abre|abriu|funciona|funcionou|carrega))\b/.test(t)) return 'Valeu por avisar! 🔧 Conta qual é o seu celular e o que você estava fazendo. Se tiver print, manda aqui também.';
    if (sala === 'relatos-do-teste') return 'Valeu pelo relato! 🚛 Ajuda muito a deixar o jogo melhor.';
    if (sala === 'quero-testar' || /\b(link|baix(ar|o|a)|instal(ar|o|a)|como (jog|test|entr)|quero (jog|test))/.test(t)) return ENTRAR;
    if (sala === 'ideias' || /\b(coloca|adiciona|poe|podia|poderia ter|sugestao|ideia)\b/.test(t)) return 'Boa ideia! 🚛 Obrigado por mandar. Está guardada aqui na sala.';
    if (foto && (sala === 'meu-caminhão' || sala === 'prints-e-vídeos')) return 'Ficou show! 🚛💛 Valeu por mostrar.';
    if (sala === 'apresente-se' || /^(oi+|ola|opa|salve|e ai|eai|bom dia|boa tarde|boa noite|fala)\b/.test(t)) return 'Opa, tudo bem? Que bom ter você aqui! 🚛 Ficou com dúvida do jogo? Manda na sala de dúvidas.';
    if (sala === 'dúvidas' || /\?\s*$/.test(t)) return `Boa pergunta! 🚛 <@${dono}> responde assim que puder.`;
    if (!m.content) return `Opa! 🚛 Valeu por falar com a gente. Ficou com dúvida? Manda na sala de dúvidas que o <@${dono}> responde.`;
    return null;
  };
  let resp = 0, cor = 0, vazias = 0;
  for (const nome of SALAS) {
    const c = acha(nome, 0);
    if (!c) continue;
    const l = (await api('GET', `/channels/${c.id}/messages?limit=100`)).sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
    const ja = new Set(l.filter(m => m.message_reference && [eu.id, dono].includes(m.author.id)).map(m => m.message_reference.message_id)), ult = {};
    for (const m of l) if (m.author.id === eu.id && m.referenced_message?.author) ult[m.referenced_message.author.id] = Date.parse(m.timestamp);
    for (const m of l) {
      if (m.author.bot || m.author.id === dono || ![0, 19].includes(m.type) || ja.has(m.id) || agora - Date.parse(m.timestamp) > 48 * H || (m.reactions || []).some(r => r.me)) continue;
      // conversa entre duas pessoas: só o coração
      const entre = m.message_reference && ![eu.id, dono].includes(m.referenced_message?.author?.id);
      if (!m.content && !m.attachments?.length) vazias++;
      const t = entre || (agora - (ult[m.author.id] || 0) < 6 * H && !/\?/.test(m.content || '')) ? null : fala(nome, m);
      if (t) {
        await api('POST', `/channels/${c.id}/messages`, { content: t, flags: 4, message_reference: { message_id: m.id, fail_if_not_exists: false }, allowed_mentions: { users: [dono], replied_user: true } });
        ult[m.author.id] = agora; resp++;
      } else { await api('PUT', `/channels/${c.id}/messages/${m.id}/reactions/${encodeURIComponent('💛')}/@me`); cor++; }
      await dorme(900);
      if (resp + cor >= 40) return console.log(`Respostas: ${resp}, corações: ${cor}, sem texto visível: ${vazias}. O resto fica para a próxima.`);
    }
  }
  console.log(`Respostas: ${resp}, corações: ${cor}, sem texto visível: ${vazias}`);
}
