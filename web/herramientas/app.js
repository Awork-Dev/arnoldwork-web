(function(){
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  var r05 = function(n){ return Math.round(n * 2) / 2; };            // al medio kilo
  var kg  = function(n){
    var v = Math.round(n * 100) / 100;
    var t = v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return t.replace('.', ',') + ' kg';
  };
  var dec = function(n, d){ return n.toFixed(d).replace('.', ','); };
  var miles = function(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var num = function(id){ return parseFloat($(id).value); };
  var ent = function(id){ var v = $(id).value; return v === '' ? NaN : parseInt(v, 10); };
  var each = function(list, fn){ Array.prototype.forEach.call(list, fn); };
  var est = function(w, r){ return r <= 1 ? w : (w * (1 + r / 30) + w * 36 / (37 - r)) / 2; }; // Epley + Brzycki

  /* ---------- guardar en el móvil (si se puede) ---------- */
  var LS = (function(){ try{ var k = 'aw.t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; }catch(e){ return null; } })();
  function sget(k){ if(!LS) return null; try{ return LS.getItem('aw.' + k); }catch(e){ return null; } }
  function sset(k, v){ if(!LS) return; try{ LS.setItem('aw.' + k, v); }catch(e){} }
  function tiene(sel, v){ if(sel.tagName !== 'SELECT') return true; for(var i = 0; i < sel.options.length; i++){ if(sel.options[i].value === v) return true; } return false; }

  // Cada página puede llevar solo algunas herramientas: lo que no está en la página se salta.
  var TITULO = document.title;
  function on(id, ev, fn){ var el = $(id); if(el) el.addEventListener(ev, fn); }
  var CALCS = [];
  function recalc(){ CALCS.forEach(function(f){ try{ f(); }catch(e){} }); }
  function reg(fn, ids){
    if(!ids.every(function(id){ return $(id); })) return;
    CALCS.push(fn);
    ids.forEach(function(id){ $(id).addEventListener('input', fn); $(id).addEventListener('change', fn); });
  }

  each(document.querySelectorAll('[data-keep]'), function(el){
    var v = sget('f.' + el.id);
    if(v !== null && tiene(el, v)) el.value = v;
    var save = function(){ sset('f.' + el.id, el.value); };
    el.addEventListener('input', save); el.addEventListener('change', save);
  });
  var SYNC = {};
  each(document.querySelectorAll('[data-sync]'), function(el){
    var k = el.getAttribute('data-sync');
    (SYNC[k] = SYNC[k] || []).push(el);
  });
  Object.keys(SYNC).forEach(function(k){
    var v = sget('s.' + k);
    if(v !== null) SYNC[k].forEach(function(el){ if(tiene(el, v)) el.value = v; });
    SYNC[k].forEach(function(el){
      var go = function(){
        SYNC[k].forEach(function(o){ if(o !== el && tiene(o, el.value)) o.value = el.value; });
        sset('s.' + k, el.value);
        recalc();
      };
      el.addEventListener('input', go); el.addEventListener('change', go);
    });
  });

  /* ---------- sonido y pantalla encendida ---------- */
  var ctx = null;
  function audio(){
    try{ ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if(ctx.state === 'suspended') ctx.resume(); }catch(e){}
    return ctx;
  }
  function beep(freq, dur, when, vol){
    var c = audio(); if(!c) return;
    try{
      var t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }catch(e){}
  }
  function pita(){
    [0, 0.28, 0.56].forEach(function(t){ beep(880, 0.18, t); });
    if(navigator.vibrate){ try{ navigator.vibrate([200, 100, 200]); }catch(e){} }
  }
  var wl = null, locks = {};
  function pedirLuz(){
    if(!('wakeLock' in navigator) || wl) return;
    navigator.wakeLock.request('screen').then(function(l){
      wl = l; l.addEventListener('release', function(){ wl = null; });
    }).catch(function(){});
  }
  function luz(nombre, on){
    locks[nombre] = on;
    var alguno = Object.keys(locks).some(function(k){ return locks[k]; });
    if(alguno) pedirLuz();
    else if(wl){ try{ wl.release(); }catch(e){} wl = null; }
  }
  document.addEventListener('visibilitychange', function(){
    if(document.visibilityState === 'visible' && Object.keys(locks).some(function(k){ return locks[k]; })) pedirLuz();
  });

  /* ---------- compartir como imagen ---------- */
  function descargar(blob, nombre){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function tarjeta(o){
    var T = window.AW_T || function(s){ return s; };
    o.titulo = T(o.titulo); o.sub = T(o.sub); o.grande = T(o.grande); o.lineas = (o.lineas || []).map(T);
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
    var x = c.getContext('2d');
    function ajusta(txt, max, px, peso, fam){
      x.font = peso + ' ' + px + 'px ' + fam;
      while(x.measureText(txt).width > max && px > 20){ px -= 4; x.font = peso + ' ' + px + 'px ' + fam; }
    }
    function pinta(){
      x.fillStyle = '#0A0A0A'; x.fillRect(0, 0, 1080, 1080);
      x.strokeStyle = 'rgba(244,242,239,0.05)'; x.lineWidth = 2;
      for(var y = 48; y < 1080; y += 48){ x.beginPath(); x.moveTo(0, y); x.lineTo(1080, y); x.stroke(); }
      x.fillStyle = '#DE3A3A'; x.fillRect(0, 0, 1080, 16);
      var img = document.querySelector('.brand img');
      try{ x.drawImage(img, 80, 84, 60, 78); }catch(e){}
      x.textBaseline = 'alphabetic';
      x.font = '60px "Archivo Black", Impact, sans-serif';
      x.fillStyle = '#F4F2EF'; x.fillText('Arnold', 160, 150);
      var w = x.measureText('Arnold').width;
      x.fillStyle = '#DE3A3A'; x.fillText('Work', 160 + w, 150);

      x.fillStyle = '#A9A9A9'; ajusta(o.titulo.toUpperCase(), 920, 38, '700', 'Archivo, sans-serif');
      x.fillText(o.titulo.toUpperCase(), 80, 300);
      x.fillStyle = '#F4F2EF'; ajusta(o.grande, 920, 150, '400', '"Archivo Black", Impact, sans-serif');
      x.fillText(o.grande, 76, 460);
      x.fillStyle = '#DE3A3A'; ajusta(o.sub, 920, 40, '700', 'Archivo, sans-serif');
      x.fillText(o.sub, 80, 530);
      x.fillStyle = '#F4F2EF';
      (o.lineas || []).slice(0, 5).forEach(function(l, i){
        ajusta(l, 920, 40, '500', 'Archivo, sans-serif');
        x.fillText(l, 80, 650 + i * 64);
      });
      x.fillStyle = 'rgba(244,242,239,0.3)'; x.fillRect(80, 960, 920, 2);
      x.fillStyle = '#A9A9A9'; x.font = '600 32px Archivo, sans-serif';
      x.fillText('arnoldwork.com/herramientas · gratis y sin registro', 80, 1012);
      x.font = '600 24px Archivo, sans-serif'; x.fillStyle = '#F4F2EF';
      x.fillText('Made with love from Mallorca', 80, 1054);
    }
    // Todo en el mismo toque (toDataURL es inmediato): si se espera a toBlob o a las fuentes,
    // el iPhone bloquea el menú de compartir y no se llega a enviar.
    pinta();
    var bin = atob(c.toDataURL('image/png').split(',')[1]), bytes = new Uint8Array(bin.length);
    for(var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var b = new Blob([bytes], { type: 'image/png' });
    var f = null;
    try{ f = new File([b], o.archivo, { type: 'image/png' }); }catch(e){}
    if(f && navigator.canShare && navigator.canShare({ files: [f] })){
      navigator.share({ files: [f], title: o.titulo }).catch(function(e){
        if(!e || e.name !== 'AbortError') descargar(b, o.archivo);
      });
    } else descargar(b, o.archivo);
  }
  // Las fuentes de la tarjeta se cargan de antemano para que estén listas al pulsar.
  if(document.fonts && document.fonts.load){
    try{ document.fonts.load('60px "Archivo Black"'); document.fonts.load('700 38px Archivo'); document.fonts.load('500 40px Archivo'); }catch(e){}
  }

  /* ---------- 1RM ---------- */
  var PCT = [95, 90, 85, 80, 75, 70, 65, 60];
  var REPS_PCT = { 95:'2', 90:'3-4', 85:'5-6', 80:'7-8', 75:'9-10', 70:'11-12', 65:'14-15', 60:'17-18' };
  var ultRM = null;

  function calcRM(){
    var w = parseFloat($('rmPeso').value), reps = parseInt($('rmReps').value, 10);
    var out = $('rmOut'), sub = $('rmSub'), warn = $('rmWarn'), tabla = $('rmTabla');
    ultRM = null;
    if(!(w > 0) || !(reps >= 1) || reps > 36){
      out.textContent = '—'; out.appendChild(sub);
      sub.textContent = 'Escribe tus datos arriba';
      warn.hidden = true; tabla.hidden = true; return;
    }
    var rm = est(w, reps);
    ultRM = { rm: rm, w: w, reps: reps };
    out.textContent = kg(r05(rm));
    out.appendChild(sub);
    sub.textContent = reps === 1 ? 'Ese es tu máximo real de hoy' : 'Máximo estimado a partir de ' + reps + ' repeticiones';

    if(reps > 12){
      warn.hidden = false;
      warn.textContent = 'Por encima de 12 repeticiones la estimación se dispara. Para saber tu máximo de verdad, prueba con una serie de 3 a 6.';
    } else { warn.hidden = true; }

    var tb = tabla.querySelector('tbody');
    tb.innerHTML = '';
    PCT.forEach(function(p){
      var tr = document.createElement('tr');
      var c1 = document.createElement('td'); c1.textContent = p + ' %';
      var c2 = document.createElement('td'); c2.textContent = kg(r05(rm * p / 100));
      var c3 = document.createElement('td'); c3.textContent = REPS_PCT[p];
      tr.appendChild(c1); tr.appendChild(c2); tr.appendChild(c3);
      tb.appendChild(tr);
    });
    tabla.hidden = false;
  }
  reg(calcRM, ['rmPeso', 'rmReps']);
  on('rmShare', 'click', function(){
    if(!ultRM) return;
    var rm = ultRM.rm;
    tarjeta({
      titulo: 'Mi máximo estimado (1RM)',
      grande: kg(r05(rm)),
      sub: 'Con ' + kg(ultRM.w) + ' × ' + ultRM.reps + (ultRM.reps === 1 ? ' repetición' : ' repeticiones'),
      lineas: [
        '90 %  →  ' + kg(r05(rm * .9)) + '  ·  3-4 reps',
        '80 %  →  ' + kg(r05(rm * .8)) + '  ·  7-8 reps',
        '70 %  →  ' + kg(r05(rm * .7)) + '  ·  11-12 reps'
      ],
      archivo: 'mi-1rm-arnoldwork.png'
    });
  });

  /* ---------- ¿subo peso? ---------- */
  function calcSubir(){
    var w = num('sPeso'), rg = $('sRango').value.split('-'), lo = +rg[0], hi = +rg[1];
    var inc = parseFloat($('sTipo').value);
    var r1 = ent('sR1'), r2 = ent('sR2'), r3 = ent('sR3');
    var tag = $('sTag'), big = $('sBig'), txt = $('sTxt');
    var pon = function(t, cls, b, x){ tag.textContent = t; tag.className = 'vtag ' + cls; big.textContent = b; txt.innerHTML = x; };
    if(!(w > 0) || isNaN(r3)){
      pon('—', '', '—', 'Mete al menos el peso y las repeticiones de tu última sesión.'); return;
    }
    var maquina = inc === 1, mancu = inc === 2;
    var paso = mancu ? 1 : (inc === 5 ? 2.5 : 2.5);
    var peso = function(v){ return kg(v) + (mancu ? ' por mancuerna' : ''); };
    var baja10 = Math.max(paso, Math.round(w * 0.9 / paso) * paso);

    if(r3 >= hi){
      var saltos = r3 >= hi + 4 ? 2 : 1;
      var nuevo = maquina ? (saltos === 2 ? 'Dos placas más' : 'Una placa más') : peso(w + inc * saltos);
      pon('SUBE', 'up', nuevo,
        'Has hecho <strong>' + r3 + ' repeticiones</strong>, el techo de tu rango de ' + lo + ' a ' + hi + '. ' +
        (saltos === 2 ? 'Te ha sobrado mucho, así que puedes dar dos saltos de golpe. ' : '') +
        'Con el peso nuevo espera hacer unas ' + lo + ' o ' + (lo + 1) + ': es normal bajar de repeticiones. Cuando vuelvas a llegar a ' + hi + ', subes otra vez.');
      return;
    }
    if(r3 < lo){
      if(!isNaN(r2) && r2 < lo){
        pon('BAJA', 'down', maquina ? 'Baja una o dos placas' : peso(baja10),
          'Dos sesiones seguidas por debajo de ' + lo + ' repeticiones: ese peso todavía te queda grande. ' +
          'Baja un 10 %, vuelve a construir hasta ' + hi + ' repeticiones y sube de nuevo. No es retroceder, es tomar carrerilla.');
      } else {
        pon('MANTÉN', 'hold', maquina ? 'Mismo peso' : peso(w),
          'Esta vez te has quedado en ' + r3 + ', por debajo de ' + lo + '. Una mala sesión la tiene cualquiera: repite el peso. Si la próxima vuelve a quedarse corta, baja un 10 %.');
      }
      return;
    }
    if(!isNaN(r1) && !isNaN(r2) && r3 <= r2 && r2 <= r1){
      pon('ESTANCADO', 'down', maquina ? 'Mismo peso' : peso(w),
        'Tres sesiones sin sumar ni una repetición. Antes de tocar el peso, repasa lo básico: <strong>duermes 7 horas o más, comes proteína suficiente y descansas entre sesiones</strong>. ' +
        'Si todo eso está en orden, baja un 10 %' + (maquina ? '' : ' (' + peso(baja10) + ')') + ' y vuelve a subir desde ahí.');
      return;
    }
    var bien = (!isNaN(r2) && r3 > r2) ? 'Vas bien: ' + (r3 - r2 === 1 ? 'una repetición más' : (r3 - r2) + ' repeticiones más') + ' que la sesión anterior. ' : '';
    pon('MANTÉN', 'hold', maquina ? 'Mismo peso' : peso(w),
      bien + 'Estás dentro de tu rango. Mismo peso y busca <strong>' + (r3 + 1) + ' repeticiones</strong> la próxima vez. Cuando llegues a ' + hi + ', subes.');
  }
  reg(calcSubir, ['sPeso', 'sRango', 'sTipo', 'sR1', 'sR2', 'sR3']);

  /* ---------- ¿cómo de fuerte soy? ---------- */
  var STD = {
    h: { sq: [0.75, 1.25, 1.5, 2.25, 2.75], bp: [0.5, 0.75, 1.0, 1.5, 1.9], dl: [1.0, 1.5, 1.75, 2.5, 3.0] },
    m: { sq: [0.5, 0.75, 1.0, 1.5, 1.9],    bp: [0.25, 0.5, 0.65, 1.0, 1.3], dl: [0.6, 1.0, 1.25, 1.75, 2.25] }
  };
  var LVL = ['Empezando', 'Principiante', 'Novato', 'Intermedio', 'Avanzado', 'Élite'];
  var LIFTS = [ { k: 'sq', n: 'Sentadilla', id: 'fSq' }, { k: 'bp', n: 'Press banca', id: 'fBp' }, { k: 'dl', n: 'Peso muerto', id: 'fDl' } ];
  var ultNivel = null;

  function calcNivel(){
    var sx = $('fSexo').value, bw = num('fPeso'), out = $('fOut');
    out.innerHTML = ''; ultNivel = null;
    if(!(bw > 0)){ out.innerHTML = '<p class="vtxt">Escribe tu peso corporal.</p>'; return; }
    var total = 0, idxs = [], lineas = [];
    LIFTS.forEach(function(L){
      var k = num(L.id + 'K'), r = ent(L.id + 'R');
      var box = document.createElement('div'); box.className = 'lv';
      if(!(k > 0) || !(r >= 1)){
        box.innerHTML = '<div class="lv-h"><b>' + L.n + '</b><span style="color:var(--chalk-dim)">sin datos</span></div>';
        out.appendChild(box); return;
      }
      var e = est(k, Math.min(r, 12)), ratio = e / bw, t = STD[sx][L.k], idx = 0;
      t.forEach(function(v){ if(ratio >= v) idx++; });
      total += e; idxs.push(idx);
      var pos;
      if(ratio < t[0]) pos = 0;
      else if(idx >= 5) pos = Math.min(5, 4 + (ratio - t[4]) / (t[4] * 0.2));
      else pos = (idx - 1) + (ratio - t[idx - 1]) / (t[idx] - t[idx - 1]);
      var segs = '';
      for(var i = 0; i < 5; i++) segs += '<i' + (i < idx ? ' class="on"' : '') + '></i>';
      var falta = idx < 5
        ? 'Te faltan <strong style="color:var(--chalk)">' + kg(Math.max(0.5, r05(t[idx] * bw - e))) + '</strong> de máximo para ' + LVL[idx + 1] + '.'
        : 'Nivel élite. Muy poca gente llega aquí sin años de trabajo.';
      box.innerHTML =
        '<div class="lv-h"><b>' + L.n + ' · ' + kg(r05(e)) + ' <small style="font-family:Archivo;color:var(--chalk-dim);font-size:.85rem">(' + dec(ratio, 2) + ' × tu peso)</small></b><span>' + LVL[idx] + '</span></div>' +
        '<div class="lv-bar">' + segs + '<em style="left:calc(' + (pos / 5 * 100) + '% - 1px)"></em></div>' +
        '<div class="lv-s"><span>Principiante</span><span>Novato</span><span>Intermedio</span><span>Avanzado</span><span>Élite</span></div>' +
        '<p>' + falta + '</p>';
      out.appendChild(box);
      lineas.push(L.n + ': ' + kg(r05(e)) + ' · ' + LVL[idx]);
    });
    if(idxs.length){
      var media = Math.floor(idxs.reduce(function(a, b){ return a + b; }, 0) / idxs.length);
      var s = document.createElement('p'); s.className = 'lv-sum';
      s.innerHTML = 'Tu nivel general: <strong style="color:var(--amber)">' + LVL[media] + '</strong>' +
        (idxs.length === 3 ? ' · Total de los tres: <strong>' + kg(r05(total)) + '</strong> (' + dec(total / bw, 2) + ' × tu peso)' : '');
      out.appendChild(s);
      ultNivel = { nivel: LVL[media], total: total, n: idxs.length, lineas: lineas };
    }
  }
  reg(calcNivel, ['fSexo', 'fPeso', 'fSqK', 'fSqR', 'fBpK', 'fBpR', 'fDlK', 'fDlR']);
  on('fShare', 'click', function(){
    if(!ultNivel) return;
    tarjeta({
      titulo: 'Mi nivel de fuerza',
      grande: ultNivel.nivel,
      sub: ultNivel.n === 3 ? 'Total de los tres básicos: ' + kg(r05(ultNivel.total)) : 'Según mis básicos',
      lineas: ultNivel.lineas,
      archivo: 'mi-nivel-arnoldwork.png'
    });
  });

  /* ---------- discos ---------- */
  var DISCOS = [25, 20, 15, 10, 5, 2.5, 1.25];
  var DISCOS_LB = [45, 35, 25, 10, 5, 2.5];   // los de un gimnasio americano
  var LB = 0.45359237;
  var unidad = function(){ return $('dUnidad') ? $('dUnidad').value : 'kg'; };
  var enLb = function(){ return unidad() !== 'kg'; };   // discos en libras (en «lb» y en «mixto»)
  var lb = function(n){ return String(Math.round(n * 100) / 100).replace('.', ',') + ' lb'; };

  function montar(porLado){
    var quedan = porLado, usados = [];
    (enLb() ? DISCOS_LB : DISCOS).forEach(function(d){
      while(quedan >= d - 0.001){ usados.push(d); quedan = Math.round((quedan - d) * 1000) / 1000; }
    });
    return { usados: usados, sobra: quedan };
  }

  function calcDiscos(){
    var total = parseFloat($('dTotal').value);
    if(unidad() === 'mix') return calcMixto(total);
    var L = enLb(), u = L ? lb : kg;
    var barra = parseFloat($(L ? 'dBarraLb' : 'dBarra').value);
    var out = $('dOut'), sub = $('dSub'), cont = $('dPlates'), warn = $('dWarn');
    cont.innerHTML = '';
    if(!(total > 0)){
      out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Por lado';
      warn.hidden = true; return;
    }
    var porLado = barra === 0 ? total : (total - barra) / 2;
    if(porLado < 0){
      out.textContent = '—'; out.appendChild(sub);
      sub.textContent = 'Por lado';
      warn.hidden = false;
      warn.textContent = 'La barra sola ya pesa ' + u(barra) + '. Sube el peso total.';
      return;
    }
    var m = montar(porLado);
    var real = barra + (barra === 0 ? m.usados.reduce(function(a,b){return a+b;},0)
                                    : m.usados.reduce(function(a,b){return a+b;},0) * 2);
    out.textContent = u(porLado - m.sobra);
    out.appendChild(sub);
    sub.textContent = (barra === 0 ? 'Discos por lado' : 'Por lado, más la barra de ' + u(barra)) +
      (L ? ' · total ' + lb(real) + ' ≈ ' + kg(real * LB) : '');

    if(!m.usados.length){
      cont.textContent = 'Solo la barra.';
    } else {
      m.usados.forEach(function(d){
        var el = document.createElement('div');
        var dk = L ? d * LB : d;   // el tamaño del dibujo, según lo que pesa de verdad
        el.className = 'disc' + (dk < 5 ? ' s' : '');
        el.style.height = (28 + Math.min(25, dk) * 1.6) + 'px';
        el.textContent = String(d).replace('.', ',');
        el.title = d + (L ? ' lb' : ' kg');
        cont.appendChild(el);
      });
    }
    if(m.sobra > 0.001){
      warn.hidden = false;
      warn.textContent = 'Con discos normales no sale exacto: lo más cerca son ' + u(real) + ' en total.';
    } else { warn.hidden = true; }
  }
  // Mixto: total y barra en kilos; los discos, los que haya en el gimnasio, de kilos y de libras mezclados.
  // Se busca la combinación que más se acerca al peso pedido (y, a igualdad, la de menos discos).
  var HAY = [['kg', 25], ['kg', 20], ['kg', 15], ['kg', 10], ['kg', 5], ['kg', 2.5], ['kg', 1.25],
    ['lb', 45], ['lb', 35], ['lb', 25], ['lb', 10], ['lb', 5], ['lb', 2.5]];
  var claveHay = function(h){ return h[1] + h[0]; };
  function hayMarcados(){
    return HAY.filter(function(h){ var c = document.querySelector('#dHay input[value="' + claveHay(h) + '"]'); return c && c.checked; });
  }
  function mejorCombinacion(objKg, discos){
    // Mochila en decenas de gramos: para cada suma posible, el menor número de discos que la consigue.
    var pesos = discos.map(function(h){ return Math.round((h[0] === 'lb' ? h[1] * LB : h[1]) * 100); });
    var obj = Math.round(objKg * 100), tope = obj + Math.max.apply(null, pesos.concat([0]));
    var n = new Array(tope + 1).fill(Infinity), de = new Array(tope + 1).fill(-1); n[0] = 0;
    for(var s = 1; s <= tope; s++) pesos.forEach(function(p, i){
      if(p <= s && n[s - p] + 1 < n[s]){ n[s] = n[s - p] + 1; de[s] = i; }
    });
    // Como en la sala: dentro de ±0,5 kg por lado (1 kg en total), la de menos discos; si nada cae tan cerca, la más cercana.
    var mejor = -1, cerca = 50;
    for(s = 0; s <= tope; s++) if(n[s] < Infinity && Math.abs(s - obj) <= cerca){
      if(mejor < 0 || n[s] < n[mejor] || (n[s] === n[mejor] && Math.abs(s - obj) < Math.abs(mejor - obj))) mejor = s;
    }
    if(mejor < 0){
      mejor = 0;
      for(s = 0; s <= tope; s++) if(n[s] < Infinity){
        var d = Math.abs(s - obj), dm = Math.abs(mejor - obj);
        if(d < dm || (d === dm && n[s] < n[mejor])) mejor = s;
      }
    }
    var usados = [];
    for(s = mejor; s > 0; s -= pesos[de[s]]) usados.push(discos[de[s]]);
    return usados.sort(function(a, b){ return (b[0] === 'lb' ? b[1] * LB : b[1]) - (a[0] === 'lb' ? a[1] * LB : a[1]); });
  }
  function calcMixto(total){
    var barra = parseFloat($('dBarra').value), out = $('dOut'), sub = $('dSub'), cont = $('dPlates'), warn = $('dWarn');
    cont.innerHTML = ''; warn.hidden = true;
    if(!(total > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Por lado'; return; }
    var ladoKg = barra === 0 ? total : (total - barra) / 2;
    if(ladoKg < 0){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Por lado'; warn.hidden = false; warn.textContent = 'La barra sola ya pesa ' + kg(barra) + '. Sube el peso total.'; return; }
    var discos = hayMarcados();
    if(!discos.length){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Por lado'; warn.hidden = false; warn.textContent = 'Marca arriba los discos que hay en tu gimnasio.'; return; }
    var usados = mejorCombinacion(ladoKg, discos);
    var aKg = function(h){ return h[0] === 'lb' ? h[1] * LB : h[1]; };
    var lado = usados.reduce(function(t, h){ return t + aKg(h); }, 0);
    var real = Math.round((barra + (barra === 0 ? 1 : 2) * lado) * 10) / 10;
    out.textContent = kg(Math.round(lado * 10) / 10); out.appendChild(sub);
    sub.textContent = 'Por lado' + (barra ? ', más la barra de ' + kg(barra) : '') + ' · total ' + kg(real) + ' · los de libras van marcados con «lb»';
    if(!usados.length) cont.textContent = 'Solo la barra.';
    usados.forEach(function(h){
      var el = document.createElement('div'), dk = aKg(h);
      el.className = 'disc' + (dk < 5 ? ' s' : '') + (h[0] === 'lb' ? ' lb' : ''); el.style.height = (28 + Math.min(25, dk) * 1.6) + 'px';
      el.innerHTML = String(h[1]).replace('.', ',') + '<small>' + h[0] + '</small>'; el.title = h[1] + ' ' + h[0]; cont.appendChild(el);
    });
    // Menos de 1 kg de diferencia no se nota en la sala: solo se avisa si es más.
    if(Math.abs(real - total) > 1){ warn.hidden = false; warn.textContent = 'Con discos en libras no sale exacto: lo más cerca son ' + kg(real) + ' en total (pediste ' + kg(total) + ').'; }
  }
  // Cambiar de unidad convierte el peso escrito (redondeado a lo que se puede montar) y cambia las barras.
  function unidadDiscos(convertir){
    // El total y la barra van en libras solo en «lb»; en «kg» y en «mixto», en kilos.
    var L = unidad() === 'lb', t = parseFloat($('dTotal').value), antes = sget('dUnidad') === 'lb';
    $('dBarra').hidden = L; $('dBarraLb').hidden = !L; $('dHay').hidden = unidad() !== 'mix';
    $('dTotalL').textContent = 'Peso total (' + (L ? 'lb' : 'kg') + ')';
    $('dBarra').parentNode.querySelector('label').setAttribute('for', L ? 'dBarraLb' : 'dBarra');
    if(convertir && t > 0 && L !== antes) $('dTotal').value = L ? Math.round(t / LB / 5) * 5 : Math.round(t * LB / 2.5) * 2.5;
    sset('dUnidad', $('dUnidad').value);
  }
  if($('dHay')){
    // Qué discos hay: se recuerda en este móvil. Por defecto, todos.
    var guardados = (sget('dHay') || '').split(',').filter(Boolean);
    HAY.forEach(function(h){
      var l = document.createElement('label'), c = document.createElement('input');
      c.type = 'checkbox'; c.value = claveHay(h); c.checked = !guardados.length || guardados.indexOf(c.value) >= 0;
      c.addEventListener('change', function(){ sset('dHay', hayMarcados().map(claveHay).join(',') || 'ninguno'); calcDiscos(); });
      l.appendChild(c); l.appendChild(document.createTextNode(' ' + String(h[1]).replace('.', ',') + ' ' + h[0])); $('dHay').appendChild(l);
    });
  }
  if($('dUnidad')){
    if(sget('dUnidad') === 'lb' || sget('dUnidad') === 'mix'){ $('dUnidad').value = sget('dUnidad'); unidadDiscos(false); }
    on('dUnidad', 'change', function(){ unidadDiscos(true); calcDiscos(); });
  }
  reg(calcDiscos, ['dTotal', 'dBarra', 'dBarraLb']);

  /* ---------- series de aproximación ---------- */
  var PLAN_WU = {
    hip: [[0.5, 8], [0.7, 4], [0.85, 1]],
    hd:  [[0.4, 8], [0.6, 5], [0.75, 3], [0.85, 2], [0.92, 1]]
  };
  function calcCalent(){
    var W = num('cPeso'), bar = parseFloat($('cBarra').value), tipo = $('cTipo').value;
    var tb = $('cTabla').querySelector('tbody'); tb.innerHTML = '';
    var fila = function(a, b, c, d, cls){
      var tr = document.createElement('tr'); if(cls) tr.className = cls;
      [a, b, c, d].forEach(function(v){ var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      tb.appendChild(tr);
    };
    var lado = function(t){ var m = montar((t - bar) / 2); return m.usados.length ? m.usados.map(function(d){ return String(d).replace('.', ','); }).join(' + ') : 'solo la barra'; };
    if(!(W > 0)){ fila('—', 'Escribe tu peso de trabajo', '', ''); return; }
    if(W <= bar + 5){ fila('1', kg(bar), '10', 'solo la barra'); fila('Efectiva', kg(W), '', lado(W), 'eff'); return; }
    var n = 1, prev = bar;
    fila(String(n++), kg(bar), '10', 'solo la barra');
    PLAN_WU[tipo].forEach(function(p){
      var t = bar + Math.round((W * p[0] - bar) / 2.5) * 2.5;
      if(t <= prev || t >= W) return;
      fila(String(n++), kg(t), String(p[1]), lado(t));
      prev = t;
    });
    var m = montar((W - bar) / 2);
    fila('Efectiva', kg(W), tipo === 'hd' ? 'serie pesada' : 'tu rango', m.sobra > 0.001 ? lado(W) + ' (no exacto)' : lado(W), 'eff');
  }
  reg(calcCalent, ['cPeso', 'cBarra', 'cTipo']);

  /* ---------- calorías y macros ---------- */
  var OBJ = {
    def: { adj: -0.20, p: 2.2, n: 'Perder grasa' },
    rec: { adj: -0.10, p: 2.0, n: 'Recomposición' },
    man: { adj: 0,     p: 1.8, n: 'Mantener' },
    vol: { adj: 0.10,  p: 1.8, n: 'Ganar músculo' }
  };
  var ultMac = null;
  function calcMacros(){
    var sx = $('mSexo').value, edad = num('mEdad'), p = num('mPeso'), h = num('mAltura'), act = num('mAct'), ok = $('mObj').value;
    var out = $('mOut'), sub = $('mSub'), warn = $('mWarn'), tiles = $('mTiles'), dia = $('mDia');
    ultMac = null; tiles.innerHTML = ''; dia.textContent = ''; warn.hidden = true;
    if(!(edad > 0) || !(p > 0) || !(h > 0)){
      out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Rellena edad, peso y altura'; return;
    }
    var avisos = [];
    if(edad < 18 && (ok === 'def' || ok === 'rec')){
      ok = 'man';
      avisos.push('Con menos de 18 años no te propongo comer por debajo de lo que gastas: estás creciendo y lo necesitas para entrenar. Te enseño las calorías para mantener. Si te preocupa tu peso, háblalo con tu médico.');
    }
    var o = OBJ[ok];
    var bmr = 10 * p + 6.25 * h - 5 * edad + (sx === 'h' ? 5 : -161);
    var tdee = bmr * act;
    var kcal = tdee * (1 + o.adj);
    var suelo = Math.max(bmr, sx === 'h' ? 1500 : 1200);
    if(kcal < suelo){
      kcal = suelo;
      avisos.push('He subido las calorías a un mínimo razonable: por debajo de esto no te lo recomiendo sin alguien que te siga de cerca.');
    }
    kcal = Math.round(kcal / 10) * 10;
    var pr = Math.round(Math.min(p * o.p, 230));
    var gr = Math.round(Math.max(0.8 * p, kcal * 0.25 / 9));
    gr = Math.min(gr, Math.round(kcal * 0.35 / 9));
    var hc = Math.max(0, Math.round((kcal - pr * 4 - gr * 9) / 4));

    out.textContent = miles(kcal) + ' kcal';
    out.appendChild(sub);
    sub.textContent = 'Al día · tu mantenimiento son unas ' + miles(Math.round(tdee / 10) * 10) + ' kcal';
    if(avisos.length){ warn.hidden = false; warn.textContent = avisos.join(' '); }

    [['Proteína', pr, dec(pr / p, 1) + ' g por kg'], ['Hidratos', hc, Math.round(hc * 4 / kcal * 100) + ' % de las calorías'], ['Grasa', gr, Math.round(gr * 9 / kcal * 100) + ' % de las calorías']]
      .forEach(function(m){
        var d = document.createElement('div');
        d.innerHTML = '<p class="k">' + m[0] + '</p><b>' + m[1] + ' g</b><span>' + m[2] + '</span>';
        tiles.appendChild(d);
      });

    var dif = kcal - tdee, sem = dif * 7 / 7700;
    var ritmo = Math.abs(sem) < 0.05
      ? 'Con esto deberías mantener el peso.'
      : 'Ritmo esperado: unos <strong>' + (sem > 0 ? '+' : '−') + dec(Math.abs(sem), 2) + ' kg por semana</strong>.' +
        (sem < 0 ? ' Si pierdes más de un 1 % de tu peso a la semana, come un poco más: estarías perdiendo músculo también.' : ' Si subes más rápido, recorta un poco: el resto sería grasa.');

    var resto = pr - 3 * 6.5 - 15 - 25, pollo = 0, batido = 0, atun = 0;
    if(resto > 0){ pollo = Math.min(3, Math.floor(resto / 33)); resto -= pollo * 33; }
    if(resto > 8){ batido = Math.min(2, Math.ceil(resto / 24)); resto -= batido * 24; }
    if(resto > 8){ atun = Math.ceil(resto / 20); }
    var trozos = ['3 huevos'];
    if(pollo) trozos.push(pollo + (pollo === 1 ? ' filete' : ' filetes') + ' de pollo de 150 g');
    trozos.push('un yogur proteico');
    if(batido) trozos.push(batido === 1 ? 'un batido de proteína' : batido + ' batidos de proteína');
    if(atun) trozos.push(atun === 1 ? 'una lata de atún' : atun + ' latas de atún');
    /* Cada trozo en su <span>: así el traductor lo reconoce aunque cambien las cantidades. */
    var lista = trozos.slice(0, -1).map(function(t){ return '<span>' + t + '</span>'; }).join(', ') + ' y <span>' + trozos[trozos.length - 1] + '</span>';
    dia.innerHTML = ritmo + '<br><br>¿Cómo se ve la proteína en el plato? Un día que llega a unos ' + pr + ' g sería, por ejemplo: ' + lista +
      ', más lo que aportan el pan, el arroz y las legumbres del resto de comidas.';

    ultMac = { kcal: kcal, pr: pr, hc: hc, gr: gr, obj: o.n };
  }
  reg(calcMacros, ['mSexo', 'mEdad', 'mPeso', 'mAltura', 'mAct', 'mObj']);
  on('mShare', 'click', function(){
    if(!ultMac) return;
    tarjeta({
      titulo: 'Mis calorías y macros',
      grande: miles(ultMac.kcal) + ' kcal',
      sub: 'Al día · objetivo: ' + ultMac.obj.toLowerCase(),
      lineas: ['Proteína: ' + ultMac.pr + ' g', 'Hidratos: ' + ultMac.hc + ' g', 'Grasa: ' + ultMac.gr + ' g'],
      archivo: 'mis-macros-arnoldwork.png'
    });
  });

  /* ---------- grasa corporal y FFMI ---------- */
  var CAT_BF = {
    h: [[6, 'Muy bajo: nivel de competición, difícil de mantener'], [14, 'Atlético'], [18, 'En forma'], [25, 'Dentro de la media'], [999, 'Por encima de la media']],
    m: [[14, 'Muy bajo: nivel de competición, difícil de mantener'], [21, 'Atlético'], [25, 'En forma'], [32, 'Dentro de la media'], [999, 'Por encima de la media']]
  };
  var CAT_FFMI = {
    h: [[18, 'por debajo de la media'], [20, 'en la media'], [22, 'por encima de la media: se nota que entrenas'], [25, 'muy musculado'], [99, 'por encima de 25 es rarísimo sin ayudas']],
    m: [[15, 'por debajo de la media'], [17, 'en la media'], [19, 'por encima de la media: se nota que entrenas'], [22, 'muy musculada'], [99, 'por encima de 22 es rarísimo sin ayudas']]
  };
  var busca = function(t, v){ for(var i = 0; i < t.length; i++){ if(v < t[i][0]) return t[i][1]; } return t[t.length - 1][1]; };
  function calcGrasa(){
    var sx = $('gSexo').value, p = num('gPeso'), h = num('gAltura'), cu = num('gCuello'), ci = num('gCintura'), ca = num('gCadera');
    var out = $('gOut'), sub = $('gSub'), warn = $('gWarn'), tabla = $('gTabla');
    $('gCaderaF').hidden = sx !== 'm';
    $('gCinturaL').textContent = sx === 'm' ? 'Cintura, en la parte más estrecha (cm)' : 'Cintura, a la altura del ombligo (cm)';
    warn.hidden = true; tabla.hidden = true;
    var falta = !(p > 0) || !(h > 0) || !(cu > 0) || !(ci > 0) || (sx === 'm' && !(ca > 0));
    var bf = NaN;
    if(!falta){
      if(sx === 'h' && ci > cu) bf = 495 / (1.0324 - 0.19077 * Math.log10(ci - cu) + 0.15456 * Math.log10(h)) - 450;
      if(sx === 'm' && ci + ca > cu) bf = 495 / (1.29579 - 0.35004 * Math.log10(ci + ca - cu) + 0.22100 * Math.log10(h)) - 450;
    }
    if(falta || !(bf > 2 && bf < 60)){
      out.textContent = '—'; out.appendChild(sub); sub.textContent = '';
      if(!falta){ warn.hidden = false; warn.textContent = 'Con esas medidas no sale un resultado creíble. Revisa que el cuello y la cintura estén bien medidos.'; }
      else sub.textContent = 'Rellena todas las medidas';
      return;
    }
    out.textContent = dec(bf, 1) + ' %';
    out.appendChild(sub);
    sub.textContent = busca(CAT_BF[sx], bf);
    var hm = h / 100, grasa = p * bf / 100, magra = p - grasa;
    var ffmi = magra / (hm * hm), ffmiN = ffmi + 6.1 * (1.8 - hm);
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    [['Masa magra', kg(Math.round(magra * 10) / 10)], ['Masa grasa', kg(Math.round(grasa * 10) / 10)],
     ['FFMI', dec(ffmi, 1)], ['FFMI ajustado a tu altura', dec(ffmiN, 1) + ' · ' + busca(CAT_FFMI[sx], ffmiN)]]
      .forEach(function(r){
        var tr = document.createElement('tr');
        var a = document.createElement('td'); a.textContent = r[0];
        var b = document.createElement('td'); b.textContent = r[1];
        tr.appendChild(a); tr.appendChild(b); tb.appendChild(tr);
      });
    tabla.hidden = false;
  }
  reg(calcGrasa, ['gSexo', 'gPeso', 'gAltura', 'gCuello', 'gCintura', 'gCadera']);

  /* ---------- volumen semanal ---------- */
  var MUSC = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Femoral', 'Glúteo', 'Gemelos', 'Abdomen'];
  var vol = (function(){
    try{ var a = JSON.parse(sget('vol') || 'null'); if(a && a.length === MUSC.length) return a.map(function(v){ return Math.max(0, Math.min(40, v | 0)); }); }catch(e){}
    return MUSC.map(function(){ return 0; });
  })();
  var estadoVol = function(v){
    if(v === 0) return ['sin series', ''];
    if(v < 6) return ['bajo: solo mantienes', ''];
    if(v < 10) return ['justo: corto para crecer', ''];
    if(v <= 20) return ['en rango', 'ok'];
    return ['mucho: vigila la recuperación', 'hi'];
  };
  function pintaVol(){
    var cont = $('vList'); cont.innerHTML = '';
    MUSC.forEach(function(m, i){
      var v = vol[i], e = estadoVol(v);
      var row = document.createElement('div'); row.className = 'vrow';
      row.innerHTML = '<b>' + m + '</b>' +
        '<div class="stp"><button type="button" aria-label="Una serie menos de ' + m + '">−</button><output aria-live="polite">' + v + '</output><button type="button" aria-label="Una serie más de ' + m + '">+</button></div>' +
        '<div><div class="vmeter"><span class="band"></span><span class="fill ' + e[1] + '" style="width:' + (Math.min(v, 25) / 25 * 100) + '%"></span></div></div>' +
        '<span class="vlab">' + e[0] + '</span>';
      var bs = row.querySelectorAll('button');
      bs[0].addEventListener('click', function(){ vol[i] = Math.max(0, vol[i] - 1); guardaVol(); });
      bs[1].addEventListener('click', function(){ vol[i] = Math.min(40, vol[i] + 1); guardaVol(); });
      cont.appendChild(row);
    });
    var total = vol.reduce(function(a, b){ return a + b; }, 0);
    var res = $('vRes');
    if(!total){ res.innerHTML = 'Pulsa <strong>+</strong> para apuntar tus series de la semana.'; return; }
    var enR = vol.filter(function(v){ return v >= 10 && v <= 20; }).length;
    var cortos = MUSC.filter(function(m, i){ return vol[i] > 0 && vol[i] < 10; });
    var sobr = MUSC.filter(function(m, i){ return vol[i] > 20; });
    var txt = '<strong>' + total + ' series</strong> a la semana. ' + enR + ' de ' + MUSC.length + ' músculos en rango.';
    if(cortos.length) txt += ' Se quedan cortos: ' + cortos.join(', ').toLowerCase() + '.';
    if(sobr.length) txt += ' Van sobrados: ' + sobr.join(', ').toLowerCase() + '.';
    res.innerHTML = txt;
  }
  function guardaVol(){ sset('vol', JSON.stringify(vol)); pintaVol(); }
  on('vReset', 'click', function(){ vol = MUSC.map(function(){ return 0; }); guardaVol(); });

  /* ---------- fechas (las usan el cuaderno y otras herramientas) ---------- */
  var hoyISO = function(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var partes = function(s){ var p = s.split('-'); return [+p[0], +p[1] - 1, +p[2]]; };

  /* ---------- cronómetro ---------- */
  var total = 90, queda = 90, id = null;

  function pinta(){
    var m = Math.floor(queda / 60), s = queda % 60;
    $('tOut').textContent = m + ':' + (s < 10 ? '0' + s : s);
    document.title = id ? (m + ':' + (s < 10 ? '0' + s : s) + ' · descanso') : TITULO;
  }
  function para(){ if(id){ clearInterval(id); id = null; } $('tGo').textContent = 'Empezar'; luz('t', false); }
  function tic(){
    queda--;
    if(queda <= 0){ queda = 0; pinta(); para(); pita(); queda = total; setTimeout(pinta, 1500); return; }
    pinta();
  }
  on('tGo', 'click', function(){
    if(id){ para(); pinta(); return; }
    if(queda <= 0) queda = total;
    audio();
    id = setInterval(tic, 1000);
    $('tGo').textContent = 'Pausa';
    luz('t', true);
    pinta();
  });
  on('tReset', 'click', function(){ para(); queda = total; pinta(); });
  if($('tPresets')) each($('tPresets').querySelectorAll('button'), function(b){
    b.addEventListener('click', function(){
      each($('tPresets').querySelectorAll('button'), function(x){ x.classList.remove('on'); });
      b.classList.add('on');
      total = parseInt(b.getAttribute('data-s'), 10);
      para(); queda = total; pinta();
    });
  });

  /* ---------- tempo ---------- */
  var tp = null;
  function faseTxt(n, cls){ var f = $('pFase'); f.textContent = n; f.className = 'tempo-ph' + (cls ? ' ' + cls : ''); }
  function barra(v, cls){ var b = $('pBar'); b.style.width = (v * 100) + '%'; b.className = cls || ''; }
  function leeTempo(){
    var g = function(id, lo, hi, def){ var v = parseInt($(id).value, 10); return isNaN(v) ? def : Math.max(lo, Math.min(hi, v)); };
    var fases = [
      { n: 'Baja',   s: g('pBaja', 1, 10, 4),  pos: function(x){ return 1 - x; }, f: 520 },
      { n: 'Pausa',  s: g('pAbajo', 0, 5, 0),  pos: function(){ return 0; },      f: 660 },
      { n: 'Sube',   s: g('pSube', 1, 10, 4),  pos: function(x){ return x; },     f: 880, cls: 'sube' },
      { n: 'Arriba', s: g('pArriba', 0, 5, 0), pos: function(){ return 1; },      f: 660 }
    ].filter(function(f){ return f.s > 0; });
    return { fases: fases, ciclo: fases.reduce(function(a, f){ return a + f.s; }, 0), reps: g('pReps', 1, 30, 8) };
  }
  function paraTempo(msg){
    if(tp){ cancelAnimationFrame(tp.raf); tp = null; }
    $('pGo').textContent = 'Empezar'; luz('p', false);
    if(msg) faseTxt(msg);
  }
  function frameTempo(){
    if(!tp) return;
    var e = (performance.now() - tp.t0) / 1000, C = tp.cfg;
    if(e < 3){
      var n = Math.ceil(3 - e);
      if(tp.last !== 'c' + n){ tp.last = 'c' + n; beep(440, 0.12, 0, 0.3); }
      faseTxt(String(n)); barra(1);
      $('pRep').textContent = '0 / ' + C.reps;
    } else {
      var e2 = e - 3, rep = Math.floor(e2 / C.ciclo);
      if(rep >= C.reps){
        [0, 0.25, 0.5].forEach(function(t){ beep(880, 0.18, t); });
        $('pRep').textContent = C.reps + ' / ' + C.reps;
        barra(1); paraTempo('Hecho'); tp = null; return;
      }
      var dentro = e2 - rep * C.ciclo, acc = 0, fi = 0;
      while(fi < C.fases.length - 1 && dentro >= acc + C.fases[fi].s){ acc += C.fases[fi].s; fi++; }
      var F = C.fases[fi], x = (dentro - acc) / F.s, seg = Math.floor(dentro - acc);
      var key = rep + '-' + fi, keyS = key + '-' + seg;
      if(tp.last !== key && tp.lastS !== keyS){ beep(F.f, 0.14, 0, 0.35); }
      else if(tp.lastS !== keyS){ beep(1200, 0.04, 0, 0.08); }
      tp.last = key; tp.lastS = keyS;
      faseTxt(F.n + (F.s > 1 ? ' · ' + (F.s - seg) : ''), F.cls);
      barra(F.pos(Math.min(1, x)), F.cls);
      $('pRep').textContent = (rep + 1) + ' / ' + C.reps;
    }
    tp.raf = requestAnimationFrame(frameTempo);
  }
  on('pGo', 'click', function(){
    if(tp){
      var hechas = parseInt($('pRep').textContent, 10) || 0;
      paraTempo(hechas > 0 ? 'Parado en la ' + hechas : 'Parado');
      return;
    }
    audio();
    tp = { t0: performance.now(), cfg: leeTempo(), last: null, lastS: null, raf: 0 };
    $('pGo').textContent = 'Parar'; luz('p', true);
    frameTempo();
  });
  function prepTempo(){ if(tp) return; var C = leeTempo(); $('pRep').textContent = '0 / ' + C.reps; faseTxt('Preparado'); barra(1); }
  reg(prepTempo, ['pBaja', 'pAbajo', 'pSube', 'pArriba', 'pReps']);

  /* ---------- RIR y RPE ---------- */
  // Tabla de RPE de Mike Tuchscherer: % del máximo según repeticiones + repeticiones que sobraban (en medios).
  var RPE_T = [100, 97.8, 95.5, 93.9, 92.2, 90.7, 89.2, 87.8, 86.3, 85.0, 83.7, 82.4, 81.1, 79.9, 78.6, 77.4,
               76.2, 75.1, 73.9, 72.3, 70.7, 69.4, 68.0, 66.7, 65.3, 64.0, 62.6, 61.3, 59.9, 58.6, 57.2];
  var rpePct = function(reps, rpe){
    var i = Math.round((reps - 1 + (10 - rpe)) * 2);
    return RPE_T[Math.max(0, Math.min(RPE_T.length - 1, i))] / 100;
  };
  var rpeTxt = function(v){ return String(v).replace('.', ','); };
  function calcRpe(){
    var w = num('rpPeso'), r = ent('rpReps'), e = parseFloat($('rpRpe').value);
    var r2 = ent('rpReps2'), e2 = parseFloat($('rpRpe2').value);
    var out = $('rpOut'), sub = $('rpSub'), warn = $('rpWarn'), tabla = $('rpTabla');
    warn.hidden = true; tabla.hidden = true;
    if(!(w > 0) || !(r >= 1) || !(r2 >= 1)){
      out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Rellena las dos series'; return;
    }
    r = Math.min(r, 12); r2 = Math.min(r2, 12);
    var e1 = w / rpePct(r, e);
    var obj = e1 * rpePct(r2, e2);
    out.textContent = kg(r05(obj)); out.appendChild(sub);
    var sobran = 10 - e2;
    sub.textContent = r2 + (r2 === 1 ? ' repetición' : ' repeticiones') + ' a RPE ' + rpeTxt(e2) +
      (sobran > 0 ? ' (que te sobren ' + rpeTxt(sobran) + ')' : ' (al fallo)') + ' · tu máximo estimado: ' + kg(r05(e1));
    if(r + 10 - e > 10){ warn.hidden = false; warn.textContent = 'Con tantas repeticiones y tanto margen la estimación pierde precisión. Para calcular bien, usa una serie de 3 a 8 repeticiones a RPE 8 o más.'; }
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    [1, 2, 3, 4, 5, 6, 8, 10, 12].forEach(function(n){
      var tr = document.createElement('tr');
      var c = document.createElement('td'); c.textContent = n; tr.appendChild(c);
      [10, 9, 8, 7].forEach(function(p){ var td = document.createElement('td'); td.textContent = kg(r05(e1 * rpePct(n, p))); tr.appendChild(td); });
      tb.appendChild(tr);
    });
    tabla.hidden = false;
  }
  reg(calcRpe, ['rpPeso', 'rpReps', 'rpRpe', 'rpReps2', 'rpRpe2']);

  /* ---------- puntos DOTS y Wilks ---------- */
  var poli = function(c, x){ var s = 0; for(var i = c.length - 1; i >= 0; i--) s = s * x + c[i]; return s; };
  var DOTS = {
    h: { c: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093], lo: 40, hi: 210 },
    m: { c: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706], lo: 40, hi: 150 }
  };
  var WILKS = {
    h: { c: [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-06, -1.291e-08], lo: 40, hi: 201.9 },
    m: { c: [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 4.731582e-05, -9.054e-08], lo: 26.51, hi: 154.53 }
  };
  var coef = function(t, bw){ return 500 / poli(t.c, Math.max(t.lo, Math.min(t.hi, bw))); };
  var ultPts = null;
  function calcPuntos(){
    var sx = $('dtSexo').value, bw = num('dtPeso'), tot = num('dtTotal');
    var out = $('dtOut'), sub = $('dtSub'), tabla = $('dtTabla'), txt = $('dtTxt');
    tabla.hidden = true; txt.textContent = ''; ultPts = null;
    if(!(bw > 0) || !(tot > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete tu peso y tu total'; return; }
    var d = tot * coef(DOTS[sx], bw), w = tot * coef(WILKS[sx], bw);
    out.textContent = dec(d, 1); out.appendChild(sub);
    sub.textContent = 'Puntos DOTS con ' + kg(tot) + ' de total pesando ' + kg(bw);
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    [['DOTS', dec(d, 1)], ['Wilks', dec(w, 1)], ['Total / peso corporal', dec(tot / bw, 2) + ' ×']].forEach(function(r){
      var tr = document.createElement('tr');
      r.forEach(function(v){ var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      tb.appendChild(tr);
    });
    tabla.hidden = false;
    var ref = d < 250 ? 'Estás construyendo la base: aquí se sube rápido.'
      : d < 325 ? 'Buen nivel de gimnasio: ya se nota que entrenas en serio.'
      : d < 400 ? 'Muy fuerte para alguien que no compite.'
      : d < 475 ? 'Nivel de competición regional o nacional.'
      : 'Nivel de campeonatos. Poquísima gente llega aquí.';
    txt.innerHTML = '<strong>' + ref + '</strong> DOTS es la fórmula que usa hoy la mayoría de federaciones; Wilks es la clásica. Sirven para comparar a gente de distinto peso: a igual total, quien pesa menos puntúa más.';
    ultPts = { d: d, w: w, tot: tot, bw: bw };
  }
  reg(calcPuntos, ['dtSexo', 'dtPeso', 'dtTotal']);
  on('dtShare', 'click', function(){
    if(!ultPts) return;
    tarjeta({ titulo: 'Mis puntos de fuerza', grande: dec(ultPts.d, 1) + ' DOTS', sub: 'Total ' + kg(ultPts.tot) + ' pesando ' + kg(ultPts.bw),
      lineas: ['Wilks: ' + dec(ultPts.w, 1), 'Total / peso: ' + dec(ultPts.tot / ultPts.bw, 2) + ' ×'], archivo: 'mis-puntos-arnoldwork.png' });
  });

  /* ---------- ¿cuánto músculo puedo ganar? ---------- */
  // Medias de Lyle McDonald para hombres (kg de músculo por año); en mujeres, la mitad.
  var MUS_ANO = [[9, 11], [4.5, 5.5], [2.25, 2.75], [1, 1.5], [0.5, 1]];
  var ultMus = null;
  function calcMusculo(){
    var sx = $('muSexo').value, h = num('muAltura'), a = parseInt($('muAnos').value, 10);
    var out = $('muOut'), sub = $('muSub'), tabla = $('muTabla'), txt = $('muTxt');
    tabla.hidden = true; txt.textContent = ''; ultMus = null;
    if(!(h > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete tu altura'; return; }
    var f = sx === 'm' ? 0.5 : 1;
    var rango = function(i){ var r = MUS_ANO[Math.min(i, MUS_ANO.length - 1)]; return [r[0] * f, r[1] * f]; };
    var fmt = function(r){ return dec(r[0], 1).replace(',0', '') + ' a ' + dec(r[1], 1).replace(',0', '') + ' kg'; };
    var este = rango(a);
    out.textContent = fmt(este); out.appendChild(sub);
    sub.textContent = 'de músculo en los próximos 12 meses · unos ' + dec(este[0] / 12, 2).replace(/0$/, '') + ' a ' + dec(este[1] / 12, 2).replace(/0$/, '') + ' kg al mes';
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    var acu = [0, 0];
    for(var i = 0; i < 5; i++){
      var r = rango(a + i); acu = [acu[0] + r[0], acu[1] + r[1]];
      var tr = document.createElement('tr');
      [(i === 0 ? 'Este año' : 'Dentro de ' + i + (i === 1 ? ' año' : ' años')), fmt(r), fmt(acu)].forEach(function(v){
        var td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
      });
      tb.appendChild(tr);
    }
    tabla.hidden = false;
    var hm = h / 100, ffmiMax = sx === 'm' ? 20 : 24, grasa = sx === 'm' ? 0.18 : 0.10;
    var magra = ffmiMax * hm * hm, total = magra / (1 - grasa);
    txt.innerHTML = 'El techo a largo plazo para tu altura ronda los <strong>' + Math.round(magra) + ' kg de masa magra</strong>: con un ' +
      Math.round(grasa * 100) + ' % de grasa pesarías unos <strong>' + Math.round(total) + ' kg</strong> y se te vería muy musculad' + (sx === 'm' ? 'a' : 'o') +
      '. Llegar ahí lleva muchos años y la mayoría de la gente se queda por debajo. Si la báscula sube mucho más rápido que esto, lo que sobra es grasa, no músculo.';
    ultMus = { r: este, sx: sx };
  }
  reg(calcMusculo, ['muSexo', 'muAltura', 'muAnos']);
  on('muShare', 'click', function(){
    if(!ultMus) return;
    tarjeta({ titulo: 'Músculo que puedo ganar este año', grande: dec(ultMus.r[0], 1).replace(',0', '') + '-' + dec(ultMus.r[1], 1).replace(',0', '') + ' kg',
      sub: 'Sin ayudas, entrenando y comiendo bien', lineas: ['Lo demás es grasa o promesas.'], archivo: 'mi-musculo-arnoldwork.png' });
  });

  /* ---------- generador de rutina ---------- */
  var EJ = {
    sq:  { gym: 'Sentadilla con barra', casa: 'Sentadilla goblet con mancuerna', t: 'b' },
    rdl: { gym: 'Peso muerto rumano con barra', casa: 'Peso muerto rumano con mancuernas', t: 'b' },
    bp:  { gym: 'Press banca con barra', casa: 'Press banca con mancuernas', t: 'b' },
    inc: { gym: 'Press inclinado con mancuernas', casa: 'Press inclinado con mancuernas', t: 'b' },
    ohp: { gym: 'Press militar con barra', casa: 'Press militar con mancuernas, sentado', t: 'b' },
    row: { gym: 'Remo con barra', casa: 'Remo con mancuerna a una mano', t: 'b' },
    lat: { gym: 'Jalón al pecho', casa: 'Dominadas (o pullover con mancuerna si no tienes barra)', t: 'b' },
    cab: { gym: 'Remo en polea baja', casa: 'Remo con dos mancuernas en banco inclinado', t: 'a' },
    leg: { gym: 'Prensa de piernas', casa: 'Sentadilla búlgara con mancuernas', t: 'u' },
    lun: { gym: 'Zancadas con mancuernas', casa: 'Zancadas con mancuernas', t: 'u' },
    ht:  { gym: 'Hip thrust con barra', casa: 'Hip thrust con mancuerna apoyado en el banco', t: 'b' },
    lc:  { gym: 'Curl femoral en máquina', casa: 'Puente de isquios con los talones en el banco', t: 'a' },
    lr:  { gym: 'Elevaciones laterales con mancuernas', casa: 'Elevaciones laterales con mancuernas', t: 'a' },
    bi:  { gym: 'Curl de bíceps con barra', casa: 'Curl de bíceps con mancuernas', t: 'a' },
    tri: { gym: 'Extensión de tríceps en polea', casa: 'Press francés con mancuernas', t: 'a' },
    calf:{ gym: 'Elevación de gemelos de pie', casa: 'Gemelos a una pierna con mancuerna', t: 'a' },
    core:{ gym: 'Plancha abdominal', casa: 'Plancha abdominal', t: 'c' }
  };
  var DIAS = {
    fa: ['Cuerpo completo A', ['sq', 'bp', 'row', 'lr', 'lc', 'core']],
    fb: ['Cuerpo completo B', ['rdl', 'ohp', 'lat', 'lun', 'bi', 'tri']],
    ta: ['Torso A', ['bp', 'row', 'ohp', 'lat', 'bi', 'tri']],
    pa: ['Pierna A', ['sq', 'rdl', 'leg', 'lc', 'calf', 'core']],
    tb: ['Torso B', ['inc', 'lat', 'cab', 'lr', 'bi', 'tri']],
    pb: ['Pierna B', ['rdl', 'lun', 'ht', 'lc', 'calf', 'core']],
    em: ['Empuje', ['bp', 'ohp', 'inc', 'lr', 'tri']],
    ti: ['Tirón', ['rdl', 'lat', 'row', 'cab', 'bi']],
    pi: ['Pierna', ['sq', 'leg', 'lc', 'ht', 'calf', 'core']]
  };
  var SEMANA = {
    2: [['fa', 'fb'], 'Cuerpo completo dos veces: lunes y jueves, por ejemplo. Deja al menos dos días entre sesiones.'],
    3: [['fa', 'fb', 'fa'], 'Cuerpo completo en días alternos (lunes, miércoles y viernes). Una semana haces A-B-A y la siguiente B-A-B.'],
    4: [['ta', 'pa', 'tb', 'pb'], 'Torso y pierna, dos veces cada uno: por ejemplo lunes, martes, jueves y viernes.'],
    5: [['ta', 'pa', 'em', 'ti', 'pb'], 'Torso y pierna al principio de la semana, y empuje, tirón y pierna al final.'],
    6: [['em', 'ti', 'pi', 'em', 'ti', 'pi'], 'Empuje, tirón y pierna, dos vueltas por semana, con un día de descanso.']
  };
  var ultRut = '';
  function seriesDe(k, i, avanz, nom){
    var t = EJ[k].t;
    if(t === 'c') return '3 × 30-45 s';
    var s = avanz && i < 2 ? 4 : 3;
    if(t === 'b') return s + ' × ' + (i < 2 ? '6-10' : '8-12');
    if(t === 'u') return s + ' × 8-12' + (/zancada|búlgara/i.test(nom) ? ' por pierna' : '');
    return s + ' × 10-15';
  }
  function calcRutina(){
    var d = parseInt($('ruDias').value, 10), donde = $('ruDonde').value, avanz = $('ruNivel').value === '1';
    var sem = SEMANA[d], plan = $('ruPlan'), warn = $('ruWarn');
    plan.innerHTML = ''; warn.hidden = true;
    var out = $('ruOut'), sub = $('ruSub');
    out.textContent = d + ' días'; out.appendChild(sub);
    sub.textContent = { 2: 'Cuerpo completo', 3: 'Cuerpo completo', 4: 'Torso y pierna', 5: 'Torso, pierna, empuje y tirón', 6: 'Empuje, tirón y pierna' }[d] +
      ' · ' + (donde === 'gym' ? 'en el gimnasio' : 'en casa');
    if(!avanz && d >= 5){ warn.hidden = false; warn.textContent = 'Si empiezas, con 3 días a la semana progresas igual y te recuperas mejor. Usa 5 o 6 solo si te sobra tiempo y duermes bien.'; }
    var texto = ['Rutina de ' + d + ' días · ArnoldWork', ''];
    var vistos = {};
    sem[0].forEach(function(k, n){
      var dia = DIAS[k], box = document.createElement('div'); box.className = 'dia';
      var rep = vistos[k] ? ' (repite)' : ''; vistos[k] = true;
      var h = document.createElement('p'); h.className = 'dia-h'; h.innerHTML = '<span>Día ' + (n + 1) + '</span> · <span>' + dia[0] + '</span>' + rep; box.appendChild(h);
      var ul = document.createElement('ul');
      texto.push('Día ' + (n + 1) + ' · ' + dia[0]);
      dia[1].forEach(function(e, i){
        var li = document.createElement('li'), nom = EJ[e][donde], sr = seriesDe(e, i, avanz, nom);
        var b = document.createElement('span'); b.textContent = nom;
        var s = document.createElement('b'); s.textContent = sr;
        li.appendChild(b); li.appendChild(s); ul.appendChild(li);
        texto.push('  ' + nom + ': ' + sr);
      });
      box.appendChild(ul); plan.appendChild(box); texto.push('');
    });
    var rir = avanz ? 'Acaba cada serie dejando <strong>1 o 2 repeticiones en la recámara</strong>; en los ejercicios pequeños puedes llegar al fallo.'
                    : 'Acaba cada serie dejando <strong>2 o 3 repeticiones en la recámara</strong>: suficiente para crecer y aprender la técnica sin lesionarte.';
    $('ruTxt').innerHTML = sem[1] + ' ' + rir + ' Cuando llegues al máximo de repeticiones en todas las series, sube el peso (<a href="/herramientas/cuando-subir-peso/">¿Subo peso?</a>). Descansa 2-3 minutos en los básicos y 1-2 en el resto, y calienta antes con <a href="/herramientas/series-de-aproximacion/">series de aproximación</a>.';
    texto.push('Deja ' + (avanz ? '1-2' : '2-3') + ' repeticiones en la recámara. Sube el peso cuando llegues al máximo del rango.', 'arnoldwork.com/herramientas/generador-de-rutina/');
    ultRut = texto.join('\n');
    // Para VidaWork: las sesiones en el orden en que se van alternando y los días de la semana de entreno.
    var rot = d === 3 ? ['fa', 'fb'] : sem[0].filter(function(k, i){ return d !== 6 || i < 3; });
    ultRutTw = { n: 'Rutina de ' + d + ' días · ' + sub.textContent.split(' · ')[0], dias: { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }[d],
      rot: rot.map(function(k){ return { n: DIAS[k][0], t: DIAS[k][1].map(function(e, i){ var nom = EJ[e][donde]; return nom + ': ' + seriesDe(e, i, avanz, nom); }).join('; ') }; }) };
  }
  var ultRutTw = null;
  reg(calcRutina, ['ruDias', 'ruDonde', 'ruNivel']);
  on('ruTw', 'click', function(){
    if(!ultRutTw) return;
    var url = 'https://vida.arnoldwork.com/#entrenos=' + btoa(unescape(encodeURIComponent(JSON.stringify({ o: 'rutina', r: ultRutTw })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    try{ navigator.clipboard.writeText(url).catch(function(){}); }catch(e){}
    $('ruTwNota').textContent = 'Rutina enviada a VidaWork. Si la usas instalada en el móvil, ábrela y pulsa «📋 Pegar entrenos»: el enlace ya está copiado.';
    window.open(url, '_blank', 'noopener');
  });
  on('ruCopy', 'click', function(){
    var b = $('ruCopy');
    var hecho = function(){ b.textContent = 'Copiada ✓'; setTimeout(function(){ b.textContent = 'Copiar la rutina'; }, 2000); };
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ultRut).then(hecho, function(){ window.prompt('Copia la rutina:', ultRut); });
    else window.prompt('Copia la rutina:', ultRut);
  });

  /* ---------- cuaderno de entreno ---------- */
  // Ejercicios habituales por grupo muscular (sugerencias; se puede escribir cualquier otro).
  var GRUPOS_EJ = [
    ['Pecho', ['Press banca', 'Press inclinado con mancuernas', 'Press banca con mancuernas', 'Press de pecho en máquina', 'Aperturas con mancuernas', 'Cruce de poleas', 'Fondos']],
    ['Espalda', ['Dominadas', 'Jalón al pecho', 'Remo con barra', 'Remo con mancuerna', 'Remo en polea baja', 'Peso muerto', 'Pullover en polea']],
    ['Hombros', ['Press militar', 'Press de hombro con mancuernas', 'Elevaciones laterales', 'Pájaros', 'Face pull']],
    ['Bíceps', ['Curl de bíceps', 'Curl con barra', 'Curl martillo', 'Curl en banco Scott']],
    ['Tríceps', ['Press francés', 'Extensión de tríceps en polea', 'Press banca agarre cerrado', 'Fondos en banco']],
    ['Piernas', ['Sentadilla', 'Prensa de piernas', 'Sentadilla búlgara', 'Zancadas', 'Extensión de cuádriceps', 'Curl femoral', 'Peso muerto rumano']],
    ['Glúteos', ['Hip thrust', 'Puente de glúteo', 'Patada de glúteo en polea', 'Abducción en máquina']],
    ['Gemelos', ['Elevación de gemelos de pie', 'Elevación de gemelos sentado']],
    ['Abdomen', ['Plancha', 'Crunch en polea', 'Elevación de piernas colgado', 'Rueda abdominal']],
    ['Otros', []]
  ];
  var GRUPOS = GRUPOS_EJ.map(function(g){ return g[0]; });
  var BASE_EJ = [].concat.apply([], GRUPOS_EJ.map(function(g){ return g[1]; }));
  var cuad = (function(){ try{ var a = JSON.parse(sget('cuaderno') || '[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } })();
  var fechaTxt = function(s){ var p = partes(s); return p[2] + '/' + (p[1] + 1) + '/' + String(p[0]).slice(2); };
  var normal = function(s){ return s.trim().replace(/\s+/g, ' '); };
  var clave = function(s){ return normal(s).toLowerCase(); };
  function ejercicios(){
    var vistos = {}, lista = [];
    cuad.slice().reverse().forEach(function(x){ var k = clave(x.e); if(!vistos[k]){ vistos[k] = 1; lista.push(x.e); } });
    return lista;
  }
  function guardaCuad(){ sset('cuaderno', JSON.stringify(cuad)); }
  // Repeticiones: «10» (todas las series iguales) o «10-8-6-4» (una por serie; vale cualquier separador).
  function leeReps(txt){
    var n = String(txt || '').match(/\d+/g);
    if(!n) return null;
    n = n.map(Number);
    if(n.length > 20 || n.some(function(v){ return v < 1 || v > 50; })) return null;
    return n;
  }
  // Serie máxima apuntada aparte (peso y reps); los apuntes antiguos con «peso de la última serie» también valen.
  function serieMax(x){
    if(x.tw > 0) return { w: x.tw, r: x.tr || (x.rs ? x.rs[x.rs.length - 1] : x.r) };
    if(x.wu > 0) return { w: x.wu, r: x.rs ? x.rs[x.rs.length - 1] : x.r };
    return null;
  }
  // La mejor serie de un apunte: con el mismo peso, la de más repeticiones; si subió el peso en la última serie,
  // también cuenta esa (peso de la última × sus repeticiones). Devuelve {w, r, e} con e = 1RM estimado.
  function mejorSerie(x){
    var a = { w: x.w, r: x.r, e: est(x.w, Math.min(x.r, 12)) };
    var top = serieMax(x);
    if(top){ var b = { w: top.w, r: top.r, e: est(top.w, Math.min(top.r, 12)) }; if(b.e >= a.e) return b; }
    return a;
  }
  var totalReps = function(x){ return x.rs ? x.rs.reduce(function(t, v){ return t + v; }, 0) : x.s * x.r; };
  // Grupo de un ejercicio: el que se eligió al apuntarlo o, si es de los habituales, el suyo.
  function grupoDe(nombre){
    var k = clave(nombre), g = null;
    for(var i = cuad.length - 1; i >= 0 && !g; i--) if(cuad[i].g && clave(cuad[i].e) === k) g = cuad[i].g;
    GRUPOS_EJ.forEach(function(x){ if(!g && x[1].some(function(e){ return clave(e) === k; })) g = x[0]; });
    return g || 'Otros';
  }
  function pintaGraf(regs){
    var c = $('cuGraf'), x = c.getContext('2d');
    var dias = {}, orden = [];
    regs.forEach(function(r){ var v = mejorSerie(r).e; if(!(r.d in dias)){ dias[r.d] = v; orden.push(r.d); } else dias[r.d] = Math.max(dias[r.d], v); });
    orden.sort();
    c.hidden = orden.length < 2;
    if(orden.length < 2) return;
    var W = c.width, H = c.height, pad = 48;
    var vals = orden.map(function(d){ return dias[d]; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if(hi - lo < 1){ hi += 1; lo -= 1; }
    var t0 = dias0(orden[0]), t1 = dias0(orden[orden.length - 1]) || 1;
    var px = function(d){ return pad + (dias0(d) - t0) / Math.max(1, t1 - t0) * (W - pad * 2); };
    var py = function(v){ return H - pad - (v - lo) / (hi - lo) * (H - pad * 2); };
    x.clearRect(0, 0, W, H);
    x.strokeStyle = 'rgba(244,242,239,0.12)'; x.lineWidth = 1;
    [lo, (lo + hi) / 2, hi].forEach(function(v){ x.beginPath(); x.moveTo(pad, py(v)); x.lineTo(W - pad, py(v)); x.stroke(); });
    x.fillStyle = '#A9A9A9'; x.font = '600 30px Archivo, sans-serif';
    x.fillText(kg(r05(hi)), pad, py(hi) - 12); x.fillText(kg(r05(lo)), pad, py(lo) + 36);
    x.strokeStyle = '#DE3A3A'; x.lineWidth = 6; x.beginPath();
    orden.forEach(function(d, i){ var X = px(d), Y = py(dias[d]); if(i) x.lineTo(X, Y); else x.moveTo(X, Y); });
    x.stroke();
    x.fillStyle = '#F4F2EF';
    orden.forEach(function(d){ x.beginPath(); x.arc(px(d), py(dias[d]), 8, 0, Math.PI * 2); x.fill(); });
  }
  function dias0(s){ var p = partes(s); return Date.UTC(p[0], p[1], p[2]) / 864e5; }
  function pintaCuad(){
    var lista = ejercicios(), ver = $('cuVer'), dl = $('cuLista');
    var sel = ver.value || sget('cuVer') || lista[0] || '';
    ver.innerHTML = ''; dl.innerHTML = '';
    var gSel = $('cuGrupo').value, delGrupo = function(e){ return !gSel || grupoDe(e) === gSel; };
    lista.filter(delGrupo).concat(BASE_EJ.filter(function(b){ return lista.map(clave).indexOf(clave(b)) < 0 && delGrupo(b); })).forEach(function(e){
      var o = document.createElement('option'); o.value = e; dl.appendChild(o);
    });
    if(!lista.length){
      var o0 = document.createElement('option'); o0.textContent = 'Sin ejercicios todavía'; o0.value = ''; ver.appendChild(o0);
    }
    lista.forEach(function(e){ var o = document.createElement('option'); o.value = e; o.textContent = e; ver.appendChild(o); });
    if(lista.map(clave).indexOf(clave(sel)) >= 0) ver.value = lista.filter(function(e){ return clave(e) === clave(sel); })[0];
    var out = $('cuOut'), sub = $('cuSub'), tabla = $('cuTabla'), tb = tabla.querySelector('tbody');
    var regs = cuad.filter(function(x){ return clave(x.e) === clave(ver.value); });
    tb.innerHTML = '';
    if(!regs.length){
      out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Todavía no has apuntado nada'; tabla.hidden = true; $('cuGraf').hidden = true; return;
    }
    var ordenados = regs.slice().sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id; });
    var mejor = mejorSerie(regs.reduce(function(m, x){ return mejorSerie(x).e > mejorSerie(m).e ? x : m; }));
    var primero = regs.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : a.id - b.id; })[0];
    var eM = mejor.e, eP = mejorSerie(primero).e;
    out.textContent = kg(r05(eM)); out.appendChild(sub);
    var sube = eP > 0 ? Math.round((eM / eP - 1) * 100) : 0;
    sub.textContent = 'Tu mejor marca: ' + kg(mejor.w) + ' × ' + mejor.r + ' (1RM estimado)' + (sube > 0 ? ' · +' + sube + ' % desde el ' + fechaTxt(primero.d) : '');
    ordenados.slice(0, 40).forEach(function(x){
      var tr = document.createElement('tr');
      var sm = serieMax(x);
      [fechaTxt(x.d), kg(x.w) + ' × ' + (x.rs ? x.rs.join('-') : x.r) + (x.s > 1 ? ' · ' + x.s + ' series' : '') + (sm ? ' · máx. ' + kg(sm.w) + ' × ' + sm.r : ''), kg(r05(mejorSerie(x).e))].forEach(function(v){
        var td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
      });
      var td = document.createElement('td'), b = document.createElement('button');
      b.type = 'button'; b.className = 'linkbtn'; b.textContent = 'Borrar'; b.setAttribute('aria-label', 'Borrar la serie del ' + fechaTxt(x.d));
      b.addEventListener('click', function(){
        if(!window.confirm('¿Borrar esta serie?')) return;
        cuad = cuad.filter(function(y){ return y.id !== x.id; }); guardaCuad(); pintaCuad(); resumenExport();
      });
      td.appendChild(b); tr.appendChild(td); tb.appendChild(tr);
    });
    tabla.hidden = false;
    pintaGraf(regs);
  }
  // Botones con los ejercicios del grupo elegido (primero los tuyos): un toque y queda escrito.
  function pintaSugs(){
    var caja = $('cuSugs'); if(!caja) return;
    var g = $('cuGrupo').value, propios = ejercicios().filter(function(e){ return !g || grupoDe(e) === g; });
    var base = g ? (GRUPOS_EJ.filter(function(x){ return x[0] === g; })[0] || [0, []])[1] : ['Press banca', 'Sentadilla', 'Peso muerto', 'Dominadas', 'Press militar', 'Remo con barra'];
    var lista = propios.concat(base.filter(function(b){ return propios.map(clave).indexOf(clave(b)) < 0; })).slice(0, 10);
    caja.innerHTML = '';
    lista.forEach(function(e){
      var b = document.createElement('button'); b.type = 'button'; b.textContent = e;
      b.addEventListener('click', function(){
        $('cuEj').value = e; $('cuEj').classList.remove('cu-falta'); $('cuWarn').hidden = true;
        if(!$('cuGrupo').value) $('cuGrupo').value = grupoDe(e);
        [].forEach.call(caja.children, function(x){ x.classList.toggle('on', x === b); });
        $('cuPeso').focus();
      });
      caja.appendChild(b);
    });
  }
  /* Exportar: lo apuntado en el periodo y grupos elegidos, agrupado por grupo y ejercicio. */
  // Se exporta día a día: el elegido en «Día» (hoy, si no se toca).
  function datosExport(silencio){
    var dia = $('cuDia').value || hoyISO(), desde = dia, hoy = dia;
    var marcados = [].map.call(document.querySelectorAll('#cuGrupos input:checked'), function(c){ return c.value; });
    var regs = cuad.filter(function(x){ return x.d >= desde && x.d <= hoy && marcados.indexOf(grupoDe(x.e)) >= 0; })
      .sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : a.id - b.id; });
    if(!regs.length){
      if(!silencio){ var w = $('cuResumen'); w.textContent = cuad.length ? 'Ese día no hay nada apuntado en esos grupos.' : 'Todavía no has apuntado nada.'; }
      return null;
    }
    var grupos = [];
    GRUPOS.forEach(function(g){
      var delG = regs.filter(function(x){ return grupoDe(x.e) === g; });
      if(!delG.length) return;
      var nombres = [];
      delG.forEach(function(x){ if(nombres.map(clave).indexOf(clave(x.e)) < 0) nombres.push(x.e); });
      grupos.push({ g: g, ejercicios: nombres.map(function(n){
        var rs = delG.filter(function(x){ return clave(x.e) === clave(n); });
        var max = rs.reduce(function(m, x){ var sm = serieMax(x); return Math.max(m, sm ? sm.w : 0, x.w); }, 0);
        var mejor = mejorSerie(rs.reduce(function(m, x){ return mejorSerie(x).e > mejorSerie(m).e ? x : m; }));
        return { nombre: n, regs: rs, max: max, mejor: mejor, rm: r05(mejor.e),
          series: rs.reduce(function(t, x){ return t + x.s; }, 0), reps: rs.reduce(function(t, x){ return t + totalReps(x); }, 0) };
      }) });
    });
    var diasDistintos = {}; regs.forEach(function(x){ diasDistintos[x.d] = 1; });
    return { regs: regs, grupos: grupos, periodo: dia === hoyISO() ? 'Entreno de hoy' : 'Entreno del día', desde: regs[0].d, hasta: regs[regs.length - 1].d,
      dias: Object.keys(diasDistintos).length, series: regs.reduce(function(t, x){ return t + x.s; }, 0),
      nombre: 'entreno-arnoldwork-' + dia };
  }
  function resumenExport(){
    if(!$('cuResumen')) return;
    var x = datosExport(true), w = $('cuResumen');
    ['cuPdf', 'cuTxt', 'cuCsv', 'cuShare', 'cuIcs', 'cuGcal'].forEach(function(id){ $(id).disabled = !x; });
    w.innerHTML = x ? (x.desde === hoyISO() ? 'Hoy' : fechaTxt(x.desde)) + ' · ' + x.series + ' series · ' + x.grupos.map(function(g){ return '<span>' + g.g + '</span>'; }).join(', ')
      : (cuad.length ? 'Ese día no hay nada apuntado en esos grupos.' : 'Cuando apuntes tus series, podrás exportarlas aquí.');
  }
  // Con 0 kg es un ejercicio con el propio cuerpo (dominadas, fondos, plancha…).
  var pesoTxt = function(w){ return w > 0 ? kg(w) : 'peso corporal'; };
  var serieTxt = function(x){ var sm = serieMax(x); return (x.rs ? x.rs.join('-') : (x.s > 1 ? x.s + ' × ' : '') + x.r) + ' reps · ' + pesoTxt(x.w) + (sm ? ' · serie máxima: ' + kg(sm.w) + ' × ' + sm.r : ''); };
  function lineasCuaderno(x){
    // [tipo, texto]: t = título, s = subtítulo, g = grupo, e = ejercicio, l = línea normal, n = nota
    var L = [['t', 'Cuaderno de entreno'], ['s', x.periodo + ' · ' + fechaTxt(x.desde)],
      ['s', x.series + ' series en total']];
    x.grupos.forEach(function(g){
      L.push(['g', g.g.toUpperCase()]);
      g.ejercicios.forEach(function(e){
        L.push(['e', e.nombre]);
        var masReps = e.regs.reduce(function(m, r){ return Math.max(m, r.r); }, 0);
        L.push(['n', (e.max > 0
          ? 'Peso máximo: ' + kg(e.max) + ' · Mejor serie: ' + kg(e.mejor.w) + ' × ' + e.mejor.r + ' (1RM estimado ' + kg(e.rm) + ')'
          : 'Con peso corporal · Máximo de repeticiones: ' + masReps) + ' · ' + e.series + ' series, ' + e.reps + ' repeticiones']);
        e.regs.forEach(function(r){ L.push(['l', fechaTxt(r.d) + '   ' + serieTxt(r)]); });
      });
    });
    return L;
  }
  function txtCuaderno(x){
    var out = [];
    lineasCuaderno(x).forEach(function(l){
      if(l[0] === 't') out.push(l[1].toUpperCase() + ' · ARNOLDWORK', '='.repeat(40));
      else if(l[0] === 's') out.push(l[1]);
      else if(l[0] === 'g') out.push('', '', l[1], '-'.repeat(l[1].length));
      else if(l[0] === 'e') out.push('', l[1]);
      else if(l[0] === 'n') out.push('  ' + l[1]);
      else out.push('    ' + l[1]);
    });
    out.push('', '', 'Hecho con el cuaderno gratis de arnoldwork.com');
    return out.join('\n') + '\n';
  }
  /* Calendario: un evento de día completo por cada día entrenado, con lo que se hizo ese día. */
  function diasEntreno(x){
    var porDia = {};
    x.regs.forEach(function(r){ (porDia[r.d] = porDia[r.d] || []).push(r); });
    return Object.keys(porDia).sort().map(function(d){
      var rs = porDia[d], grupos = [];
      rs.forEach(function(r){ var g = grupoDe(r.e); if(grupos.indexOf(g) < 0) grupos.push(g); });
      return { d: d, titulo: '💪 Entreno: ' + grupos.join(', '),
        texto: rs.map(function(r){ return r.e + ': ' + serieTxt(r); }).join('\n') + '\n\nApuntado en el cuaderno de arnoldwork.com' };
    });
  }
  var compacta = function(d){ return d.replace(/-/g, ''); };
  var diaSig = function(d){ var p = partes(d), t = new Date(Date.UTC(p[0], p[1], p[2] + 1)); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  function icsCuaderno(x){
    var esc = function(t){ return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); };
    // Las líneas de un .ics no pueden pasar de 75 bytes: se parten y la continuación empieza con un espacio.
    var doblar = function(l){
      var out = [], cur = '', n = 0;
      Array.from(l).forEach(function(ch){
        var b = unescape(encodeURIComponent(ch)).length;
        if(n + b > (out.length ? 74 : 75)){ out.push(cur); cur = ''; n = 0; }
        cur += ch; n += b;
      });
      out.push(cur);
      return out.join('\r\n ');
    };
    var ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ArnoldWork//Cuaderno de entreno//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Entrenos ArnoldWork'];
    diasEntreno(x).forEach(function(e){
      L.push('BEGIN:VEVENT', 'UID:cuaderno-' + compacta(e.d) + '@arnoldwork.com', 'DTSTAMP:' + ahora,
        'DTSTART;VALUE=DATE:' + compacta(e.d), 'DTEND;VALUE=DATE:' + diaSig(e.d),
        'SUMMARY:' + esc(e.titulo), 'DESCRIPTION:' + esc(e.texto), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(doblar).join('\r\n') + '\r\n';
  }
  function googleCal(x){
    var dias = diasEntreno(x), e = dias[dias.length - 1];
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.titulo) +
      '&dates=' + compacta(e.d) + '/' + diaSig(e.d) + '&details=' + encodeURIComponent(e.texto.slice(0, 1500));
  }
  // PDF de verdad, sin librerías: texto en Helvetica (WinAnsi, admite tildes, ñ, × y ·), A4, con salto de página.
  function pdfCuaderno(x){
    var W = 595, H = 842, M = 48, ancho = W - M * 2;
    var cp = { '€':128, '‚':130, '„':132, '…':133, '‘':145, '’':146, '“':147, '”':148, '–':150, '—':151 };
    var enc = function(t){
      return String(t).split('').map(function(ch){
        var c = ch.charCodeAt(0), b = cp[ch] || (c < 256 ? c : 63);
        var s = String.fromCharCode(b);
        return s === '(' || s === ')' || s === '\\' ? '\\' + s : s;
      }).join('');
    };
    // Ancho aproximado de Helvetica para partir las líneas largas.
    var anchoTxt = function(t, tam){ return String(t).length * tam * 0.5; };
    var partir = function(t, tam, max){
      var pal = String(t).split(' '), ls = [], l = '';
      pal.forEach(function(p){ var n = l ? l + ' ' + p : p; if(anchoTxt(n, tam) > max && l){ ls.push(l); l = p; } else l = n; });
      if(l) ls.push(l);
      return ls;
    };
    var paginas = [], ops = [], y = 0;
    var nueva = function(){
      ops = []; paginas.push(ops); y = H - M;
      ops.push('0.87 0.23 0.23 rg ' + M + ' ' + (H - 30) + ' ' + ancho + ' 3 re f');
    };
    var texto = function(t, tam, negrita, color, x0){
      ops.push('BT /' + (negrita ? 'F2' : 'F1') + ' ' + tam + ' Tf ' + (color || '0.1 0.1 0.1') + ' rg ' + (x0 || M) + ' ' + y.toFixed(1) + ' Td (' + enc(t) + ') Tj ET');
    };
    var linea = function(tam, antes, despues){ if(y - antes - tam < M + 20) nueva(); y -= antes + tam; return despues; };
    nueva();
    lineasCuaderno(x).forEach(function(l){
      var tipo = l[0], t = l[1];
      if(tipo === 't'){ linea(20, 4); texto(t, 20, true); y -= 2; linea(10, 4); texto('ARNOLDWORK · arnoldwork.com', 10, true, '0.87 0.23 0.23'); }
      else if(tipo === 's'){ linea(10.5, 5); texto(t, 10.5, false, '0.35 0.35 0.35'); }
      else if(tipo === 'g'){
        if(y - 70 < M + 20) nueva();
        y -= 18; linea(12, 4); texto(t, 12, true, '0.87 0.23 0.23');
        ops.push('0.85 0.85 0.85 RG 0.6 w ' + M + ' ' + (y - 5) + ' m ' + (W - M) + ' ' + (y - 5) + ' l S');
      }
      else if(tipo === 'e'){ if(y - 50 < M + 20) nueva(); linea(11.5, 11); texto(t, 11.5, true); }
      else if(tipo === 'n'){ partir(t, 9, ancho - 10).forEach(function(p){ linea(9, 3); texto(p, 9, false, '0.35 0.35 0.35', M + 10); }); }
      else { linea(10, 3.5); texto(t, 10, false, null, M + 10); }
    });
    paginas.forEach(function(o, i){
      o.push('BT /F1 8 Tf 0.55 0.55 0.55 rg ' + M + ' 28 Td (' + enc('Hecho con el cuaderno gratis de arnoldwork.com') + ') Tj ET');
      o.push('BT /F1 8 Tf 0.55 0.55 0.55 rg ' + (W - M - 40) + ' 28 Td (' + enc((i + 1) + ' / ' + paginas.length) + ') Tj ET');
    });
    // Montaje: catálogo, páginas, fuentes y contenidos; luego la tabla de posiciones (xref).
    var objs = [], n = paginas.length;
    var idPag = function(i){ return 5 + i * 2; };
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = '<< /Type /Pages /Kids [' + paginas.map(function(_, i){ return idPag(i) + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    paginas.forEach(function(o, i){
      var cont = o.join('\n');
      objs[idPag(i)] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (idPag(i) + 1) + ' 0 R >>';
      objs[idPag(i) + 1] = '<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream';
    });
    var pdf = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n', pos = [];
    for(var k = 1; k < objs.length; k++){ pos[k] = pdf.length; pdf += k + ' 0 obj\n' + objs[k] + '\nendobj\n'; }
    var xref = pdf.length;
    pdf += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for(k = 1; k < objs.length; k++) pdf += ('000000000' + pos[k]).slice(-10) + ' 00000 n \n';
    pdf += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    var bytes = new Uint8Array(pdf.length);
    for(k = 0; k < pdf.length; k++) bytes[k] = pdf.charCodeAt(k) & 255;
    return bytes;
  }
  if($('cuaderno')){
    $('cuFecha').value = hoyISO();
    (function(){
      var sg = $('cuGrupo'), o = document.createElement('option'); o.value = ''; o.textContent = 'Todos'; sg.appendChild(o);
      GRUPOS.forEach(function(g){ var op = document.createElement('option'); op.value = g; op.textContent = g; sg.appendChild(op); });
      sg.value = '';   // siempre empieza en «Todos»: el grupo lo elige cada uno
      var fs = $('cuGrupos');
      GRUPOS.forEach(function(g){
        var l = document.createElement('label'), c = document.createElement('input');
        c.type = 'checkbox'; c.value = g; c.checked = true; c.addEventListener('change', resumenExport);
        l.appendChild(c); l.appendChild(document.createTextNode(' ' + g)); fs.appendChild(l);
      });
    })();
    on('cuGrupo', 'change', function(){ pintaCuad(); pintaSugs(); });
    // Al elegir un ejercicio conocido, se pone solo su grupo.
    on('cuEj', 'change', function(){ var e = normal($('cuEj').value); if(e && (ejercicios().concat(BASE_EJ).some(function(x){ return clave(x) === clave(e); }))) $('cuGrupo').value = grupoDe(e); });
    $('cuDia').value = hoyISO();
    on('cuDia', 'change', resumenExport);
    on('cuBorrarHoy', 'click', function(){
      var hoy = hoyISO(), n = cuad.filter(function(x){ return x.d === hoy; }).length;
      if(!n){ window.alert('Hoy no hay nada apuntado.'); return; }
      if(!window.confirm('¿Borrar ' + (n === 1 ? 'el apunte de hoy' : 'los ' + n + ' apuntes de hoy') + '? No se puede deshacer.')) return;
      cuad = cuad.filter(function(x){ return x.d !== hoy; }); guardaCuad(); $('cuOk').textContent = ''; pintaCuad(); pintaSugs(); resumenExport();
    });
    on('cuBorrarTodo', 'click', function(){
      if(!cuad.length){ window.alert('El cuaderno ya está vacío.'); return; }
      if(!window.confirm('¿Borrar todo lo apuntado en el cuaderno? No se puede deshacer. Si quieres guardarlo antes, expórtalo.')) return;
      cuad = []; guardaCuad(); $('cuOk').textContent = ''; pintaCuad(); pintaSugs(); resumenExport();
    });
    on('cuReps', 'input', function(){
      var ra = leeReps($('cuReps').value), sr = $('cuSeries'), varias = !!(ra && ra.length > 1);
      if(varias) sr.value = ra.length;
      else if(sr.disabled) sr.value = 1;   // venía de una pirámide: se vuelve a una serie
      sr.disabled = varias;
    });
    on('cuVer', 'change', function(){ sset('cuVer', $('cuVer').value); pintaCuad(); });
    on('cuAdd', 'click', function(){
      var pesoTxt0 = $('cuPeso').value.trim().replace(',', '.');
      var e = normal($('cuEj').value), w = pesoTxt0 === '' ? NaN : Number(pesoTxt0), ra = leeReps($('cuReps').value), s = ent('cuSeries') || 1, d = $('cuFecha').value || hoyISO();
      // Con varias cifras (10-8-6-4), cada una es una serie; con una sola, se repite en las series indicadas.
      var r = ra ? Math.max.apply(null, ra) : NaN;
      if(ra && ra.length > 1) s = ra.length;
      var warn = $('cuWarn'); warn.hidden = true;
      $('cuOk').textContent = '';
      ['cuEj', 'cuPeso', 'cuReps'].forEach(function(id){ $(id).classList.remove('cu-falta'); });
      // Se dice exactamente qué falta y se lleva el dedo a ese campo.
      var falta = !e ? ['cuEj', 'Falta el ejercicio: escríbelo o toca uno de los de debajo.']
        : !(w >= 0 && w <= 500) ? ['cuPeso', 'Falta el peso en kg (pon 0 si es sin peso, como dominadas o fondos).']
        : !(r >= 1) ? ['cuReps', 'Faltan las repeticiones: un número (10) o una por serie (10-8-6-4), de 1 a 50.'] : null;
      if(falta){ warn.hidden = false; warn.textContent = falta[1]; $(falta[0]).classList.add('cu-falta'); $(falta[0]).focus(); return; }
      var igual = ejercicios().filter(function(x){ return clave(x) === clave(e); })[0];
      var reg = { id: Date.now(), e: igual || e, g: $('cuGrupo').value || grupoDe(igual || e), d: d, w: w, r: r, s: Math.max(1, Math.min(20, s)) };
      if(ra.length > 1) reg.rs = ra;
      var tw = Number($('cuTopW').value.trim().replace(',', '.')), tr = parseInt($('cuTopR').value, 10);
      if(tw > 0 && tw <= 500){ reg.tw = tw; if(tr >= 1 && tr <= 50) reg.tr = tr; }
      cuad.push(reg);
      if(cuad.length > 3000) cuad = cuad.slice(-3000);
      guardaCuad();
      $('cuVer').value = igual || e; sset('cuVer', igual || e);
      if($('cuSeries').disabled) $('cuSeries').value = 1;
      $('cuReps').value = ''; $('cuTopW').value = ''; $('cuTopR').value = ''; $('cuSeries').disabled = false;
      pintaCuad(); resumenExport(); pintaSugs();
      var ok = $('cuOk'), nom = document.createElement('span');
      ok.textContent = '✓ Apuntado: '; nom.textContent = reg.e; ok.appendChild(nom);
      ok.appendChild(document.createTextNode(' · ' + serieTxt(reg) + ' · ' + fechaTxt(reg.d)));
      var b = $('cuAdd'); b.textContent = 'Apuntado ✓'; setTimeout(function(){ b.textContent = 'Apuntar'; }, 1500);
    });
    on('cuPdf', 'click', function(){ var x = datosExport(); if(x) descargar(new Blob([pdfCuaderno(x)], { type: 'application/pdf' }), x.nombre + '.pdf'); });
    // Llevar a VidaWork: los últimos 6 meses, un resumen por día, en un enlace (también se copia).
    on('cuTw', 'click', function(){
      if(!cuad.length){ window.alert('Todavía no has apuntado nada en el cuaderno.'); return; }
      var dd = new Date(); dd.setDate(dd.getDate() - 183);
      var lim = dd.getFullYear() + '-' + String(dd.getMonth() + 1).padStart(2, '0') + '-' + String(dd.getDate()).padStart(2, '0');
      var dias = {}, d = {};
      cuad.forEach(function(x){
        if(!x.d || x.d < lim) return;
        var t = x.e + ' ' + (x.rs ? x.rs.join('-') : (x.s > 1 ? x.s + '×' : '') + x.r) + (x.w > 0 ? ' · ' + String(x.w).replace('.', ',') + ' kg' : '');
        (dias[x.d] = dias[x.d] || []).push(t);
      });
      Object.keys(dias).forEach(function(k){ d[k] = dias[k].join('; ').slice(0, 500); });
      var json = JSON.stringify({ o: 'arnoldwork', d: d });
      var url = 'https://vida.arnoldwork.com/#entrenos=' + btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      try{ navigator.clipboard.writeText(url).catch(function(){}); }catch(e){}
      $('cuTwNota').textContent = Object.keys(d).length + ' días de entreno enviados. Si usas VidaWork instalada en el móvil, ábrela y pulsa «📋 Pegar entrenos»: el enlace ya está copiado.';
      window.open(url, '_blank', 'noopener');
    });
    on('cuIcs', 'click', function(){
      var x = datosExport(); if(!x) return;
      var blob = new Blob([icsCuaderno(x)], { type: 'text/calendar;charset=utf-8' });
      // En el iPhone, abrir el archivo (en vez de guardarlo) hace que Calendario ofrezca «Añadir todo».
      if(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) location.href = URL.createObjectURL(blob);
      else descargar(blob, 'entrenos-arnoldwork.ics');
    });
    on('cuGcal', 'click', function(){ var x = datosExport(); if(x) window.open(googleCal(x), '_blank', 'noopener'); });
    on('cuTxt', 'click', function(){ var x = datosExport(); if(x) descargar(new Blob([txtCuaderno(x)], { type: 'text/plain;charset=utf-8' }), x.nombre + '.txt'); });
    if(navigator.canShare && window.File && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] })){
      $('cuShare').hidden = false;
      on('cuShare', 'click', function(){
        var x = datosExport(); if(!x) return;
        var f = new File([pdfCuaderno(x)], x.nombre + '.pdf', { type: 'application/pdf' });
        navigator.share({ files: [f], title: 'Mi cuaderno de entreno' }).catch(function(){});
      });
    }
    on('cuCsv', 'click', function(){
      var x = datosExport(); if(!x) return;
      var esc = function(v){ v = String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var filas = [['Fecha', 'Ejercicio', 'Peso (kg)', 'Repeticiones', 'Series', '1RM estimado (kg)']].concat(
        x.regs.map(function(x){
          return [x.d, x.e, grupoDe(x.e), String(x.w).replace('.', ','), serieMax(x) ? String(serieMax(x).w).replace('.', ',') : '', serieMax(x) ? serieMax(x).r : '', x.rs ? x.rs.join('-') : x.r, x.s, String(r05(mejorSerie(x).e)).replace('.', ',')];
        }));
      filas[0].splice(2, 0, 'Grupo'); filas[0].splice(4, 0, 'Serie máxima (kg)', 'Serie máxima (reps)');
      descargar(new Blob(['﻿' + filas.map(function(f){ return f.map(esc).join(';'); }).join('\n')], { type: 'text/csv;charset=utf-8' }), x.nombre + '.csv');
    });
    pintaCuad();
    pintaSugs();
    resumenExport();
  }

  /* ---------- sustituto de ejercicio ---------- */
  var SUST = [
    ['Press banca', 'Pecho, tríceps y hombro delantero', {
      gym: ['Press banca con mancuernas', 'Press de pecho en máquina', 'Fondos en paralelas inclinándote hacia delante'],
      manc: ['Press banca con mancuernas', 'Press en el suelo con mancuernas si no tienes banco'],
      gomas: ['Press de pecho con goma anclada a la espalda', 'Flexiones con goma por la espalda para añadir resistencia'],
      nada: ['Flexiones (sube los pies a una silla para hacerlas más duras)', 'Flexiones con pausa de 2 segundos abajo'] }],
    ['Press inclinado', 'Parte alta del pecho y hombro delantero', {
      gym: ['Press inclinado en máquina o multipower', 'Press inclinado con barra'],
      manc: ['Press inclinado con mancuernas', 'Press con mancuernas en el suelo con agarre neutro'],
      gomas: ['Press con goma desde abajo, empujando hacia arriba y delante'],
      nada: ['Flexiones con los pies elevados en una silla', 'Flexiones pica (cadera alta)'] }],
    ['Press militar', 'Hombros y tríceps', {
      gym: ['Press de hombro con mancuernas', 'Press de hombro en máquina', 'Press Arnold'],
      manc: ['Press militar con mancuernas sentado', 'Press Arnold'],
      gomas: ['Press de hombro de pie pisando la goma'],
      nada: ['Flexiones pica', 'Flexiones en pino con apoyo en la pared (avanzado)'] }],
    ['Elevaciones laterales', 'Hombro lateral', {
      gym: ['Elevación lateral en polea', 'Elevación lateral en máquina'],
      manc: ['Elevaciones laterales tumbado de lado en el banco inclinado'],
      gomas: ['Elevaciones laterales pisando la goma'],
      nada: ['Elevaciones laterales con botellas o garrafas de agua'] }],
    ['Dominadas', 'Dorsal y bíceps', {
      gym: ['Jalón al pecho', 'Dominadas asistidas en máquina o con goma'],
      manc: ['Pullover con mancuerna', 'Remo con mancuerna a una mano'],
      gomas: ['Jalón con goma anclada arriba (en una puerta)'],
      nada: ['Remo invertido bajo una mesa firme', 'Dominadas negativas: sube saltando y baja en 5 segundos'] }],
    ['Jalón al pecho', 'Dorsal y bíceps', {
      gym: ['Dominadas o dominadas asistidas', 'Jalón a una mano en polea'],
      manc: ['Pullover con mancuerna', 'Remo con mancuerna a una mano'],
      gomas: ['Jalón con goma anclada arriba'],
      nada: ['Remo invertido bajo una mesa firme', 'Dominadas negativas'] }],
    ['Remo con barra', 'Espalda media, dorsal y bíceps', {
      gym: ['Remo en polea baja', 'Remo en máquina con apoyo en el pecho', 'Remo con mancuerna a una mano'],
      manc: ['Remo con mancuerna a una mano', 'Remo con dos mancuernas en banco inclinado'],
      gomas: ['Remo sentado con goma alrededor de los pies'],
      nada: ['Remo invertido bajo una mesa firme', 'Remo con una mochila cargada'] }],
    ['Sentadilla', 'Cuádriceps y glúteo', {
      gym: ['Sentadilla en multipower', 'Prensa de piernas', 'Sentadilla hack'],
      manc: ['Sentadilla goblet', 'Sentadilla búlgara con mancuernas'],
      gomas: ['Sentadilla pisando la goma con los extremos en los hombros'],
      nada: ['Sentadilla búlgara con el pie de atrás en una silla', 'Sentadilla con pausa de 3 segundos abajo'] }],
    ['Prensa de piernas', 'Cuádriceps y glúteo', {
      gym: ['Sentadilla hack', 'Sentadilla con barra', 'Sentadilla búlgara'],
      manc: ['Sentadilla búlgara con mancuernas', 'Sentadilla goblet'],
      gomas: ['Sentadilla con goma'],
      nada: ['Sentadilla búlgara', 'Step-up a una silla firme'] }],
    ['Peso muerto', 'Glúteo, isquios y toda la espalda', {
      gym: ['Peso muerto con barra hexagonal', 'Peso muerto rumano con barra', 'Rack pull (desde las rodillas)'],
      manc: ['Peso muerto rumano con mancuernas', 'Peso muerto a una pierna con mancuerna'],
      gomas: ['Peso muerto pisando la goma', 'Pull-through con goma anclada abajo'],
      nada: ['Peso muerto a una pierna', 'Puente de glúteo a una pierna'] }],
    ['Peso muerto rumano', 'Isquios y glúteo', {
      gym: ['Curl femoral en máquina', 'Hiperextensiones', 'Buenos días con barra'],
      manc: ['Peso muerto rumano con mancuernas', 'Peso muerto a una pierna con mancuerna'],
      gomas: ['Pull-through con goma', 'Peso muerto rumano pisando la goma'],
      nada: ['Peso muerto a una pierna', 'Curl nórdico asistido (pies sujetos bajo un sofá)'] }],
    ['Hip thrust', 'Glúteo', {
      gym: ['Hip thrust en máquina', 'Puente de glúteo con barra en el suelo', 'Patada de glúteo en polea'],
      manc: ['Hip thrust con mancuerna apoyado en el banco', 'Hip thrust a una pierna'],
      gomas: ['Hip thrust con goma sobre la cadera'],
      nada: ['Hip thrust a una pierna con la espalda en el sofá', 'Puente de glúteo con pausa arriba'] }],
    ['Zancadas', 'Cuádriceps y glúteo, una pierna cada vez', {
      gym: ['Sentadilla búlgara', 'Step-up al cajón', 'Prensa a una pierna'],
      manc: ['Sentadilla búlgara con mancuernas', 'Step-up al banco con mancuernas'],
      gomas: ['Zancada atrás pisando la goma'],
      nada: ['Sentadilla búlgara', 'Zancadas caminando'] }],
    ['Curl femoral', 'Isquios', {
      gym: ['Peso muerto rumano', 'Curl femoral sentado o tumbado (la otra máquina)', 'Curl nórdico'],
      manc: ['Curl femoral tumbado con mancuerna entre los pies', 'Puente de isquios con los talones en el banco'],
      gomas: ['Curl femoral tumbado con goma anclada'],
      nada: ['Curl nórdico asistido', 'Curl femoral deslizando los talones con una toalla en el suelo'] }],
    ['Extensión de cuádriceps', 'Cuádriceps', {
      gym: ['Sentadilla hack', 'Prensa con los pies bajos', 'Sentadilla sissy'],
      manc: ['Sentadilla goblet con talones elevados', 'Sentadilla búlgara'],
      gomas: ['Extensión de rodilla sentado con goma anclada'],
      nada: ['Sentadilla sissy agarrado a una puerta', 'Sentadilla con talones elevados'] }],
    ['Curl de bíceps', 'Bíceps', {
      gym: ['Curl en polea', 'Curl con mancuernas', 'Curl en banco Scott'],
      manc: ['Curl con mancuernas', 'Curl martillo', 'Curl inclinado en el banco'],
      gomas: ['Curl pisando la goma'],
      nada: ['Remo invertido con agarre supino (palmas hacia ti)', 'Curl con una mochila cargada'] }],
    ['Extensión de tríceps en polea', 'Tríceps', {
      gym: ['Press francés con barra Z', 'Fondos en banco', 'Extensión por encima de la cabeza en polea'],
      manc: ['Press francés con mancuernas', 'Extensión por encima de la cabeza con una mancuerna'],
      gomas: ['Extensión de tríceps con goma anclada arriba'],
      nada: ['Fondos entre dos sillas', 'Flexiones con las manos juntas'] }],
    ['Fondos', 'Pecho bajo y tríceps', {
      gym: ['Fondos asistidos en máquina', 'Press banca con agarre cerrado', 'Press declinado'],
      manc: ['Press banca con mancuernas y agarre neutro', 'Press francés con mancuernas'],
      gomas: ['Press de pecho con goma hacia abajo'],
      nada: ['Fondos entre dos sillas', 'Flexiones con las manos juntas'] }],
    ['Elevación de gemelos', 'Gemelos', {
      gym: ['Gemelos en prensa', 'Gemelos sentado en máquina'],
      manc: ['Gemelos a una pierna con mancuerna en un escalón'],
      gomas: ['Gemelos en el suelo empujando la goma con la punta del pie'],
      nada: ['Gemelos a una pierna en un escalón, con pausa arriba'] }]
  ];
  if($('sustituto')){
    SUST.forEach(function(s, i){ var o = document.createElement('option'); o.value = String(i); o.textContent = s[0]; $('suEj').appendChild(o); });
    var vs = sget('f.suEj'); if(vs !== null && SUST[+vs]) $('suEj').value = vs;
  }
  function calcSust(){
    var s = SUST[+$('suEj').value] || SUST[0], m = $('suMat').value, ul = $('suList');
    $('suMus').innerHTML = 'Trabaja: <strong>' + s[1] + '</strong>';
    ul.innerHTML = '';
    s[2][m].forEach(function(a){ var li = document.createElement('li'); li.textContent = a; ul.appendChild(li); });
  }
  reg(calcSust, ['suEj', 'suMat']);

  /* ---------- creatina (pautas ISSN) ---------- */
  var ultCr = null;
  function calcCreatina(){
    var p = num('crPeso'), carga = $('crCarga').value === 'si';
    var out = $('crOut'), sub = $('crSub'), tabla = $('crTabla'), txt = $('crTxt');
    tabla.hidden = true; txt.textContent = ''; ultCr = null;
    if(!(p > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete tu peso'; return; }
    // Mantenimiento: 0,03 g/kg al día, entre 3 y 5 g. Carga: 0,3 g/kg al día durante 5-7 días, en 4 tomas.
    var diaria = Math.min(5, Math.max(3, Math.round(p * 0.03 * 2) / 2));
    out.textContent = dec(diaria, diaria % 1 ? 1 : 0) + ' g al día'; out.appendChild(sub);
    sub.textContent = 'de creatina monohidrato, todos los días (también los de descanso)';
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    var fila = function(a, b, c){ var tr = document.createElement('tr'); [a, b, c].forEach(function(v){ var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); }); tb.appendChild(tr); };
    if(carga){
      var cg = Math.min(25, Math.round(p * 0.3));
      var toma = Math.round(cg / 4 * 2) / 2;
      fila('Días 1 a 7 (carga)', cg + ' g al día', '4 tomas de ' + dec(toma, toma % 1 ? 1 : 0) + ' g');
      fila('Desde el día 8', dec(diaria, diaria % 1 ? 1 : 0) + ' g al día', 'una toma, cuando quieras');
      txt.innerHTML = 'Con la carga, los músculos se llenan de creatina en <strong>una semana</strong>. Sin carga llegas al mismo punto en <strong>3 o 4 semanas</strong>: el resultado final es igual, solo cambia cuándo lo notas. Si la carga te sienta mal al estómago, sáltatela.';
    } else {
      fila('Todos los días', dec(diaria, diaria % 1 ? 1 : 0) + ' g', 'una toma, cuando quieras');
      txt.innerHTML = 'Sin fase de carga, los músculos se llenan de creatina en unas <strong>3 o 4 semanas</strong>. Lo importante es no saltarte días: la hora da igual. Una cucharadita rasa son unos 3 a 5 g, pero si puedes, pésala.';
    }
    tabla.hidden = false;
    txt.innerHTML += '<br><br>Toma <strong>creatina monohidrato</strong>: es la más estudiada y la más barata, y no hace falta hacer descansos ni ciclos. Bebe agua con normalidad. Si tienes algún problema de riñón o tomas medicación, consúltalo antes con tu médico.';
    ultCr = { d: diaria, carga: carga };
  }
  reg(calcCreatina, ['crPeso', 'crCarga']);
  on('crShare', 'click', function(){
    if(!ultCr) return;
    tarjeta({ titulo: 'Mi dosis de creatina', grande: dec(ultCr.d, ultCr.d % 1 ? 1 : 0) + ' g al día',
      sub: 'Creatina monohidrato, todos los días', lineas: [ultCr.carga ? 'Con una semana de carga para notarla antes.' : 'Sin carga: en 3-4 semanas, a tope.'], archivo: 'mi-creatina-arnoldwork.png' });
  });

  /* ---------- proteína diaria ---------- */
  var PROT = { vol: [1.6, 2.2, 'para ganar músculo'], def: [1.8, 2.4, 'para perder grasa sin perder músculo'], man: [1.4, 2.0, 'para mantenerte entrenando'], sed: [1.0, 1.2, 'sin entrenar con pesas'] };
  var ultPr = null;
  function calcProteina(){
    var p = num('prPeso'), edad = num('prEdad'), com = parseInt($('prComidas').value, 10), o = PROT[$('prObj').value] || PROT.vol;
    var out = $('prOut'), sub = $('prSub'), tiles = $('prTiles'), txt = $('prTxt');
    tiles.innerHTML = ''; txt.textContent = ''; ultPr = null;
    if(!(p > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete tu peso'; return; }
    var extra = edad >= 50 ? 0.2 : 0;   // a partir de los 50 el músculo responde peor: un poco más
    var lo = Math.round(p * (o[0] + extra) / 5) * 5, hi = Math.round(p * (o[1] + extra) / 5) * 5;
    out.textContent = lo + ' a ' + hi + ' g al día'; out.appendChild(sub);
    sub.textContent = 'de proteína ' + o[2] + ' · ' + dec(o[0] + extra, 1) + ' a ' + dec(o[1] + extra, 1) + ' g por kilo';
    var porComida = Math.round((lo + hi) / 2 / com / 5) * 5;
    [['Por comida', porComida + ' g', com + ' comidas al día'], ['Mínimo del día', lo + ' g', 'lo que no debería faltar'], ['Tope útil', hi + ' g', 'más no te da más músculo']]
      .forEach(function(m){ var d = document.createElement('div'); d.innerHTML = '<p class="k">' + m[0] + '</p><b>' + m[1] + '</b><span>' + m[2] + '</span>'; tiles.appendChild(d); });
    txt.innerHTML = '¿Cómo son <strong>' + porComida + ' g de proteína</strong> en una comida? Por ejemplo: ' +
      (porComida <= 25 ? '3 huevos y un yogur proteico, o 100 g de pechuga de pollo.' : porComida <= 35 ? '150 g de pechuga de pollo, o una lata de atún con 2 huevos.' : porComida <= 45 ? '200 g de pollo o de ternera magra, o 250 g de queso fresco batido con un batido de proteína.' : '250 g de pollo o de pescado, o un batido de proteína con 3 huevos y un yogur proteico.') +
      '<br><br>Repartirla en varias comidas ayuda a aprovecharla mejor que meterla toda de golpe. Si te cuesta llegar, un batido de proteína es la forma más fácil de sumar 25 g.' +
      (extra ? ' Como tienes más de 50 años, te he subido un poco la cantidad: el músculo necesita algo más de proteína para responder igual.' : '');
    ultPr = { lo: lo, hi: hi, obj: o[2] };
  }
  reg(calcProteina, ['prPeso', 'prEdad', 'prComidas', 'prObj']);
  on('prShare', 'click', function(){
    if(!ultPr) return;
    tarjeta({ titulo: 'Mi proteína diaria', grande: ultPr.lo + '-' + ultPr.hi + ' g', sub: 'Al día, ' + ultPr.obj, lineas: ['Repartida en varias comidas.'], archivo: 'mi-proteina-arnoldwork.png' });
  });

  /* ---------- batidos de proteína (suplemento) ---------- */
  var ultBa = null;
  function calcBatidos(){
    var p = num('baPeso'), edad = num('baEdad'), ya = Math.max(0, num('baComida') || 0), pb = parseInt($('baPorBatido').value, 10) || 25, o = PROT[$('baObj').value] || PROT.vol;
    var out = $('baOut'), sub = $('baSub'), tabla = $('baTabla'), txt = $('baTxt');
    tabla.hidden = true; txt.textContent = ''; ultBa = null;
    if(!(p > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete tu peso'; return; }
    var extra = edad >= 50 ? 0.2 : 0;   // mismo mínimo diario que la calculadora de proteína
    var lo = Math.round(p * (o[0] + extra) / 5) * 5;
    var falta = Math.max(0, lo - ya), n = Math.round(falta / pb);
    out.textContent = n === 0 ? 'Ninguno' : n === 1 ? '1 batido al día' : n + ' batidos al día'; out.appendChild(sub);
    sub.textContent = falta > 0 ? 'para llegar a ' + lo + ' g al día · ' + pb + ' g por batido' : 'Con la comida de hoy ya llegas al mínimo';
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    var fila = function(a, b, c){ var tr = document.createElement('tr'); [a, b, c].forEach(function(v){ var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); }); tb.appendChild(tr); };
    fila('Mínimo del día', lo + ' g', 'lo que no debería faltar');
    fila('Lo que ya comes', ya + ' g', 'con la comida');
    fila('Lo que falta', falta + ' g', 'lo que cubren los batidos');
    tabla.hidden = false;
    if(falta === 0) txt.innerHTML = 'Con la comida ya llegas a <strong>' + lo + ' g</strong>. No necesitas batidos: son solo una forma cómoda de sumar proteína.';
    else if(n === 0) txt.innerHTML = 'Te faltan solo <strong>' + falta + ' g</strong>, menos de medio batido. Con un poco más de comida normal (un yogur, un huevo, unas legumbres) llegas.';
    else txt.innerHTML = 'Te faltan <strong>' + falta + ' g</strong> para tu mínimo. Con ' + n + ' batido' + (n > 1 ? 's' : '') + ' de ' + pb + ' g los cubres. Entre comidas o después de entrenar, como te venga mejor.' +
      (n > 2 ? '<br>Más de 2 batidos al día ya es mucho polvo: suele salir mejor subir la comida real.' : '');
    txt.innerHTML += '<br><br>Un batido no sustituye la comida. Mira la etiqueta: lo que cuenta son los gramos de <strong>proteína</strong> por dosis, no los gramos de polvo.';
    ultBa = { lo: lo, n: n, pb: pb };
  }
  reg(calcBatidos, ['baPeso', 'baEdad', 'baComida', 'baPorBatido', 'baObj']);
  on('baShare', 'click', function(){
    if(!ultBa) return;
    tarjeta({ titulo: 'Mis batidos de proteína', grande: ultBa.n === 0 ? 'Ninguno' : ultBa.n === 1 ? '1 batido al día' : ultBa.n + ' batidos al día',
      sub: 'Mínimo de proteína al día: ' + ultBa.lo + ' g', lineas: ['Cada batido aporta ' + ultBa.pb + ' g de proteína.'], archivo: 'mis-batidos-arnoldwork.png' });
  });

  /* ---------- carbohidratos como suplemento ---------- */
  var CH = { gym: [3, 5], dia: [5, 7], res: [6, 10] };   // g por kilo al día (ACSM e ISSN): mínimo y máximo
  var ultCh = null;
  function calcCarbos(){
    var p = num('chPeso'), ya = Math.max(0, num('chComida') || 0), por = parseInt($('chPorToma').value, 10) || 30, c = CH[$('chAct').value] || CH.gym;
    var out = $('chOut'), sub = $('chSub'), tabla = $('chTabla'), txt = $('chTxt');
    tabla.hidden = true; txt.textContent = ''; ultCh = null;
    if(!(p > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete tu peso'; return; }
    var lo = Math.round(p * c[0] / 5) * 5;   // el mínimo de la pauta
    var falta = Math.max(0, lo - ya), n = Math.round(falta / por);
    out.textContent = n === 0 ? 'Ninguna' : n === 1 ? '1 toma al día' : n + ' tomas al día'; out.appendChild(sub);
    sub.textContent = falta > 0 ? 'para llegar a ' + lo + ' g al día · ' + por + ' g por toma' : 'Con la comida de hoy ya llegas al mínimo';
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    var fila = function(a, b, c){ var tr = document.createElement('tr'); [a, b, c].forEach(function(v){ var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); }); tb.appendChild(tr); };
    fila('Mínimo del día', lo + ' g', 'lo que no debería faltar');
    fila('Lo que ya comes', ya + ' g', 'con la comida');
    fila('Lo que falta', falta + ' g', 'lo que cubren las tomas');
    tabla.hidden = false;
    if(falta === 0) txt.innerHTML = 'Con la comida ya llegas a <strong>' + lo + ' g</strong>. No necesitas suplemento: la comida ya cubre el mínimo.';
    else if(n === 0) txt.innerHTML = 'Te faltan solo <strong>' + falta + ' g</strong>, menos de media toma. Con un poco más de arroz, pan o fruta llegas.';
    else txt.innerHTML = 'Te faltan <strong>' + falta + ' g</strong> para tu mínimo. Con ' + n + ' toma' + (n > 1 ? 's' : '') + ' de ' + por + ' g los cubres. Alrededor del entreno, como te venga mejor.' +
      (n > 2 ? '<br>Más de 2 tomas al día ya es mucho azúcar: suele salir mejor comer más comida real.' : '');
    txt.innerHTML += '<br><br>Los suplementos de carbohidratos suelen ser dextrosa o maltodextrina. La mayoría no los necesita. Si tienes diabetes o tomas medicación para la glucosa, consúltalo antes con tu médico.';
    ultCh = { lo: lo, n: n, por: por };
  }
  reg(calcCarbos, ['chPeso', 'chAct', 'chComida', 'chPorToma']);
  on('chShare', 'click', function(){
    if(!ultCh) return;
    tarjeta({ titulo: 'Mis carbohidratos', grande: ultCh.n === 0 ? 'Ninguna' : ultCh.n === 1 ? '1 toma al día' : ultCh.n + ' tomas al día',
      sub: 'Mínimo de carbohidratos al día: ' + ultCh.lo + ' g', lineas: ['Cada toma aporta ' + ultCh.por + ' g de carbohidratos.'], archivo: 'mis-carbohidratos-arnoldwork.png' });
  });

  /* ---------- ¿cuándo llegaré a mi peso? ---------- */
  var RITMOS = { s: [0.5, 0.25], n: [0.75, 0.35], r: [1, 0.5] };   // % del peso por semana: [perder, ganar]
  var ultFe = null;
  function calcFecha(){
    var a = num('feAhora'), m = num('feMeta'), rt = RITMOS[$('feRitmo').value] || RITMOS.n;
    var out = $('feOut'), sub = $('feSub'), warn = $('feWarn'), tabla = $('feTabla'), txt = $('feTxt');
    tabla.hidden = true; warn.hidden = true; txt.textContent = ''; ultFe = null;
    if(!(a > 0) || !(m > 0)){ out.textContent = '—'; out.appendChild(sub); sub.textContent = 'Mete los dos pesos'; return; }
    var dif = m - a;
    if(Math.abs(dif) < 0.3){ out.textContent = '¡Ya estás!'; out.appendChild(sub); sub.textContent = 'Tu peso de hoy y el objetivo son prácticamente iguales'; return; }
    var perder = dif < 0, pctSem = (perder ? rt[0] : rt[1]) / 100;
    // Semana a semana: el ritmo es un % del peso de ese momento, así que se va frenando al acercarte.
    var peso = a, sem = 0, filas = [], hoy = new Date();
    while((perder ? peso > m : peso < m) && sem < 520){
      peso += (perder ? -1 : 1) * peso * pctSem; sem++;
      if(sem % 4 === 0) filas.push([sem, perder ? Math.max(peso, m) : Math.min(peso, m)]);
    }
    var fecha = new Date(hoy.getTime() + sem * 7 * 864e5);
    out.textContent = fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); out.appendChild(sub);
    sub.textContent = 'en unas ' + sem + ' semanas (' + (sem >= 9 ? 'unos ' + Math.round(sem / 4.345) + ' meses' : 'unos ' + Math.round(sem * 7) + ' días') + ') · ' + (perder ? 'perdiendo' : 'ganando') + ' ' + dec(Math.abs(dif), 1) + ' kg';
    var kgSem = a * pctSem, kcal = Math.round(kgSem * 7700 / 7 / 10) * 10;
    var tb = tabla.querySelector('tbody'); tb.innerHTML = '';
    filas.slice(0, 12).forEach(function(f){
      var d = new Date(hoy.getTime() + f[0] * 7 * 864e5), tr = document.createElement('tr');
      [d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }), 'Semana ' + f[0], dec(f[1], 1) + ' kg'].forEach(function(v){ var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      tb.appendChild(tr);
    });
    tabla.hidden = !filas.length;
    txt.innerHTML = 'Para ' + (perder ? 'perder' : 'ganar') + ' unos <strong>' + dec(kgSem, 2).replace(/0$/, '') + ' kg por semana</strong> al principio, necesitas comer unas <strong>' + kcal + ' kcal ' + (perder ? 'menos' : 'más') + ' al día</strong> de las que gastas. ' +
      (perder ? 'Mantén la proteína alta y sigue entrenando con peso: así lo que se va es grasa y no músculo.' : 'Si la báscula sube más rápido, lo que sobra es grasa: recorta un poco.') +
      ' Pésate cada mañana y mira la media de la semana: el peso de un día suelto engaña.';
    if(perder && a > 0 && (a - m) / a > 0.2) { warn.hidden = false; warn.textContent = 'Es un cambio grande: ve por etapas. Marca un objetivo intermedio y revisa cómo te encuentras antes de seguir.'; }
    if(!perder && $('feRitmo').value === 'r') { warn.hidden = false; warn.textContent = 'Subir más rápido no te da más músculo: lo que pasa de medio kilo a la semana suele ser grasa.'; }
    ultFe = { fecha: out.firstChild.nodeValue, m: m, sem: sem };
  }
  reg(calcFecha, ['feAhora', 'feMeta', 'feRitmo']);
  on('feShare', 'click', function(){
    if(!ultFe) return;
    tarjeta({ titulo: 'Llegaré a ' + dec(ultFe.m, 1).replace(',0', '') + ' kg', grande: ultFe.fecha, sub: 'En unas ' + ultFe.sem + ' semanas, sin prisas y sin pausa', lineas: ['Constancia: pésate, anota y sigue.'], archivo: 'mi-objetivo-arnoldwork.png' });
  });

  /* ---------- test: ¿qué rutina es para ti? ---------- */
  function calcTest(){
    var dias = parseInt($('teDias').value, 10), t = parseInt($('teTiempo').value, 10), exp = parseInt($('teExp').value, 10), it = $('teInt').value, casa = $('teDonde').value === 'casa';
    var out = $('teOut'), sub = $('teSub'), txt = $('teTxt'), acts = $('teActs');
    var r;
    if(!casa && (it === 'hd' || (it === 'igual' && (dias <= 2 || t <= 30)))){
      r = exp >= 2 && (dias <= 2 || it === 'hd' && t <= 30)
        ? ['Heavy Duty: rutina consolidada', 'Dos ejercicios por entreno, una vez por semana, a muerte', 'Llevas tiempo entrenando y quieres el máximo resultado con el mínimo tiempo: la versión más radical de Mentzer, con peso muerto, fondos, sentadilla y jalón.', 'https://heavywork.arnoldwork.com/#rotacion', 'Empezar en HeavyWork']
        : ['Heavy Duty: la rutina ideal de Mentzer', 'Una serie al fallo por ejercicio, cuatro entrenos en rueda', 'Pocas series, todas al fallo y descanso de verdad. Entrenos de 20 a 40 minutos con modo serie guiado y cuaderno que te dice si progresas.', 'https://heavywork.arnoldwork.com/', 'Empezar en HeavyWork'];
    } else {
      var tipo = dias <= 2 ? 'Cuerpo completo, 2 días' : dias === 3 ? 'Cuerpo completo, 3 días' : dias === 4 ? 'Torso y pierna, 4 días' : 'Empuje, tirón y pierna';
      r = ['Rutina a medida: ' + tipo.toLowerCase(), exp === 0 ? 'Básicos bien aprendidos y subir poco a poco' : 'Volumen bien repartido y progresión semanal',
        (casa ? '<span>Con mancuernas en casa:</span> ' : '') + 'el generador te monta los ejercicios, series y repeticiones para <span>' + dias + ' días</span>' + (t <= 30 ? '<span>, en sesiones cortas</span>' : '') + '. <span>' + (exp === 0 ? 'Empieza lejos del fallo y céntrate en la técnica las primeras semanas.' : 'Apunta cada entreno para saber cuándo subir peso.') + '</span>',
        '/herramientas/generador-de-rutina/', 'Generar mi rutina'];
    }
    out.textContent = r[0]; out.appendChild(sub); sub.textContent = r[1];
    txt.innerHTML = r[2];
    acts.innerHTML = '';
    var a = document.createElement('a'); a.className = 'btn btn-sm'; a.href = r[3]; a.textContent = r[4] + ' →'; acts.appendChild(a);
    var b2 = document.createElement('a'); b2.className = 'btn btn-ghost btn-sm'; b2.href = '/herramientas/cuaderno-de-entreno/'; b2.textContent = 'Cuaderno de entreno'; acts.appendChild(b2);
  }
  reg(calcTest, ['teDias', 'teTiempo', 'teExp', 'teInt', 'teDonde']);

  /* ---------- borrar datos ---------- */
  on('clearAll', 'click', function(){
    if(!window.confirm('¿Borrar todo lo que esta página ha guardado en tu móvil?')) return;
    if(LS){
      try{
        var ks = []; for(var i = 0; i < LS.length; i++){ var k = LS.key(i); if(k && k.indexOf('aw.') === 0) ks.push(k); }
        ks.forEach(function(k){ LS.removeItem(k); });
      }catch(e){}
    }
    location.reload();
  });

  $('yr').textContent = new Date().getFullYear();
  recalc();
  if($('vList')) pintaVol();
  if($('tOut')) pinta();
})();
