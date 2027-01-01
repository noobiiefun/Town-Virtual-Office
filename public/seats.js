// Duduk di sofa: dua kursi per sofa, tombol E atau tombol di layar
export function createSeats(map) {
  const seats = map.furniture.filter(f => f.type === 'sofa').flatMap(f => {
    const r = (f.rot || 0) * Math.PI / 180;
    return [-.7, .7].map(o => ({ x: f.x + Math.cos(r) * o, z: f.z - Math.sin(r) * o, r }));
  });
  const button = document.getElementById('sit');
  let seat = null, back = null, wanted = false;
  button.addEventListener('click', () => { wanted = true; button.blur(); });
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && !e.target.closest?.('input,select')) wanted = true; });

  return {
    // others: posisi pemain lain yang sedang duduk
    update(player, others) {
      if (!player) { seat = null; wanted = false; button.hidden = true; return null; }
      const p = player.body.position;
      const free = s => !others.some(o => Math.hypot(o.x - s.x, o.z - s.z) < .5);
      const near = seat || seats.filter(s => free(s) && Math.hypot(p.x - s.x, p.z - s.z) < 2.5)
        .sort((a, b) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(p.x - b.x, p.z - b.z))[0];
      if (wanted && near) {
        if (seat) { p.x = back.x; p.z = back.z; seat = null; }
        else { back = { x: p.x, z: p.z }; seat = near; p.x = seat.x; p.z = seat.z; player.body.rotation.y = seat.r; }
      }
      wanted = false;
      button.hidden = !near;
      button.textContent = seat ? 'Berdiri (E)' : 'Duduk (E)';
      return seat;
    }
  };
}
