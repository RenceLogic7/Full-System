document.addEventListener("DOMContentLoaded", () => {

  const $ = id => document.getElementById(id);

  const qEl = $("question");
  const iEl = $("interaction");
  const fEl = $("feedback");
  const sEl = $("steps");

  const answerInput = $("answerInput");
  const exprInput = $("expressionInput");

  const topicEl = $("topic");
  const modeEl = $("mode");
  const diffEl = $("difficulty");

  let state = {
    answer: "",
    steps: [],
    stepIndex: 0,
    stats: { total: 0, correct: 0 },
    finalChecked: false,
    workingLog: []
  };

  if (!qEl || !answerInput || !exprInput || !topicEl || !modeEl || !diffEl) {
  console.error("Missing required DOM elements");
  return;
}

  /* =========================
     SUP / SUB ENGINE
  ========================== */

  const sup = {
    "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵",
    "6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻",
    "x":"ˣ","y":"ʸ","n":"ⁿ"
  };

  const sub = {
    "0":"₀","1":"₁","2":"₂","3":"₃","4":"₄",
    "5":"₅","6":"₆","7":"₇","8":"₈","9":"₉"
  };

  function toSup(str){
    return String(str).split("").map(c => sup[c] || c).join("");
  }

  function toSub(str){
    return String(str).split("").map(c => sub[c] || c).join("");
  }

  function toSupGroup(str){
  const supMap = {
    "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵",
    "6":"⁶","7":"⁷","8":"⁸","9":"⁹",
    "+":"⁺","-":"⁻",
    "x":"ˣ","y":"ʸ","n":"ⁿ",
    "(":"⁽",")":"⁾"
  };

  return String(str)
    .split("")
    .map(c => supMap[c] || c)
    .join("");
}

  /* =========================
     LIVE SUPERSCRIPT CONVERSION
  ========================== */

  function convertPowersLive(el){
    let val = el.value;
    val = val.replace(/\^(-?\d+)/g, (_, num) => toSup(num));
    el.value = val;
  }

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      convertPowersLive(el);
    }
  });

  /* =========================
     KEYBOARD SUP/SUB (UNCHANGED - IMPORTANT)
  ========================== */

  function applyFormat(map){
    const el = document.activeElement;
    if (!el || !el.setRangeText) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (start === end) return;

    const selected = el.value.slice(start, end);
    const formatted = [...selected].map(c => map[c] || c).join("");

    el.setRangeText(formatted, start, end, "end");
  }

  document.addEventListener("keydown", (e) => {

    if (e.ctrlKey && e.shiftKey && (e.key === "+" || e.key === "=")) {
      e.preventDefault();
      applyFormat(sup);
      return;
    }

    if (e.ctrlKey && e.shiftKey && e.key === "-") {
      e.preventDefault();
      applyFormat(sub);
      return;
    }

  }, true);

  /* =========================
     HELPERS
  ========================== */

  function rand(a,b){
    return Math.floor(Math.random()*(b-a+1))+a;
  }

  function normalize(s){
    return String(s)
      .toLowerCase()
      .replace(/\s+/g,"")
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,d =>
        "0123456789"["⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(d)]
      )
      .replace(/\^/g,"");
  }

  function level(){
    return diffEl?.value || "simple";
  }

  function range(){
    if(level() === "simple") return [2,3];
    if(level() === "medium") return [2,5];
    return [3,10];
  }

  function pick(arr){
    return arr[rand(0, arr.length - 1)];
  }

  function vX(){ return pick(["x","y","a","m","n"]); }

  function formatFinalPower(val){
    const baseMatch = state.answer.match(/[a-z]/i);
    const base = baseMatch ? baseMatch[0] : "m";

    if (/^-?\d+$/.test(val.trim())) {
      return base + toSup(val.trim());
    }

    return val;
  }

  /* =========================
     GENERATORS (UNCHANGED)
  ========================== */

  function genIndices(){

  const lvl = level();
  const vars = ["x","y","a","m","n"];
  const x = pick(vars);
  const y = pick(vars.filter(v => v !== x));

  const randCoeff = () => rand(2,9);

  const term = (coef, base, exp) => {
    return (coef === 1 ? "" : coef) + base + toSup(exp);
  };

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const a = rand(1,4);
    const b = rand(1,4);
    const type = rand(1,3);

    if (type === 1) {
      return {
        q: `${x}${toSup(a)} × ${x}${toSup(b)}`,
        a: `${x}${toSup(a+b)}`,
        steps: [
          `Same base: ${x}`,
          `Add exponents: ${a} + ${b}`,
          `Final: ${x}${toSup(a+b)}`
        ]
      };
    }

    if (type === 2) {
      return {
        q: `${x}${toSup(a)} ÷ ${x}${toSup(b)}`,
        a: `${x}${toSup(a-b)}`,
        steps: [
          `Same base: ${x}`,
          `Subtract exponents: ${a} - ${b}`,
          `Final: ${x}${toSup(a-b)}`
        ]
      };
    }

    return {
      q: `(${x}${toSup(a)})${toSup(b)}`,
      a: `${x}${toSup(a*b)}`,
      steps: [
        `Power rule`,
        `Multiply exponents: ${a} × ${b}`,
        `Final: ${x}${toSup(a*b)}`
      ]
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const a = rand(2,6);
    const b = rand(2,6);
    const c1 = randCoeff();
    const c2 = randCoeff();

    const type = rand(1,4);

    // Multiply with coefficients
    if (type === 1) {
      return {
        q: `${term(c1,x,a)} × ${term(c2,x,b)}`,
        a: `${c1*c2}${x}${toSup(a+b)}`,
        steps: [
          `Multiply coefficients: ${c1} × ${c2} = ${c1*c2}`,
          `Same base: ${x}`,
          `Add exponents: ${a} + ${b} = ${a+b}`,
          `Final: ${c1*c2}${x}${toSup(a+b)}`
        ]
      };
    }

    // Division with coefficients
    if (type === 2) {
      return {
        q: `${term(c1,x,a)} ÷ ${term(c2,x,b)}`,
        a: `${Math.floor(c1/c2)}${x}${toSup(a-b)}`,
        steps: [
          `Divide coefficients: ${c1} ÷ ${c2}`,
          `Same base: ${x}`,
          `Subtract exponents: ${a} - ${b} = ${a-b}`,
          `Final`
        ]
      };
    }

    // Two variables
    if (type === 3) {
      const ay = rand(1,4);
      const by = rand(1,4);

      return {
        q: `${x}${toSup(a)}${y}${toSup(ay)} × ${x}${toSup(b)}${y}${toSup(by)}`,
        a: `${x}${toSup(a+b)}${y}${toSup(ay+by)}`,
        steps: [
          `Group like bases`,
          `Add exponents of ${x}: ${a}+${b}`,
          `Add exponents of ${y}: ${ay}+${by}`,
          `Final: ${x}${toSup(a+b)}${y}${toSup(ay+by)}`
        ]
      };
    }

    // Power rule with coefficient
    return {
      q: `(${term(c1,x,a)})${toSup(b)}`,
      a: `${Math.pow(c1,b)}${x}${toSup(a*b)}`,
      steps: [
        `Apply power to coefficient: ${c1}^${b} = ${Math.pow(c1,b)}`,
        `Multiply exponents: ${a} × ${b} = ${a*b}`,
        `Combine`,
        `Final`
      ]
    };
  }

  // ================= HARD =================

  const a = rand(2,8);
  const b = rand(2,8);
  const c = rand(2,5);
  const d = rand(2,5);

  const c1 = randCoeff();
  const c2 = randCoeff();

  const type = rand(1,5);

  // Type 1: Multiply + Divide
  if (type === 1) {

    let steps = [];

    steps.push(`Multiply coefficients: ${c1}×${c2} = ${c1*c2}`);
    steps.push(`Add exponents: ${a}+${b} = ${a+b}`);
    steps.push(`Subtract exponent: ${(a+b)} - ${c} = ${(a+b)-c}`);
    steps.push(`Final: ${c1*c2}${x}${toSup((a+b)-c)}`);

    return {
      q: `${term(c1,x,a)} × ${term(c2,x,b)} ÷ ${x}${toSup(c)}`,
      a: `${c1*c2}${x}${toSup((a+b)-c)}`,
      steps
    };
  }

  // Type 2: Power then multiply
  if (type === 2) {

    let steps = [];

    steps.push(`Power rule: multiply exponents ${a}×${b}`);
    steps.push(`Result: ${a*b}`);
    steps.push(`Add exponent: ${a*b}+${c}`);
    steps.push(`Final: ${x}${toSup(a*b + c)}`);

    return {
      q: `(${x}${toSup(a)})${toSup(b)} × ${x}${toSup(c)}`,
      a: `${x}${toSup(a*b + c)}`,
      steps
    };
  }

  // Type 3: Multi-variable division
  if (type === 3) {

    let steps = [];

    steps.push(`Separate variables`);
    steps.push(`Subtract ${x}: ${a}-${c} = ${a-c}`);
    steps.push(`Subtract ${y}: ${b}-${d} = ${b-d}`);
    steps.push(`Combine variables`);
    steps.push(`Final: ${x}${toSup(a-c)}${y}${toSup(b-d)}`);

    return {
      q: `${x}${toSup(a)}${y}${toSup(b)} ÷ ${x}${toSup(c)}${y}${toSup(d)}`,
      a: `${x}${toSup(a-c)}${y}${toSup(b-d)}`,
      steps
    };
  }

  // Type 4: Power over bracket
  if (type === 4) {

    let steps = [];

    steps.push(`Apply power to coefficient: ${c1}^${c}`);
    steps.push(`Multiply exponent of ${x}: ${a}×${c}`);
    steps.push(`Multiply exponent of ${y}: ${b}×${c}`);
    steps.push(`Combine`);
    steps.push(`Final`);

    return {
      q: `(${term(c1,x,a)}${y}${toSup(b)})${toSup(c)}`,
      a: `${Math.pow(c1,c)}${x}${toSup(a*c)}${y}${toSup(b*c)}`,
      steps
    };
  }

  // Type 5: FULL COMPLEX (6 steps)

  let steps = [];

  steps.push(`Multiply inside bracket: ${c1}×${c2} = ${c1*c2}`);
  steps.push(`Add exponents: ${a}+${b} = ${a+b}`);
  steps.push(`Apply power to coefficient: (${c1*c2})^${c} = ${Math.pow(c1*c2,c)}`);
  steps.push(`Multiply exponents: (${a+b})×${c} = ${(a+b)*c}`);
  steps.push(`Subtract exponent: ${(a+b)*c} - ${d} = ${(a+b)*c - d}`);
  steps.push(`Final: ${Math.pow(c1*c2,c)}${x}${toSup((a+b)*c - d)}`);

  return {
    q: `(${term(c1,x,a)} × ${term(c2,x,b)})${toSup(c)} ÷ ${x}${toSup(d)}`,
    a: `${Math.pow(c1*c2,c)}${x}${toSup((a+b)*c - d)}`,
    steps
  };
}

  function genIndicial(){

  const lvl = level();

  const bases = [2,3,4,5,6];
  const vars = ["x","y","a","m","n"];

  const base = pick(bases);
  const v = pick(vars);

  const k = rand(1,5);
  const x = rand(1,6);

  // SAFE TEXT FORMAT (fallback / GO field safe)
  function caretExp(str){
    return str; // keeps raw structure like (y+2)
  }

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const type = rand(1,3);

    if (type === 1) {
      return {
        q: `${base}^(${v}+${k}) = ${base}^(${x+k})`,
        display: `${base}⁽${v}+${k}⁾ = ${base}⁽${x+k}⁾`,
        a: `${v}=${x}`,
        steps: [
          `Same base rule`,
          `Equate exponents`,
          `Solve for ${v}`
        ]
      };
    }

    if (type === 2) {
      return {
        q: `x^${k} = ${x ** k}`,
        display: `x⁽${k}⁾ = ${x ** k}`,
        a: `x=${x}`,
        steps: [
          `Take k-th root`,
          `Solve for x`
        ]
      };
    }

    return {
      q: `${base}^${x} × ${base}^${k} = ${base}^${x+k}`,
      display: `${base}⁽${x}⁾ × ${base}⁽${k}⁾ = ${base}⁽${x+k}⁾`,
      a: `identity`,
      steps: [
        `Add exponents rule`,
        `Simplify`
      ]
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const type = rand(1,4);

    if (type === 1) {
      return {
        q: `${base}^(2${v}+${k}) = ${base}^(${2*x+k})`,
        display: `${base}⁽2${v}+${k}⁾ = ${base}⁽${2*x+k}⁾`,
        a: `${v}=${x}`,
        steps: [
          `Same base`,
          `Equate exponents`,
          `Solve linear equation`
        ]
      };
    }

    if (type === 2) {
      return {
        q: `(${base}^${x})^2 = ${base}^${2*x}`,
        display: `(${base}⁽${x}⁾)² = ${base}⁽${2*x}⁾`,
        a: `identity`,
        steps: [
          `Power of power rule`,
          `Multiply exponents`
        ]
      };
    }

    if (type === 3) {
      return {
        q: `${base}^${x} / ${base}^${k} = ${base}^${x-k}`,
        display: `${base}⁽${x}⁾ ÷ ${base}⁽${k}⁾ = ${base}⁽${x-k}⁾`,
        a: `identity`,
        steps: [
          `Subtract exponents`,
          `Simplify`
        ]
      };
    }

    return {
      q: `${base}^(${v}+${k}) = ${base}^(${v}+${x})`,
      display: `${base}⁽${v}+${k}⁾ = ${base}⁽${v}+${x}⁾`,
      a: `${v}=${x-k}`,
      steps: [
        `Same base`,
        `Equate exponents`,
        `Solve`
      ]
    };
  }

  // ================= HARD =================
  if (lvl === "hard") {

    const type = rand(1,4);

    if (type === 1) {
      return {
        q: `${base}^(3${v}+${k}) = ${base}^(${3*x+k})`,
        display: `${base}⁽3${v}+${k}⁾ = ${base}⁽${3*x+k}⁾`,
        a: `${v}=${x}`,
        steps: [
          `Same base`,
          `Equate exponents`,
          `Solve`
        ]
      };
    }

    if (type === 2) {
      return {
        q: `(${base}^${x})^3 / ${base}^${x}`,
        display: `(${base}⁽${x}⁾)³ ÷ ${base}⁽${x}⁾`,
        a: `identity`,
        steps: [
          `Power rule`,
          `Subtract exponents`,
          `Simplify`
        ]
      };
    }

    if (type === 3) {
      return {
        q: `${base}^${x} × ${base}^${x} = ${base}^(2${x})`,
        display: `${base}⁽${x}⁾ × ${base}⁽${x}⁾ = ${base}⁽2${x}⁾`,
        a: `identity`,
        steps: [
          `Add exponents`,
          `Verify identity`
        ]
      };
    }

    return {
      q: `${base}^(${v}+${k}) = ${base}^(2${v}+${x})`,
      display: `${base}⁽${v}+${k}⁾ = ${base}⁽2${v}+${x}⁾`,
      a: `${v}=${x-k}`,
      steps: [
        `Same base`,
        `Equate exponents`,
        `Solve`
      ]
    };
  }

  // ================= COMPLEX =================
  {
    const type = rand(1,3);

    if (type === 1) {
      return {
        q: `${base}^(2${v}+${k}) = ${base}^(3${v}-${k})`,
        display: `${base}⁽2${v}+${k}⁾ = ${base}⁽3${v}-${k}⁾`,
        a: `${v}=${k}`,
        steps: [
          `Same base`,
          `Equate exponents`,
          `Rearrange`,
          `Solve`
        ]
      };
    }

    if (type === 2) {
      return {
        q: `(${base}^${x})^2 / ${base}^${x}`,
        display: `(${base}⁽${x}⁾)² ÷ ${base}⁽${x}⁾`,
        a: `identity`,
        steps: [
          `Power rule`,
          `Subtract exponents`
        ]
      };
    }

    return {
      q: `${base}^(${v}+${k}) × ${base}^(${v}-${k})`,
      display: `${base}⁽${v}+${k}⁾ × ${base}⁽${v}-${k}⁾`,
      a: `identity`,
      steps: [
        `Add exponents`,
        `Simplify`
      ]
    };
  }
}

