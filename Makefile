.PHONY: dev frontend backend install test

SHELL := powershell.exe
.SHELLFLAGS := -NoProfile -ExecutionPolicy Bypass -Command

dev:
	$(MAKE) -j2 frontend backend

frontend:
	npm --prefix frontend run dev

backend:
	npm --prefix backend run dev

install:
	npm --prefix frontend install
	npm --prefix backend install

test:
	npm test
