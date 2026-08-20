"use client";

import { useEffect, useMemo, useState } from "react";

type Employee = {
  id: string;
  name: string;
  role: "admin" | "employee";
  dailyRate: number;
  countsDays: boolean;
  addsMoney: boolean;
  password?: string;
};

type Entry = {
  id: string;
  employeeId: string;
  date: string;
  time: string;
  amount: number;
  kind?: "day" | "advance" | "manual";
  createdAt: string;
};

type PayrollState = {
  employees: Employee[];
  entries: Entry[];
};

type Session = {
  type: "admin" | "employee";
  employeeId?: string;
};

const STORAGE_KEY = "hyseni-payroll-v1";
const ADMIN_PASSWORD = "admin123";
const ADVANCE_EMPLOYEE_IDS = new Set(["altin-hyseni", "fadil-hyseni"]);

const defaultEmployees: Employee[] = [
  { id: "agim-hyseni", name: "Agim Hyseni", role: "admin", dailyRate: 0, countsDays: true, addsMoney: false, password: ADMIN_PASSWORD },
  { id: "altin-hyseni", name: "Altin Hyseni", role: "employee", dailyRate: 30, countsDays: true, addsMoney: true, password: "altin123" },
  { id: "fadil-hyseni", name: "Fadil Hyseni", role: "employee", dailyRate: 45, countsDays: true, addsMoney: true, password: "fadil123" },
  { id: "imer-hyseni", name: "Imer Hyseni", role: "employee", dailyRate: 0, countsDays: true, addsMoney: false, password: "imer123" },
  { id: "muhamet-hyseni", name: "Muhamet Hyseni", role: "employee", dailyRate: 0, countsDays: true, addsMoney: false, password: "muhamet123" },
  { id: "afrim-hyseni", name: "Afrim Hyseni", role: "employee", dailyRate: 0, countsDays: true, addsMoney: false, password: "afrim123" },
];

const defaultEntries: Entry[] = [];

function createId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatMoney(value: number) {
  return `€${value.toFixed(2)}`;
}