function toSubNumber(num){
  return String(num)
    .split("")
    .map(d => sub[d] || d)
    .join("");
}

function formatLog(base, value){
  return `log${toSubNumber(base)}(${value})`;
}

function genLog(){

  const lvl = level();

  const bases = [2, 3, 5, 7, 10];
  const base = pick(bases);

  const x = rand(1, 5);
  const shift = rand(1, 5);

  const a = rand(2, 9);
  const b = rand(2, 9);
  const c = rand(2, 9);

  const value = Math.pow(base, x);

  function L(val){
    return `log${toSubNumber(base)}(${val})`;
  }

  function steps(rule, detail){
    return [
      rule,
      detail,
      "Final step"
    ];
  }

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const type = rand(1, 3);

    // log definition
    if (type === 1) {
      return {
        q: L(value),
        display: L(value),
        a: `${x}`,
        steps: steps(
          "Definition of logarithm",
          `${base}^${x} = ${value}`
        )
      };
    }

    // product rule
    if (type === 2) {
      const prod = a * b;
      return {
        q: L(prod),
        display: L(prod),
        a: `${L(a)} + ${L(b)}`,
        steps: steps(
          "Product rule: log(ab)=log(a)+log(b)",
          `Split ${prod}`
        )
      };
    }

    // inverse check
    return {
      q: `${base}^${x}`,
      display: `${base}^${x}`,
      a: L(value),
      steps: steps(
        "Inverse relationship",
        `${base}^x = ${value} ↔ log${toSubNumber(base)}(${value}) = x`
      )
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const type = rand(1, 3);

    // log equation
    if (type === 1) {
      return {
        q: `${L(`x + ${shift}`)} = ${x}`,
        display: `${L(`x + ${shift}`)} = ${x}`,
        a: `x=${x - shift}`,
        steps: steps(
          "Convert to exponential form",
          `${base}^${x} = x + ${shift}`
        )
      };
    }

    // quotient rule
    if (type === 2) {
      const num = a * c;
      return {
        q: `${L(num / c)}`,
        display: `${L(num / c)}`,
        a: `${L(num)} - ${L(c)}`,
        steps: steps(
          "Quotient rule",
          "Split fraction inside log"
        )
      };
    }

    // change-of-base idea
    return {
      q: `${L(value)}`,
      display: `${L(value)}`,
      a: `${x}`,
      steps: steps(
        "Change of base concept",
        `${base}^${x} = ${value}`
      )
    };
  }

  // ================= HARD =================
  if (lvl === "hard") {

    const type = rand(1, 3);

    // multi-step equation
    if (type === 1) {
      return {
        q: `${L(`2x + ${shift}`)} = ${x}`,
        display: `${L(`2x + ${shift}`)} = ${x}`,
        a: `x=${(x - shift) / 2}`,
        steps: [
          "Convert log to exponential form",
          `${base}^${x} = 2x + ${shift}`,
          "Solve algebraic equation",
          "Final answer"
        ]
      };
    }

    // trick question (common mistake)
    if (type === 2) {
      return {
        q: `${L(a)} + ${L(b)} = ${L(a + b)}`,
        display: `${L(a)} + ${L(b)} = ?`,
        a: "WRONG assumption: logs do NOT add inside",
        steps: [
          "Check rule: log(a)+log(b)=log(ab)",
          "NOT log(a+b)",
          "Correct form: log(ab)"
        ]
      };
    }

    // inverse recognition
    return {
      q: `${base}^${x} = ?`,
      display: `${base}^${x} = ?`,
      a: L(value),
      steps: steps(
        "Inverse operation",
        `log${toSubNumber(base)}(${value}) = ${x}`
      )
    };
  }

  // ================= COMPLEX =================
  {

    const type = rand(1, 2);

    // full chain equation
    if (type === 1) {
      return {
        q: `${L(`x + ${shift}`)} = ${L(x)}`,
        display: `${L(`x + ${shift}`)} = ${L(x)}`,
        a: `x=${x - shift}`,
        steps: [
          "Convert both sides to exponential form",
          `${base}^(x + shift) = ${base}^x`,
          "Equate exponents",
          "Solve for x"
        ]
      };
    }

    // advanced misconception trap
    return {
      q: `${L(a)} - ${L(b)} = ?`,
      display: `${L(a)} - ${L(b)} = ?`,
      a: `${L(a / b)}`,
      steps: [
        "Apply quotient rule in reverse",
        "log(a) - log(b) = log(a/b)",
        "Final simplification"
      ]
    };
  }
}

