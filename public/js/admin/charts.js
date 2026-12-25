import { el } from './dom.js?v=20261225k';

const NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

const shortDate = (dayStr) => {
  const parts = String(dayStr || '').split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : dayStr;
};

export function renderTimeSeriesChart(daily) {
  if (!Array.isArray(daily) || !daily.length) {
    return el('div', { class: 'chart-empty', text: 'Chưa có dữ liệu thống kê trong khoảng thời gian đã chọn.' });
  }
  const hasAny = daily.some((d) => d.pageviews > 0 || d.sessions > 0 || d.leads > 0 || d.ctaClicks > 0);
  if (!hasAny) {
    return el(
      'div',
      { class: 'chart-empty' },
      el('strong', { text: 'Chưa có dữ liệu trong khoảng thời gian này.' }),
      el('div', { class: 'field-hint', style: 'margin-top:6px', text: 'Dữ liệu sẽ tự động hiển thị khi khách truy cập chấp nhận thống kê ẩn danh hoặc gửi biểu mẫu tư vấn.' })
    );
  }

  const W = 760;
  const H = 250;
  const pad = { top: 18, right: 20, bottom: 34, left: 42 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const maxVal = Math.max(
    4,
    ...daily.map((d) => Math.max(d.pageviews || 0, d.sessions || 0, d.leads || 0))
  );
  const niceMax = Math.ceil(maxVal / 4) * 4;

  const xAt = (i) =>
    daily.length === 1 ? pad.left + innerW / 2 : pad.left + (i / (daily.length - 1)) * innerW;
  const yAt = (v) => pad.top + innerH - (v / niceMax) * innerH;

  const svg = svgEl('svg', {
    class: 'svg-chart',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': 'Biểu đồ xu hướng lượt xem trang, phiên truy cập và yêu cầu tư vấn theo ngày',
  });

  const defs = svgEl('defs');
  const grad = svgEl('linearGradient', { id: 'ms-area-pv', x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#168BEB', 'stop-opacity': '0.24' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#168BEB', 'stop-opacity': '0.01' })
  );
  defs.append(grad);
  svg.append(defs);

  // Grid lines & Y-axis labels
  for (let step = 0; step <= 4; step += 1) {
    const val = Math.round((niceMax * step) / 4);
    const y = yAt(val);
    svg.append(
      svgEl('line', {
        x1: pad.left,
        y1: y,
        x2: W - pad.right,
        y2: y,
        stroke: step === 0 ? '#C7D8E6' : '#E7F0F7',
        'stroke-width': 1,
      })
    );
    const t = svgEl('text', {
      x: pad.left - 8,
      y: y + 4,
      'text-anchor': 'end',
      fill: '#637789',
      'font-size': 11,
      'font-family': 'inherit',
    });
    t.textContent = String(val);
    svg.append(t);
  }

  // Area for pageviews
  const pvPts = daily.map((d, i) => [xAt(i), yAt(d.pageviews || 0)]);
  const areaD = [
    `M ${pvPts[0][0].toFixed(1)} ${(pad.top + innerH).toFixed(1)}`,
    ...pvPts.map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`),
    `L ${pvPts[pvPts.length - 1][0].toFixed(1)} ${(pad.top + innerH).toFixed(1)}`,
    'Z',
  ].join(' ');
  svg.append(svgEl('path', { d: areaD, fill: 'url(#ms-area-pv)' }));

  const drawSeries = (key, color, width = 2.2) => {
    const pts = daily.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d[key] || 0).toFixed(1)}`).join(' ');
    svg.append(
      svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: color,
        'stroke-width': width,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      })
    );
  };

  drawSeries('pageviews', '#168BEB', 2.4);
  drawSeries('sessions', '#12A6C7', 2);
  drawSeries('leads', '#F28C45', 2);

  // X-axis date ticks with guaranteed spacing so labels never overlap
  const minGap = 56;
  const tickIndices = [];
  const lastIdx = daily.length - 1;
  const lastX = xAt(lastIdx);
  let prevX = -Infinity;
  for (let i = 0; i <= lastIdx; i += 1) {
    const x = xAt(i);
    if (i === 0) {
      tickIndices.push(0);
      prevX = x;
    } else if (i === lastIdx) {
      if (lastX - prevX >= 36 || tickIndices.length === 1) tickIndices.push(lastIdx);
    } else if (x - prevX >= minGap && lastX - x >= minGap) {
      tickIndices.push(i);
      prevX = x;
    }
  }
  tickIndices.forEach((i) => {
    const anchor = daily.length === 1 ? 'middle' : i === 0 ? 'start' : i === lastIdx ? 'end' : 'middle';
    const lbl = svgEl('text', {
      x: xAt(i),
      y: H - 10,
      'text-anchor': anchor,
      fill: '#637789',
      'font-size': 11,
      'font-family': 'inherit',
    });
    lbl.textContent = shortDate(daily[i].day);
    svg.append(lbl);
  });

  // Interactive hover cursor & tooltip
  const focusLine = svgEl('line', {
    x1: 0,
    y1: pad.top,
    x2: 0,
    y2: pad.top + innerH,
    stroke: '#123F61',
    'stroke-width': 1,
    'stroke-dasharray': '3 3',
    opacity: 0,
  });
  const dotPv = svgEl('circle', { r: 4, fill: '#168BEB', stroke: '#fff', 'stroke-width': 2, opacity: 0 });
  const dotSs = svgEl('circle', { r: 3.5, fill: '#12A6C7', stroke: '#fff', 'stroke-width': 1.5, opacity: 0 });
  const dotLd = svgEl('circle', { r: 3.5, fill: '#F28C45', stroke: '#fff', 'stroke-width': 1.5, opacity: 0 });
  svg.append(focusLine, dotPv, dotSs, dotLd);

  const tooltip = el('div', { class: 'chart-tooltip', hidden: true });
  const hitW = daily.length === 1 ? innerW : innerW / (daily.length - 1);

  daily.forEach((d, i) => {
    const x = xAt(i);
    const rect = svgEl('rect', {
      x: Math.max(pad.left, x - hitW / 2),
      y: pad.top,
      width: Math.max(8, hitW),
      height: innerH,
      fill: 'transparent',
      style: 'cursor:crosshair',
    });
    rect.addEventListener('mouseenter', () => {
      focusLine.setAttribute('x1', String(x));
      focusLine.setAttribute('x2', String(x));
      focusLine.setAttribute('opacity', '0.55');
      dotPv.setAttribute('cx', String(x));
      dotPv.setAttribute('cy', String(yAt(d.pageviews || 0)));
      dotPv.setAttribute('opacity', '1');
      dotSs.setAttribute('cx', String(x));
      dotSs.setAttribute('cy', String(yAt(d.sessions || 0)));
      dotSs.setAttribute('opacity', '1');
      dotLd.setAttribute('cx', String(x));
      dotLd.setAttribute('cy', String(yAt(d.leads || 0)));
      dotLd.setAttribute('opacity', '1');
      tooltip.hidden = false;
      tooltip.style.left = `${(x / W) * 100}%`;
      tooltip.style.top = `${Math.max(12, (yAt(Math.max(d.pageviews, d.sessions, d.leads)) / H) * 100)}%`;
      tooltip.replaceChildren(
        el('div', { style: 'font-weight:700;margin-bottom:2px', text: `Ngày ${shortDate(d.day)}` }),
        el('div', { text: `Lượt xem: ${d.pageviews} · Phiên: ${d.sessions}` }),
        el('div', { text: `CTA: ${d.ctaClicks} · Leads: ${d.leads}` })
      );
    });
    rect.addEventListener('mouseleave', () => {
      focusLine.setAttribute('opacity', '0');
      dotPv.setAttribute('opacity', '0');
      dotSs.setAttribute('opacity', '0');
      dotLd.setAttribute('opacity', '0');
      tooltip.hidden = true;
    });
    svg.append(rect);
  });

  const legend = el(
    'div',
    { class: 'chart-legend' },
    el('span', { class: 'chart-legend-item' }, el('i', { class: 'chart-dot', style: 'background:#168BEB' }), 'Lượt xem trang (Pageviews)'),
    el('span', { class: 'chart-legend-item' }, el('i', { class: 'chart-dot', style: 'background:#12A6C7' }), 'Phiên truy cập (Sessions)'),
    el('span', { class: 'chart-legend-item' }, el('i', { class: 'chart-dot', style: 'background:#F28C45' }), 'Yêu cầu tư vấn (Leads)')
  );

  return el('div', { class: 'chart-wrap' }, svg, tooltip, legend);
}

