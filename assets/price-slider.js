import noUiSlider from "./nouislider.min.mjs";

class PriceSlider extends HTMLElement {
  constructor() {
    super();
    this.init();
  }

  init() {
    const priceSlider = this.querySelector(".f-price__slider");
    const inputFrom = this.querySelector(".f-price__input--from");
    const inputTo = this.querySelector(".f-price__input--to");
    const rangeMin = parseInt(priceSlider.dataset.min);
    const rangeMax = parseInt(priceSlider.dataset.max);
    const step = parseInt(priceSlider.dataset.step);
    const currency = priceSlider.dataset.currency;
    const applyButton = document.querySelector(".btn-checkout.wt-cart__cta");
    const facetForm = document.querySelector("facet-filters-form > form");
    const isSliderInCollapsible = this.closest(".f-price-slider ");

    noUiSlider.create(priceSlider, {
      start: [inputFrom.value || 0, inputTo.value || 0],
      connect: true,
      step,
      tooltips: [true, true],
      range: {
        min: rangeMin,
        max: rangeMax,
      },
      format: wNumb({
        decimals: 0,
        thousand: "",
        prefix: `${currency} `,
      }),
    });

    if (isSliderInCollapsible) {
      const uiHandlers = priceSlider.querySelectorAll(".noUi-handle");
      setTabindex(uiHandlers, "-1");
    }

    const debouncedUpdate = debounce((values, handle) => {
      let value = values[handle];
      if (handle) {
        inputTo.value = value;
        inputTo.setAttribute("value", value);
        inputTo.dispatchEvent(new Event("change"));
      } else {
        inputFrom.value = value;
        inputFrom.setAttribute("value", value);
        inputFrom.dispatchEvent(new Event("change"));
      }

      facetForm.dispatchEvent(new Event("input"));
    }, 300);

    priceSlider.noUiSlider.on("change", function (values, handle) {
      debouncedUpdate(values, handle);
    });

    inputFrom.addEventListener("change", function () {
      priceSlider.noUiSlider.set([this.value, null]);
    });

    inputTo.addEventListener("change", function () {
      priceSlider.noUiSlider.set([null, this.value]);
    });

    // Prices typed by the customer: apply them once finished, not on every key.
    const toNumber = (text) => Number(String(text).replace(/[^\d.]/g, ""));
    const applyTyped = (changed) => {
      let from = Math.min(toNumber(inputFrom.value) || 0, rangeMax);
      let to = Math.min(toNumber(inputTo.value) || rangeMax, rangeMax);
      if (from > to) {
        if (changed === inputFrom) to = rangeMax;
        else from = 0;
      }
      priceSlider.noUiSlider.set([`${currency} ${from}`, `${currency} ${to}`]);
      inputFrom.value = `${currency} ${from}`;
      inputTo.value = `${currency} ${to}`;
      facetForm.dispatchEvent(new Event("input"));
    };
    this.addEventListener(
      "change",
      (event) => {
        if (!event.isTrusted || !event.target.matches(".f-price__input")) return;
        event.stopPropagation();
        applyTyped(event.target);
      },
      true,
    );
    [inputFrom, inputTo].forEach((input) => {
      input.inputMode = "decimal";
      input.addEventListener("input", (event) => event.stopPropagation());
      input.addEventListener("focus", () => input.select());
      input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        input.blur();
      });
    });

    applyButton.addEventListener("click", () => {
      inputTo.dispatchEvent(new Event("change"));
      inputFrom.dispatchEvent(new Event("change"));
    });
  }

  debounce(func, wait) {
    let timeout;
    return function (...args) {
      const context = this;
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(context, args), wait);
    };
  }
}

customElements.define("price-slider", PriceSlider);