function genLogEq(){

  const lvl = level();

  const bases = [2, 3, 5, 7, 10];
  const base = pick(bases);

  const x = rand(1, 6);
  const shift = rand(1, 5);
  const coeff = rand(1, 3);

  const value = Math.pow(base, x);

  // ================= FORMATTER =================
  function L(val){
    return `log${toSubNumber(base)}(${val})`;
  }

  function steps(...arr){
    return arr;
  }

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const type = rand(1, 3);

    // direct evaluation
    if (type === 1) {
      return {
        q: `${L(value)} = x`,
        display: `${L(value)} = x`,
        a: `x=${x}`,
        steps: steps(
          "Definition of logarithm",
          `${base}^x = ${value}`,
          "Solve for x"
        )
      };
    }

    // inverse form
    if (type === 2) {
      return {
        q: `${base}^${x} = ?`,
        display: `${base}^${x} = ?`,
        a: L(value),
        steps: steps(
          "Inverse relationship",
          `log${toSubNumber(base)}(${value}) = ${x}`
        )
      };
    }

    // basic log statement
    return {
      q: `${L(value)} = ${x}`,
      display: `${L(value)} = ${x}`,
      a: `x=${x}`,
      steps: steps(
        "Recognize definition",
        `${base}^${x} = ${value}`
      )
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const type = rand(1, 3);

    // linear inside log
    if (type === 1) {
      return {
        q: `${L(`x + ${shift}`)} = ${x}`,
        display: `${L(`x + ${shift}`)} = ${x}`,
        a: `x=${x - shift}`,
        steps: steps(
          "Convert to exponential form",
          `${base}^${x} = x + ${shift}`,
          "Solve linear equation"
        )
      };
    }

    // coefficient log equation
    if (type === 2) {
      return {
        q: `${coeff}${L(value)} = ${coeff * x}`,
        display: `${coeff}${L(value)} = ${coeff * x}`,
        a: `x=${x}`,
        steps: steps(
          "Divide both sides by coefficient",
          `${L(value)} = ${x}`,
          "Solve using definition"
        )
      };
    }

    // mixed exponential-log
    return {
      q: `${L(value)} + ${L(base)} = x`,
      display: `${L(value)} + ${L(base)} = x`,
      a: `x=${x + 1}`,
      steps: steps(
        "Evaluate each log",
        `${x} + 1`,
        "Final answer"
      )
    };
  }

  // ================= HARD =================
  if (lvl === "hard") {

    const type = rand(1, 3);

    // multi-step equation
    if (type === 1) {
      return {
        q: `${L(`2x + ${shift}`)} = ${x}`,
        display: `${L(`2x + ${shift}`)} = ${x}`,
        a: `x=${(x - shift) / 2}`,
        steps: [
          "Convert to exponential form",
          `${base}^(2x + shift) = ${value}`,
          "Solve linear equation",
          "Final answer"
        ]
      };
    }

    // two log equation
    if (type === 2) {
      return {
        q: `${L(x)} = ${L(x + shift)}`,
        display: `${L(x)} = ${L(x + shift)}`,
        a: `no solution (same base contradiction)`,
        steps: [
          "Convert both sides to exponential form",
          "Check consistency",
          "No solution if contradiction occurs"
        ]
      };
    }

    // inverse recognition
    return {
      q: `${base}^${x} = ?`,
      display: `${base}^${x} = ?`,
      a: L(value),
      steps: steps(
        "Inverse relationship",
        `log${toSubNumber(base)}(${value}) = ${x}`
      )
    };
  }

  // ================= COMPLEX =================
  {

    const type = rand(1, 2);

    // full algebraic log equation
    if (type === 1) {
      return {
        q: `${L(`x + ${shift}`)} = ${L(x)}`,
        display: `${L(`x + ${shift}`)} = ${L(x)}`,
        a: `x=${x - shift}`,
        steps: [
          "Convert both sides to exponential form",
          `${base}^(x + shift) = ${base}^x`,
          "Equate exponents",
          "Solve for x"
        ]
      };
    }

    // trick equation
    return {
      q: `${L(x)} - ${L(x)} = ?`,
      display: `${L(x)} - ${L(x)} = ?`,
      a: `0`,
      steps: [
        "Same values cancel",
        "log(a) - log(a) = 0",
        "Final answer"
      ]
    };
  }
}