function getDateStamp(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function getTimeStamp(date = new Date()) {
  return date.toTimeString().slice(0, 5);
}

function hasEntryForDate(entries: Entry[], employeeId: string, date: string, ignoreEntryId?: string) {
  return entries.some((entry) => entry.employeeId === employeeId && entry.date === date && entry.id !== ignoreEntryId);
}

export default function Home() {
  const [state, setState] = useState<PayrollState>(() => {
    if (typeof window === "undefined") {
      return { employees: defaultEmployees, entries: defaultEntries };
    }

    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return { employees: defaultEmployees, entries: defaultEntries };
    }

    try {
      const parsed = JSON.parse(saved) as PayrollState;
      if (parsed.employees?.length && Array.isArray(parsed.entries)) {
        return parsed;
      }
    } catch {
      // ignore invalid persisted data
    }

    return { employees: defaultEmployees, entries: defaultEntries };
  });
  const [session, setSession] = useState<Session | null>(null);
  const [selectedRole, setSelectedRole] = useState<"admin" | "employee">("employee");
  const [employeeCode, setEmployeeCode] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [paymentInputs, setPaymentInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  }, [state]);

  const currentEmployee = useMemo(() => {
    if (!session || session.type !== "employee") return null;
    return state.employees.find((person) => person.id === session.employeeId) ?? null;
  }, [session, state.employees]);

  const stats = useMemo(() => {
    const totalEmployees = state.employees.filter((person) => person.role === "employee").length;
    const totalDays = state.entries.filter((entry) => entry.kind !== "manual" && entry.kind !== "advance").length;
    const totalPaid = state.entries.reduce((sum, entry) => sum + entry.amount, 0);

    return { totalEmployees, totalDays, totalPaid };
  }, [state.entries, state.employees]);

  const handleLogin = () => {
    if (selectedRole === "admin") {
      const admin = state.employees.find((person) => person.id === "agim-hyseni");
      if (admin && admin.password === adminPassword) {
        setSession({ type: "admin" });
        setAdminMessage("Qasja e adminit u aprovua.");
        return;
      }
      setAdminMessage("Fjalëkalimi i adminit është gabim.");
      return;
    }

    const chosenEmployee = state.employees.find(
      (person) => person.role === "employee" && person.password?.toLowerCase() === employeeCode.trim().toLowerCase(),
    );

    if (chosenEmployee) {
      setSession({ type: "employee", employeeId: chosenEmployee.id });
      setAdminMessage("");
      return;
    }

    setAdminMessage("Kodi i punonjësit është gabim.");
  };

  const handleLogout = () => {
    setSession(null);
    setAdminPassword("");
    setEmployeeCode("");
    setAdminMessage("");
  };

  const submitDay = () => {
    if (!currentEmployee || !currentEmployee.countsDays) return;

    const now = new Date();
    const date = getDateStamp(now);

    setState((previous) => {
      if (hasEntryForDate(previous.entries.filter((entry) => entry.kind !== "manual" && entry.kind !== "advance"), currentEmployee.id, date)) {
        return previous;
      }

      const newEntry: Entry = {
        id: createId("entry"),
        employeeId: currentEmployee.id,
        date,
        time: getTimeStamp(now),
        amount: currentEmployee.addsMoney ? currentEmployee.dailyRate : 0,
        kind: "day",
        createdAt: now.toISOString(),
      };

      return {
        ...previous,
        entries: [newEntry, ...previous.entries],
      };
    });
  };

  const updateEmployeeRate = (employeeId: string, value: number) => {
    setState((previous) => ({
      ...previous,
      employees: previous.employees.map((employee) =>
        employee.id === employeeId ? { ...employee, dailyRate: value } : employee,
      ),
    }));
  };

  const updateEmployeeCode = (employeeId: string, value: string) => {
    setState((previous) => ({
      ...previous,
      employees: previous.employees.map((employee) =>
        employee.id === employeeId ? { ...employee, password: value } : employee,
      ),
    }));
  };

  const updateEntry = (entryId: string, field: "date" | "time" | "amount", value: string | number) => {
    setState((previous) => {
      const entryToUpdate = previous.entries.find((entry) => entry.id === entryId);
      if (!entryToUpdate) return previous;

      if (field === "date") {
        const nextDate = String(value);
        if (hasEntryForDate(previous.entries, entryToUpdate.employeeId, nextDate, entryId)) {
          return previous;
        }
      }

      return {
        ...previous,
        entries: previous.entries.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                [field]: field === "amount" ? Number(value) || 0 : value,
              }
            : entry,
        ),
      };
    });
  };

  const deleteEntry = (entryId: string) => {
    setState((previous) => ({
      ...previous,
      entries: previous.entries.filter((entry) => entry.id !== entryId),
    }));
  };

  const submitMoneyGiven = (employeeId: string, value: string) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    const now = new Date();
    const isAdvanceEmployee = ADVANCE_EMPLOYEE_IDS.has(employeeId);

    setState((previous) => ({
      ...previous,
      entries: [
        {
          id: createId("entry"),
          employeeId,
          date: getDateStamp(now),
          time: getTimeStamp(now),
          amount: isAdvanceEmployee ? -Math.abs(parsed) : Math.abs(parsed),
          kind: isAdvanceEmployee ? "advance" : "manual",
          createdAt: now.toISOString(),
        },
        ...previous.entries,
      ],
    }));

    setPaymentInputs((previous) => ({ ...previous, [employeeId]: "" }));
  };

  const employeeCards = state.employees.filter((person) => person.role === "employee");

  const renderEmployeeDashboard = () => {
    if (!currentEmployee) return null;

    const employeeEntries = state.entries.filter(
      (entry) =>
        entry.employeeId === currentEmployee.id &&
        (entry.kind !== "manual" || ADVANCE_EMPLOYEE_IDS.has(currentEmployee.id)),
    );
    const totalDays = employeeEntries.filter((entry) => entry.kind !== "advance").length;
    const totalMoney = employeeEntries.reduce((sum, entry) => sum + entry.amount, 0);
    const lastEntry = employeeEntries[0];
    const hasSubmittedToday = hasEntryForDate(
      state.entries.filter((entry) => entry.kind !== "manual" && entry.kind !== "advance"),
      currentEmployee.id,
      getDateStamp(new Date()),
    );

    return (
      <div className="dashboard-grid">
        <section className="panel hero-panel">
          <p className="eyebrow">Pult i punonjësit</p>
          <h2>{currentEmployee.name}</h2>
          <div className="stats-row mobile-grid">
            <div className="stat-box">
              <span>Ditë totale</span>
              <strong>{totalDays}</strong>
            </div>
            <div className="stat-box">
              <span>Të fituara</span>
              <strong>{formatMoney(totalMoney)}</strong>
            </div>
          </div>
          <div className="employee-rate badge-box">
            <span>Tarifa ditore</span>
            <strong>{currentEmployee.addsMoney ? formatMoney(currentEmployee.dailyRate) : "Pa pagë"}</strong>
          </div>
          <button className="primary-button" onClick={submitDay} disabled={!currentEmployee.countsDays || hasSubmittedToday}>
            {currentEmployee.countsDays
              ? hasSubmittedToday
                ? "Tashmë u dërgua sot"
                : "Dërgo ditën"
              : "Ndjekja e ditëve është e çaktivizuar"}
          </button>
          {hasSubmittedToday ? (
            <p className="last-entry">Kjo datë është regjistruar tashmë për {currentEmployee.name}.</p>
          ) : lastEntry ? (
            <p className="last-entry">
              E fundit: {lastEntry.date} në {lastEntry.time}
            </p>
          ) : (
            <p className="last-entry">Nuk ka ditë të dërguar ende.</p>
          )}
        </section>

        <section className="panel entry-panel">
          <h3>Shënime të fundit</h3>
          {employeeEntries.length === 0 ? (
            <p className="empty-message">Nuk ka shënime. Shtyp butonin për të dërguar një ditë.</p>
          ) : (
            <div className="entry-list">
              {employeeEntries.map((entry) => (
                <div key={entry.id} className="entry-row">
                  <div>
                    <strong>{entry.date}</strong>
                    <span>{entry.time}</span>
                  </div>
                  <span>{formatMoney(entry.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  };

  const renderAdminDashboard = () => (
    <div className="admin-layout">
      <section className="panel stats-panel">
        <p className="eyebrow">Përmbledhje admin</p>
        <div className="stats-row">
          <div className="stat-box">
            <span>Punonjës</span>
            <strong>{stats.totalEmployees}</strong>
          </div>
          <div className="stat-box">
            <span>Ditë totale</span>
            <strong>{stats.totalDays}</strong>
          </div>
          <div className="stat-box">
            <span>Pagesa totale</span>
            <strong>{formatMoney(stats.totalPaid)}</strong>
          </div>
        </div>
      </section>

      {employeeCards.map((employee) => {
        const employeeEntries = state.entries.filter((entry) => entry.employeeId === employee.id);
        const totalMoney = employeeEntries.reduce((sum, entry) => sum + entry.amount, 0);
        const hasSubmittedToday = hasEntryForDate(
          state.entries.filter((entry) => entry.kind !== "manual" && entry.kind !== "advance"),
          employee.id,
          getDateStamp(new Date()),
        );
        const isAdvanceEmployee = ADVANCE_EMPLOYEE_IDS.has(employee.id);

        return (
          <section key={employee.id} className="panel employee-panel">
            <div className="employee-header">
              <div>
                <p className="eyebrow">Punonjës</p>
                <h3>{employee.name}</h3>
              </div>
              <button
                className="small-button"
                onClick={() => {
                  const now = new Date();
                  const date = getDateStamp(now);

                  setState((previous) => {
                    if (hasEntryForDate(previous.entries.filter((entry) => entry.kind !== "manual" && entry.kind !== "advance"), employee.id, date)) {
                      return previous;
                    }

                    const entry: Entry = {
                      id: createId("entry"),
                      employeeId: employee.id,
                      date,
                      time: getTimeStamp(now),
                      amount: employee.addsMoney ? employee.dailyRate : 0,
                      kind: "day",
                      createdAt: now.toISOString(),
                    };

                    return { ...previous, entries: [entry, ...previous.entries] };
                  });
                }}
                disabled={hasSubmittedToday}
              >
                {hasSubmittedToday ? "Tashmë u shtua sot" : "Shto ditë"}
              </button>
            </div>

            <div className="employee-meta">
              <label>
                <span>Tarifa ditore</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={employee.dailyRate}
                  onChange={(event) => updateEmployeeRate(employee.id, Number(event.target.value) || 0)}
                />
              </label>
              <label>
                <span>Kodi i punonjësit</span>
                <input
                  type="text"
                  value={employee.password ?? ""}
                  onChange={(event) => updateEmployeeCode(employee.id, event.target.value)}
                  placeholder="Vendos kodin"
                />
              </label>
              <div className="badge-box">
                <span>Ditë</span>
                <strong>{employeeEntries.filter((entry) => entry.kind !== "manual" && entry.kind !== "advance").length}</strong>
              </div>
              <div className="badge-box">
                <span>Para</span>
                <strong>{formatMoney(totalMoney)}</strong>
              </div>
            </div>

            <div className="employee-meta" style={{ marginTop: "1rem" }}>
              <label>
                <span>{isAdvanceEmployee ? "Paratë e dhëna" : "Numëro paratë e dhëna"}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paymentInputs[employee.id] ?? ""}
                  onChange={(event) =>
                    setPaymentInputs((previous) => ({ ...previous, [employee.id]: event.target.value }))
                  }
                  placeholder={isAdvanceEmployee ? "Shkruaj shumën" : "Regjistro shumën"}
                />
              </label>
              <button
                className="primary-button"
                onClick={() => submitMoneyGiven(employee.id, paymentInputs[employee.id] ?? "")}
              >
                {isAdvanceEmployee ? "Dërgo avancë" : "Ruaj shumën"}
              </button>
            </div>

            <div className="admin-entry-list">
              {employeeEntries.length === 0 ? (
                <p className="empty-message">Nuk ka shënime.</p>
              ) : (
                employeeEntries.map((entry) => (
                  <div key={entry.id} className="admin-entry-row">
                    <input
                      type="date"
                      value={entry.date}
                      onChange={(event) => updateEntry(entry.id, "date", event.target.value)}
                    />
                    <input
                      type="time"
                      value={entry.time}
                      onChange={(event) => updateEntry(entry.id, "time", event.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={entry.amount}
                      onChange={(event) => updateEntry(entry.id, "amount", event.target.value)}
                    />
                    <button className="danger-button" onClick={() => deleteEntry(entry.id)}>
                      Fshi
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );

  if (!session) {
    return (
      <div className="app-shell">
        <div className="auth-card">
          <div className="brand-block">
            <p className="eyebrow">Paga Hyseni</p>
            <h1>Numërues ditësh</h1>
          </div>

          <div className="role-switcher">
            <button
              className={selectedRole === "employee" ? "active" : ""}
              onClick={() => setSelectedRole("employee")}
            >
              Punonjës
            </button>
            <button
              className={selectedRole === "admin" ? "active" : ""}
              onClick={() => setSelectedRole("admin")}
            >
              Admin
            </button>
          </div>

          {selectedRole === "employee" ? (
            <>
              <label className="field-label">
                <span>Kodi i punonjësit</span>
                <input
                  type="password"
                  value={employeeCode}
                  onChange={(event) => setEmployeeCode(event.target.value)}
                  placeholder="Shkruaj kodin tuaj"
                />
              </label>
              <button className="primary-button" onClick={handleLogin}>Hap panelin</button>
            </>
          ) : (
            <>
              <label className="field-label">
                <span>Fjalëkalimi admin</span>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(event) => setAdminPassword(event.target.value)}
                  placeholder="Shkruaj fjalëkalimin"
                />
              </label>
              <button className="primary-button" onClick={handleLogin}>Hyr si admin</button>
            </>
          )}

          {adminMessage ? <p className="status-text">{adminMessage}</p> : null}
        </div>
      </div>
    );
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Puna Hyseni</p>
          <h1>{session.type === "admin" ? "Paneli i adminit" : `Mirëseerdhët, ${currentEmployee?.name ?? "punonjës"}`}</h1>
        </div>
        <button className="secondary-button" onClick={handleLogout}>Dil</button>
      </header>

      {session.type === "admin" ? renderAdminDashboard() : renderEmployeeDashboard()}
    </main>
  );
}
