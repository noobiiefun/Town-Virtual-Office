// Mancing: hasil ditentukan server; akuarium dan leaderboard tersimpan di data/catches.json
export function createFishing({ load, save, send, broadcast, pond, fishes }) {
  const data = load('catches.json', { board: {}, tank: [] });
  const tankMsg = () => ({ t: 'tank', tank: data.tank, board: Object.values(data.board).sort((a, b) => b.points - a.points).slice(0, 10) });
  const stop = me => { clearTimeout(me.timer); me.bite = 0; me.casting = false; };

  function catchFish(me) {
    let roll = Math.random() * fishes.reduce((s, f) => s + f.weight, 0);
    const f = fishes.find(x => (roll -= x.weight) < 0) || fishes[0];
    const cm = Math.round(f.cm[0] + Math.random() * (f.cm[1] - f.cm[0]));
    const row = data.board[me.key] ||= { name: me.name, count: 0, points: 0, best: null };
    row.count++;
    row.points += f.points;
    if (!row.best || cm > row.best.cm) row.best = { fish: f.name, cm };
    data.tank = [...data.tank, { fish: f.name, color: f.color, cm, name: me.name }].slice(-20);
    save('catches.json', data);
    broadcast({ t: 'chat', id: me.id, name: me.name, text: `🎣 dapat ${f.name} ${cm} cm!` });
    broadcast(tankMsg());
  }

  function handle(ws, me, m) {
    if (m.action === 'stop') return stop(me);
    if (m.action === 'cast') {
      if (me.casting || Math.hypot(me.x - pond.x, me.z - pond.z) > pond.r + 3.5) return;
      me.casting = true;
      me.timer = setTimeout(() => {
        me.bite = Date.now();
        send(ws, { t: 'fish', event: 'bite' });
        me.timer = setTimeout(() => { stop(me); send(ws, { t: 'fish', event: 'miss' }); }, 2000);
      }, 3000 + Math.random() * 5000);
    } else if (m.action === 'pull' && me.casting) {
      const ok = me.bite > 0;
      stop(me);
      if (ok) catchFish(me);
      send(ws, { t: 'fish', event: ok ? 'caught' : 'miss' });
    }
  }
  return { handle, stop, tankMsg };
}
