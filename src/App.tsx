import { lazy, Suspense, useState } from "react";
import { can, ROLES, type Role } from "./roles";
import { useAppStore, useRole } from "./store";
import "./App.css";
import FragmentScheme from "./fragment/FragmentScheme";

const Editor = lazy(() => import("./Editor"));

type View = "scheme" | "editor";

function App() {
  const role = useRole();
  const setRole = useAppStore((state) => state.setRole);
  const [view, setView] = useState<View>("scheme");
  const [editorLoaded, setEditorLoaded] = useState(false);

  const canEditStructure = can(role, "createElement");
  const activeRole =
    ROLES.find((item) => item.id === role) ?? ROLES[ROLES.length - 1];

  const handleRole = (next: Role) => {
    setRole(next);
    if (!can(next, "createElement")) setView("scheme");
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
          Мнемонические схемы с действительным положением коммутационных
          аппаратов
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
          id="tab-scheme"
          aria-selected={view === "scheme"}
          aria-controls="panel-scheme"
          className={view === "scheme" ? "active" : ""}
          onClick={() => setView("scheme")}
        >
          Схема 10/0,4 кВ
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

      <div
        id="panel-scheme"
        role="tabpanel"
        aria-labelledby="tab-scheme"
        hidden={view !== "scheme"}
        className="scheme-sheet"
      >
        <FragmentScheme />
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
              <Editor active={canEditStructure && view === "editor"} />
            </Suspense>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default App;
