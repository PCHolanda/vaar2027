// Painel VAAR 2027 — cálculos, controles e desenhos
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const SEGS = ['Não habilitado – Saeb (II/III)', 'Habilitado – sem evolução em aprendizagem', 'Não habilitado – gestão (I/V)', 'Habilitado – evoluiu em aprendizagem'];
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('pt-BR'));
const pct = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
let limite = 200, sortBy = { col: 'ente', dir: 1 };

// ---------- cálculos ----------
const match = (p, r, skip = {}) => {
  const q = norm(p.busca);
  return (skip.uf || !p.uf || r.uf === p.uf) && (!p.cidade || r.codigo_ibge === p.cidade) && (!p.situacao || r.situacao === p.situacao) &&
    (skip.segmento || !p.segmento || r.segmento === p.segmento) && (!p.tipo || r.tipo === p.tipo) &&
    (!q || norm(r.ente).includes(q) || String(r.codigo_ibge).startsWith(q));
};
dash.calc('filtrados', { inputs: ['vaar2027'], fn: (entes) => { const p = dash.params(); return entes.filter((r) => match(p, r)); } });
dash.calc('kpis', {
  inputs: ['filtrados'],
  fn: (f) => {
    const total = f.length, hab = f.filter((r) => r.situacao === 'Habilitado').length, nao = total - hab;
    return [{ total, habilitados: hab, nao_habilitados: nao,
      pct_hab: total ? Math.round((hab / total) * 1000) / 10 : 0, pct_nao: total ? Math.round((nao / total) * 1000) / 10 : 0,
      oport_saeb: f.filter((r) => r.segmento === SEGS[0]).length }];
  }
});
dash.calc('por_segmento', {
  inputs: ['vaar2027'],
  fn: (entes) => {
    const p = dash.params(), base = entes.filter((r) => match(p, r, { segmento: true }));
    return SEGS.map((s) => { const n = base.filter((r) => r.segmento === s).length; return { segmento: s, entes: n, pct: base.length ? Math.round((n / base.length) * 1000) / 10 : 0 }; });
  }
});
dash.calc('por_uf', {
  inputs: ['vaar2027'],
  fn: (entes) => {
    const p = dash.params(), m = new Map();
    for (const r of entes) {
      if (!match(p, r, { uf: true })) continue;
      const o = m.get(r.uf) || { uf: r.uf, habilitados: 0, nao_habilitados: 0, total: 0 };
      r.situacao === 'Habilitado' ? o.habilitados++ : o.nao_habilitados++; o.total++; m.set(r.uf, o);
    }
    return [...m.values()].map((o) => ({ ...o, pct_nao: Math.round((o.nao_habilitados / o.total) * 1000) / 10 }))
      .sort((a, b) => b.pct_nao - a.pct_nao || a.uf.localeCompare(b.uf));
  }
});
dash.calc('por_motivo', {
  inputs: ['filtrados'],
  fn: (f) => {
    const nao = f.filter((r) => r.situacao === 'Não habilitado');
    return [['I', 'I — Gestores por critério técnico'], ['II', 'II — Participação ≥ 80% no Saeb'], ['III', 'III — Redução das desigualdades'],
      ['IV', 'IV — ICMS Educacional (estado)'], ['V', 'V — Currículo alinhado à BNCC'], ['EV', 'Sem evolução nos indicadores']]
      .map(([c, n]) => ({ codigo: c, condicionalidade: n,
        entes: nao.filter((r) => (c === 'EV' ? r.evolucao === 'Sem evolução' : String(r.cond_nao_cumpridas).split(', ').includes(c))).length }));
  }
});

dash.calc('cidades_uf', {
  inputs: ['vaar2027'],
  fn: (entes) => {
    const p = dash.params(); if (!p.uf) return [];
    return entes.filter((r) => r.uf === p.uf && r.tipo === 'Município').sort((a, b) => a.ente.localeCompare(b.ente, 'pt-BR'));
  }
});

