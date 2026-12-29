/* VICTILES: tidies the layout of a tile's Description tab.
   The words stay as they are in the product. Only spacing, headings and lists change. */
(function () {
  var BLOCK = /^(DIV|P|H[1-6]|UL|OL|TABLE|SECTION|ARTICLE|BLOCKQUOTE|HR|IFRAME|FIGURE)$/;
  var RULE = /^[\s\u00a0\u200b_\-\u2010-\u2015\u2e3a\u2e3b\u2500=*.]*$/;
  var BULLET = /^[\s\u00a0]*(?:[\u2022\u00b7\u25aa\u25cf\u2713\u2714\u2705]|[-\u2013](?=[\s\u00a0]))[\s\u00a0]*/;
  var CLOSING = /^(shop (the|online|now)|shop .{0,60}(online|collection)|visit (us|our)|discover .{0,80}(victiles|showroom))/i;

  function textOf(node) { return node.textContent.replace(/[\s\u00a0\u200b]+/g, ' ').trim(); }
  function hasMedia(node) { return node.nodeType === 1 && (node.matches('img,iframe,video,table') || node.querySelector('img,iframe,video,table')); }

  /* A flat list of blocks: wrappers opened, <br> lines split, loose text gathered. */
  function blocks(root, out) {
    var loose = null;
    function flush() { if (loose) { out.push(loose); loose = null; } }
    Array.prototype.slice.call(root.childNodes).forEach(function (node) {
      if (node.nodeType === 8) return;
      if (node.nodeType === 1 && node.tagName === 'BR') { flush(); return; }
      if (node.nodeType === 1 && BLOCK.test(node.tagName)) {
        flush();
        if (/^(DIV|SECTION|ARTICLE|P|BLOCKQUOTE)$/.test(node.tagName)) {
          blocks(node, out);
        } else {
          out.push(node);
        }
        return;
      }
      if (node.nodeType === 1 && !hasMedia(node) && node.querySelector('br,div,p')) { flush(); blocks(node, out); return; }
      if (!loose) loose = document.createElement('p');
      loose.appendChild(node.cloneNode(true));
    });
    flush();
    return out;
  }

  function allStrong(node) {
    var strong = 0;
    node.querySelectorAll('strong,b').forEach(function (s) { if (!s.parentElement.closest('strong,b')) strong += textOf(s).length; });
    return strong > 0 && strong >= textOf(node).length - 2;
  }

  function stripBullet(node) {
    var walker = document.createTreeWalker(node, 4), t;
    while ((t = walker.nextNode())) {
      if (!t.nodeValue.replace(/[\s\u00a0]/g, '')) continue;
      t.nodeValue = t.nodeValue.replace(BULLET, '');
      if (t.nodeValue.replace(/[\s\u00a0]/g, '')) break;
    }
  }

  function clean(node) {
    [node].concat(Array.prototype.slice.call(node.querySelectorAll('*'))).forEach(function (el) {
      if (el.tagName !== 'IMG' && el.tagName !== 'IFRAME') { el.removeAttribute('style'); el.removeAttribute('width'); }
      ['cellpadding', 'cellspacing', 'border'].forEach(function (a) { el.removeAttribute(a); });
    });
    return node;
  }

  function heading(node) {
    var h = document.createElement('h3');
    h.textContent = textOf(node).replace(/\s*:$/, '');
    return h;
  }

  /* "Size: 600x600mm" becomes a label and a value. */
  function isFact(node) { return /^[^:.]{2,24}: ?\S.{0,170}$/.test(textOf(node)) && !node.querySelector('a,img'); }
  function fact(node) {
    var text = textOf(node), at = text.indexOf(':');
    var li = document.createElement('li'), label = document.createElement('span'), value = document.createElement('span');
    label.textContent = text.slice(0, at + 1);
    value.textContent = text.slice(at + 1).trim();
    li.append(label, ' ', value);
    return li;
  }

  function build(source) {
    var out = document.createElement('div');
    out.className = 'vt-desc';
    var list = null;
    var first = true;
    var items = blocks(source, []).filter(function (n) { return hasMedia(n) || !RULE.test(textOf(n)); });
    items.forEach(function (node, i) {
      var text = textOf(node);
      if (hasMedia(node)) { list = null; first = false; out.appendChild(clean(node.cloneNode(true))); return; }

      if (/^(UL|OL)$/.test(node.tagName)) {
        list = null; first = false;
        var copy = clean(node.cloneNode(true));
        copy.querySelectorAll('li').forEach(function (li) { if (!textOf(li)) li.remove(); else stripBullet(li); });
        var lis = Array.prototype.slice.call(copy.children);
        if (lis.length > 2 && lis.filter(isFact).length >= lis.length - 1) {
          copy.className = 'vt-desc__facts';
          lis.forEach(function (li) { if (isFact(li)) li.replaceWith(fact(li)); });
        }
        out.appendChild(copy);
        return;
      }

      if (BULLET.test(text) && text.length > 3) {
        if (!list || list.className) { list = document.createElement('ul'); out.appendChild(list); }
        var li = document.createElement('li');
        var item = clean(node.cloneNode(true));
        stripBullet(item);
        while (item.firstChild) li.appendChild(item.firstChild);
        list.appendChild(li);
        first = false;
        return;
      }
      if (node.tagName === 'P' && isFact(node) && ((items[i + 1] && items[i + 1].tagName === 'P' && isFact(items[i + 1])) || (list && list.className))) {
        if (!list || !list.className) { list = document.createElement('ul'); list.className = 'vt-desc__facts'; out.appendChild(list); }
        list.appendChild(fact(node));
        first = false;
        return;
      }
      list = null;

      var isH = /^H[1-6]$/.test(node.tagName);
      var next = items[i + 1];
      var short = text.length <= 110 && !/[.!?]$/.test(text);
      if (first && short && next && (isH || allStrong(node) || text.length <= 90)) {
        var title = heading(node);
        title.className = 'vt-desc__title';
        out.appendChild(title);
        first = false;
        return;
      }
      if (next && !node.querySelector('a') && ((isH && text.length <= 120) || (text.length <= 60 && /:$/.test(text)) || (short && text.length <= 60 && allStrong(node)))) {
        out.appendChild(heading(node));
        first = false;
        return;
      }
      var p = document.createElement('p');
      var body = clean(node.cloneNode(true));
      while (body.firstChild) p.appendChild(body.firstChild);
      if (CLOSING.test(text) && i >= 2) p.className = 'vt-desc__closing';
      out.appendChild(p);
      first = false;
    });
    /* The "visit us" line reads best last. */
    var closing = out.querySelectorAll('.vt-desc__closing');
    if (closing.length === 1) out.appendChild(closing[0]);
    return out;
  }

  window.vtDescription = build;
  document.querySelectorAll('[data-vt-description]').forEach(function (el) {
    try {
      var result = build(el);
      if (result.children.length) el.replaceChildren(result);
    } catch (e) { /* Keep the original text. */ }
    el.removeAttribute('data-vt-description');
  });
})();
