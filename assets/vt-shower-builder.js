if (!customElements.get('vt-shower-builder')) {
  customElements.define('vt-shower-builder', class extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      this.ready = true;
      this.entry = this.hasAttribute('data-entry');
      this.data = JSON.parse(this.querySelector('[data-sb-data]').textContent);
      const nf = new Intl.NumberFormat('en-AU', { style: 'currency', currency: this.data.currency });
      this.money = (c) => nf.format(c / 100);
      this.el = (n) => this.querySelector(`[data-sb="${n}"]`);
      /* One complete set: nothing to choose but the size, which is its own product. */
      if (this.data.one) {
        this.pick = { s: {}, set: { id: this.data.one } };
        this.el('add').addEventListener('click', () => this.add());
        return;
      }
      this.fixed = !!(this.el('b') && this.el('b').hasAttribute('data-fixed'));
      const d = this.data, std = (x) => /Standard Set/i.test(x.f);
      const mm = (t) => Number((t.match(/\d+/) || [0])[0]);
      /* Nominal sizes (820mm) become what they fit (750-810mm). */
      const fit = (m, v) => (m && m[v]) || v, map = d.fit || {};
      d.front.forEach((x) => { x.size = fit(map.f, x.size); });
      d.combos.forEach((x) => { x.f = fit(map.f, x.f); x.r = fit(map.r, x.r); });
      d.combos.filter(std).forEach((x) => d.sets.push({ id: x.id, a: mm(x.f), b: mm(x.r), price: x.price }));
      d.combos = d.combos.filter((x) => !std(x));
      /* Each return adds the same amount to every front, so the first front gives the return prices. */
      const f0 = d.combos[0] && d.front.find((x) => x.size === d.combos[0].f);
      d.ret = this.entry ? d.sides : !f0 ? [] : d.combos.filter((x) => x.f === f0.size).map((x) => ({ size: x.r, price: x.price - f0.price }));
      if (this.fixed) d.ret.forEach((x) => this.el('b').add(new Option(`${x.size} (+${this.money(x.price)})`, x.size)));
      this.data.sets.forEach((s) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = `${s.a} x ${s.b}mm ${this.money(s.price)}`;
        b.addEventListener('click', () => { this.el('a').value = s.a; this.el('b').value = s.b; this.update(); });
        s.button = b;
        this.el('sets').append(b);
      });
      this.restore();
      this.addEventListener('change', () => this.update());
      this.addEventListener('input', () => this.update());
      this.querySelectorAll('[data-sb-finish]').forEach((a) => a.addEventListener('click', () => this.save()));
      this.el('add').addEventListener('click', () => this.add());
      this.update();
    }
    key() { return 'vt-sb:' + this.data.series; }
    save() {
      try { sessionStorage.setItem(this.key(), JSON.stringify(Object.assign(this.state(), { y: window.scrollY }))); } catch (e) {}
    }
    restore() {
      try {
        const s = JSON.parse(sessionStorage.getItem(this.key()));
        sessionStorage.removeItem(this.key());
        if (!s) return;
        const c = this.querySelector(`[name="sb-layout"][value="${s.corner ? 'corner' : 'front'}"]`);
        if (c) c.checked = true;
        this.el('a').value = s.a || '';
        if (this.el('b')) this.el('b').value = s.b || '';
        this.querySelectorAll('[name="sb-fixing"]').forEach((r) => { if (r.value === s.fixing) r.checked = true; });
        requestAnimationFrame(() => window.scrollTo(0, s.y || 0));
      } catch (e) {}
    }
    state() {
      const v = (n) => { const r = this.querySelector(`[name="${n}"]:checked`); return r ? r.value : ''; };
      return { corner: this.entry || v('sb-layout') === 'corner', a: this.el('a').value, b: this.el('b') ? this.el('b').value : '', fixing: v('sb-fixing') };
    }
    range(size) { const m = size.match(/(\d+)\D+(\d+)/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; }
    /* On a shared edge (1000mm in 778-1000 and 1000-1200) the smaller, cheaper size wins. */
    match(list, mm) {
      const n = Number(mm);
      if (!mm || !Number.isFinite(n)) return null;
      return list.filter((x) => { const r = this.range(x.size); return n >= r[0] && n <= r[1]; })
        .sort((p, q) => this.range(p.size)[0] - this.range(q.size)[0])[0] || null;
    }
    limits(list) { const r = list.map((x) => this.range(x.size)); return [Math.min(...r.map((x) => x[0])), Math.max(...r.map((x) => x[1]))]; }
    gaps(list) {
      const r = list.map((x) => this.range(x.size)).sort((p, q) => p[0] - q[0]);
      return r.some((x, i) => i && x[0] > r[i - 1][1]);
    }
    sizes(list) {
      if (this.gaps(list)) return list.map((x) => x.size.replace('mm', '')).join(', ') + 'mm';
      const l = this.limits(list);
      return `${l[0]} to ${l[1]}mm`;
    }
    note(name, list, value, hit, plus, set) {
      const n = this.el(name + '-note'), input = this.el(name);
      const bad = value !== '' && !hit;
      const text = set ? 'Standard set' : hit ? `${hit.size} size: ${plus}${this.money(hit.price)}`
        : bad ? `Sizes available: ${this.sizes(list)}. ${this.data.help}` : this.sizes(list);
      n.className = 'vt-sb__note' + (set || hit ? ' is-ok' : bad ? ' is-bad' : '');
      if (n.textContent !== text) n.textContent = text;
      if (bad && !set) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
    update() {
      const s = this.state(), d = this.data;
      const own = d.front.filter((x) => x.fixing === s.fixing);
      const pool = own.length ? own : d.front;
      const f = this.match(pool, s.a);
      let r = !s.corner ? null : this.fixed ? d.ret.find((x) => x.size === s.b) || null : this.match(d.ret, s.b);
      const combo = !this.entry && f && r ? d.combos.find((x) => x.f === f.size && x.r === r.size) || null : null;
      if (combo) r = Object.assign({}, r, { price: combo.price - f.price });
      const set = s.corner ? d.sets.find((x) => x.a === Number(s.a) && x.b === Number(s.b)) || null : null;
      this.pick = { s, f, r, set, combo };
      this.querySelectorAll('[data-sb-corner]').forEach((e) => { e.toggleAttribute('hidden', !s.corner); });
      this.querySelectorAll('[data-sb-front]').forEach((e) => { e.toggleAttribute('hidden', s.corner); });
      this.el('sets').hidden = !(s.corner && d.sets.length);
      d.sets.forEach((x) => x.button.setAttribute('aria-pressed', x === set ? 'true' : 'false'));
      this.note('a', pool, s.a, f, '', set);
      if (this.el('b') && !this.fixed) this.note('b', d.ret, s.b, r, '+', set);
      const min = (l) => Math.min(...l.map((x) => x.price));
      const done = set || (f && (!s.corner || (this.entry ? r : combo)));
      const near = !set && s.corner && d.sets.find((x) => s.a && s.b && Math.abs(x.a - Number(s.a)) <= 20 && Math.abs(x.b - parseInt(s.b, 10)) <= 20);
      const hint = near ? `Close to the standard ${near.a} x ${near.b}mm set at ${this.money(near.price)}. Call 1300 569 065 to check if it fits.` : '';
      this.el('near').hidden = !near;
      if (this.el('near').textContent !== hint) this.el('near').textContent = hint;
      const total = set ? set.price : done ? f.price + (r ? r.price : 0) : min(pool) + (s.corner ? min(d.ret) : 0);
      const fresh = d.sel && !s.a && !s.b;
      this.el('price').textContent = fresh ? this.money(d.sel.price) : (done ? '' : 'From ') + this.money(total);
      this.el('for').textContent = fresh ? `, ${d.sel.label}` : '';
      if (!this.entry) this.el('front-label').textContent = set ? `Standard set ${set.a} x ${set.b}mm` : d.frontLabel || 'Front with door';
      this.el('front-line').textContent = set ? this.money(set.price) : f ? this.money(f.price) : 'Enter A';
      if (this.el('return-row')) {
        this.el('return-row').hidden = !s.corner || !!set;
        this.el('return-line').textContent = r ? this.money(r.price) : this.fixed ? 'Choose B' : 'Enter B';
      }
      this.el('total').textContent = done ? this.money(total) : '–';
      this.el('err').hidden = true;
    }
    fail(msg, input) {
      const e = this.el('err');
      e.textContent = msg; e.hidden = false;
      if (input) input.focus();
    }
    lines() {
      const { s, f, r, set, combo } = this.pick;
      const line = (x, properties) => ({ id: x.id, quantity: 1, properties });
      const fixing = s.fixing ? { Fixing: s.fixing } : {};
      if (set) return [line(set, fixing)];
      if (this.entry) return [line(f, { 'Side A': `${s.a}mm` }), line(r, { 'Side B': `${s.b}mm` })];
      if (!s.corner) return [line(f, { 'Front width': `${s.a}mm` })];
      return [line(combo, Object.assign({ 'Front width': `${s.a}mm` }, this.fixed ? {} : { 'Return depth': `${s.b}mm` }, fixing))];
    }
    async add() {
      const { s, f, r, set } = this.pick, btn = this.el('add');
      if (btn.getAttribute('aria-busy') === 'true') return;
      if (!set && !f) return this.fail('Enter an available size for A.', this.el('a'));
      if (!set && s.corner && !r) return this.fail(this.fixed ? 'Choose a return panel size for B.' : 'Enter an available size for B.', this.el('b'));
      const cart = document.querySelector('cart-drawer');
      const drawer = cart && cart.dataset.cartType === 'drawer';
      const body = { items: this.lines() };
      if (drawer) { body.sections = cart.getSectionsToRender().map((x) => x.id); body.sections_url = window.location.pathname; }
      btn.setAttribute('aria-busy', 'true');
      try {
        const res = await fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
        const json = await res.json();
        if (!res.ok || json.status) { this.fail(json.description || json.message || 'Could not add to cart. Please try again.'); return; }
        if (!drawer) { window.location = '/cart'; return; }
        cart.setActiveElement(btn);
        cart.renderContents(json, !document.body.classList.contains('page-overlay-cart-on'));
        cart.classList.remove('is-empty');
      } catch (e) {
        console.error(e);
        this.fail('Could not add to cart. Please try again.');
      } finally { btn.removeAttribute('aria-busy'); }
    }
  });
}
