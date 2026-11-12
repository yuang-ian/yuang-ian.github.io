// Per-scene results: interactive quality-size scatter.
// Data: ./static/data/per_scene_results.json, built by tools/build_results.py.
(function () {
  var COLORS = { Monolithic: '#1f77b4', Single: '#2ca02c', L3GS: '#8c564b', LapisGS: '#ff7f0e', LiftGS: '#d62728' };
  var SYMBOLS = { Monolithic: 'circle', Single: 'triangle-down', L3GS: 'triangle-up', LapisGS: 'diamond', LiftGS: 'star' };
  var METRICS = {
    psnr: { label: 'PSNR (dB)', dec: 2, higher: true },
    ssim: { label: 'SSIM', dec: 3, higher: true },
    lpips: { label: 'LPIPS', dec: 3, higher: false }
  };
  var SIZES = { storage: 'storage', memory: 'memory' };
  var D = null;
  var state = { level: 0, size: 'storage', metric: 'ssim' };

  function entry(method, scene) { return D.values[method][scene][state.level]; }

  function plot() {
    var m = METRICS[state.metric];
    var traces = D.methods.map(function (method) {
      var x = [], y = [], text = [];
      D.datasets.forEach(function (ds) {
        ds.scenes.forEach(function (sc) {
          var e = entry(method, sc);
          if (!e) return;
          // Normalize by the largest size among the methods for this scene and level.
          var max = Math.max.apply(null, D.methods.map(function (k) {
            var o = entry(k, sc); return o ? o[state.size] : 0;
          }));
          x.push(e[state.size] / max);
          y.push(e[state.metric]);
          text.push(sc + ' (' + ds.name + ')<br>' + m.label + ': ' + e[state.metric].toFixed(m.dec) +
                    '<br>' + SIZES[state.size] + ': ' + e[state.size].toFixed(1) + ' MB');
        });
      });
      return {
        x: x, y: y, text: text, name: method, type: 'scatter', mode: 'markers',
        hovertemplate: '%{text}<extra>' + method + '</extra>',
        marker: { color: COLORS[method], symbol: SYMBOLS[method], size: method === 'LiftGS' ? 15 : 10,
                  line: { width: 1, color: '#ffffff' } }
      };
    });
    var layout = {
      xaxis: { title: 'Normalized ' + SIZES[state.size] + ' (per scene, largest method = 1)', range: [0, 1.05], zeroline: false },
      yaxis: { title: m.label + (m.higher ? '' : ' (axis reversed, lower is better)'),
               autorange: m.higher ? true : 'reversed', zeroline: false },
      margin: { t: 10, r: 10, b: 60, l: 70 },
      legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.22 },
      hovermode: 'closest', font: { size: 14 }
    };
    Plotly.react('ps-plot', traces, layout, { displayModeBar: false, responsive: true });
  }

  function controls() {
    [['level', state.level], ['size', state.size], ['metric', state.metric]].forEach(function (kv) {
      var group = document.querySelectorAll('[data-ps-' + kv[0] + ']');
      for (var i = 0; i < group.length; i++) {
        var on = String(group[i].getAttribute('data-ps-' + kv[0])) === String(kv[1]);
        group[i].className = group[i].className.replace(/\s*\b(is-info|is-selected|active)\b/g, '') +
          (group[i].tagName === 'A' ? (on ? ' active' : '') : (on ? ' is-info is-selected' : ''));
      }
    });
  }

  function render() { if (!D) return; controls(); plot(); }

  window.psSet = function (key, value) {
    state[key] = key === 'level' ? Number(value) : value;
    render();
  };

  document.addEventListener('DOMContentLoaded', function () {
    fetch('./static/data/per_scene_results.json')
      .then(function (r) { return r.json(); })
      .then(function (d) { D = d; render(); })
      .catch(function () {
        document.getElementById('ps-plot').textContent = 'Could not load the per-scene results.';
      });
  });
})();
