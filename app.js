const STORAGE_KEY = "algo_auction_evaluation_v1";
const DEFAULT_TEAM_COUNT = 30;
const EDITABLE_FIELDS = ["teamName", "totalAmount", "auction1", "auction2"];

const tableBody = document.getElementById("tableBody");
const saveStatus = document.getElementById("saveStatus");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const saveBtn = document.getElementById("saveBtn");
const addTeamBtn = document.getElementById("addTeamBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const resetBtn = document.getElementById("resetBtn");

let teams = [];

function createDefaultTeams(count = DEFAULT_TEAM_COUNT) {
  return Array.from({ length: count }, (_, index) => ({
    sno: index + 1,
    teamNumber: `Team ${index + 1}`,
    teamName: "",
    totalAmount: "",
    auction1: "",
    auction2: ""
  }));
}

function parseAmount(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function sanitizeNumericInput(value) {
  const cleaned = value.replace(/[^0-9.-]/g, "");
  return cleaned;
}

function calculateRemaining(team) {
  const total = parseAmount(team.totalAmount);
  const a1 = parseAmount(team.auction1);
  const a2 = parseAmount(team.auction2);
  return total - (a1 + a2);
}

function formatNumber(num) {
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

function setStatus(text, type = "") {
  saveStatus.textContent = text;
  saveStatus.className = "status-badge" + (type ? ` ${type}` : "");
}

function loadTeams() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultTeams();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item, idx) => ({
        sno: idx + 1,
        teamNumber: item.teamNumber || `Team ${idx + 1}`,
        teamName: item.teamName ?? "",
        totalAmount: item.totalAmount ?? "",
        auction1: item.auction1 ?? "",
        auction2: item.auction2 ?? ""
      }));
    }
  } catch (err) {
    console.error("Failed to load saved data:", err);
  }
  return createDefaultTeams();
}

function saveTeams() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(teams));
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    setStatus(`Saved (${time})`, "saved");
  } catch (err) {
    console.error("Failed to save data:", err);
    setStatus("Save failed", "unsaved");
  }
}

function updateRemainingCell(rowIndex, cellEl) {
  const remaining = calculateRemaining(teams[rowIndex]);
  cellEl.textContent = formatNumber(remaining);
  cellEl.classList.remove("negative", "positive");

  const hasAnyValue =
    teams[rowIndex].totalAmount !== "" ||
    teams[rowIndex].auction1 !== "" ||
    teams[rowIndex].auction2 !== "";

  if (remaining < 0) {
    cellEl.classList.add("negative");
  } else if (hasAnyValue && remaining >= 0) {
    cellEl.classList.add("positive");
  }
}

function focusCell(rowIndex, field) {
  const row = tableBody.children[rowIndex];
  if (!row) {
    return;
  }
  const input = row.querySelector(`input[data-field="${field}"]`);
  if (input) {
    input.focus();
    input.select();
  }
}

function isWholeValueSelected(input) {
  return (
    input.value.length > 0 &&
    input.selectionStart === 0 &&
    input.selectionEnd === input.value.length
  );
}

function handleCellKeyDown(event, rowIndex, field) {
  const colIndex = EDITABLE_FIELDS.indexOf(field);
  const input = event.target;

  if (event.key === "Enter") {
    event.preventDefault();
    const row = tableBody.children[rowIndex];
    if (row) {
      updateRemainingCell(rowIndex, row.querySelector(".remaining-cell"));
    }
    saveTeams();
    if (rowIndex + 1 < teams.length) {
      focusCell(rowIndex + 1, field);
    }
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    if (rowIndex + 1 < teams.length) {
      focusCell(rowIndex + 1, field);
    }
    return;
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    if (rowIndex - 1 >= 0) {
      focusCell(rowIndex - 1, field);
    }
    return;
  }

  if (event.key === "ArrowRight") {
    const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
    if (isWholeValueSelected(input) || atEnd || input.value === "") {
      event.preventDefault();
      if (colIndex + 1 < EDITABLE_FIELDS.length) {
        focusCell(rowIndex, EDITABLE_FIELDS[colIndex + 1]);
      }
    }
    return;
  }

  if (event.key === "ArrowLeft") {
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    if (isWholeValueSelected(input) || atStart || input.value === "") {
      event.preventDefault();
      if (colIndex - 1 >= 0) {
        focusCell(rowIndex, EDITABLE_FIELDS[colIndex - 1]);
      }
    }
  }
}