// ---------- controles ----------
document.querySelectorAll('.vr-seg button[data-k]').forEach((b) => b.addEventListener('click', () => { limite = 200; dash.setParams({ [b.dataset.k]: b.dataset.v }); }));
document.querySelectorAll('.vr-segcard[data-seg]').forEach((c) => c.addEventListener('click', () => {
  limite = 200; dash.setParams({ segmento: dash.params().segmento === c.dataset.seg ? '' : c.dataset.seg });
}));
const ufSel = document.getElementById('f-uf'), busca = document.getElementById('f-busca');
ufSel.addEventListener('change', () => { limite = 200; dash.setParams({ uf: ufSel.value, cidade: '' }); });
dash.draw('cidades', (sel) => {
  const d = dash.data('cidades_uf'), p = dash.params(), lista = d.status === 'ok' ? d.data : [];
  const primeira = !p.uf ? 'Escolha um estado para ver as cidades' : d.status === 'ok' ? `Todas as cidades (${fmt(lista.length)})` : 'Carregando cidades…';
  sel.replaceChildren(new Option(primeira, ''), ...lista.map((r) => new Option(r.ente + (r.situacao === 'Habilitado' ? '' : ' • não habilitado'), r.codigo_ibge)));
  sel.disabled = !p.uf; sel.value = p.cidade || '';
  sel.onchange = () => { limite = 200; dash.setParams({ cidade: sel.value }); };
});
let tmr; busca.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { limite = 200; dash.setParams({ busca: busca.value.trim() }); }, 220); });
document.getElementById('f-limpar').addEventListener('click', () => { limite = 200; dash.resetParams(); });
document.getElementById('mais').addEventListener('click', () => { limite += 200; dash.draw('tabela'); dash.draw('tabela-info');
  const f = dash.data('filtrados'); document.getElementById('mais').hidden = !(f.status === 'ok' && f.data.length > limite); });
