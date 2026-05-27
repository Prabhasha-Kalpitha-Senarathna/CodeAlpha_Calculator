const expressionElement = document.getElementById("expression");
const resultElement = document.getElementById("result");
const keys = document.querySelector(".calculator__keys");
const themeToggle = document.getElementById("themeToggle");

let expression = "";
let justEvaluated = false;
const themeKey = "calculator-theme";

initializeTheme();

function updateDisplay() {
  expressionElement.textContent = expression || "0";

  const preview = computeExpression(expression);
  resultElement.textContent = preview === null ? "" : formatNumber(preview);
}

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "Error";
  }

  const rounded = Number.parseFloat(value.toFixed(10));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function appendValue(value) {
  if (justEvaluated && /[0-9.(]/.test(value)) {
    expression = "";
  }

  justEvaluated = false;

  if (value === ".") {
    const lastToken = getLastNumberToken(expression);
    if (lastToken.includes(".")) {
      return;
    }
    if (!lastToken || /[+\-*/(]$/.test(expression)) {
      expression += "0";
    }
  }

  if (isOperator(value)) {
    if (!expression && value !== "-") {
      return;
    }

    const lastChar = expression.slice(-1);
    if (isOperator(lastChar)) {
      expression = expression.slice(0, -1) + value;
    } else if (lastChar === "(" && value !== "-") {
      return;
    } else {
      expression += value;
    }
    updateDisplay();
    return;
  }

  if (value === ")") {
    const openCount = (expression.match(/\(/g) || []).length;
    const closeCount = (expression.match(/\)/g) || []).length;
    const lastChar = expression.slice(-1);
    if (openCount <= closeCount || isOperator(lastChar) || lastChar === "(") {
      return;
    }
  }

  expression += value;
  updateDisplay();
}

function clearAll() {
  expression = "";
  justEvaluated = false;
  updateDisplay();
}

function deleteLast() {
  expression = expression.slice(0, -1);
  justEvaluated = false;
  updateDisplay();
}

function equalize() {
  const value = computeExpression(expression);
  if (value === null) {
    resultElement.textContent = "Error";
    return;
  }

  expression = formatNumber(value);
  justEvaluated = true;
  updateDisplay();
}

function applyUnaryOperation(operation) {
  const currentValue = computeExpression(expression);

  if (currentValue === null) {
    resultElement.textContent = "Error";
    return;
  }

  const nextValue = operation(currentValue);
  if (!Number.isFinite(nextValue)) {
    resultElement.textContent = "Error";
    return;
  }

  expression = formatNumber(nextValue);
  justEvaluated = true;
  updateDisplay();
}

function percentCurrentValue() {
  if (!expression) {
    return;
  }

  applyUnaryOperation((value) => value / 100);
}

function squareRootCurrentValue() {
  if (!expression) {
    return;
  }

  applyUnaryOperation((value) => Math.sqrt(value));
}

function isOperator(value) {
  return ["+", "-", "*", "/"].includes(value);
}

function getLastNumberToken(source) {
  const match = source.match(/(?:^|[+\-*/(])(-?\d*\.?\d*)$/);
  return match ? match[1] : "";
}

function computeExpression(source) {
  if (!source) {
    return 0;
  }

  const tokens = tokenize(source);
  if (!tokens) {
    return null;
  }

  const values = [];
  const operators = [];

  for (const token of tokens) {
    if (typeof token === "number") {
      values.push(token);
      continue;
    }

    if (token === "(") {
      operators.push(token);
      continue;
    }

    if (token === ")") {
      while (operators.length && operators[operators.length - 1] !== "(") {
        if (!applyOperator(values, operators.pop())) {
          return null;
        }
      }

      if (!operators.length) {
        return null;
      }

      operators.pop();
      continue;
    }

    while (
      operators.length &&
      precedence(operators[operators.length - 1]) >= precedence(token)
    ) {
      if (!applyOperator(values, operators.pop())) {
        return null;
      }
    }

    operators.push(token);
  }

  while (operators.length) {
    const operator = operators.pop();
    if (operator === "(") {
      return null;
    }

    if (!applyOperator(values, operator)) {
      return null;
    }
  }

  return values.length === 1 ? values[0] : null;
}

function tokenize(source) {
  const tokens = [];
  let index = 0;
  let expectingNumber = true;

  while (index < source.length) {
    const char = source[index];

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (char === "(") {
      tokens.push(char);
      expectingNumber = true;
      index += 1;
      continue;
    }

    if (char === ")") {
      tokens.push(char);
      expectingNumber = false;
      index += 1;
      continue;
    }

    if (isOperator(char)) {
      if (char === "-" && expectingNumber) {
        const number = readNumber(source, index + 1);
        if (number === null) {
          return null;
        }
        tokens.push(-number.value);
        index = number.nextIndex;
        expectingNumber = false;
        continue;
      }

      if (expectingNumber) {
        return null;
      }

      tokens.push(char);
      expectingNumber = true;
      index += 1;
      continue;
    }

    if (/\d|\./.test(char)) {
      const number = readNumber(source, index);
      if (number === null) {
        return null;
      }

      tokens.push(number.value);
      index = number.nextIndex;
      expectingNumber = false;
      continue;
    }

    return null;
  }

  return expectingNumber ? null : tokens;
}

function readNumber(source, startIndex) {
  let index = startIndex;
  let hasDigit = false;
  let hasDecimal = false;
  let raw = "";

  while (index < source.length) {
    const char = source[index];

    if (/\d/.test(char)) {
      hasDigit = true;
      raw += char;
      index += 1;
      continue;
    }

    if (char === ".") {
      if (hasDecimal) {
        return null;
      }
      hasDecimal = true;
      raw += char;
      index += 1;
      continue;
    }

    break;
  }

  if (!hasDigit) {
    return null;
  }

  return {
    value: Number.parseFloat(raw),
    nextIndex: index,
  };
}

function precedence(operator) {
  if (operator === "+" || operator === "-") {
    return 1;
  }

  if (operator === "*" || operator === "/") {
    return 2;
  }

  return 0;
}

function applyOperator(values, operator) {
  if (values.length < 2) {
    return false;
  }

  const right = values.pop();
  const left = values.pop();

  switch (operator) {
    case "+":
      values.push(left + right);
      return true;
    case "-":
      values.push(left - right);
      return true;
    case "*":
      values.push(left * right);
      return true;
    case "/":
      values.push(right === 0 ? NaN : left / right);
      return true;
    default:
      return false;
  }
}

keys.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) {
    return;
  }

  const { value, action } = button.dataset;

  if (action === "clear") {
    clearAll();
    return;
  }

  if (action === "delete") {
    deleteLast();
    return;
  }

  if (action === "equals") {
    equalize();
    return;
  }

  if (action === "percent") {
    percentCurrentValue();
    return;
  }

  if (action === "sqrt") {
    squareRootCurrentValue();
    return;
  }

  if (value) {
    appendValue(value);
  }
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.dataset.theme === "light" ? "dark" : "light";
  setTheme(nextTheme);
});

