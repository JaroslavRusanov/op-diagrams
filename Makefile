.DEFAULT_GOAL := build

.PHONY: dev build lint test preview

dev:
	npm run dev

build:
	npm run build

lint:
	npm run lint

test:
	npm run test

preview:
	npm run preview
