const form = document.querySelector("#query-form");
const input = document.querySelector(".code-input");
const statusBox = document.querySelector("#status-box");
const locationNodes = document.querySelectorAll("[data-location]");

let drugsById = new Map();
let dataLoaded = false;

function setStatus(kind, text) {
  statusBox.className = `status-box ${kind}`;
  statusBox.textContent = text;
}

function clearActiveLocation() {
  locationNodes.forEach((node) => node.classList.remove("active"));
}

function setActiveLocation(location) {
  clearActiveLocation();
  const target = document.querySelector(`[data-location="${CSS.escape(location)}"]`);
  if (target) target.classList.add("active");
}

function normalizeCode(value) {
  return value.trim().toUpperCase();
}

function search(code) {
  if (!dataLoaded) return;

  const normalized = normalizeCode(code);
  input.value = normalized;
  clearActiveLocation();

  if (!normalized) {
    setStatus("neutral", "資料來源：drugs.json");
    return;
  }

  if (!/^[A-Z0-9]+$/.test(normalized)) {
    setStatus("error", "格式錯誤，請輸入藥品代碼。");
    return;
  }

  const result = drugsById.get(normalized);
  if (!result) {
    setStatus("error", "查無此藥品代碼。");
    return;
  }

  const location = result.location.trim() || "未設定儲位";
  setStatus("success", `商品名： ${result.drug_name} ｜ 儲位： ${location}`);
  setActiveLocation(location);
}

async function init() {
  try {
    const response = await fetch("/data/drugs.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const drugs = await response.json();

    // 儲位可能是「無儲位」、空白或地圖外的位置，仍應允許查詢。
    const valid = Array.isArray(drugs) && drugs.length > 0 && drugs.every(
      (drug) => drug && typeof drug.id === "string" && drug.id.trim() &&
        typeof drug.drug_name === "string" && drug.drug_name.trim() &&
        typeof drug.location === "string"
    );
    if (!valid) {
      setStatus("error", "資料異常，請檢查藥品基本資料檔。");
      return;
    }

    drugsById = new Map(drugs.map((drug) => [normalizeCode(drug.id), drug]));
    dataLoaded = true;
    const params = new URLSearchParams(window.location.search);
    search(params.get("code") || "");
  } catch (error) {
    setStatus("error", `資料檔讀取失敗：${error.message}`);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const code = normalizeCode(input.value);
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set("code", code);
  } else {
    url.searchParams.delete("code");
  }
  window.history.replaceState({}, "", url);
  search(code);
  input.value = "";
});

init();
