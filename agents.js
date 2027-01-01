// NPC agent: konfigurasi, antrean, kuota bersama, dan adapter
export function createAgents({ load, save, broadcast }) {
  const agents = load('agents.json', [
    { id: 'asisten', name: 'Asisten', type: 'mock', x: -6, z: 0, avatar: { shirt: '#7a3fc4', cap: true } },
    { id: 'peneliti', name: 'Peneliti', type: 'mock', x: 8, z: -8.5, avatar: { shirt: '#c98a12' } }
  ]);
  save('agents.json', agents);
  const limit = load('limit.json', { daily: 100000 });
  save('limit.json', limit);
  const today = () => new Date().toLocaleDateString('sv');
  let usage = load('usage.json', { date: today(), used: 0 });
  const quota = () => {
    if (usage.date !== today()) usage = { date: today(), used: 0 };
    return { t: 'quota', used: usage.used, daily: limit.daily };
  };
  for (const a of agents) Object.assign(a, { queue: [], busy: false });

  const entities = () => agents.map(a => ({
    id: 'a:' + a.id, name: a.name, x: a.x, z: a.z, r: 0,
    avatar: { shirt: '#555555', pants: '#33405c', hair: '#222222', skin: '#f1c27d', cap: false, ...a.avatar }
  }));

  async function ask(a, text) {
    if (quota().used >= limit.daily) throw new Error('Kuota bersama hari ini habis.');
    let reply, tokens;
    if (a.type === 'openai') {
      const res = await fetch(a.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${a.key}` },
        body: JSON.stringify({ model: a.model, messages: [{ role: 'user', content: text }] }),
        signal: AbortSignal.timeout(180000)
      });
      if (!res.ok) throw new Error(`Server agent menjawab ${res.status}.`);
      const data = await res.json();
      reply = String(data.choices?.[0]?.message?.content || '(jawaban kosong)');
      tokens = data.usage?.total_tokens;
    } else {
      await new Promise(r => setTimeout(r, 2500));
      reply = `(tiruan) Siap, sudah saya terima: "${text.slice(0, 200)}"`;
    }
    quota();
    usage.used += tokens || Math.ceil((text.length + reply.length) / 4);
    save('usage.json', usage);
    broadcast(quota());
    return reply;
  }

  const say = (a, text) => broadcast({ t: 'chat', id: 'a:' + a.id, name: a.name, text: text.slice(0, 4000) });
  const call = (x, y, on) => broadcast({ t: 'call', a: x, b: y, on });
  const status = a => broadcast({ t: 'status', id: 'a:' + a.id, text: a.busy ? `sedang bekerja (antrean ${a.queue.length})` : '' });

  async function work(a) {
    if (a.busy || !a.queue.length) return;
    a.busy = true;
    const job = a.queue.shift(), id = 'a:' + a.id;
    status(a);
    call(job.from, id, true);
    try {
      let prompt = job.text;
      // Delegasi: perintah yang menyebut @agent lain membuat agent ini bertanya dulu
      const other = agents.find(o => o !== a && (!o.allow || o.allow.includes(job.user)) && job.text.toLowerCase().includes('@' + o.name.toLowerCase()));
      if (other) {
        say(a, `@${other.name} tolong bantu: ${job.text}`);
        call(id, 'a:' + other.id, true);
        try {
          const answer = await ask(other, job.text);
          say(other, answer);
          prompt += `\n\nJawaban dari ${other.name}: ${answer}`;
        } finally { call(id, 'a:' + other.id, false); }
      }
      say(a, `@${job.name} ${await ask(a, prompt)}`);
    } catch (e) {
      console.error(a.name, e.message);
      say(a, `@${job.name} maaf, gagal: ${e.message}`);
    }
    call(job.from, id, false);
    a.busy = false;
    status(a);
    work(a);
  }

  function command(me, message) {
    const low = message.toLowerCase();
    const a = agents.find(x => low.startsWith('@' + x.name.toLowerCase() + ' '));
    if (!a) return false;
    const text = message.slice(a.name.length + 2).trim();
    if (a.allow && !a.allow.includes(me.key)) say(a, `@${me.name} kamu belum diizinkan memakai saya.`);
    else if (a.queue.some(j => j.user === me.key) || a.queue.length >= 5) say(a, `@${me.name} antrean penuh, tunggu giliranmu.`);
    else if (text) { a.queue.push({ from: me.id, user: me.key, name: me.name, text }); status(a); work(a); }
    return true;
  }

  return { entities, quota, command };
}
