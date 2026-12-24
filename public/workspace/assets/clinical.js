/* Ilustracja badania klinicznego – oszczędna kompozycja:
   1 punkt skupienia (karta z krzywymi Kaplana–Meiera) + 1 akcent (kapsułka leku).
   Ruch: jednorazowa sekwencja wejścia + jedna spokojna pętla (unoszenie kapsułki).
   drawClinical(el, { mode: 'full' | 'lines' }) -> { destroy() } */
(function () {
  let n = 0;

  function capsule(id, len, h) {
    const r = h / 2, half = len / 2 - r;
    return `<path d="M0 ${-r} H${-half} A${r} ${r} 0 0 0 ${-half} ${r} H0 Z" fill="url(#${id}-blue)"/>
      <path d="M0 ${-r} H${half} A${r} ${r} 0 0 1 ${half} ${r} H0 Z" fill="url(#${id}-white)"/>
      <path d="M0 ${-r} V${r}" stroke="rgba(14,26,59,.10)" stroke-width="1.5"/>
      <rect x="${-half - r * 0.5}" y="${-r * 0.62}" width="${len - r * 1.3}" height="${r * 0.32}" rx="${r * 0.16}" fill="#fff" opacity=".5"/>`;
  }

  // krzywe Kaplana–Meiera w układzie wykresu (x: 0–1, y: 0–1 przeżycia)
  const ARM_A = [[0, 1], [.12, .93], [.22, .88], [.33, .83], [.45, .79], [.56, .73], [.68, .70], [.80, .66], [1, .66]];
  const ARM_B = [[0, 1], [.08, .90], [.18, .80], [.28, .70], [.38, .61], [.50, .52], [.62, .45], [.75, .40], [.88, .37], [1, .37]];
  const stepPath = (pts, X, Y) => pts.map(([x, y], i) => i === 0 ? `M${X(x)} ${Y(y)}` : `H${X(x)} V${Y(y)}`).join(' ');

  window.drawClinical = function (el, opts = {}) {
    if (!el) return { destroy() { } };
    const id = 'cl' + (++n);
    const o = Object.assign({ mode: 'full' }, opts);
    const defs = `<defs>
      <linearGradient id="${id}-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8db5ff"/><stop offset=".5" stop-color="#2b45e6"/><stop offset="1" stop-color="#1a40b4"/></linearGradient>
      <linearGradient id="${id}-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef3fb"/><stop offset="1" stop-color="#c9d6ea"/></linearGradient>
      <linearGradient id="${id}-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b45e6" stop-opacity=".16"/><stop offset="1" stop-color="#2b45e6" stop-opacity="0"/></linearGradient>
      <radialGradient id="${id}-glow"><stop offset="0" stop-color="#5a91ff" stop-opacity=".22"/><stop offset="1" stop-color="#5a91ff" stop-opacity="0"/></radialGradient>
      <filter id="${id}-sh" x="-15%" y="-15%" width="130%" height="145%"><feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#0f1a3a" flood-opacity=".12"/></filter>
    </defs>`;

    if (o.mode === 'lines') {
      // Tło sekcji końcowej: statyczne, bardzo delikatne krzywe – bez ruchu.
      const X = x => -20 + x * 640, Y = y => 60 + (1 - y) * 380;
      el.innerHTML = `<svg class="cl-art" viewBox="0 0 600 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="${stepPath(ARM_A, X, Y)}" fill="none" stroke="#8fb3ff" stroke-width="2.5" opacity=".28"/>
        <path d="${stepPath(ARM_B, X, Y)}" fill="none" stroke="#8fb3ff" stroke-width="2" opacity=".14"/></svg>`;
      return { destroy() { } };
    }

    // Karta wykresu: 440 × 300, obszar wykresu 52–416 × 96–236
    const X = x => 52 + x * 364, Y = y => 96 + (1 - y) * 175;
    const A = stepPath(ARM_A, X, Y), B = stepPath(ARM_B, X, Y);
    const grid = [1, .75, .5, .25].map(v => `<line x1="52" x2="416" y1="${Y(v)}" y2="${Y(v)}" class="cl-grid"/><text x="44" y="${Y(v) + 3.5}" text-anchor="end" class="cl-ax">${v * 100}%</text>`).join('');
    const months = [0, 6, 12, 18, 24].map((m, i) => `<text x="${X(i / 4)}" y="${Y(0.2) + 22}" text-anchor="middle" class="cl-ax">${m}</text>`).join('');
    const cens = [[.28, .83], [.62, .70], [.9, .66]].map(([x, y]) => `<path d="M${X(x)} ${Y(y) - 5} V${Y(y) + 5}"/>`).join('');

    el.innerHTML = `<svg class="cl-art" viewBox="0 0 560 440" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${defs}
      <circle cx="270" cy="210" r="250" fill="url(#${id}-glow)"/>
      <g class="cl-rise"><g transform="translate(40 40)">
        <rect width="440" height="300" rx="24" class="cl-card" filter="url(#${id}-sh)"/>
        <text x="28" y="42" class="cl-t">Przeżycie wolne od progresji</text>
        <text x="28" y="62" class="cl-s">Kaplan–Meier · 24 miesiące obserwacji</text>
        <g class="cl-pop"><rect x="300" y="26" width="112" height="28" rx="14" class="cl-badge"/><text x="356" y="44.5" text-anchor="middle" class="cl-bt">HR 0,62 · p&lt;0,001</text></g>
        ${grid}${months}
        <path d="${A} V${Y(.2)} H52 Z" fill="url(#${id}-area)" class="cl-fade"/>
        <path d="${B}" fill="none" stroke="var(--faint)" stroke-width="2.2" stroke-linejoin="round" pathLength="1" class="cl-draw b"/>
        <path d="${A}" fill="none" stroke="#2b45e6" stroke-width="3" stroke-linejoin="round" pathLength="1" class="cl-draw"/>
        <g stroke="#2b45e6" stroke-width="2" class="cl-fade">${cens}</g>
        <path d="M28 280 H46" stroke="#2b45e6" stroke-width="3" stroke-linecap="round"/><text x="54" y="284" class="cl-s">Badany lek</text>
        <path d="M146 280 H164" stroke="var(--faint)" stroke-width="2.2" stroke-linecap="round"/><text x="172" y="284" class="cl-s">Placebo</text>
      </g></g>
      <g class="cl-cap"><ellipse cx="452" cy="404" rx="62" ry="8" fill="#0f1a3a" opacity=".10"/><g class="cl-float">
        <g transform="translate(452 352) rotate(-28)">${capsule(id, 150, 56)}</g>
      </g></g>
    </svg>`;
    return { destroy() { } };
  };
})();