document.querySelectorAll('.vr-table th[data-sort]').forEach((th) => th.addEventListener('click', () => {
  const c = th.dataset.sort; sortBy = { col: c, dir: sortBy.col === c ? -sortBy.dir : 1 }; dash.draw('tabela');
}));
document.getElementById('csv').addEventListener('click', () => {
  const d = dash.data('filtrados'); if (d.status !== 'ok') return;
  const cols = ['uf', 'ente', 'codigo_ibge', 'tipo', 'situacao', 'segmento', 'cond_nao_cumpridas', 'evolucao', 'justificativa', 'pagina_dou'];
  const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const txt = '﻿' + cols.join(';') + '\n' + d.data.map((r) => cols.map((c) => esc(r[c])).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'vaar2027_filtro.csv';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
dash.onData(() => {
  const p = dash.params();
  ufSel.value = p.uf ?? '';
  if (document.activeElement !== busca) busca.value = p.busca ?? '';
  document.querySelectorAll('.vr-seg button[data-k]').forEach((b) => b.setAttribute('aria-pressed', String((p[b.dataset.k] ?? '') === b.dataset.v)));
  document.querySelectorAll('.vr-segcard[data-seg]').forEach((c) => c.setAttribute('aria-pressed', String((p.segmento ?? '') === c.dataset.seg)));
  if (dash.data('vaar2027').status !== 'loading') document.querySelectorAll('.dash-skeleton').forEach((el) => el.classList.remove('dash-skeleton'));
  const f = dash.data('filtrados');
  document.getElementById('mais').hidden = !(f.status === 'ok' && f.data.length > limite);
});

// ---------- números ----------
const kpi = (field, f) => (el) => { const k = dash.data('kpis'); el.textContent = k.status === 'ok' ? f(k.data[0][field]) : '—'; };
[['t-hab', 'habilitados'], ['t-total', 'total'], ['t-nao', 'nao_habilitados'], ['t-saeb', 'oport_saeb'],
 ['k-total', 'total'], ['k-hab', 'habilitados'], ['k-nao', 'nao_habilitados'], ['k-saeb', 'oport_saeb']].forEach(([n, f]) => dash.draw(n, kpi(f, fmt)));
dash.draw('k-pct', kpi('pct_nao', pct));
dash.draw('k-pcthab', kpi('pct_hab', pct));
const bar = (field) => (el) => { const k = dash.data('kpis'); el.style.width = k.status === 'ok' ? k.data[0][field] + '%' : '0'; };
dash.draw('bar-hab', bar('pct_hab'));
dash.draw('bar-nao', bar('pct_nao'));
const seg = (field, f) => (el) => { const d = dash.data('por_segmento'); const r = d.status === 'ok' ? d.data.find((x) => x.segmento === el.dataset.seg) : null; el.textContent = r ? f(r[field]) : '—'; };
dash.draw('seg-n', seg('entes', fmt));
dash.draw('seg-p', seg('pct', (v) => pct(v) + ' do filtro'));
dash.draw('sw-hab', (el) => { el.style.background = dash.colors[0]; });
dash.draw('sw-nao', (el) => { el.style.background = dash.colors[1]; });

// ---------- gráficos ----------
const tooltip = (el) => { const t = document.createElement('div'); t.className = 'vr-tip'; t.hidden = true; el.append(t); return t; };
const showTip = (tip, el, e, title, lines) => {
  tip.replaceChildren();
  const h = document.createElement('div'); h.className = 'vr-tip-h'; h.textContent = title; tip.append(h);
  for (const [a, b] of lines) { const l = document.createElement('div'); const s = document.createElement('span'); s.textContent = a + ': '; l.append(s, document.createTextNode(b)); tip.append(l); }
  tip.hidden = false; const [mx, my] = d3.pointer(e, el);
  tip.style.left = Math.max(0, Math.min(mx + 12, el.clientWidth - tip.offsetWidth - 4)) + 'px'; tip.style.top = (my + 14) + 'px';
};
const empty = (el, t) => { const p = document.createElement('p'); p.className = 'vr-empty'; p.textContent = t; el.append(p); };

dash.draw('chart-uf', (el) => {
  const d = dash.data('por_uf'); el.replaceChildren();
  if (d.status === 'error') return empty(el, 'Não foi possível carregar os dados.');
  if (d.status !== 'ok') { el.textContent = '—'; return; }
  const rows = d.data; if (!rows.length) return empty(el, 'Nenhum ente no filtro.');
  const sel = dash.params().uf || '', W = el.clientWidth || 360, bh = 16, gap = 6, left = 32;
  const svg = d3.select(el).append('svg').attr('width', W).attr('role', 'img').attr('aria-label', 'Proporção de habilitados e não habilitados por UF');
  const probe = svg.append('text').attr('class', 'vr-val').text('100,0%');
  const right = Math.ceil(probe.node().getComputedTextLength() || 44) + 12; probe.remove();
  svg.attr('height', rows.length * (bh + gap));
  const x = d3.scaleLinear().domain([0, 1]).range([left, W - right]);
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * (bh + gap)})`)
    .style('cursor', 'pointer').style('opacity', (r) => (sel && r.uf !== sel ? 0.3 : 1))
    .on('click', (e, r) => { limite = 200; dash.setParams({ uf: sel === r.uf ? '' : r.uf, cidade: '' }); });
  g.append('rect').attr('y', -gap / 2).attr('width', W).attr('height', bh + gap).style('fill', 'transparent');
  g.append('text').attr('y', bh / 2).attr('dy', '0.35em').attr('class', 'vr-lbl').text((r) => r.uf);
  g.append('rect').attr('x', x(0)).attr('height', bh).attr('rx', 4).attr('width', x(1) - x(0)).style('fill', dash.colors[1]);
  g.append('rect').attr('x', x(0)).attr('height', bh).attr('rx', 4).attr('width', (r) => Math.max(0, x(r.habilitados / r.total) - x(0))).style('fill', dash.colors[0]);
  g.append('text').attr('class', 'vr-val').attr('x', W - right + 8).attr('y', bh / 2).attr('dy', '0.35em').text((r) => pct(r.pct_nao));
  const tip = tooltip(el);
  g.on('pointermove', (e, r) => showTip(tip, el, e, r.uf, [['Habilitados', fmt(r.habilitados)], ['Não habilitados', fmt(r.nao_habilitados)], ['Não habilitados (%)', pct(r.pct_nao)]]))
   .on('pointerleave', () => { tip.hidden = true; });
});

dash.draw('chart-motivo', (el) => {
  const d = dash.data('por_motivo'); el.replaceChildren();
  if (d.status === 'error') return empty(el, 'Não foi possível carregar os dados.');
  if (d.status !== 'ok') { el.textContent = '—'; return; }
  const rows = d.data; if (!rows.some((r) => r.entes > 0)) return empty(el, 'Nenhum ente não habilitado no filtro.');
  const W = el.clientWidth || 360, bh = 12, step = 50, max = d3.max(rows, (r) => r.entes) || 1;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * step).attr('role', 'img').attr('aria-label', 'Não habilitados por condicionalidade não cumprida');
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * step})`);
  const hot = (r) => ['II', 'III', 'EV'].includes(r.codigo);
  g.append('text').attr('y', 14).attr('class', 'vr-lbl').text((r) => r.condicionalidade);
  g.append('text').attr('class', 'vr-val').attr('x', W).attr('y', 14).attr('text-anchor', 'end').text((r) => fmt(r.entes));
  g.append('rect').attr('y', 24).attr('height', bh).attr('rx', bh / 2).attr('width', W).style('fill', 'var(--cds-chart-grid)');
  g.append('rect').attr('y', 24).attr('height', bh).attr('rx', bh / 2).attr('width', (r) => (r.entes ? Math.max(bh, (r.entes / max) * W) : 0))
    .style('fill', (r) => (hot(r) ? dash.colors[1] : 'var(--cds-chart-muted)'));
  const tip = tooltip(el);
  g.on('pointermove', (e, r) => showTip(tip, el, e, r.condicionalidade, [['Entes não habilitados', fmt(r.entes)]])).on('pointerleave', () => { tip.hidden = true; });
});

