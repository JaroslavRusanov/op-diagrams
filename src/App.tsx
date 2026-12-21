import { lazy, Suspense, useState } from "react";
import { can, ROLES, type Role } from "./roles";
import { useAppStore, useRole } from "./store";
import "./App.css";
import { createDraftStore } from "./editor/draft";
import SchemePreview from "./editor/SchemePreview";
import { createOperationalStore } from "./editor/operationalStore";
import NetworkView from "./network/NetworkView";

const Editor = lazy(() => import("./Editor"));

type View = "scheme" | "editor" | "network";

function App() {
  const role = useRole();
  const setRole = useAppStore((state) => state.setRole);
  const [view, setView] = useState<View>(() => can(role, "createElement") ? "editor" : "scheme");
  const [editorLoaded, setEditorLoaded] = useState(() => can(role, "createElement"));
  const [draft] = useState(() => createDraftStore(() => window.sessionStorage));
  const [operational] = useState(() => createOperationalStore(draft, () => useAppStore.getState().role));

  const canEditStructure = can(role, "createElement");
  const activeRole =
    ROLES.find((item) => item.id === role) ?? ROLES[ROLES.length - 1];

  const handleRole = (next: Role) => {
    setRole(next);
    if (can(next, "createElement")) {
      setEditorLoaded(true);
      setView("editor");
    } else {
      setView("scheme");
    }
  };

  const openEditor = () => {
    if (!canEditStructure) return;
    setEditorLoaded(true);
    setView("editor");
  };

  return (
    <div className="app">
      <header>
        <h1>Оперативные схемы электроустановок</h1>
        <p>
          Учебный просмотр и моделирование положений аппаратов
        </p>

        <div
          className="role-switcher"
          role="group"
          aria-label="Роль пользователя"
        >
          {ROLES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === role ? "active" : ""}
              aria-pressed={item.id === role}
              title={item.description}
              onClick={() => handleRole(item.id)}
            >
              {item.title}
            </button>
          ))}
        </div>
        <p className="role-current" aria-live="polite">
          Роль: <strong>{activeRole.title}</strong> — {activeRole.description}
        </p>
      </header>

      <nav className="view-tabs" role="tablist" aria-label="Разделы">
        <button
          type="button"
          role="tab"
          id="tab-network"
          aria-selected={view === "network"}
          aria-controls="panel-network"
          className={view === "network" ? "active" : ""}
          onClick={() => setView("network")}
        >
          Сеть (прототип)
        </button>
        <button
          type="button"
          role="tab"
          id="tab-scheme"
          aria-selected={view === "scheme"}
          aria-controls="panel-scheme"
          className={view === "scheme" ? "active" : ""}
          onClick={() => setView("scheme")}
        >
          Схема
        </button>
        {canEditStructure && (
          <button
            type="button"
            role="tab"
            id="tab-editor"
            aria-selected={view === "editor"}
            aria-controls="panel-editor"
            className={view === "editor" ? "active" : ""}
            onClick={openEditor}
          >
            Редактор
          </button>
        )}
      </nav>

      <div id="panel-network" role="tabpanel" aria-labelledby="tab-network" hidden={view !== "network"} className="scheme-sheet">
        <NetworkView />
      </div>

      <div
        id="panel-scheme"
        role="tabpanel"
        aria-labelledby="tab-scheme"
        hidden={view !== "scheme"}
        className="scheme-sheet"
      >
        <SchemePreview draft={draft} operational={operational} role={role} />
      </div>

      {editorLoaded && (
        <div
          id="panel-editor"
          role="tabpanel"
          aria-labelledby="tab-editor"
          hidden={view !== "editor" || !canEditStructure}
        >
          {editorLoaded ? (
            <Suspense
              fallback={<p className="editor-loading">Загрузка редактора…</p>}
            >
              <Editor draft={draft} active={canEditStructure && view === "editor"} />
            </Suspense>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default App;
