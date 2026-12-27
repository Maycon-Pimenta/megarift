// Personagem da abertura, desenhado em canvas 2D (sem bibliotecas).
(() => {
  const tela = document.getElementById('personagem');
  const ctx = tela.getContext('2d');

  const COR = [242, 128, 38];
  // As medidas do modelo do jogo (Player_PlaceHolder): 16 lados, altura igual à largura.
  const LADOS = 16;
  const VERTICES = [], FACES = [];
  for (let k = 0; k < LADOS; k++) {
    const a = (k / LADOS) * 2 * Math.PI, meio = a + Math.PI / LADOS;
    VERTICES.push([Math.sin(a), -1, Math.cos(a)], [Math.sin(a), 1, Math.cos(a)]);
    const b = 2 * k, d = 2 * ((k + 1) % LADOS);
    FACES.push({ v: [b, d, d + 1, b + 1], n: [Math.sin(meio), 0, Math.cos(meio)] });
  }
  FACES.push({ v: Array.from({ length: LADOS }, (_, k) => 2 * k + 1), n: [0, 1, 0] });
  const LUZ = [-.42, .8, .43];
  const DISTANCIA = 7;
  const ci = Math.cos(.42), si = Math.sin(.42);
  let L = 0, A = 0;

  function desenhar(giro) {
    const c = Math.cos(giro), s = Math.sin(giro);
    const escala = Math.min(L, A) * 1.85;
    const girar = ([x, y, z]) => [x * c + z * s, y, z * c - x * s];
    const projetar = ([x, y, z]) => {
      const d = DISTANCIA - (y * si + z * ci);
      return [L / 2 + (x / d) * escala, A * .5 - ((y * ci - z * si) / d) * escala];
    };
    const poligono = (pts, cor, borda) => {
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = cor;
      ctx.fill();
      if (borda) { ctx.strokeStyle = cor; ctx.stroke(); } // fecha a fresta entre um lado e outro
    };

    ctx.clearRect(0, 0, L, A);
    const v = VERTICES.map(girar);

    // Sombra: contorno dos vértices projetados no chão, na direção da luz.
    const chao = v.map(([x, y, z]) => {
      const t = (y + 1) / LUZ[1];
      return projetar([x - LUZ[0] * t, -1, z - LUZ[2] * t]);
    });
    poligono(contorno(chao), 'rgb(18 52 59 / .22)');

    for (const f of FACES) {
      const pts = f.v.map((k) => projetar(v[k]));
      const [p, q, r] = pts;
      if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) >= 0) continue;
      const n = girar(f.n);
      const claro = .58 + .52 * Math.max(0, n[0] * LUZ[0] + n[1] * LUZ[1] + n[2] * LUZ[2]);
      poligono(pts, `rgb(${COR.map((k) => Math.min(255, k * claro) | 0)})`, true);
    }
  }

  // Menor polígono que envolve os pontos.
  function contorno(pontos) {
    const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const metade = (lista) => {
      const h = [];
      for (const q of lista) {
        while (h.length > 1) {
          const [a, b] = h.slice(-2);
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
          h.pop();
        }
        h.push(q);
      }
      return h.slice(0, -1);
    };
    return [...metade(p), ...metade(p.reverse())];
  }

  let giro = .6, antes = 0, naTela = true;

  function ajustar() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    L = tela.clientWidth; A = tela.clientHeight;
    tela.width = L * dpr; tela.height = A * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    desenhar(giro);
  }

  function quadro(agora) {
    const passo = Math.min(agora - antes, 50) / 1000;
    antes = agora;
    if (naTela) desenhar(giro -= passo * .6);
    requestAnimationFrame(quadro);
  }

  new ResizeObserver(ajustar).observe(tela);
  new IntersectionObserver(([e]) => { naTela = e.isIntersecting; }).observe(tela);
  ajustar();
  requestAnimationFrame(quadro);
})();