function createInputCell(rowIndex, field, isNumeric, placeholder, remainingCell) {
  const td = document.createElement("td");
  const input = document.createElement("input");
  input.type = "text";
  input.value = teams[rowIndex][field];
  input.placeholder = placeholder;
  input.dataset.field = field;

  if (isNumeric) {
    input.inputMode = "decimal";
    input.className = "num-input";
  }

  input.addEventListener("focus", () => {
    requestAnimationFrame(() => input.select());
  });

  input.addEventListener("input", () => {
    if (isNumeric) {
      const cleaned = sanitizeNumericInput(input.value);
      if (cleaned !== input.value) {
        input.value = cleaned;
      }
    }
    teams[rowIndex][field] = input.value;
    updateRemainingCell(rowIndex, remainingCell);
    setStatus("Unsaved changes", "unsaved");
  });

  input.addEventListener("keydown", (event) => {
    handleCellKeyDown(event, rowIndex, field);
  });

  td.appendChild(input);
  return td;
}

function renderTable() {
  tableBody.innerHTML = "";

  teams.forEach((team, index) => {
    const tr = document.createElement("tr");

    const snoTd = document.createElement("td");
    snoTd.className = "cell-static col-sno";
    snoTd.textContent = team.sno;

    const teamNoTd = document.createElement("td");
    teamNoTd.className = "cell-static col-team-no";
    teamNoTd.textContent = team.teamNumber;

    const remainingTd = document.createElement("td");
    remainingTd.className = "remaining-cell";
    updateRemainingCell(index, remainingTd);

    const teamNameTd = createInputCell(index, "teamName", false, "", remainingTd);
    const totalTd = createInputCell(index, "totalAmount", true, "0", remainingTd);
    const auction1Td = createInputCell(index, "auction1", true, "0", remainingTd);
    const auction2Td = createInputCell(index, "auction2", true, "0", remainingTd);

    tr.append(snoTd, teamNoTd, teamNameTd, totalTd, auction1Td, auction2Td, remainingTd);
    tableBody.appendChild(tr);
  });
}

function addTeam() {
  const nextNum = teams.length + 1;
  teams.push({
    sno: nextNum,
    teamNumber: `Team ${nextNum}`,
    teamName: "",
    totalAmount: "",
    auction1: "",
    auction2: ""
  });
  renderTable();
  saveTeams();
  focusCell(teams.length - 1, "teamName");
}

function exportCsv() {
  const headers = ["S.No", "Team Number", "Team Name", "Total Amount", "Auction 1", "Auction 2", "Remaining"];
  const rows = teams.map((team) => [
    team.sno,
    team.teamNumber,
    `"${String(team.teamName).replace(/"/g, '""')}"`,
    parseAmount(team.totalAmount),
    parseAmount(team.auction1),
    parseAmount(team.auction2),
    formatNumber(calculateRemaining(team))
  ]);

  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "algo_auction_evaluation.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function resetAll() {
  if (!confirm("Reset all 30 teams and clear saved evaluation data?")) {
    return;
  }
  teams = createDefaultTeams(DEFAULT_TEAM_COUNT);
  localStorage.removeItem(STORAGE_KEY);
  renderTable();
  setStatus("Reset to 30 teams");
}

function setFullscreenState(enabled) {
  document.body.classList.toggle("fullscreen-mode", enabled);
  fullscreenBtn.textContent = enabled ? "Exit Full Screen" : "Full Screen";
}

async function toggleFullscreen() {
  const entering = !document.body.classList.contains("fullscreen-mode");
  setFullscreenState(entering);

  try {
    if (entering && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else if (!entering && document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch (err) {
    // Keep CSS fullscreen-mode active even if browser fullscreen is declined
  }
}

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("fullscreen-mode")) {
    setFullscreenState(false);
  }
});

fullscreenBtn.addEventListener("click", toggleFullscreen);
saveBtn.addEventListener("click", saveTeams);
addTeamBtn.addEventListener("click", addTeam);
exportCsvBtn.addEventListener("click", exportCsv);
resetBtn.addEventListener("click", resetAll);

teams = loadTeams();
renderTable();
if (localStorage.getItem(STORAGE_KEY)) {
  setStatus("Loaded saved data", "saved");
}