// ---------- tabela ----------
dash.draw('tabela', (tb) => {
  const d = dash.data('filtrados'); tb.replaceChildren();
  const msg = (t) => { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 8; td.className = 'vr-empty'; td.textContent = t; };
  if (d.status === 'error') return msg('Não foi possível carregar a lista.');
  if (d.status !== 'ok') return msg('Carregando…');
  if (!d.data.length) return msg('Nenhum ente atende aos filtros.');
  const { col, dir } = sortBy;
  const rows = [...d.data].sort((a, b) => {
    const va = a[col], vb = b[col];
    const c = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR');
    return c * dir || a.ente.localeCompare(b.ente, 'pt-BR');
  }).slice(0, limite);
  const segCls = (s) => (s.startsWith('Não habilitado – Saeb') ? 'bad' : s.startsWith('Não') ? 'mut' : s.includes('sem evolução') ? 'warn' : 'ok');
  const chip = (td, t, cls) => { const s = document.createElement('span'); s.className = 'vr-chip ' + cls; s.textContent = t; td.append(s); };
  for (const r of rows) {
    const tr = tb.insertRow(); tr.title = r.justificativa;
    const cell = (t, cls) => { const td = tr.insertCell(); if (cls) td.className = cls; td.textContent = t; return td; };
    const ub = document.createElement('span'); ub.className = 'vr-uf'; ub.textContent = r.uf; cell('').append(ub);
    cell(r.ente, 'vr-name');
    chip(cell(''), r.situacao, r.situacao === 'Habilitado' ? 'ok' : 'bad');
    chip(cell(''), r.segmento, segCls(r.segmento));
    cell(r.cond_nao_cumpridas); cell(r.evolucao);
    cell(r.codigo_ibge, 'vr-mono'); cell(String(r.pagina_dou), 'vr-mono');
  }
});
dash.draw('tabela-info', (el) => {
  const d = dash.data('filtrados');
  el.textContent = d.status === 'ok' ? `Mostrando ${fmt(Math.min(limite, d.data.length))} de ${fmt(d.data.length)} entes` : '—';
});