function genStandard(){

  const lvl = level();

  const exp = rand(2, 6);
  const sign = Math.random() > 0.5 ? 1 : -1;

  const intBase = rand(100, 999999);
  const decimalBase = parseFloat((Math.random() * 9999).toFixed(3));
  const fractionNum = rand(10, 999);
  const fractionDen = rand(2, 9);

  function steps(...arr){
    return arr;
  }

  function sciForm(m, e){
    return `${m} × 10${toSup(e)}`;
  }

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const type = rand(1, 3);

    // whole number
    if (type === 1) {
      const n = intBase;
      const p = String(n).length - 1;
      const m = (n / Math.pow(10, p)).toFixed(2);

      return {
        q: `Write ${n} in standard form`,
        display: `Write ${n} in standard form`,
        a: sciForm(m, p),
        steps: steps(
          "Move decimal point left",
          `Count ${p} places`,
          "Write in scientific notation"
        )
      };
    }

    // decimal number
    if (type === 2) {
      const n = decimalBase;
      const p = String(Math.floor(n)).length - 1;
      const m = (n / Math.pow(10, p)).toFixed(3);

      return {
        q: `Write ${n} in standard form`,
        display: `Write ${n} in standard form`,
        a: sciForm(m, p),
        steps: steps(
          "Move decimal point",
          "Normalize number between 1 and 10",
          "Count powers of 10"
        )
      };
    }

    // simple small number
    const n = rand(10, 999);
    return {
      q: `Write ${n} in standard form`,
      display: `Write ${n} in standard form`,
      a: sciForm((n / 100).toFixed(2), 2),
      steps: steps(
        "Shift decimal",
        "Express in scientific notation"
      )
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const type = rand(1, 3);

    // larger number
    if (type === 1) {
      const n = intBase * rand(1, 9);
      const p = String(n).length - 1;
      const m = (n / Math.pow(10, p)).toFixed(3);

      return {
        q: `Write ${n} in standard form`,
        display: `Write ${n} in standard form`,
        a: sciForm(m, p),
        steps: steps(
          "Identify decimal shift",
          `Move ${p} places`,
          "Normalize number"
        )
      };
    }

    // decimal multiplication form
    if (type === 2) {
      const n = parseFloat((Math.random() * 99999).toFixed(4));
      const p = String(Math.floor(n)).length - 1;
      const m = (n / Math.pow(10, p)).toFixed(4);

      return {
        q: `Write ${n} in standard form`,
        display: `Write ${n} in standard form`,
        a: sciForm(m, p),
        steps: steps(
          "Convert decimal",
          "Normalize between 1 and 10",
          "Apply power of 10"
        )
      };
    }

    // fraction case
    const n = fractionNum / fractionDen;
    const p = String(Math.floor(n)).length - 1;

    return {
      q: `Write ${fractionNum}/${fractionDen} in standard form`,
      display: `Write ${fractionNum}/${fractionDen} in standard form`,
      a: sciForm((n / Math.pow(10, p)).toFixed(3), p),
      steps: steps(
        "Convert fraction to decimal",
        "Normalize number",
        "Write in scientific notation"
      )
    };
  }

  // ================= HARD =================
  if (lvl === "hard") {

    const type = rand(1, 3);

    // large + decimal mix
    if (type === 1) {
      const n = parseFloat((intBase * Math.random()).toFixed(5));
      const p = String(Math.floor(n)).length - 1;
      const m = (n / Math.pow(10, p)).toFixed(5);

      return {
        q: `Write ${n} in standard form`,
        display: `Write ${n} in standard form`,
        a: sciForm(m, p),
        steps: steps(
          "High precision decimal handling",
          "Normalize number",
          "Count powers of 10"
        )
      };
    }

    // scientific reverse thinking
    if (type === 2) {
      const m = (Math.random() * 9 + 1).toFixed(2);
      const p = rand(3, 7);
      const n = m * Math.pow(10, p);

      return {
        q: `Convert ${m} × 10${toSup(p)} to normal number`,
        display: `Convert ${m} × 10${toSup(p)} to normal number`,
        a: n.toFixed(0),
        steps: steps(
          "Move decimal right",
          `Shift ${p} places`,
          "Evaluate final number"
        )
      };
    }

    // fraction + decimal mix
    const n = (fractionNum / fractionDen) * Math.random() * 1000;
    const p = String(Math.floor(n)).length - 1;

    return {
      q: `Write ${n.toFixed(3)} in standard form`,
      display: `Write ${n.toFixed(3)} in standard form`,
      a: sciForm((n / Math.pow(10, p)).toFixed(4), p),
      steps: steps(
        "Handle decimal fraction",
        "Normalize value",
        "Scientific notation conversion"
      )
    };
  }

  // ================= COMPLEX =================
  {

    const type = rand(1, 2);

    // multi-step conversion
    if (type === 1) {
      const n = intBase * fractionNum / fractionDen;
      const p = String(Math.floor(n)).length - 1;
      const m = (n / Math.pow(10, p)).toFixed(5);

      return {
        q: `Write ${n.toFixed(4)} in standard form`,
        display: `Write ${n.toFixed(4)} in standard form`,
        a: sciForm(m, p),
        steps: steps(
          "Combine fraction and integer",
          "Normalize decimal",
          "Scientific notation conversion"
        )
      };
    }

    // reverse scientific challenge
    const m = (Math.random() * 9 + 1).toFixed(3);
    const p = rand(4, 8);

    return {
      q: `Convert ${m} × 10${toSup(p)} to standard number`,
      display: `Convert ${m} × 10${toSup(p)} to standard number`,
      a: (m * Math.pow(10, p)).toFixed(0),
      steps: steps(
        "Move decimal right",
        "Apply power of 10",
        "Compute final value"
      )
    };
  }
}

