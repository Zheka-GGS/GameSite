# Game Catalog

Flask-приложение для каталога игр поддерживает локальный запуск и развёртывание
на GitHub Pages.

## Локальный запуск

```bash
pip install -r requirements.txt
python app.py
```

Сайт будет доступен по адресу `http://127.0.0.1:5000`.

## GitHub Pages

Перед первым развёртыванием откройте
`Settings -> Pages -> Build and deployment -> Source -> GitHub Actions`.

Изменения в ветке `main` или `master` запускают workflow
`.github/workflows/deploy-pages.yml`.