export function renderBreakdownBars(items, opts = {}) {
  const { labelMap = {}, color = 'linear-gradient(90deg, var(--primary), var(--cyan))', emptyText = 'Chưa có dữ liệu ghi nhận.' } = opts;
  if (!Array.isArray(items) || !items.length) {
    return el('div', { class: 'chart-empty', text: emptyText });
  }
  const total = Math.max(1, items.reduce((s, x) => s + (Number(x.count) || 0), 0));
  const maxN = Math.max(1, ...items.map((x) => Number(x.count) || 0));

  return el(
    'div',
    { class: 'bar-chart' },
    ...items.map((x) => {
      const label = labelMap[x.key] || x.key || '—';
      const count = Number(x.count) || 0;
      const pct = Math.round((count / total) * 100);
      return el(
        'div',
        { class: 'bar-row' },
        el('span', { title: label, style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: label }),
        el('div', { class: 'bar-track' }, el('div', { class: 'bar-fill', style: `width:${Math.round((count / maxN) * 100)}%;background:${color}` })),
        el('span', { class: 'tabular', style: 'text-align:right;white-space:nowrap', text: `${count} (${pct}%)` })
      );
    })
  );
}

export function renderFunnelChart(funnel) {
  if (!Array.isArray(funnel) || !funnel.length || funnel.every((f) => !f.count)) {
    return el('div', { class: 'chart-empty', text: 'Chưa có dữ liệu phễu chuyển đổi.' });
  }
  const maxN = Math.max(1, ...funnel.map((f) => Number(f.count) || 0));
  return el(
    'div',
    { class: 'funnel-list' },
    ...funnel.map((f, idx) => {
      const count = Number(f.count) || 0;
      const prev = idx > 0 ? Number(funnel[idx - 1].count) || 0 : 0;
      const stepPct = idx === 0 ? '' : prev > 0 ? ` · ${Math.round((count / prev) * 100)}%` : ' · —';
      const barPct = count > 0 ? Math.max(4, Math.round((count / maxN) * 100)) : 0;
      return el(
        'div',
        { class: 'funnel-row' },
        el('span', { style: 'font-weight:600;color:var(--primary-dark)', text: f.step }),
        el('div', { class: 'funnel-bar-track' }, el('div', { class: 'funnel-bar-fill', style: `width:${barPct}%` })),
        el('span', { class: 'tabular muted', style: 'text-align:right', text: `${count}${stepPct}` })
      );
    })
  );
}