function genSig(){

  const lvl = level();

  // ================= SIGNIFICANT FIGURE RANGE CONTROL =================
  function sigRange(){
    if (lvl === "simple") return rand(2, 4);   // 2–4 s.f
    if (lvl === "medium") return rand(3, 6);   // 3–6 s.f
    if (lvl === "hard") return rand(4, 8);     // 4–8 s.f
    return rand(5, 9);                         // complex: up to 9 s.f
  }

  const sf = sigRange();

  const intNum = rand(10, 999999);
  const decimalNum = Math.random() * 99999;
  const smallNum = Math.random(); // <1 case
  const mixedNum = parseFloat((Math.random() * 99999).toFixed(8));

  function steps(...arr){
    return arr;
  }

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const type = rand(1, 3);

    if (type === 1) {
      const n = decimalNum;

      return {
        q: `Round ${n} to ${sf} significant figures`,
        display: `Round ${n} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          "Identify first significant digit",
          `Keep ${sf} significant figures`,
          "Round accordingly"
        )
      };
    }

    if (type === 2) {
      const n = intNum;

      return {
        q: `Round ${n} to ${sf} significant figures`,
        display: `Round ${n} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          "Start from first non-zero digit",
          `Keep ${sf} digits`,
          "Round remaining digits"
        )
      };
    }

    const n = smallNum;

    return {
      q: `Round ${n.toFixed(7)} to ${sf} significant figures`,
      display: `Round ${n.toFixed(7)} to ${sf} significant figures`,
      a: Number(n).toPrecision(sf),
      steps: steps(
        "Ignore leading zeros",
        "Find first significant digit",
        `Round to ${sf} s.f`
      )
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const type = rand(1, 3);

    if (type === 1) {
      const n = mixedNum;

      return {
        q: `Round ${n} to ${sf} significant figures`,
        display: `Round ${n} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          `Identify ${sf} significant digits`,
          "Check rounding digit",
          "Apply rounding rules"
        )
      };
    }

    if (type === 2) {
      const n = intNum * rand(1, 9);

      return {
        q: `Round ${n} to ${sf} significant figures`,
        display: `Round ${n} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          "Ignore trailing zeros",
          `Keep ${sf} digits`,
          "Round result"
        )
      };
    }

    const sci = (Math.random() * 9 + 1).toFixed(5);
    const exp = rand(2, 6);
    const n = sci * Math.pow(10, exp);

    return {
      q: `Round ${n} to ${sf} significant figures`,
      display: `Round ${n} to ${sf} significant figures`,
      a: Number(n).toPrecision(sf),
      steps: steps(
        "Focus on mantissa",
        "Ignore power of 10",
        `Round to ${sf} s.f`
      )
    };
  }

  // ================= HARD =================
  if (lvl === "hard") {

    const type = rand(1, 3);

    if (type === 1) {
      const n = Math.random() * 0.0009;

      return {
        q: `Round ${n.toFixed(10)} to ${sf} significant figures`,
        display: `Round ${n.toFixed(10)} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          "Ignore leading zeros",
          "Identify first significant digit",
          `Round to ${sf} s.f`
        )
      };
    }

    if (type === 2) {
      const n = parseFloat((intNum + Math.random()).toFixed(8));

      return {
        q: `Round ${n} to ${sf} significant figures`,
        display: `Round ${n} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          `Locate ${sf} significant digits`,
          "Check rounding digit",
          "Apply rounding rules"
        )
      };
    }

    const n = "0." + "0".repeat(rand(1, 4)) + rand(1, 9) + rand(0, 9) + rand(0, 9);

    return {
      q: `Round ${n} to ${sf} significant figures`,
      display: `Round ${n} to ${sf} significant figures`,
      a: Number(n).toPrecision(sf),
      steps: steps(
        "Ignore leading zeros",
        "Start from first non-zero digit",
        `Round to ${sf} s.f`
      )
    };
  }

  // ================= COMPLEX =================
  {

    const type = rand(1, 2);

    if (type === 1) {
      const n = parseFloat((intNum + smallNum).toFixed(10));

      return {
        q: `Round ${n} to ${sf} significant figures`,
        display: `Round ${n} to ${sf} significant figures`,
        a: Number(n).toPrecision(sf),
        steps: steps(
          "Combine integer and decimal",
          `Track ${sf} significant digits`,
          "Final rounding"
        )
      };
    }

    const sci = (Math.random() * 9 + 1).toFixed(6);
    const exp = rand(3, 8);
    const n = sci * Math.pow(10, exp);

    return {
      q: `Round ${n} to ${sf} significant figures`,
      display: `Round ${n} to ${sf} significant figures`,
      a: Number(n).toPrecision(sf),
      steps: steps(
        "Ignore exponent",
        `Focus on ${sf} significant digits`,
        "Round mantissa correctly"
      )
    };
  }
}

