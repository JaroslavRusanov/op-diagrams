import { lazy, Suspense, useState } from 'react'
import FragmentScheme from './fragment/FragmentScheme'
import './App.css'

const Editor = lazy(() => import('./Editor'))

type View = 'scheme' | 'editor'

function App() {
  const [view, setView] = useState<View>('scheme')
  const [editorLoaded, setEditorLoaded] = useState(false)

  const openEditor = () => {
    setEditorLoaded(true)
    setView('editor')
  }

  return (
    <div className="app">
      <header>
        <h1>Оперативные схемы электроустановок</h1>
        <p>Мнемонические схемы с действительным положением коммутационных аппаратов</p>
      </header>

      <nav className="view-tabs" role="tablist" aria-label="Разделы">
        <button
          type="button"
          role="tab"
          id="tab-scheme"
          aria-selected={view === 'scheme'}
          aria-controls="panel-scheme"
          className={view === 'scheme' ? 'active' : ''}
          onClick={() => setView('scheme')}
        >
          Схема 10/0,4 кВ
        </button>
        <button
          type="button"
          role="tab"
          id="tab-editor"
          aria-selected={view === 'editor'}
          aria-controls="panel-editor"
          className={view === 'editor' ? 'active' : ''}
          onClick={openEditor}
        >
          Редактор
        </button>
      </nav>

      <div
        id="panel-scheme"
        role="tabpanel"
        aria-labelledby="tab-scheme"
        hidden={view !== 'scheme'}
        className="scheme-sheet"
      >
        <FragmentScheme />
      </div>

      <div
        id="panel-editor"
        role="tabpanel"
        aria-labelledby="tab-editor"
        hidden={view !== 'editor'}
      >
        {editorLoaded ? (
          <Suspense fallback={<p className="editor-loading">Загрузка редактора…</p>}>
            <Editor />
          </Suspense>
        ) : null}
      </div>
    </div>
  )
}

export default App
