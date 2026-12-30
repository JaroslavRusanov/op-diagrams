# op-diagrams

Учебный прототип редактора нормальных схем электрических соединений.
Не предназначен для оперативных переключений.

## Стек

- **React 19** + **TypeScript**
- **Zustand** — состояние приложения
- **SVG** — отрисовка схем
- **Vite** — сборка и dev-сервер

## Запуск

```bash
make dev       # dev-сервер
make build     # сборка (tsc + vite)
make lint      # oxlint
make test      # vitest run (юнит-тесты ролей и оперативного состояния)
make preview   # предпросмотр собранного dist
```

Без `make`: `npm install`, затем `npm run dev | build | lint | test | preview`.