function genDP(){

  const lvl = level();

  // ================= DP RANGE CONTROL =================
  function dpRange(){
    if (lvl === "simple") return rand(0, 3);   // 0–3 d.p
    if (lvl === "medium") return rand(1, 5);   // 1–5 d.p
    if (lvl === "hard") return rand(2, 7);     // 2–7 d.p
    return rand(3, 9);                         // complex: up to 9 d.p
  }

  const dp = dpRange();

  // ================= NUMBER GENERATORS =================
  const intNum = rand(10, 999999);
  const decimalNum = Math.random() * 100000;
  const smallNum = Math.random() * 0.01;
  const negativeNum = -1 * (Math.random() * 1000);
  const mixedNum = parseFloat((Math.random() * 100000).toFixed(10));

  function steps(...arr){
    return arr;
  }

  function roundDP(n, dp){
    return Number(n).toFixed(dp);
  }

  // ================= SIMPLE =================
  if (lvl === "simple") {

    const type = rand(1, 3);

    if (type === 1) {
      const n = decimalNum;

      return {
        q: `Round ${n.toFixed(dp + 2)} to ${dp} decimal places`,
        display: `Round ${n.toFixed(dp + 2)} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          `Look at the ${dp + 1}th decimal place`,
          "Apply rounding rule",
          `Write answer to ${dp} decimal places`
        )
      };
    }

    if (type === 2) {
      const n = intNum;

      return {
        q: `Round ${n} to ${dp} decimal places`,
        display: `Round ${n} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          "Add decimal places if needed",
          "No rounding needed unless decimals exist",
          "Write final answer"
        )
      };
    }

    const n = smallNum;

    return {
      q: `Round ${n.toFixed(dp + 4)} to ${dp} decimal places`,
      display: `Round ${n.toFixed(dp + 4)} to ${dp} d.p`,
      a: roundDP(n, dp),
      steps: steps(
        "Locate first decimal digits",
        `Check ${dp + 1}th digit`,
        "Round accordingly"
      )
    };
  }

  // ================= MEDIUM =================
  if (lvl === "medium") {

    const type = rand(1, 3);

    if (type === 1) {
      const n = mixedNum;

      return {
        q: `Round ${n} to ${dp} decimal places`,
        display: `Round ${n} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          `Identify ${dp + 1}th decimal place`,
          "Apply rounding rules",
          "Write final answer"
        )
      };
    }

    if (type === 2) {
      const n = negativeNum;

      return {
        q: `Round ${n.toFixed(dp + 3)} to ${dp} decimal places`,
        display: `Round ${n.toFixed(dp + 3)} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          "Work with negative number",
          `Check ${dp + 1}th digit`,
          "Apply rounding carefully"
        )
      };
    }

    const n = decimalNum * rand(1, 10);

    return {
      q: `Round ${n.toFixed(dp + 3)} to ${dp} decimal places`,
      display: `Round ${n.toFixed(dp + 3)} to ${dp} d.p`,
      a: roundDP(n, dp),
      steps: steps(
        "Handle larger decimal",
        `Check rounding digit`,
        "Apply rounding rule"
      )
    };
  }

  // ================= HARD =================
  if (lvl === "hard") {

    const type = rand(1, 3);

    if (type === 1) {
      const n = Math.random() * 0.0001;

      return {
        q: `Round ${n.toFixed(dp + 6)} to ${dp} decimal places`,
        display: `Round ${n.toFixed(dp + 6)} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          "Work with very small number",
          "Track leading zeros",
          `Round to ${dp} decimal places`
        )
      };
    }

    if (type === 2) {
      const n = parseFloat((intNum + Math.random()).toFixed(10));

      return {
        q: `Round ${n} to ${dp} decimal places`,
        display: `Round ${n} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          "Mixed integer and decimal",
          `Check ${dp + 1}th digit`,
          "Apply rounding precisely"
        )
      };
    }

    // rounding edge case (.5 boundary)
    const base = rand(10, 999);
    const n = base + 0.5;

    return {
      q: `Round ${n} to ${dp} decimal places`,
      display: `Round ${n} to ${dp} d.p`,
      a: roundDP(n, dp),
      steps: steps(
        "Recognize .5 rounding case",
        "Apply rounding rule",
        "Write final answer"
      )
    };
  }

  // ================= COMPLEX =================
  {

    const type = rand(1, 2);

    if (type === 1) {
      const n = parseFloat((mixedNum * Math.random()).toFixed(12));

      return {
        q: `Round ${n} to ${dp} decimal places`,
        display: `Round ${n} to ${dp} d.p`,
        a: roundDP(n, dp),
        steps: steps(
          "High precision decimal",
          `Track ${dp + 1}th digit carefully`,
          "Apply accurate rounding"
        )
      };
    }

    // reverse problem (exam-style)
    const rounded = parseFloat((Math.random() * 100).toFixed(dp));
    const lower = (rounded - Math.pow(10, -dp) / 2).toFixed(dp + 2);
    const upper = (rounded + Math.pow(10, -dp) / 2).toFixed(dp + 2);

    return {
      q: `A number rounds to ${rounded} to ${dp} decimal places. Give a possible range.`,
      display: `A number rounds to ${rounded} to ${dp} d.p. Find range.`,
      a: `${lower} ≤ x < ${upper}`,
      steps: steps(
        "Find half of rounding unit",
        "Subtract and add boundary",
        "Write inequality range"
      )
    };
  }
}

  /* =========================
     GENERATE
  ========================== */

  function generate(){
    const t = topicEl.value;
    let obj;

    if(t==="indices") obj=genIndices();
    else if(t==="indicial") obj=genIndicial();
    else if(t==="logarithm") obj=genLog();
    else if(t==="logeq") obj=genLogEq();
    else if(t==="standard") obj=genStandard();
    else if(t==="sigfig") obj=genSig();
    else obj=genDP();

    state.answer = obj.a;
    state.steps = obj.steps;
    state.stepIndex = 0;
    state.finalChecked = false;
    state.workingLog = [];

    qEl.innerHTML = `
      <div class="math" style="font-size:26px; font-weight:bold;">
        ${obj.q}
      </div>
    `;

    answerInput.value = "";
    updateMode();
  }

  /* =========================
     STEP SYSTEM (FIXED ONLY)
  ========================== */

  function go(){
    state.stepIndex = 0;
    state.workingLog = [];

    if(!state.steps.length){
      iEl.innerHTML = "No steps available.";
      return;
    }

    renderStep();
  }

  function renderStep(){

    const isLast = state.stepIndex >= state.steps.length - 1;

    iEl.innerHTML = `
      <div class="step-box">

        <div>
          ${state.workingLog.map((s,i)=>`<div><b>Step ${i+1}:</b> ${s}</div>`).join("")}
        </div>

        <hr>

        <b>Step ${state.stepIndex + 1} of ${state.steps.length}:</b>
        ${state.steps[state.stepIndex]}

        <br><br>

        <input id="studentStepInput" placeholder="Write your work here..." />

        <br><br>

        ${isLast
          ? `<button id="finishBtn">Finish</button>`
          : `<button id="nextStepBtn">Next Step</button>`
        }

      </div>
    `;

    const input = document.getElementById("studentStepInput");
    const btn = document.getElementById(isLast ? "finishBtn" : "nextStepBtn");

    btn.onclick = () => {

      const val = input.value.trim();

      if(val){
        state.workingLog.push(formatFinalPower(val));
      }

      state.stepIndex++;

      if(state.stepIndex < state.steps.length){
        renderStep();
      } else {
        showFinal();
      }
    };
  }

  /* =========================
     FINAL (FIXED ONLY)
  ========================== */

  function showFinal(){

    iEl.innerHTML = `
      <div class="step-box">

        <div>
          ${state.workingLog.map((s,i)=>`<div><b>Step ${i+1}:</b> ${s}</div>`).join("")}
        </div>

        <hr>

        <b>Final Answer:</b> ${state.answer}

        <br><br>

        <input id="studentStepInput" placeholder="Final working (optional)" />

      </div>
    `;

    const input = document.getElementById("studentStepInput");

    input.addEventListener("input", () => {

      const user = normalize(formatFinalPower(input.value));
      const correct = normalize(state.answer);

      if(user === correct && !state.finalChecked){
        state.finalChecked = true;
        state.stats.total++;
        state.stats.correct++;
        fEl.innerHTML = "Excellent! You are correct!";
      }

    });
  }

  /* =========================
     FULL SOLUTION (IMPROVED ONLY)
  ========================== */

  function showFullSolution(){

    sEl.innerHTML = state.steps.map((s,i)=>`
      <div>
        <b>Step ${i+1}:</b> ${s}

        <div style="margin-left:10px;">
          <b>Working:</b> ${state.workingLog[i] || "—"}
        </div>

        <div style="margin-left:10px;">
          <b>Explanation:</b> ${s}
        </div>
      </div>
    `).join("");
  }

  /* =========================
     MODE (UNCHANGED)
  ========================== */

  function updateMode(){
    iEl.innerHTML = "";
    sEl.innerHTML = "";
    fEl.innerHTML = "";

    if(modeEl.value === "teacher") showFullSolution();
    if(modeEl.value === "mcq") renderMCQ();
    if(modeEl.value === "dashboard") dashboard();
  }

  function renderMCQ(){
    iEl.innerHTML = "";
    const correct = state.answer;
    const opts = new Set([correct]);

    while(opts.size < 4){
      opts.add(correct + rand(1,9));
    }

    [...opts].forEach(o=>{
      const b = document.createElement("button");
      b.textContent = o;
      b.onclick = () => answerInput.value = o;
      iEl.appendChild(b);
    });
  }

  function dashboard(){
    sEl.innerHTML = `
      Total: ${state.stats.total}<br>
      Correct: ${state.stats.correct}<br>
      Score: ${
        state.stats.total ? Math.round(100*state.stats.correct/state.stats.total) : 0
      }%
    `;
  }

  function check(){
  const user = normalize(answerInput.value);
  const correct = normalize(state.answer);

  if(user === correct){
    state.stats.total++;
    state.stats.correct++;
    fEl.innerHTML = "✅ Excellent! You are correct!";
  } else {
    state.stats.total++;
    fEl.innerHTML = "❌ Try again.";
  }
}

  /* =========================
     EVENTS (UNCHANGED)
  ========================== */

  document.addEventListener("click", (e)=>{
    const btn = e.target.closest("button");
    if(!btn) return;

    if(btn.id==="generateBtn") generate();
    if(btn.id==="goBtn") go();
    if(btn.id==="checkAnswerBtn") check();
    if(btn.id==="solutionBtn") showFullSolution();
  });

  modeEl.addEventListener("change", updateMode);
  topicEl.addEventListener("change", generate);
  diffEl.addEventListener("change", generate);

  generate();
  updateMode();

});
