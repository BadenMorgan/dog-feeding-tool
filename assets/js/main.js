(function () {
  "use strict";

  var STORAGE_KEY = "dog-feed-theme";
  var root = document.documentElement;
  var toggle = document.querySelector("[data-theme-toggle]");
  var label = document.querySelector("[data-theme-label]");

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (label) label.textContent = theme;
  }

  var stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    stored = null;
  }

  var prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  applyTheme(stored || (prefersLight ? "light" : "dark"));

  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (err) {
        /* storage unavailable */
      }
    });
  }

  /* Selectors, fields, charts, and the working all come from feeding.json.
     Each ready chart names its method: interpolate-rows reads between weight
     rows at an exact age, interpolate-columns reads between weight columns
     on an exact activity row. */

  var form = document.getElementById("feeding-form");
  if (!form) return;

  var config = null;
  var breedSelect = form.elements.breed;
  var brandSelect = form.elements.brand;
  var productSelect = form.elements.product;
  var stageField = form.querySelector("[data-stage-field]");
  var stageOptions = form.querySelector("[data-stage-options]");
  var fieldsMount = form.querySelector("[data-chart-fields]");
  var calculateButton = form.querySelector("[data-calculate]");
  var note = form.querySelector("[data-form-note]");

  var chartTable = document.querySelector("[data-chart-table]");
  var chartTag = document.querySelector("[data-chart-tag]");
  var chartNote = document.querySelector("[data-chart-note]");
  var calculatorNote = document.querySelector("[data-calculator-note]");
  var working = document.querySelector("[data-working]");

  var out = {
    value: document.querySelector("[data-result-value]"),
    cups: document.querySelector("[data-result-cups]"),
    meal: document.querySelector("[data-result-meal]"),
    meals: document.querySelector("[data-result-meals]"),
    energy: document.querySelector("[data-result-energy]"),
    pouch: document.querySelector("[data-result-pouch]"),
    pouchLabel: document.querySelector("[data-result-pouch-label]"),
    pouchRow: document.querySelector("[data-result-pouch-row]"),
    source: document.querySelector("[data-result-source]")
  };

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyTemplate(template, value) {
    return String(template).replace(/\{value\}/g, value);
  }

  function fill(template, tokens) {
    return String(template).replace(/\{(\w+)\}/g, function (_, key) {
      return tokens[key] != null ? tokens[key] : "";
    });
  }

  function findById(list, id) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function axisKeys(axis) {
    return axis.values.map(function (value) {
      return typeof value === "object" ? value.id : value;
    });
  }

  function indexOfKey(keys, target) {
    var i;
    for (i = 0; i < keys.length; i++) {
      if (String(keys[i]) === String(target)) return i;
    }
    return -1;
  }

  function numericAxis(chart) {
    return chart.method === "interpolate-rows" ? chart.rows : chart.columns;
  }

  function categoryAxis(chart) {
    return chart.method === "interpolate-rows" ? chart.columns : chart.rows;
  }

  function pointText(axis, key) {
    var i, value;
    for (i = 0; i < axis.values.length; i++) {
      value = axis.values[i];
      if (typeof value === "object" && String(value.id) === String(key)) return value.label;
    }
    if (axis.pointLabel) return applyTemplate(axis.pointLabel, key);
    if (axis.tableLabel) return applyTemplate(axis.tableLabel, key);
    if (axis.optionLabel) return applyTemplate(axis.optionLabel, key);
    return String(key) + (axis.unit ? " " + axis.unit : "");
  }

  function optionText(axis, key) {
    var i, value;
    for (i = 0; i < axis.values.length; i++) {
      value = axis.values[i];
      if (typeof value === "object" && String(value.id) === String(key)) return value.label;
    }
    if (axis.optionLabel) return applyTemplate(axis.optionLabel, key);
    return pointText(axis, key);
  }

  function tableTick(axis, key) {
    var i, value;
    for (i = 0; i < axis.values.length; i++) {
      value = axis.values[i];
      if (typeof value === "object" && String(value.id) === String(key)) {
        return value.tableLabel || value.label;
      }
    }
    if (axis.tableLabel) return applyTemplate(axis.tableLabel, key);
    return pointText(axis, key);
  }

  function targetText(axis, value) {
    if (axis.pointLabel) return applyTemplate(axis.pointLabel, value);
    if (axis.tableLabel) return applyTemplate(axis.tableLabel, value);
    return value + (axis.unit ? " " + axis.unit : "");
  }

  function brandsFor(breedId) {
    return config.brands.filter(function (brand) {
      return config.products.some(function (product) {
        return product.brandId === brand.id && product.breeds.indexOf(breedId) !== -1;
      });
    });
  }

  function productsFor(breedId, brandId) {
    return config.products.filter(function (product) {
      return product.brandId === brandId && product.breeds.indexOf(breedId) !== -1;
    });
  }

  function currentProduct() {
    return findById(config.products, productSelect.value);
  }

  function selectedStage() {
    var checked;
    if (stageField.hidden) return stageField.getAttribute("data-stage");
    checked = form.querySelector('input[name="stage"]:checked');
    return checked ? checked.value : stageField.getAttribute("data-stage");
  }

  function currentChart() {
    var product = currentProduct();
    var chart;
    if (!product) return null;
    chart = config.charts[product.id + ":" + selectedStage()];
    if (!chart || chart.status !== "ready") return null;
    return chart;
  }

  function fillSelect(select, options, preferred) {
    var ids = options.map(function (option) { return option.id; });
    var chosen = ids.indexOf(preferred) !== -1 ? preferred : (options.length ? options[0].id : "");
    select.innerHTML = options.map(function (option) {
      return '<option value="' + escapeHtml(option.id) + '"' +
        (option.id === chosen ? " selected" : "") + ">" +
        escapeHtml(option.label) + "</option>";
    }).join("");
    select.value = chosen;
    return chosen;
  }

  function renderStage(preferred) {
    var product = currentProduct();
    var stages = product ? product.stages.slice() : [];
    var html = "";

    if (stages.indexOf(preferred) === -1) {
      preferred = stages.indexOf(config.defaults.stage) !== -1
        ? config.defaults.stage
        : stages[0];
    }

    if (stages.length < 2) {
      stageField.hidden = true;
      stageOptions.innerHTML = "";
      stageField.setAttribute("data-stage", stages[0] || "");
      return;
    }

    stageField.hidden = false;
    stageField.setAttribute("data-stage", preferred);
    stages.forEach(function (stage) {
      var stageLabel = (config.stageLabels && config.stageLabels[stage]) || stage;
      html += '<label class="segment"><input type="radio" name="stage" value="' +
        escapeHtml(stage) + '"' + (stage === preferred ? " checked" : "") +
        "><span>" + escapeHtml(stageLabel) + "</span></label>";
    });
    stageOptions.innerHTML = html;
  }

  function numberField(axis) {
    var keys = axisKeys(axis);
    var html = '<div class="field"><label for="' + axis.id + '">' + escapeHtml(axis.label) + "</label>";
    html += '<div class="input-row"><input id="' + axis.id + '" name="' + axis.id +
      '" type="number" inputmode="decimal" min="' + keys[0] + '" max="' +
      keys[keys.length - 1] + '" step="0.1"';
    if (axis.example) html += ' placeholder="' + escapeHtml(axis.example) + '"';
    html += ">";
    if (axis.unit) html += '<span class="unit">' + escapeHtml(axis.unit) + "</span>";
    html += "</div>";
    if (axis.hint) html += '<p class="field-hint">' + escapeHtml(axis.hint) + "</p>";
    return html + "</div>";
  }

  function selectField(axis) {
    var html = '<div class="field"><label for="' + axis.id + '">' + escapeHtml(axis.label) + "</label>";
    html += '<select id="' + axis.id + '" name="' + axis.id + '">';
    html += '<option value="">' + escapeHtml(axis.placeholder || "Select…") + "</option>";
    axisKeys(axis).forEach(function (key) {
      html += '<option value="' + escapeHtml(key) + '">' + escapeHtml(optionText(axis, key)) + "</option>";
    });
    html += "</select>";
    if (axis.hint) html += '<p class="field-hint">' + escapeHtml(axis.hint) + "</p>";
    return html + "</div>";
  }

  function modeField(modes) {
    var html = '<fieldset class="field"><legend>' + escapeHtml(modes.label) +
      '</legend><div class="segments">';
    modes.options.forEach(function (option) {
      html += '<label class="segment"><input type="radio" name="' + escapeHtml(modes.id) +
        '" value="' + escapeHtml(option.id) + '"' +
        (option.id === modes.default ? " checked" : "") + "><span>" +
        escapeHtml(option.label) + "</span></label>";
    });
    return html + "</div></fieldset>";
  }

  function renderFields(chart) {
    var html;
    if (!chart) {
      fieldsMount.innerHTML = "";
      return;
    }
    // The interpolated axis is typed in. The other axis is an exact chart
    // column or row, even when its values are numbers (age in months).
    html = numberField(numericAxis(chart)) + selectField(categoryAxis(chart));
    if (chart.modes) html += modeField(chart.modes);
    fieldsMount.innerHTML = html;
  }

  function setNote(message) {
    note.textContent = message || "";
    note.hidden = !message;
  }

  function setSource(chart) {
    if (!chart) {
      out.source.textContent = "Chart not added yet.";
      return;
    }
    out.source.textContent =
      chart.name + " · " + chart.kcalPerKg + " kcal/kg · 1 cup = " +
      chart.cupMl + " ml = " + chart.cupGrams + " g";
  }

  function setCalculatorNote(chart) {
    if (!calculatorNote) return;
    calculatorNote.textContent = chart
      ? "Based on the " + chart.name + " chart."
      : "No feeding chart for this product yet.";
  }

  function clear() {
    out.value.textContent = "—";
    out.cups.textContent = "—";
    out.meal.textContent = "—";
    out.meals.textContent = "—";
    out.energy.textContent = "—";
    out.pouch.textContent = "—";
    out.pouchRow.hidden = true;
    resetWorking();
    highlight([]);
  }

  // Charts only list a few reference points, so read between them.
  function interpolate(columns, values, target) {
    var i = 0;
    var span, ratio;
    while (i < columns.length - 2 && target > columns[i + 1]) i++;

    span = columns[i + 1] - columns[i];
    ratio = span === 0 ? 0 : (target - columns[i]) / span;

    return {
      value: values[i] + (values[i + 1] - values[i]) * ratio,
      lower: i,
      upper: i + 1,
      ratio: ratio,
      exact: ratio === 0 ? i : (ratio === 1 ? i + 1 : -1)
    };
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function nearestIndex(columns, target) {
    var best = 0;
    var i;
    for (i = 1; i < columns.length; i++) {
      if (Math.abs(columns[i] - target) < Math.abs(columns[best] - target)) best = i;
    }
    return best;
  }

  function clampToAxis(axis, value) {
    var keys = axisKeys(axis);
    return Math.min(Math.max(value, keys[0]), keys[keys.length - 1]);
  }

  function rangeNote(axis, value, clamped) {
    var keys, min, max, phrase;
    if (!axis.edgeNoun || clamped === value) return "";
    keys = axisKeys(axis);
    min = keys[0];
    max = keys[keys.length - 1];
    phrase = axis.rangePhrase
      ? axis.rangePhrase.replace("{min}", min).replace("{max}", max)
      : min + "–" + max + (axis.unit ? " " + axis.unit : "");
    return "The chart covers " + phrase + ", so this uses the " + clamped +
      (axis.unit ? " " + axis.unit : "") + " " + axis.edgeNoun + ".";
  }

  function formatCups(grams, cupGrams) {
    var eighths = Math.round((grams / cupGrams) * 8);
    var whole = Math.floor(eighths / 8);
    var rest = eighths % 8;

    if (rest === 0) return String(whole);
    if (whole === 0) return rest + "/8";
    return whole + " + " + rest + "/8";
  }

  function formatPouches(count) {
    if (count === 0.5) return "½ per day";
    if (count === 1) return "1 per day";
    return count + " per day";
  }

  function cellId(mode, rowKey, colKey) {
    return "cell-" + (mode ? mode + "-" : "") + rowKey + "-" + colKey;
  }

  function gramTable(chart, mode) {
    return chart.modes ? chart.grams[mode] : chart.grams;
  }

  function mealCount(chart, rowKey, columnKey) {
    var meals = chart.meals || { count: 1 };
    var basis, rules, i;
    if (meals.count) return meals.count;
    basis = meals.by === "row" ? Number(rowKey) : Number(columnKey);
    rules = meals.rules || [];
    for (i = 0; i < rules.length; i++) {
      if (rules[i].max == null || basis <= rules[i].max) return rules[i].count;
    }
    return 1;
  }

  function modeById(chart, modeId) {
    var options, i;
    if (!chart.modes) return null;
    options = chart.modes.options;
    for (i = 0; i < options.length; i++) {
      if (options[i].id === modeId) return options[i];
    }
    return null;
  }

  function selectedMode(chart) {
    var checked = form.querySelector('input[name="' + chart.modes.id + '"]:checked');
    return checked ? checked.value : chart.modes.default;
  }

  function readingContext(chart, rowKey, modeId) {
    var option;
    if (chart.method !== "interpolate-columns") return "";
    option = modeById(chart, modeId);
    return pointText(chart.rows, rowKey) + " row" +
      (option && option.context ? ", " + option.context : "");
  }

  function readingSteps(read, labels, values, target, context) {
    var steps = [];
    var where = context ? " (" + escapeHtml(context) + ")" : "";

    if (read.exact >= 0) {
      steps.push(
        "The chart" + where + " lists <b>" + escapeHtml(labels[read.exact]) +
        "</b> directly: <b>" + values[read.exact] + " g</b> a day."
      );
      return steps;
    }

    steps.push(
      "The chart" + where + " jumps from <b>" + escapeHtml(labels[read.lower]) +
      "</b> (" + values[read.lower] + " g) to <b>" + escapeHtml(labels[read.upper]) +
      "</b> (" + values[read.upper] + " g). There is no " + escapeHtml(target) + " column."
    );
    steps.push(
      escapeHtml(target) + " sits " + Math.round(read.ratio * 100) +
      "% of the way between them, so reading between the two: <code>" +
      values[read.lower] + " + (" + values[read.upper] + " − " + values[read.lower] +
      ") × " + (round1(read.ratio * 100) / 100) + " = " + round1(read.value) + " g</code>."
    );
    return steps;
  }

  function applyExtras(chart, result, mode, clamped) {
    var columns = axisKeys(chart.columns);
    (chart.extras || []).forEach(function (extra) {
      var nearest, formatted;
      if (extra.whenMode && extra.whenMode !== mode) return;
      if (extra.lookup !== "nearest-column") return;
      nearest = nearestIndex(columns, clamped);
      formatted = formatPouches(extra.values[nearest]);
      result.pouches = extra.values[nearest];
      result.pouchLabel = extra.label;
      if (extra.step) {
        result.steps.push(fill(extra.step, {
          column: columns[nearest],
          unit: chart.columns.unit || "",
          formatted: formatted
        }));
      }
      if (extra.note) result.note = (result.note ? result.note + " " : "") + extra.note;
    });
  }

  function calculate(chart) {
    var numeric = numericAxis(chart);
    var category = categoryAxis(chart);
    var amount = parseFloat(form.elements[numeric.id].value);
    var categoryValue = form.elements[category.id].value;
    var mode = chart.modes ? selectedMode(chart) : null;
    var clamped, keys, series, read, rowKey, columnKey, catIndex, table;
    var meals, steps, result;

    if (!isFinite(amount) || amount <= 0 || !categoryValue) {
      return { error: chart.missing || "Enter the missing fields." };
    }

    clamped = clampToAxis(numeric, amount);
    keys = axisKeys(numeric);
    table = gramTable(chart, mode);

    if (chart.method === "interpolate-rows") {
      catIndex = indexOfKey(axisKeys(category), categoryValue);
      if (catIndex < 0) return { error: chart.missing || "Choose a column." };
      series = axisKeys(chart.rows).map(function (key) {
        return table[key][catIndex];
      });
      columnKey = categoryValue;
      rowKey = clamped;
    } else if (chart.method === "interpolate-columns") {
      rowKey = categoryValue;
      columnKey = clamped;
      series = table[rowKey];
      if (!series) return { error: chart.missing || "Choose a row." };
    } else {
      return { error: "This chart’s calculation method is not supported." };
    }

    read = interpolate(keys, series, clamped);
    meals = mealCount(chart, rowKey, columnKey);
    steps = readingSteps(
      read,
      keys.map(function (key) { return pointText(numeric, key); }),
      series,
      targetText(numeric, clamped),
      readingContext(chart, rowKey, mode)
    );

    if (chart.meals && chart.meals.step) {
      steps.push(fill(chart.meals.step, {
        column: escapeHtml(optionText(category, categoryValue)),
        count: meals,
        grams: Math.round(read.value),
        perMeal: Math.round(read.value / meals)
      }));
    }

    result = {
      chart: chart,
      grams: read.value,
      meals: meals,
      cells: (read.exact >= 0 ? [read.exact] : [read.lower, read.upper]).map(function (i) {
        return chart.method === "interpolate-rows"
          ? cellId(mode, keys[i], columnKey)
          : cellId(mode, rowKey, keys[i]);
      }),
      steps: steps,
      note: rangeNote(numeric, amount, clamped)
    };

    applyExtras(chart, result, mode, clamped);
    return result;
  }

  function cell(id, grams, cupGrams, groupStart) {
    return '<td id="' + id + '"' + (groupStart ? ' class="group-start"' : "") + ">" +
      '<span class="cell-g">' + grams + "</span>" +
      '<span class="cell-cups">' + formatCups(grams, cupGrams) + "</span></td>";
  }

  function buildGridTable(chart) {
    var rows = axisKeys(chart.rows);
    var cols = axisKeys(chart.columns);
    var html = '<table class="chart-table"><thead><tr><th scope="col">' +
      escapeHtml(chart.rows.corner || chart.rows.label) + "</th>";

    cols.forEach(function (col) {
      html += '<th scope="col">' + escapeHtml(tableTick(chart.columns, col)) + "</th>";
    });
    html += "</tr></thead><tbody>";

    rows.forEach(function (row) {
      html += '<tr><th scope="row">' + escapeHtml(tableTick(chart.rows, row)) + "</th>";
      cols.forEach(function (col, i) {
        html += cell(cellId(null, row, col), chart.grams[row][i], chart.cupGrams, false);
      });
      html += "</tr>";
    });

    return html + "</tbody></table>";
  }

  function buildModeTable(chart) {
    var rows = axisKeys(chart.rows);
    var cols = axisKeys(chart.columns);
    var modes = chart.modes.options;
    var html = '<table class="chart-table"><thead><tr><th rowspan="2" scope="col">' +
      escapeHtml(chart.rows.corner || chart.rows.label) + "</th>";

    cols.forEach(function (col) {
      html += '<th colspan="' + modes.length + '" scope="colgroup" class="group-start">' +
        escapeHtml(tableTick(chart.columns, col)) + "</th>";
    });
    html += "</tr><tr>";
    cols.forEach(function () {
      modes.forEach(function (option, i) {
        html += '<th scope="col"' + (i === 0 ? ' class="group-start"' : "") + ">" +
          escapeHtml(option.tableLabel || option.label) + "</th>";
      });
    });
    html += "</tr></thead><tbody>";

    rows.forEach(function (row) {
      html += '<tr><th scope="row">' + escapeHtml(pointText(chart.rows, row)) + "</th>";
      cols.forEach(function (col, colIndex) {
        modes.forEach(function (option, modeIndex) {
          html += cell(
            cellId(option.id, row, col),
            chart.grams[option.id][row][colIndex],
            chart.cupGrams,
            modeIndex === 0
          );
        });
      });
      html += "</tr>";
    });

    return html + "</tbody></table>";
  }

  function renderChart(chart, stage) {
    if (!chart) {
      chartTable.innerHTML = '<p class="empty-note">This feeding chart has not been added yet.</p>';
      chartTag.textContent = stage || "";
      chartNote.textContent = "";
      return;
    }
    chartTable.innerHTML = chart.modes ? buildModeTable(chart) : buildGridTable(chart);
    chartTag.textContent = stage || "";
    chartNote.textContent = chart.chartNote || "";
  }

  function highlight(ids) {
    var used = chartTable.querySelectorAll(".is-used");
    var i;
    for (i = 0; i < used.length; i++) used[i].classList.remove("is-used");
    (ids || []).forEach(function (id) {
      var target = document.getElementById(id);
      if (target) target.classList.add("is-used");
    });
  }

  function renderWorking(result) {
    var chart = result.chart;
    var grams = result.grams;
    var steps = result.steps.slice();

    steps.push(
      "A cup is " + chart.cupGrams + " g of this food, so " + Math.round(grams) + " ÷ " +
      chart.cupGrams + " = <b>" + formatCups(grams, chart.cupGrams) +
      "</b> cups, rounded to the nearest eighth like the bag."
    );
    steps.push(
      "At " + chart.kcalPerKg + " kcal/kg, that is <code>" + Math.round(grams) +
      " g × " + (chart.kcalPerKg / 1000) + " = " +
      Math.round((grams / 1000) * chart.kcalPerKg) + " kcal</code> a day."
    );

    working.innerHTML = steps.map(function (step) {
      return "<li>" + step + "</li>";
    }).join("");
  }

  function resetWorking() {
    working.innerHTML = "<li>Run a calculation to see the steps.</li>";
  }

  function renderSelection() {
    var product = currentProduct();
    var stage = product ? selectedStage() : "";
    var chart = currentChart();
    renderFields(chart);
    renderChart(chart, stage);
    setCalculatorNote(chart);
    setSource(chart);
    if (calculateButton) calculateButton.disabled = !chart;
    setNote(chart ? "" : "This product has no feeding chart yet.");
    clear();
  }

  function onBrand() {
    fillSelect(
      productSelect,
      productsFor(breedSelect.value, brandSelect.value),
      productSelect.value
    );
    renderStage(selectedStage());
    renderSelection();
  }

  function onBreed() {
    fillSelect(brandSelect, brandsFor(breedSelect.value), brandSelect.value);
    onBrand();
  }

  function applyDefaults() {
    var defaults = config.defaults;
    fillSelect(breedSelect, config.breeds, defaults.breed);
    fillSelect(brandSelect, brandsFor(breedSelect.value), defaults.brand);
    fillSelect(
      productSelect,
      productsFor(breedSelect.value, brandSelect.value),
      defaults.product
    );
    renderStage(defaults.stage);
    renderSelection();
  }

  form.addEventListener("change", function (event) {
    var name = event.target.name;
    if (name === "breed") onBreed();
    else if (name === "brand") onBrand();
    else if (name === "product") {
      renderStage(selectedStage());
      renderSelection();
    } else if (name === "stage") renderSelection();
  });

  form.addEventListener("submit", function (event) {
    var chart, result, grams;
    event.preventDefault();
    chart = currentChart();

    if (!chart) {
      setNote("This product has no feeding chart yet.");
      clear();
      return;
    }

    result = calculate(chart);
    if (result.error) {
      setNote(result.error);
      clear();
      return;
    }

    setNote(result.note);
    grams = result.grams;
    out.value.textContent = Math.round(grams);
    out.cups.textContent = formatCups(grams, result.chart.cupGrams);
    out.meal.textContent = Math.round(grams / result.meals) + " g";
    out.meals.textContent = result.meals;
    out.energy.textContent = Math.round((grams / 1000) * result.chart.kcalPerKg) + " kcal";

    out.pouchRow.hidden = result.pouches == null;
    if (result.pouches != null) {
      if (result.pouchLabel) out.pouchLabel.textContent = result.pouchLabel;
      out.pouch.textContent = formatPouches(result.pouches);
    }

    renderWorking(result);
    highlight(result.cells);
  });

  form.addEventListener("reset", function (event) {
    event.preventDefault();
    if (config) applyDefaults();
  });

  fetch("assets/data/feeding.json")
    .then(function (response) {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    })
    .then(function (data) {
      config = data;
      applyDefaults();
    })
    .catch(function () {
      if (calculatorNote) calculatorNote.textContent = "The feeding config could not be loaded.";
      setNote("The feeding config could not be loaded.");
    });
})();
