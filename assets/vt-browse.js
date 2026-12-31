/* Filters for collections above Shopify's 5,000 product limit.
   Filters and filtered grids come from the search view "vt-browse";
   the unfiltered grid stays the normal collection page. */
(() => {
  const root = document.querySelector("collection-section[data-vt-browse]");
  const nativeGrid = document.getElementById("product-grid");
  if (!root || !nativeGrid || typeof FacetFiltersForm === "undefined") return;

  const SOURCE = root.dataset.vtBrowse;
  const NATIVE_ID = nativeGrid.dataset.id;
  const PATH = window.location.pathname;
  const cache = new Map();
  let last = null;
  let ticket = 0;

  const priceMax = () =>
    Number(document.querySelector(".f-price__slider")?.dataset.max) || Infinity;

  const clean = (input) => {
    const out = new URLSearchParams();
    new URLSearchParams(input).forEach((value, key) => {
      if (key === "filter.v.price.gte" || key === "filter.v.price.lte") {
        const n = Number(value.replace(/[^\d.]/g, ""));
        if (key.endsWith("gte") ? !(n > 0) : !n || n >= priceMax()) return;
        out.set(key, n);
      } else if (key.startsWith("filter.")) {
        if (value && !out.getAll(key).includes(value)) out.append(key, value);
      } else if ((key === "sort_by" || key === "page") && value) {
        out.set(key, value);
      }
    });
    if (out.get("sort_by") === "relevance" && !hasFilter(out)) out.delete("sort_by");
    return out;
  };

  const hasFilter = (params) =>
    [...params.keys()].some((key) => key.startsWith("filter."));

  const get = (url) => {
    if (!cache.has(url)) {
      const request = fetch(url).then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      });
      request.catch(() => cache.delete(url));
      cache.set(url, request);
    }
    return cache
      .get(url)
      .then((html) => new DOMParser().parseFromString(html, "text/html"));
  };

  const addScripts = (doc) => {
    doc.querySelectorAll("#vt-browse-filters script[src]").forEach((old) => {
      const src = old.getAttribute("src");
      if (document.querySelector(`script[src="${CSS.escape(src)}"], script[data-vt-src="${CSS.escape(src)}"]`)) return;
      const script = document.createElement("script");
      script.type = "module";
      script.async = false;
      script.src = src;
      script.dataset.vtSrc = src;
      document.head.appendChild(script);
    });
  };

  /* Hide choices with no products; search counts stop at 1000. */
  const tidy = (box) =>
    box.querySelectorAll(".list__item").forEach((item) => {
      const label = item.querySelector(".form-checkbox__label");
      if (!label) return;
      const text = label.textContent.trim();
      if (text.endsWith("(0)") && !item.querySelector("input").hasAttribute("checked")) item.remove();
      else if (text.endsWith("(1000)")) label.textContent = text.replace("(1000)", "(1000+)");
    });

  const drawFilters = (doc) => {
    const form = document.getElementById("FacetFiltersForm");
    const fresh = doc.getElementById("vt-browse-filters");
    if (!form || !fresh) return;
    tidy(fresh);

    const pills = fresh.querySelector(".active-facets");
    const oldPills = form.querySelector(".active-facets");
    if (pills && oldPills) oldPills.innerHTML = pills.innerHTML;

    if (!form.dataset.vtReady) {
      fresh
        .querySelectorAll(":scope > link, :scope > collapsible-section")
        .forEach((el) => form.appendChild(document.importNode(el, true)));
      form.dataset.vtReady = "1";
      addScripts(doc);
      return;
    }
    fresh.querySelectorAll(".js-filter").forEach((el) => {
      const id = el.querySelector(".filter__body")?.id;
      const target = id && document.getElementById(id);
      if (!target) return;
      const top = target.querySelector("ul")?.scrollTop || 0;
      target.innerHTML = el.querySelector(".filter__body").innerHTML;
      if (target.querySelector("ul")) target.querySelector("ul").scrollTop = top;
      const count = target.closest(".js-filter").querySelector(".facets__selected");
      if (count) count.innerHTML = el.querySelector(".facets__selected").innerHTML;
    });
  };

  const drawGrid = (doc, params, filtered) => {
    const source = doc.getElementById("ProductGridContainer");
    const target = document.getElementById("ProductGridContainer");
    if (!source || !target) return;
    if (filtered) {
      source.querySelectorAll(".wt-pagination a").forEach((a) => {
        const page = new URL(a.getAttribute("href"), window.location.origin).searchParams.get("page") || "1";
        const next = new URLSearchParams(params);
        next.delete("page");
        if (page !== "1") next.set("page", page);
        a.setAttribute("href", `${PATH}?${next}`);
      });
    }
    target.innerHTML = source.innerHTML;
    if (typeof initializeScrollAnimationTrigger === "function") {
      initializeScrollAnimationTrigger(target);
    }
  };

  const show = async (params, { grid = true } = {}) => {
    const mine = ++ticket;
    const filtered = hasFilter(params);
    const joiner = params.toString() ? `&${params}` : "";
    if (grid) root.classList.add("vt-browse--busy");
    try {
      const jobs = [get(`${SOURCE}${joiner}`)];
      if (grid && !filtered) jobs.push(get(`${PATH}?section_id=${NATIVE_ID}${joiner}`));
      const [found, plain] = await Promise.all(jobs);
      if (mine !== ticket) return;
      drawFilters(found);
      if (grid) drawGrid(filtered ? found : plain, params, filtered);
      FacetFiltersForm.toggleActiveFacets(false);
      FacetFiltersForm.fireCustomEvent();
    } catch (error) {
      console.error("vt-browse", error);
      last = null;
    } finally {
      if (mine === ticket) root.classList.remove("vt-browse--busy", "vt-browse--wait");
    }
  };

  FacetFiltersForm.renderPage = (searchParams, event, updateURL = true) => {
    const params = clean(searchParams);
    if (event) params.delete("page");
    const key = params.toString();
    if (key === last) return;
    last = key;
    FacetFiltersForm.searchParamsPrev = key;
    if (updateURL) {
      history.pushState({ searchParams: key }, "", `${PATH}${key ? `?${key}` : ""}`);
    }
    show(params);
  };

  const first = clean(window.location.search);
  last = first.toString();
  const sort = document.getElementById("SortBy");
  if (sort && first.get("sort_by")) sort.value = first.get("sort_by");
  show(first, { grid: hasFilter(first) });
})();
