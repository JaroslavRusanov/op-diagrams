import { useState } from 'react'
import FragmentScheme from './fragment/FragmentScheme'
import Editor from './Editor'
import './App.css'

type View = 'scheme' | 'editor'

function App() {
  const [view, setView] = useState<View>('scheme')

  return (
    <div className="app">
      <header>
        <h1>Оперативные схемы электроустановок</h1>
        <p>Мнемонические схемы с действительным положением коммутационных аппаратов</p>
      </header>

      <nav className="view-tabs">
        <button
          type="button"
          className={view === 'scheme' ? 'active' : ''}
          onClick={() => setView('scheme')}
        >
          Схема 10/0,4 кВ
        </button>
        <button
          type="button"
          className={view === 'editor' ? 'active' : ''}
          onClick={() => setView('editor')}
        >
          Редактор
        </button>
      </nav>

      {view === 'scheme' ? (
        <div className="scheme-sheet">
          <FragmentScheme />
        </div>
      ) : (
        <Editor />
      )}
    </div>
  )
}

export default App
