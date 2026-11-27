// Mini-runtime: filtros, cálculos e desenhos do painel VAAR 2027 (sem dependências além do d3)
(function () {
  const DEFAULTS = { uf: '', cidade: '', situacao: '', segmento: '', busca: '', tipo: 'Município' };
  const sources = { vaar2027: { status: 'loading', data: [] } };
  const calcs = {}, cache = {}, draws = [], onDatas = [];
  let params = { ...DEFAULTS };

  const q0 = new URLSearchParams(location.search);
  for (const k of Object.keys(DEFAULTS)) if (q0.has(k)) params[k] = q0.get(k);

  const pushURL = () => {
    const q = new URLSearchParams();
    for (const k of Object.keys(DEFAULTS)) if ((params[k] ?? '') !== DEFAULTS[k]) q.set(k, params[k] ?? '');
    history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);
  };

  function data(id) {
    if (sources[id]) return sources[id];
    const c = calcs[id];
    if (!c) return { status: 'missing', data: [] };
    if (cache[id]) return cache[id];
    const ins = c.inputs.map((i) => data(i));
    if (ins.some((i) => i.status !== 'ok')) return { status: ins.find((i) => i.status !== 'ok').status, data: null };
    let res;
    try { res = { status: 'ok', data: c.fn(...ins.map((i) => i.data)) }; }
    catch (e) { console.error(e); res = { status: 'error', data: null, message: String(e) }; }
    return (cache[id] = res);
  }

  function runDraw(name, fn) {
    document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => {
      if (el.closest('[hidden]')) return;
      try { fn(el); } catch (e) { console.error(name, e); }
    });
  }

  function render() {
    for (const k in cache) delete cache[k];
    onDatas.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    draws.forEach(([n, fn]) => runDraw(n, fn));
  }

  window.dash = {
    colors: ['var(--c1)', 'var(--c2)', 'var(--c3)'],
    data,
    calc: (id, def) => { calcs[id] = def; },
    onData: (fn) => { onDatas.push(fn); },
    draw: (name, fn) => {
      if (fn) draws.push([name, fn]);
      else draws.filter(([n]) => n === name).forEach(([n, f]) => runDraw(n, f));
    },
    params: () => ({ ...params }),
    setParams: (p) => { Object.assign(params, p); pushURL(); render(); },
    resetParams: () => { params = { ...DEFAULTS }; pushURL(); render(); },
    setLink: () => {},
    _start: () => {
      render();
      fetch('data/vaar2027_entes.json')
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then((d) => { sources.vaar2027 = { status: 'ok', data: d }; render(); })
        .catch(() => { sources.vaar2027 = { status: 'error', data: [] }; render(); });
      let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(render, 150); });
    }
  };
})();