document.addEventListener("keydown", (event) => {
  const { key } = event;

  if (/\d/.test(key) || [".", "+", "-", "*", "/", "(", ")"].includes(key)) {
    event.preventDefault();
    appendValue(key);
    return;
  }

  if (key === "Enter" || key === "=") {
    event.preventDefault();
    equalize();
    return;
  }

  if (key === "Backspace") {
    event.preventDefault();
    deleteLast();
    return;
  }

  if (key === "Escape") {
    event.preventDefault();
    clearAll();
    return;
  }

  if (key === "%") {
    event.preventDefault();
    percentCurrentValue();
    return;
  }

  if (key.toLowerCase() === "r") {
    event.preventDefault();
    squareRootCurrentValue();
  }
});

function initializeTheme() {
  const savedTheme = window.localStorage.getItem(themeKey);
  const preferredTheme =
    savedTheme || (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");

  setTheme(preferredTheme, false);
}

function setTheme(theme, persist = true) {
  document.body.dataset.theme = theme;
  themeToggle.textContent = theme === "light" ? "Dark mode" : "Light mode";
  themeToggle.setAttribute("aria-pressed", theme === "light" ? "true" : "false");

  if (persist) {
    window.localStorage.setItem(themeKey, theme);
  }
}

updateDisplay();
